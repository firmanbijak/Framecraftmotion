<?php
declare(strict_types=1);

namespace Framecraft\V9;

use PDO;
use PDOException;
use RuntimeException;

final class AuthException extends RuntimeException
{
    public readonly string $errorCode;
    public readonly int $httpStatus;

    public function __construct(string $errorCode, int $httpStatus, string $message)
    {
        parent::__construct($message);
        $this->errorCode = $errorCode;
        $this->httpStatus = $httpStatus;
    }
}

final class AuthMembership
{
    private PDO $db;
    private string $secret;
    private \Closure $clock;
    private int $sessionTtlSeconds;

    public function __construct(
        PDO $db,
        string $sessionSecret,
        ?callable $clock = null,
        int $sessionTtlSeconds = 28800
    ) {
        if (strlen($sessionSecret) < 32) {
            throw new AuthException('BACKEND_DISABLED', 503, 'Server session secret is not configured.');
        }
        if ($sessionTtlSeconds < 60 || $sessionTtlSeconds > 86400) {
            throw new AuthException('BACKEND_DISABLED', 503, 'Session lifetime is outside the allowed range.');
        }

        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db = $db;
        $this->secret = $sessionSecret;
        $this->clock = $clock === null
            ? static fn (): int => time()
            : \Closure::fromCallable($clock);
        $this->sessionTtlSeconds = $sessionTtlSeconds;
    }

    /**
     * @param callable(PDO, int): void $afterAccountCreated
     */
    public function register(string $email, string $password, callable $afterAccountCreated): array
    {
        $email = $this->normalizeEmail($email);
        $this->validatePassword($password);

        $passwordHash = password_hash($password, PASSWORD_DEFAULT);
        if (!is_string($passwordHash)) {
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Password hashing is unavailable.');
        }

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            try {
                $statement = $this->db->prepare(
                    "INSERT INTO fc_v9_users
                        (email, password_hash, membership_tier, account_status, role, created_at)
                     VALUES
                        (:email, :password_hash, 'free', 'active', 'user', :created_at)"
                );
                $statement->execute([
                    'email' => $email,
                    'password_hash' => $passwordHash,
                    'created_at' => $this->now(),
                ]);
            } catch (PDOException $error) {
                $sqlState = (string) ($error->errorInfo[0] ?? $error->getCode());
                if ($sqlState === '23000' || $sqlState === '23505') {
                    throw new AuthException('EMAIL_UNAVAILABLE', 409, 'Email is already registered.');
                }
                throw $error;
            }

            $userId = filter_var(
                $this->db->lastInsertId(),
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );
            if (!is_int($userId)) {
                throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Account ID cannot be represented safely.');
            }

            // The quota owner supplies this callback; it must share the account transaction.
            $afterAccountCreated($this->db, $userId);

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }

        return [
            'user' => [
                'id' => (string) $userId,
                'email' => $email,
            ],
            'membership' => $this->freeMembership(),
        ];
    }

    public function login(string $email, string $password): array
    {
        $email = $this->normalizeEmail($email);
        if ($password === '' || strlen($password) > 72 || str_contains($password, "\0")) {
            throw new AuthException('INVALID_CREDENTIALS', 401, 'Email or password is invalid.');
        }

        $statement = $this->db->prepare(
            'SELECT id, email, password_hash, membership_tier, account_status, role
             FROM fc_v9_users
             WHERE email = :email
             LIMIT 1'
        );
        $statement->execute(['email' => $email]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);

        if (
            !is_array($user) ||
            !is_string($user['password_hash'] ?? null) ||
            !password_verify($password, $user['password_hash']) ||
            ($user['account_status'] ?? '') !== 'active' ||
            ($user['membership_tier'] ?? '') !== 'free' ||
            !in_array($user['role'] ?? null, ['user', 'admin'], true)
        ) {
            throw new AuthException('INVALID_CREDENTIALS', 401, 'Email or password is invalid.');
        }

        return $this->issueSession($user);
    }

    /**
     * Sign in by a verified Google subject. New Google identities receive Free only.
     * Existing password accounts are never auto-linked by matching email.
     *
     * @param callable(PDO, int): void $afterAccountCreated
     */
    public function loginWithGoogleIdentity(string $googleSub, string $email, callable $afterAccountCreated): array
    {
        if (!preg_match('/\A[A-Za-z0-9._-]{6,255}\z/D', $googleSub)) {
            throw new AuthException('INVALID_INPUT', 400, 'Google identity is invalid.');
        }
        $email = $this->normalizeEmail($email);

        $statement = $this->db->prepare(
            'SELECT u.id, u.email, u.membership_tier, u.account_status, u.role
             FROM fc_v9_google_identities AS g
             INNER JOIN fc_v9_users AS u ON u.id = g.user_id
             WHERE g.google_sub = :google_sub
             LIMIT 1'
        );
        $statement->execute(['google_sub' => $googleSub]);
        $linkedUser = $statement->fetch(PDO::FETCH_ASSOC);
        if (is_array($linkedUser)) {
            return $this->issueSession($linkedUser);
        }

        $emailStatement = $this->db->prepare('SELECT id FROM fc_v9_users WHERE email = :email LIMIT 1');
        $emailStatement->execute(['email' => $email]);
        if ($emailStatement->fetchColumn() !== false) {
            throw new AuthException(
                'GOOGLE_ACCOUNT_LINK_REQUIRED',
                409,
                'This email already has an account and requires an explicit linking flow.'
            );
        }

        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }

        try {
            $randomPassword = bin2hex(random_bytes(32));
            $passwordHash = password_hash($randomPassword, PASSWORD_DEFAULT);
            if (!is_string($passwordHash)) {
                throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Account credential initialization failed.');
            }

            $insertUser = $this->db->prepare(
                "INSERT INTO fc_v9_users
                    (email, password_hash, membership_tier, account_status, role, created_at)
                 VALUES
                    (:email, :password_hash, 'free', 'active', 'user', :created_at)"
            );
            $insertUser->execute([
                'email' => $email,
                'password_hash' => $passwordHash,
                'created_at' => $this->now(),
            ]);
            $userId = filter_var(
                $this->db->lastInsertId(),
                FILTER_VALIDATE_INT,
                ['options' => ['min_range' => 1]]
            );
            if (!is_int($userId)) {
                throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Account ID cannot be represented safely.');
            }

            $insertIdentity = $this->db->prepare(
                'INSERT INTO fc_v9_google_identities (google_sub, user_id, created_at)
                 VALUES (:google_sub, :user_id, :created_at)'
            );
            $insertIdentity->execute([
                'google_sub' => $googleSub,
                'user_id' => $userId,
                'created_at' => $this->now(),
            ]);

            $afterAccountCreated($this->db, $userId);
            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (PDOException $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            $sqlState = (string) ($error->errorInfo[0] ?? $error->getCode());
            if ($sqlState === '23000' || $sqlState === '23505') {
                throw new AuthException('GOOGLE_ACCOUNT_LINK_REQUIRED', 409, 'Google identity or email is already in use.');
            }
            throw $error;
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }

        $lookup = $this->db->prepare(
            'SELECT id, email, membership_tier, account_status, role
             FROM fc_v9_users
             WHERE id = :user_id
             LIMIT 1'
        );
        $lookup->execute(['user_id' => $userId]);
        $user = $lookup->fetch(PDO::FETCH_ASSOC);
        if (!is_array($user)) {
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Created Google account could not be reloaded.');
        }

        return $this->issueSession($user);
    }

    public function authenticate(string $token): array
    {
        if (!preg_match('/\A[a-f0-9]{64}\z/D', $token)) {
            throw new AuthException('UNAUTHENTICATED', 401, 'A valid session is required.');
        }

        $statement = $this->db->prepare(
            'SELECT u.id, u.email, u.membership_tier, u.account_status, u.role, s.expires_at
             FROM fc_v9_sessions AS s
             INNER JOIN fc_v9_users AS u ON u.id = s.user_id
             WHERE s.token_hash = :token_hash AND s.expires_at > :now
             LIMIT 1'
        );
        $statement->execute([
            'token_hash' => $this->tokenHash($token),
            'now' => $this->now(),
        ]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);

        if (
            !is_array($user) ||
            ($user['account_status'] ?? '') !== 'active' ||
            ($user['membership_tier'] ?? '') !== 'free'
        ) {
            throw new AuthException('UNAUTHENTICATED', 401, 'A valid session is required.');
        }

        return [
            'user' => $this->publicUser($user),
            'principal' => $this->principalFor($user),
            'membership' => $this->membershipFor($user),
            'csrfToken' => $this->csrfTokenFor($token),
            'expiresAt' => (int) $user['expires_at'],
        ];
    }

    public function verifyCsrf(string $sessionToken, string $providedToken): bool
    {
        if (
            !preg_match('/\A[a-f0-9]{64}\z/D', $sessionToken) ||
            !preg_match('/\A[a-f0-9]{64}\z/D', $providedToken)
        ) {
            return false;
        }

        return hash_equals($this->csrfTokenFor($sessionToken), $providedToken);
    }

    public function logout(string $token): void
    {
        if (!preg_match('/\A[a-f0-9]{64}\z/D', $token)) {
            return;
        }

        $statement = $this->db->prepare(
            'DELETE FROM fc_v9_sessions WHERE token_hash = :token_hash'
        );
        $statement->execute(['token_hash' => $this->tokenHash($token)]);
    }

    private function issueSession(array $user): array
    {
        if (
            ($user['account_status'] ?? '') !== 'active' ||
            ($user['membership_tier'] ?? '') !== 'free' ||
            !in_array($user['role'] ?? null, ['user', 'admin'], true)
        ) {
            throw new AuthException('UNAUTHENTICATED', 401, 'A valid active account is required.');
        }

        $token = bin2hex(random_bytes(32));
        $expiresAt = $this->now() + $this->sessionTtlSeconds;
        $statement = $this->db->prepare(
            'INSERT INTO fc_v9_sessions (token_hash, user_id, expires_at, created_at)
             VALUES (:token_hash, :user_id, :expires_at, :created_at)'
        );
        $statement->execute([
            'token_hash' => $this->tokenHash($token),
            'user_id' => $user['id'],
            'expires_at' => $expiresAt,
            'created_at' => $this->now(),
        ]);

        return [
            'sessionToken' => $token,
            'csrfToken' => $this->csrfTokenFor($token),
            'expiresAt' => $expiresAt,
            'user' => $this->publicUser($user),
            'principal' => $this->principalFor($user),
            'membership' => $this->membershipFor($user),
        ];
    }

    private function normalizeEmail(string $email): string
    {
        $email = strtolower(trim($email));
        if (
            $email === '' ||
            strlen($email) > 254 ||
            filter_var($email, FILTER_VALIDATE_EMAIL) === false
        ) {
            throw new AuthException('INVALID_INPUT', 400, 'A valid email address is required.');
        }

        return $email;
    }

    private function validatePassword(string $password): void
    {
        $length = strlen($password);
        if ($length < 12 || $length > 72 || str_contains($password, "\0")) {
            throw new AuthException(
                'INVALID_INPUT',
                400,
                'Password must contain 12–72 bytes and no null byte.'
            );
        }
    }

    private function now(): int
    {
        $now = ($this->clock)();
        if (!is_int($now) || $now < 0) {
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Server clock is unavailable.');
        }

        return $now;
    }

    private function tokenHash(string $token): string
    {
        return hash_hmac('sha256', $token, $this->secret);
    }

    private function csrfTokenFor(string $token): string
    {
        return hash_hmac('sha256', 'csrf:' . $token, $this->secret);
    }

    private function publicUser(array $user): array
    {
        return [
            'id' => (string) $user['id'],
            'email' => (string) $user['email'],
        ];
    }

    /**
     * Internal server-only identity for trusted sibling V9 endpoints.
     *
     * @return array{user_id: int, role: 'user'|'admin'}
     */
    private function principalFor(array $user): array
    {
        $userId = filter_var(
            $user['id'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );
        $role = $user['role'] ?? null;
        if (!is_int($userId) || !in_array($role, ['user', 'admin'], true)) {
            throw new AuthException('UNAUTHENTICATED', 401, 'A valid server-side principal is required.');
        }

        return [
            'user_id' => $userId,
            'role' => $role,
        ];
    }

    private function membershipFor(array $user): array
    {
        if (
            ($user['membership_tier'] ?? '') !== 'free' ||
            ($user['account_status'] ?? '') !== 'active'
        ) {
            return [
                'tier' => null,
                'status' => 'inactive',
                'paid' => false,
                'entitlements' => [],
            ];
        }

        return $this->freeMembership();
    }

    private function freeMembership(): array
    {
        return [
            'tier' => 'free',
            'status' => 'active',
            'paid' => false,
            'entitlements' => [],
        ];
    }
}
