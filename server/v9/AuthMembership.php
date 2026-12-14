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
    private ?\Closure $verificationSender;

    public function __construct(
        PDO $db,
        string $sessionSecret,
        ?callable $clock = null,
        int $sessionTtlSeconds = 28800,
        ?callable $verificationSender = null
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
        $this->verificationSender = $verificationSender === null
            ? null
            : \Closure::fromCallable($verificationSender);
    }

    /**
     * Creates a pending account and sends one single-use verification token.
     * The sender is injected so QA can use a fake and never send real email.
     *
     * @return array{status: 'verification_pending'}
     */
    public function register(string $email, string $password): array
    {
        $email = $this->normalizeEmail($email);
        $this->requireVerificationSender();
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
                        (:email, :password_hash, 'free', 'pending_verification', 'user', :created_at)"
                );
                $statement->execute([
                    'email' => $email,
                    'password_hash' => $passwordHash,
                    'created_at' => $this->now(),
                ]);
            } catch (PDOException $error) {
                $sqlState = (string) ($error->errorInfo[0] ?? $error->getCode());
                if ($sqlState === '23000' || $sqlState === '23505') {
                    throw new AuthException(
                        'VERIFICATION_REQUEST_ACCEPTED',
                        202,
                        'If this address can be verified, instructions will be sent.'
                    );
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

            $now = $this->now();
            $token = $this->newVerificationToken();
            $this->insertVerificationToken($userId, $token, $now);
            if (!$this->sendVerificationEmail($email, $token)) {
                throw new AuthException('EMAIL_DELIVERY_UNAVAILABLE', 503, 'Verification email could not be queued.');
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof AuthException && $error->errorCode === 'VERIFICATION_REQUEST_ACCEPTED') {
                return ['status' => 'verification_pending'];
            }
            if ($error instanceof AuthException) {
                throw $error;
            }
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Registration is unavailable.');
        }

        return ['status' => 'verification_pending'];
    }

    /**
     * Resend is deliberately non-enumerating: missing, active, and cooling-down
     * accounts all receive the same accepted result.
     *
     * @return array{status: 'accepted'}
     */
    public function resendVerification(string $email): array
    {
        $email = $this->normalizeEmail($email);
        $this->requireVerificationSender();
        $now = $this->now();
        $ownsTransaction = !$this->db->inTransaction();

        try {
            if ($ownsTransaction) {
                $this->db->beginTransaction();
            }

            $lockSuffix = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
                ? ' FOR UPDATE'
                : '';
            $userQuery = $this->db->prepare(
                'SELECT id, account_status FROM fc_v9_users WHERE email = :email LIMIT 1' . $lockSuffix
            );
            $userQuery->execute(['email' => $email]);
            $user = $userQuery->fetch(PDO::FETCH_ASSOC);

            if (!is_array($user) || ($user['account_status'] ?? '') !== 'pending_verification') {
                if ($ownsTransaction) {
                    $this->db->commit();
                }
                return ['status' => 'accepted'];
            }

            $userId = (int) $user['id'];
            $tokenQuery = $this->db->prepare(
                'SELECT sent_at FROM fc_v9_email_verifications WHERE user_id = :user_id LIMIT 1' . $lockSuffix
            );
            $tokenQuery->execute(['user_id' => $userId]);
            $existing = $tokenQuery->fetch(PDO::FETCH_ASSOC);
            if (is_array($existing) && (int) $existing['sent_at'] > $now - 300) {
                if ($ownsTransaction) {
                    $this->db->commit();
                }
                return ['status' => 'accepted'];
            }

            $token = $this->newVerificationToken();
            $this->upsertVerificationToken($userId, $token, $now);
            if (!$this->sendVerificationEmail($email, $token)) {
                if ($ownsTransaction && $this->db->inTransaction()) {
                    $this->db->rollBack();
                }
                return ['status' => 'accepted'];
            }

            if ($ownsTransaction) {
                $this->db->commit();
            }
            return ['status' => 'accepted'];
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof AuthException) {
                throw $error;
            }
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Verification resend is unavailable.');
        }
    }

    /**
     * Consumes the token, activates the account, and grants its default quota
     * in one transaction. The callback must only perform server-side DB work.
     */
    public function verifyEmail(string $token, callable $afterEmailVerified): void
    {
        if (!preg_match('/\A[a-f0-9]{64}\z/D', $token)) {
            throw $this->invalidVerificationToken();
        }

        $tokenHash = hash('sha256', $token);
        $now = $this->now();
        $ownsTransaction = !$this->db->inTransaction();

        try {
            if ($ownsTransaction) {
                $this->db->beginTransaction();
            }

            $lockSuffix = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
                ? ' FOR UPDATE'
                : '';
            $lookup = $this->db->prepare(
                'SELECT user_id, expires_at
                 FROM fc_v9_email_verifications
                 WHERE token_hash = :token_hash
                 LIMIT 1' . $lockSuffix
            );
            $lookup->execute(['token_hash' => $tokenHash]);
            $verification = $lookup->fetch(PDO::FETCH_ASSOC);

            if (!is_array($verification) || (int) $verification['expires_at'] <= $now) {
                throw $this->invalidVerificationToken();
            }

            $userId = (int) $verification['user_id'];
            $consume = $this->db->prepare(
                'DELETE FROM fc_v9_email_verifications
                 WHERE user_id = :user_id AND token_hash = :token_hash AND expires_at > :now'
            );
            $consume->execute([
                'user_id' => $userId,
                'token_hash' => $tokenHash,
                'now' => $now,
            ]);
            if ($consume->rowCount() !== 1) {
                throw $this->invalidVerificationToken();
            }

            $activate = $this->db->prepare(
                "UPDATE fc_v9_users
                 SET account_status = 'active'
                 WHERE id = :user_id AND account_status = 'pending_verification'"
            );
            $activate->execute(['user_id' => $userId]);
            if ($activate->rowCount() !== 1) {
                throw $this->invalidVerificationToken();
            }

            $afterEmailVerified($this->db, $userId);

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof AuthException) {
                throw $error;
            }
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Email verification is unavailable.');
        }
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

    private function requireVerificationSender(): void
    {
        if ($this->verificationSender === null) {
            throw new AuthException('EMAIL_DELIVERY_UNAVAILABLE', 503, 'Verification email is not configured.');
        }
    }

    private function sendVerificationEmail(string $email, string $token): bool
    {
        if ($this->verificationSender === null) {
            return false;
        }
        try {
            return ($this->verificationSender)($email, $token) === true;
        } catch (\Throwable) {
            return false;
        }
    }

    private function newVerificationToken(): string
    {
        return bin2hex(random_bytes(32));
    }

    private function insertVerificationToken(int $userId, string $token, int $now): void
    {
        $statement = $this->db->prepare(
            'INSERT INTO fc_v9_email_verifications (user_id, token_hash, expires_at, sent_at)
             VALUES (:user_id, :token_hash, :expires_at, :sent_at)'
        );
        $statement->execute([
            'user_id' => $userId,
            'token_hash' => hash('sha256', $token),
            'expires_at' => $now + 86400,
            'sent_at' => $now,
        ]);
    }

    private function upsertVerificationToken(int $userId, string $token, int $now): void
    {
        $driver = (string) $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if ($driver === 'sqlite') {
            $sql = 'INSERT INTO fc_v9_email_verifications (user_id, token_hash, expires_at, sent_at)
                    VALUES (:user_id, :token_hash, :expires_at, :sent_at)
                    ON CONFLICT(user_id) DO UPDATE SET
                        token_hash = :updated_token_hash,
                        expires_at = :updated_expires_at,
                        sent_at = :updated_sent_at';
        } elseif ($driver === 'mysql') {
            $sql = 'INSERT INTO fc_v9_email_verifications (user_id, token_hash, expires_at, sent_at)
                    VALUES (:user_id, :token_hash, :expires_at, :sent_at)
                    ON DUPLICATE KEY UPDATE
                        token_hash = :updated_token_hash,
                        expires_at = :updated_expires_at,
                        sent_at = :updated_sent_at';
        } else {
            throw new RuntimeException('Unsupported email verification database driver.');
        }

        $statement = $this->db->prepare($sql);
        $statement->execute([
            'user_id' => $userId,
            'token_hash' => hash('sha256', $token),
            'expires_at' => $now + 86400,
            'sent_at' => $now,
            'updated_token_hash' => hash('sha256', $token),
            'updated_expires_at' => $now + 86400,
            'updated_sent_at' => $now,
        ]);
    }

    private function invalidVerificationToken(): AuthException
    {
        return new AuthException(
            'VERIFICATION_INVALID',
            400,
            'Verification token is invalid or expired.'
        );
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
