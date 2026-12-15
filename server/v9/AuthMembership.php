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
    public readonly int $retryAfterSeconds;

    public function __construct(
        string $errorCode,
        int $httpStatus,
        string $message,
        int $retryAfterSeconds = 0
    ) {
        parent::__construct($message);
        $this->errorCode = $errorCode;
        $this->httpStatus = $httpStatus;
        $this->retryAfterSeconds = max(0, $retryAfterSeconds);
    }
}

final class AuthMembership
{
    private PDO $db;
    private string $secret;
    private \Closure $clock;
    private int $sessionTtlSeconds;
    private ?\Closure $verificationSender;
    private string $clientIp;
    private \Closure $passwordVerifier;

    public function __construct(
        PDO $db,
        string $sessionSecret,
        ?callable $clock = null,
        int $sessionTtlSeconds = 28800,
        ?callable $verificationSender = null,
        ?string $clientIp = null,
        ?callable $passwordVerifier = null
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
        $this->clientIp = is_string($clientIp) ? trim($clientIp) : '';
        $this->passwordVerifier = $passwordVerifier === null
            ? static fn (string $password, string $hash): bool => password_verify($password, $hash)
            : \Closure::fromCallable($passwordVerifier);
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
        $this->recordRateLimitAttempt('register', $email);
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
        $this->recordRateLimitAttempt('login', $email);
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
            !($this->passwordVerifier)($password, $user['password_hash']) ||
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
        $this->clearRateLimitAttempts('login', $email);

        return [
            'sessionToken' => $token,
            'csrfToken' => $this->csrfTokenFor($token),
            'expiresAt' => $expiresAt,
            'user' => $this->publicUser($user),
            'principal' => $this->principalFor($user),
            'membership' => $this->membershipFor($user),
        ];
    }

    /** Sign in only to an existing explicitly linked, active account. */
    public function loginWithGoogleIdentity(string $googleSub, string $verifiedEmail): array
    {
        if (!preg_match('/\A[A-Za-z0-9._-]{6,255}\z/D', $googleSub)) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        $statement = $this->db->prepare(
            'SELECT u.id, u.email, u.membership_tier, u.account_status, u.role
             FROM fc_v9_google_identities AS g
             INNER JOIN fc_v9_users AS u ON u.id = g.user_id
             WHERE g.google_sub = :google_sub
             LIMIT 1'
        );
        $statement->execute(['google_sub' => $googleSub]);
        $user = $statement->fetch(PDO::FETCH_ASSOC);
        if (!is_array($user) || ($user['account_status'] ?? '') !== 'active' ||
            ($user['membership_tier'] ?? '') !== 'free' || !in_array($user['role'] ?? null, ['user', 'admin'], true)) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        // Subject must already be explicitly linked; verified email is an additional check, never a lookup key.
        if (filter_var($verifiedEmail, FILTER_VALIDATE_EMAIL) === false ||
            !hash_equals(strtolower((string) $user['email']), strtolower($verifiedEmail))) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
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
        return ['sessionToken' => $token, 'expiresAt' => $expiresAt];
    }

    /** Verify a fresh password before starting an explicit Google account link. */
    public function reauthenticateForGoogleLink(string $sessionToken, string $password): array
    {
        $session = $this->authenticate($sessionToken);
        $userId = filter_var(
            $session['user']['id'] ?? null,
            FILTER_VALIDATE_INT,
            ['options' => ['min_range' => 1]]
        );
        if (!is_int($userId)) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        // Independent account and session buckets are reserved before password verification.
        $sessionTokenHash = $this->tokenHash($sessionToken);
        $this->recordRateLimitAttempt('g_link_reauth', (string) $userId, false);
        $this->recordRateLimitAttempt('g_link_reauth_session', $sessionTokenHash, false);
        if ($password === '' || strlen($password) > 72 || strpos($password, chr(0)) !== false) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        $statement = $this->db->prepare(
            "SELECT password_hash FROM fc_v9_users
             WHERE id = :user_id AND account_status = 'active' AND membership_tier = 'free'
             LIMIT 1"
        );
        $statement->execute(['user_id' => $userId]);
        $row = $statement->fetch(PDO::FETCH_ASSOC);
        if (!is_array($row) || !is_string($row['password_hash'] ?? null) ||
            !($this->passwordVerifier)($password, $row['password_hash'])) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        return ['userId' => $userId, 'sessionTokenHash' => $sessionTokenHash];
    }

    /** Link a verified Google subject only to the still-active, reauthenticated session owner. */
    public function linkGoogleIdentityForSession(int $userId, string $sessionTokenHash, string $googleSub, string $verifiedEmail): void
    {
        if (
            $userId < 1 || !preg_match('/^[a-f0-9]{64}$/D', $sessionTokenHash) ||
            !preg_match('/^[A-Za-z0-9._-]{6,255}$/D', $googleSub) || $this->db->inTransaction()
        ) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if (!in_array($driver, ['mysql', 'sqlite'], true)) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        $lock = $driver === 'mysql' ? ' FOR UPDATE' : '';
        $this->db->beginTransaction();
        try {
            $sessionLookup = $this->db->prepare(
                "SELECT u.email FROM fc_v9_sessions AS s
                 INNER JOIN fc_v9_users AS u ON u.id = s.user_id
                 WHERE s.token_hash = :token_hash AND s.user_id = :user_id
                   AND s.expires_at > :now AND u.account_status = 'active'
                   AND u.membership_tier = 'free' AND u.role IN ('user', 'admin')
                 LIMIT 1" . $lock
            );
            $sessionLookup->execute([
                'token_hash' => $sessionTokenHash,
                'user_id' => $userId,
                'now' => $this->now(),
            ]);
            $accountEmail = $sessionLookup->fetchColumn();
            $sessionLookup->closeCursor();
            // The verified claim must match the current account inside the linking transaction.
            // Registration and the token verifier canonicalize email to lowercase; no alias folding.
            if (!is_string($accountEmail) || strlen($verifiedEmail) > 254 ||
                filter_var($verifiedEmail, FILTER_VALIDATE_EMAIL) === false ||
                !hash_equals(strtolower($accountEmail), strtolower($verifiedEmail))) {
                throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
            }
            $bySubject = $this->db->prepare(
                'SELECT user_id FROM fc_v9_google_identities WHERE google_sub = :subject LIMIT 1' . $lock
            );
            $bySubject->execute(['subject' => $googleSub]);
            $existingUserId = $bySubject->fetchColumn();
            $bySubject->closeCursor();
            $byUser = $this->db->prepare(
                'SELECT google_sub FROM fc_v9_google_identities WHERE user_id = :user_id LIMIT 1' . $lock
            );
            $byUser->execute(['user_id' => $userId]);
            $existingSubject = $byUser->fetchColumn();
            $byUser->closeCursor();
            if ($existingUserId !== false || $existingSubject !== false) {
                if ((int) $existingUserId === $userId && is_string($existingSubject) &&
                    hash_equals($existingSubject, $googleSub)) {
                    $this->db->commit();
                    return;
                }
                throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
            }
            $insert = $this->db->prepare(
                'INSERT INTO fc_v9_google_identities (google_sub, user_id, created_at)
                 VALUES (:subject, :user_id, :created_at)'
            );
            $insert->execute(['subject' => $googleSub, 'user_id' => $userId, 'created_at' => $this->now()]);
            $this->db->commit();
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof AuthException) {
                throw $error;
            }
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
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

    /**
     * Atomically reserve one action-specific identity bucket, optionally bound to client IP.
     * Only an HMAC is persisted; raw client IP and identity never enter this table.
     */
    private function recordRateLimitAttempt(string $action, string $identity, bool $includeIp = true): void
    {
        $policies = [
            'login' => ['limit' => 5, 'window' => 900],
            'register' => ['limit' => 5, 'window' => 3600],
            'g_link_reauth' => ['limit' => 5, 'window' => 900],
            'g_link_reauth_session' => ['limit' => 3, 'window' => 900],
        ];
        if (!isset($policies[$action])) {
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Authentication rate limit is unavailable.');
        }

        $bucketHash = $this->rateLimitBucketHash($action, $identity, $includeIp);
        $now = $this->now();
        $limit = $policies[$action]['limit'];
        $window = $policies[$action]['window'];
        $cutoff = $now >= $window ? $now - $window : -1;
        $driver = (string) $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        $ownsTransaction = !$this->db->inTransaction();

        try {
            if ($ownsTransaction) {
                $this->db->beginTransaction();
            }

            if ($driver === 'sqlite') {
                $sql = 'INSERT INTO fc_v9_auth_rate_limits
                    (action_key, bucket_hash, attempts, window_started_at, updated_at)
                    VALUES (:action_key, :bucket_hash, 1, :window_started_at, :updated_at)
                    ON CONFLICT(action_key, bucket_hash) DO UPDATE SET
                        attempts = CASE
                            WHEN window_started_at <= :cutoff_for_expiry THEN 1
                            WHEN attempts < :attempt_cap THEN attempts + 1
                            ELSE attempts
                        END,
                        window_started_at = CASE
                            WHEN window_started_at <= :cutoff_for_reset THEN :new_window_started_at
                            ELSE window_started_at
                        END,
                        updated_at = :new_updated_at';
            } elseif ($driver === 'mysql') {
                $sql = 'INSERT INTO fc_v9_auth_rate_limits
                    (action_key, bucket_hash, attempts, window_started_at, updated_at)
                    VALUES (:action_key, :bucket_hash, 1, :window_started_at, :updated_at)
                    ON DUPLICATE KEY UPDATE
                        attempts = CASE
                            WHEN window_started_at <= :cutoff_for_expiry THEN 1
                            WHEN attempts < :attempt_cap THEN attempts + 1
                            ELSE attempts
                        END,
                        window_started_at = CASE
                            WHEN window_started_at <= :cutoff_for_reset THEN :new_window_started_at
                            ELSE window_started_at
                        END,
                        updated_at = :new_updated_at';
            } else {
                throw new RuntimeException('Unsupported rate-limit database driver.');
            }

            $statement = $this->db->prepare($sql);
            $statement->execute([
                'action_key' => $action,
                'bucket_hash' => $bucketHash,
                'window_started_at' => $now,
                'updated_at' => $now,
                'cutoff_for_expiry' => $cutoff,
                'attempt_cap' => $limit + 1,
                'cutoff_for_reset' => $cutoff,
                'new_window_started_at' => $now,
                'new_updated_at' => $now,
            ]);

            $select = $this->db->prepare(
                'SELECT attempts, window_started_at
                 FROM fc_v9_auth_rate_limits
                 WHERE action_key = :action_key AND bucket_hash = :bucket_hash
                 LIMIT 1'
            );
            $select->execute([
                'action_key' => $action,
                'bucket_hash' => $bucketHash,
            ]);
            $row = $select->fetch(PDO::FETCH_ASSOC);
            if (!is_array($row)) {
                throw new RuntimeException('Authentication rate-limit row is unavailable.');
            }

            $attempts = (int) $row['attempts'];
            $windowStartedAt = (int) $row['window_started_at'];

            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw new AuthException(
                'BACKEND_UNAVAILABLE',
                503,
                'Authentication rate limit is unavailable.'
            );
        }

        if ($attempts > $limit) {
            $retryAfter = max(1, ($windowStartedAt + $window) - $now);
            throw new AuthException(
                'RATE_LIMITED',
                429,
                'Too many attempts. Try again later.',
                $retryAfter
            );
        }
    }

    private function clearRateLimitAttempts(string $action, string $identity): void
    {
        $bucketHash = $this->rateLimitBucketHash($action, $identity);
        try {
            $statement = $this->db->prepare(
                'DELETE FROM fc_v9_auth_rate_limits
                 WHERE action_key = :action_key AND bucket_hash = :bucket_hash'
            );
            $statement->execute([
                'action_key' => $action,
                'bucket_hash' => $bucketHash,
            ]);
        } catch (\Throwable $error) {
            throw new AuthException(
                'BACKEND_UNAVAILABLE',
                503,
                'Authentication rate limit is unavailable.'
            );
        }
    }

    private function rateLimitBucketHash(string $action, string $identity, bool $includeIp = true): string
    {
        $ipComponent = '';
        if ($includeIp) {
            $packedIp = filter_var($this->clientIp, FILTER_VALIDATE_IP) !== false
                ? inet_pton($this->clientIp)
                : false;
            if (!is_string($packedIp)) {
                throw new AuthException(
                    'BACKEND_UNAVAILABLE',
                    503,
                    'Authentication client address is unavailable.'
                );
            }
            $ipComponent = bin2hex($packedIp);
        }

        return hash_hmac(
            'sha256',
            "framecraft-v9-auth-rate-limit:v1\0" . $action . "\0" . $ipComponent . "\0" . $identity,
            $this->secret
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
