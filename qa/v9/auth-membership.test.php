<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../backend/v9/QuotaService.php';

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;

function check(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function expectCode(string $expectedCode, callable $operation): void
{
    try {
        $operation();
    } catch (AuthException $error) {
        check($error->errorCode === $expectedCode, 'Expected ' . $expectedCode . ', received ' . $error->errorCode);
        return;
    }

    throw new RuntimeException('Expected AuthException ' . $expectedCode . '.');
}

$pdo = new PDO('sqlite::memory:');
$pdo->exec(
    "CREATE TABLE fc_v9_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        membership_tier TEXT NOT NULL DEFAULT 'free',
        account_status TEXT NOT NULL DEFAULT 'active',
        role TEXT NOT NULL DEFAULT 'user',
        created_at INTEGER NOT NULL
    )"
);
$pdo->exec(
    'CREATE TABLE fc_v9_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_email_verifications (
        user_id INTEGER PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL,
        sent_at INTEGER NOT NULL
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_auth_rate_limits (
        action_key TEXT NOT NULL,
        bucket_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL,
        window_started_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        PRIMARY KEY (action_key, bucket_hash)
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_quota_assignments (
        user_id INTEGER PRIMARY KEY,
        plan_key TEXT NOT NULL
    )'
);

$now = 1700000000;
$sent = [];
$fakeSender = static function (string $recipient, string $token) use (&$sent): bool {
    $sent[] = ['recipient' => $recipient, 'token' => $token];
    return true;
};
$service = new AuthMembership(
    $pdo,
    str_repeat('s', 32),
    static function () use (&$now): int {
        return $now;
    },
    3600,
    $fakeSender,
    '203.0.113.10'
);

$assignDefaultQuota = static function (PDO $transaction, int $userId): void {
    check($transaction->inTransaction(), 'Quota assignment must share the verification transaction.');
    V9QuotaService::ensureDefaultAssignment($transaction, $userId);
};

$registered = $service->register('Creator@Example.com', 'Strong-Passphrase-42');
check($registered === ['status' => 'verification_pending'], 'Registration must return only a generic pending status.');
$userId = (int) $pdo->query("SELECT id FROM fc_v9_users WHERE email = 'creator@example.com'")->fetchColumn();
check($userId > 0, 'Pending account must be created.');
check(
    $pdo->query("SELECT account_status FROM fc_v9_users WHERE id = {$userId}")->fetchColumn() === 'pending_verification',
    'New registration must remain pending until verification.'
);
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_quota_assignments WHERE user_id = {$userId}")->fetchColumn() === 0,
    'Pending account must not receive a quota assignment.'
);
check(
    (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === 0,
    'Registration must not create a session.'
);
expectCode(
    'INVALID_CREDENTIALS',
    static fn () => $service->login('creator@example.com', 'Strong-Passphrase-42')
);
check(count($sent) === 1 && $sent[0]['recipient'] === 'creator@example.com', 'Fake sender must receive the normalized recipient.');
$firstToken = $sent[0]['token'];
check(preg_match('/\A[a-f0-9]{64}\z/D', $firstToken) === 1, 'Verification token must contain 32 random bytes encoded as hex.');
$storedTokenHash = (string) $pdo->query(
    "SELECT token_hash FROM fc_v9_email_verifications WHERE user_id = {$userId}"
)->fetchColumn();
check(hash('sha256', $firstToken) === $storedTokenHash, 'Only the SHA-256 token hash must be stored.');
check($storedTokenHash !== $firstToken, 'Raw verification token must never be persisted.');

expectCode(
    'VERIFICATION_INVALID',
    static fn () => $service->verifyEmail(str_repeat('0', 64), $assignDefaultQuota)
);
$service->verifyEmail($firstToken, $assignDefaultQuota);
check(
    $pdo->query("SELECT account_status FROM fc_v9_users WHERE id = {$userId}")->fetchColumn() === 'active',
    'Valid token must activate the account.'
);
check(
    $pdo->query("SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = {$userId}")->fetchColumn() === 'regular',
    'Quota assignment must be created only after successful verification.'
);
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_email_verifications WHERE user_id = {$userId}")->fetchColumn() === 0,
    'Successful verification must consume the token.'
);
expectCode(
    'VERIFICATION_INVALID',
    static fn () => $service->verifyEmail($firstToken, $assignDefaultQuota)
);

$login = $service->login('CREATOR@example.com', 'Strong-Passphrase-42');
$token = $login['sessionToken'];
$csrf = $login['csrfToken'];
check(preg_match('/\A[a-f0-9]{64}\z/D', $token) === 1, 'Session token must be opaque random hex.');
check(preg_match('/\A[a-f0-9]{64}\z/D', $csrf) === 1, 'CSRF token must be bounded.');
check(!array_key_exists('password_hash', $login['user']), 'Password hash must never leave the server.');
check(!array_key_exists('role', $login['user']), 'Internal role must not be exposed in the public user response.');
check($login['membership']['tier'] === 'free' && $login['membership']['paid'] === false, 'Login must return free-only membership.');
check($login['principal']['user_id'] === $userId, 'Login must expose an integer server-side user_id principal.');
check($login['principal']['role'] === 'user', 'New accounts must receive the user role only.');

$authenticated = $service->authenticate($token);
check($authenticated['user']['email'] === 'creator@example.com', 'Session must resolve the registered user.');
check($authenticated['membership']['tier'] === 'free', 'Authenticated membership must remain free.');
check($authenticated['principal']['user_id'] === $userId, 'Authenticated principal must contain the account ID.');
check($authenticated['principal']['role'] === 'user', 'Authenticated principal must use the database role.');
check($service->verifyCsrf($token, $csrf), 'Valid CSRF token must be accepted.');
check(!$service->verifyCsrf($token, str_repeat('0', 64)), 'Invalid CSRF token must be rejected.');
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate(str_repeat('z', 64)));

$pdo->exec("UPDATE fc_v9_users SET role = 'admin' WHERE email = 'creator@example.com'");
$adminPrincipal = $service->authenticate($token)['principal'];
check($adminPrincipal['role'] === 'admin', 'Admin role must be derived from trusted server-side database state.');
check($adminPrincipal['user_id'] === $userId, 'Admin principal must retain the integer user ID.');
$pdo->exec("UPDATE fc_v9_users SET role = 'owner' WHERE email = 'creator@example.com'");
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate($token));
$pdo->exec("UPDATE fc_v9_users SET role = 'user' WHERE email = 'creator@example.com'");

$service->logout($token);
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate($token));
$secondLogin = $service->login('creator@example.com', 'Strong-Passphrase-42');
$now += 3601;
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate($secondLogin['sessionToken']));

$pdo->exec("UPDATE fc_v9_users SET membership_tier = 'creator' WHERE email = 'creator@example.com'");
expectCode('INVALID_CREDENTIALS', static fn () => $service->login('creator@example.com', 'Strong-Passphrase-42'));
expectCode('BACKEND_DISABLED', static fn () => new AuthMembership($pdo, 'too-short'));

// Duplicate registration is indistinguishable from an accepted verification request.
$sentBeforeDuplicate = count($sent);
check(
    $service->register('creator@example.com', 'Another-Passphrase-42') === ['status' => 'verification_pending'],
    'Duplicate registration must return the same generic pending status.'
);
check(count($sent) === $sentBeforeDuplicate, 'Duplicate registration must not send another token.');

// Resend rotates the token after a five-minute cooldown; the old token is invalid.
$resendEmail = 'resend@example.com';
$service->register($resendEmail, 'Strong-Passphrase-43');
$oldResendToken = $sent[count($sent) - 1]['token'];
$sentBeforeCooldown = count($sent);
$cooldownResponse = $service->resendVerification($resendEmail);
check($cooldownResponse === ['status' => 'accepted'], 'Resend must return a generic accepted result.');
check(count($sent) === $sentBeforeCooldown, 'Resend inside the five-minute cooldown must not send a new token.');
$now += 300;
$service->resendVerification($resendEmail);
$newResendToken = $sent[count($sent) - 1]['token'];
check($newResendToken !== $oldResendToken, 'Resend must issue a new token.');
expectCode(
    'VERIFICATION_INVALID',
    static fn () => $service->verifyEmail($oldResendToken, $assignDefaultQuota)
);
$service->verifyEmail($newResendToken, $assignDefaultQuota);

// Unknown, active, and cooling-down addresses share the same resend response.
$pendingEmail = 'pending@example.com';
$service->register($pendingEmail, 'Strong-Passphrase-44');
$unknownResend = $service->resendVerification('unknown@example.com');
$activeResend = $service->resendVerification('creator@example.com');
$cooldownResend = $service->resendVerification($pendingEmail);
check(
    $unknownResend === $activeResend && $activeResend === $cooldownResend,
    'Resend must not reveal whether an email exists or is pending.'
);

// Expired tokens are rejected with the same generic verification error.
$expiredEmail = 'expired@example.com';
$service->register($expiredEmail, 'Strong-Passphrase-45');
$expiredToken = $sent[count($sent) - 1]['token'];
$now += 86401;
try {
    $service->verifyEmail($expiredToken, $assignDefaultQuota);
    throw new RuntimeException('Expired verification token must be rejected.');
} catch (AuthException $error) {
    check(
        $error->errorCode === 'VERIFICATION_INVALID' &&
        $error->httpStatus === 400 &&
        $error->getMessage() === 'Verification token is invalid or expired.',
        'Expired, invalid, and replayed tokens must use the same generic response.'
    );
}
check(
    $pdo->query("SELECT account_status FROM fc_v9_users WHERE email = 'expired@example.com'")->fetchColumn() === 'pending_verification',
    'Expired token must not activate its account.'
);

// Legacy active accounts are explicitly treated as already verified.
$legacyHash = password_hash('Legacy-Passphrase-46', PASSWORD_DEFAULT);
$legacyInsert = $pdo->prepare(
    "INSERT INTO fc_v9_users (email, password_hash, membership_tier, account_status, role, created_at)
     VALUES (:email, :password_hash, 'free', 'active', 'user', :created_at)"
);
$legacyInsert->execute([
    'email' => 'legacy@example.com',
    'password_hash' => $legacyHash,
    'created_at' => $now,
]);
$legacyLogin = $service->login('legacy@example.com', 'Legacy-Passphrase-46');
check(is_string($legacyLogin['sessionToken']), 'Legacy active accounts must remain able to log in without a verification token.');

// Sender failure must roll back a new pending account and token.
$failedSenderService = new AuthMembership(
    $pdo,
    str_repeat('f', 32),
    static function () use (&$now): int { return $now; },
    3600,
    static fn (string $recipient, string $token): bool => false,
    '203.0.113.10'
);
expectCode(
    'EMAIL_DELIVERY_UNAVAILABLE',
    static fn () => $failedSenderService->register('mail-failed@example.com', 'Strong-Passphrase-47')
);
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_users WHERE email = 'mail-failed@example.com'")->fetchColumn() === 0,
    'Failed email delivery must roll back the new account.'
);

// Verification callback failure must roll back both activation and token consumption.
$rollbackEmail = 'verify-rollback@example.com';
$service->register($rollbackEmail, 'Strong-Passphrase-48');
$rollbackToken = $sent[count($sent) - 1]['token'];
expectCode(
    'BACKEND_UNAVAILABLE',
    static fn () => $service->verifyEmail(
        $rollbackToken,
        static function (PDO $transaction, int $userId): void {
            throw new RuntimeException('INJECTED_QUOTA_ASSIGNMENT_FAILURE');
        }
    )
);
check(
    $pdo->query("SELECT account_status FROM fc_v9_users WHERE email = 'verify-rollback@example.com'")->fetchColumn() === 'pending_verification',
    'Quota callback failure must leave the account pending.'
);
check(
    (int) $pdo->query(
        "SELECT COUNT(*) FROM fc_v9_email_verifications WHERE token_hash = '" . hash('sha256', $rollbackToken) . "'"
    )->fetchColumn() === 1,
    'Quota callback failure must roll back token consumption.'
);

// No raw verification token is present in persisted rows.
$verificationRows = $pdo->query(
    'SELECT user_id, token_hash, expires_at, sent_at FROM fc_v9_email_verifications'
)->fetchAll(PDO::FETCH_ASSOC);
foreach ($verificationRows as $row) {
    check(
        preg_match('/\A[a-f0-9]{64}\z/D', (string) $row['token_hash']) === 1,
        'Verification storage must contain only a SHA-256 token hash.'
    );
    foreach ($sent as $sentToken) {
        check(
            !str_contains(serialize($row), $sentToken['token']),
            'Raw verification token must never be stored.'
        );
    }
}
check(
    (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_email_verifications WHERE length(token_hash) <> 64')->fetchColumn() === 0,
    'All persisted verification hashes must be fixed-length SHA-256 hex.'
);


/*
 * Combined #118 + #120 regression: registration stays pending under rate limit,
 * pending login failures count, verification enables login, and successful login
 * clears the same IP+email failure bucket.
 */
$rateRegisterEmail = 'rate-register@example.com';
$sentBeforeRateRegister = count($sent);
check(
    $service->register($rateRegisterEmail, 'Strong-Passphrase-49') === ['status' => 'verification_pending'],
    'First rate-limited registration request must create a generic pending account.'
);
for ($attempt = 2; $attempt <= 5; $attempt++) {
    check(
        $service->register($rateRegisterEmail, 'Another-Passphrase-49') === ['status' => 'verification_pending'],
        'Duplicate registration attempts below the threshold must remain generic pending responses.'
    );
}
try {
    $service->register($rateRegisterEmail, 'Another-Passphrase-49');
    throw new RuntimeException('Sixth registration attempt must be rate limited.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED', 'Sixth registration attempt must return generic RATE_LIMITED.');
    check($error->httpStatus === 429, 'Registration limit must return HTTP 429.');
    check($error->retryAfterSeconds === 3600, 'Registration Retry-After must match the one-hour window.');
    check(!str_contains($error->getMessage(), $rateRegisterEmail), 'Registration limiter must not disclose the email.');
}
$rateRegisterUser = $pdo->prepare('SELECT id, account_status FROM fc_v9_users WHERE email = :email');
$rateRegisterUser->execute(['email' => $rateRegisterEmail]);
$rateRegisterRow = $rateRegisterUser->fetch(PDO::FETCH_ASSOC);
check(is_array($rateRegisterRow) && $rateRegisterRow['account_status'] === 'pending_verification', 'Rate-limited registration must leave the account pending.');
$rateRegisterId = (int) $rateRegisterRow['id'];
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_sessions WHERE user_id = {$rateRegisterId}")->fetchColumn() === 0, 'Rate-limited pending registration must not create a session.');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_quota_assignments WHERE user_id = {$rateRegisterId}")->fetchColumn() === 0, 'Rate-limited pending registration must not grant quota.');
check(count($sent) === $sentBeforeRateRegister + 1, 'Duplicate registration attempts must not send additional verification tokens.');
$now += 3600;
check(
    $service->register($rateRegisterEmail, 'Another-Passphrase-49') === ['status' => 'verification_pending'],
    'Registration bucket must allow a new attempt after the 60-minute window expires.'
);

$rateLoginEmail = 'rate-login@example.com';
$service->register($rateLoginEmail, 'Strong-Passphrase-50');
$rateLoginToken = $sent[count($sent) - 1]['token'];
for ($attempt = 1; $attempt <= 4; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login($rateLoginEmail, 'Strong-Passphrase-50')
    );
}
$rateBucketHash = static function (string $action, string $email): string {
    return hash_hmac(
        'sha256',
        "framecraft-v9-auth-rate-limit:v1\0" . $action . "\0" .
            bin2hex(inet_pton('203.0.113.10')) . "\0" . strtolower($email),
        str_repeat('s', 32)
    );
};
$loginBucket = $rateBucketHash('login', $rateLoginEmail);
$loginAttempts = $pdo->prepare('SELECT attempts FROM fc_v9_auth_rate_limits WHERE action_key = :action AND bucket_hash = :bucket');
$loginAttempts->execute(['action' => 'login', 'bucket' => $loginBucket]);
check((int) $loginAttempts->fetchColumn() === 4, 'Failed pending-account login attempts must be counted.');
$service->verifyEmail($rateLoginToken, $assignDefaultQuota);
$verifiedRateLogin = $service->login($rateLoginEmail, 'Strong-Passphrase-50');
check(is_string($verifiedRateLogin['sessionToken']), 'Verified account must be able to log in.');
$loginAttempts->execute(['action' => 'login', 'bucket' => $loginBucket]);
check($loginAttempts->fetchColumn() === false, 'Successful login after verification must clear the failure bucket.');
for ($attempt = 1; $attempt <= 5; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login($rateLoginEmail, 'Wrong-Passphrase-50')
    );
}
try {
    $service->login($rateLoginEmail, 'Wrong-Passphrase-50');
    throw new RuntimeException('Sixth failed login after reset must be rate limited.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED', 'Login limit must return generic RATE_LIMITED.');
    check($error->httpStatus === 429, 'Login limit must return HTTP 429.');
    check($error->retryAfterSeconds === 900, 'Login Retry-After must match the 15-minute window.');
    check(!str_contains($error->getMessage(), $rateLoginEmail), 'Login limiter must not disclose the email.');
}

$rateExpiryEmail = 'rate-login-expiry@example.com';
$service->register($rateExpiryEmail, 'Strong-Passphrase-51');
for ($attempt = 1; $attempt <= 5; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login($rateExpiryEmail, 'Wrong-Passphrase-51')
    );
}
try {
    $service->login($rateExpiryEmail, 'Wrong-Passphrase-51');
    throw new RuntimeException('Sixth failed login before expiry must be rate limited.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED' && $error->httpStatus === 429, 'Login bucket must block the sixth attempt before expiry.');
}
$now += 900;
expectCode(
    'INVALID_CREDENTIALS',
    static fn () => $service->login($rateExpiryEmail, 'Wrong-Passphrase-51')
);

$rateRows = $pdo->query('SELECT action_key, bucket_hash, attempts, window_started_at, updated_at FROM fc_v9_auth_rate_limits')->fetchAll(PDO::FETCH_ASSOC);
foreach ($rateRows as $rateRow) {
    check(preg_match('/\\A[a-f0-9]{64}\\z/D', (string) $rateRow['bucket_hash']) === 1, 'Rate-limit storage must contain only HMAC bucket hashes.');
    check(
        !str_contains(serialize($rateRow), 'rate-register@example.com') &&
        !str_contains(serialize($rateRow), 'rate-login@example.com') &&
        !str_contains(serialize($rateRow), 'rate-login-expiry@example.com') &&
        !str_contains(serialize($rateRow), '203.0.113.10'),
        'Rate-limit rows must not persist raw email addresses or client IPs.'
    );
}
$rateColumns = $pdo->query('PRAGMA table_info(fc_v9_auth_rate_limits)')->fetchAll(PDO::FETCH_COLUMN, 1);
check(
    $rateColumns === ['action_key', 'bucket_hash', 'attempts', 'window_started_at', 'updated_at'],
    'Rate-limit schema must store only action, HMAC bucket, attempts and timestamps.'
);
$brokenRateDb = new PDO('sqlite::memory:');
$brokenRateService = new AuthMembership(
    $brokenRateDb,
    str_repeat('b', 32),
    clientIp: '203.0.113.11'
);
expectCode(
    'BACKEND_UNAVAILABLE',
    static fn () => $brokenRateService->login('missing@example.com', 'Wrong-Passphrase-52')
);
$apiRateSource = file_get_contents(dirname(__DIR__, 2) . '/api/v9/index.php');
check(is_string($apiRateSource) && str_contains($apiRateSource, "'REMOTE_ADDR'") && !str_contains($apiRateSource, 'HTTP_X_FORWARDED_FOR'), 'Auth API must use REMOTE_ADDR only and ignore forwarded headers.');
check(is_string($apiRateSource) && str_contains($apiRateSource, "header('Retry-After: '"), 'Auth API must send Retry-After for HTTP 429.');
$schemaRateSource = file_get_contents(dirname(__DIR__, 2) . '/server/v9/schema.sql');
$authRateSource = file_get_contents(dirname(__DIR__, 2) . '/server/v9/AuthMembership.php');
check(is_string($schemaRateSource) && str_contains($schemaRateSource, 'CREATE TABLE IF NOT EXISTS fc_v9_auth_rate_limits'), 'Fresh schema must include the rate-limit table.');
check(is_string($authRateSource) && str_contains($authRateSource, 'private function recordRateLimitAttempt'), 'Auth service must enforce rate limits.');
check(is_string($authRateSource) && str_contains($authRateSource, 'clearRateLimitAttempts'), 'Successful login must reset the rate-limit bucket.');
$persistenceApiSource = file_get_contents(dirname(__DIR__, 2) . '/api/v9/persistence.php');
check(is_string($persistenceApiSource), 'Persistence API source must be readable for the HTTPS activation guard.');
$httpsGuard = "in_array(strtolower((string) \$_SERVER['HTTPS']), ['on', '1'], true)";
check(
    str_contains($apiRateSource, $httpsGuard) && str_contains($persistenceApiSource, $httpsGuard) &&
    str_contains($apiRateSource, 'HTTPS_REQUIRED') && str_contains($persistenceApiSource, 'HTTPS_REQUIRED'),
    'Auth and persistence APIs must fail closed unless HTTPS is explicitly on/1.'
);
$httpsOriginGuard = "strtolower((string) (\$originParts['scheme'] ?? '')) !== 'https'";
check(
    str_contains($apiRateSource, $httpsOriginGuard) && str_contains($persistenceApiSource, $httpsOriginGuard),
    'Auth and persistence APIs must reject non-HTTPS configured application origins.'
);
$exactOriginGuard = 'hash_equals($appOrigin, $origin)';
check(
    str_contains($apiRateSource, $exactOriginGuard) && str_contains($persistenceApiSource, $exactOriginGuard),
    'Auth and persistence APIs must compare request Origin exactly.'
);

$root = dirname(__DIR__, 2);
$publicDistribution = file_get_contents($root . '/dist/index.html');
check(is_string($publicDistribution), 'Main distribution must be readable for the browser-secret guard.');
foreach (['FC_V9_DB_PASSWORD', 'FC_SESSION_SECRET', 'FRAMECRAFT_V9_PROVIDER_API_KEY', 'AuthMembership', '__Host-fc_session'] as $forbidden) {
    check(!str_contains($publicDistribution, $forbidden), 'Server-only value leaked into dist: ' . $forbidden);
}

$api = file_get_contents($root . '/api/v9/index.php');
$authSource = file_get_contents($root . '/server/v9/AuthMembership.php');
$schema = file_get_contents($root . '/server/v9/schema.sql');
$migration = file_get_contents($root . '/server/v9/email-verification-migration.sql');
$docs = file_get_contents($root . '/docs/v9-auth-membership.md');
check(
    is_string($api) && is_string($authSource) && is_string($schema) &&
    is_string($migration) && is_string($docs),
    'Auth API, service, schema, migration, and docs must be readable.'
);
$gatePosition = strpos($api, 'FRAMECRAFT_V9_BACKEND_ENABLED');
$secretPosition = strpos($api, "getenv('FC_SESSION_SECRET')");
$databasePosition = strpos($api, 'V9Database::connect()');
$authLoadPosition = strpos($api, "require_once __DIR__ . '/../../server/v9/AuthMembership.php'");
check(
    is_int($gatePosition) && is_int($authLoadPosition) && is_int($secretPosition) && is_int($databasePosition) &&
    $gatePosition < $authLoadPosition && $authLoadPosition < $secretPosition && $gatePosition < $databasePosition,
    'Shared backend gate must precede auth service loading, environment, and database work.'
);
check(str_contains($api, 'require_once $securityConfig'), 'Auth API must load the shared security shell.');
check(str_contains($api, 'V9Database::connect()'), 'Auth API must use the shared V9 database factory.');
check(!str_contains($api, "getenv('FC_DB_DSN')"), 'Legacy private DB configuration must be removed.');
check(str_contains($api, '__Host-fc_session'), 'Auth API must use the canonical opaque session cookie.');
check(
    str_contains($api, "'path' => '/'") &&
    str_contains($api, "'secure' => true") &&
    str_contains($api, "'httponly' => true") &&
    str_contains($api, "'samesite' => 'Strict'"),
    'Opaque session cookie must be Secure, HttpOnly, SameSite Strict, and Path /.'
);
check(!str_contains($api, "'domain' =>"), 'Host-prefixed cookie must not set a Domain attribute.');
check(!str_contains($api, "'sessionToken' =>"), 'Raw session token must never be returned in JSON.');
check(!str_contains($api, 'new PDO'), 'Auth API must not create a parallel PDO connection.');
check(!str_contains($api, 'session_start(') && !str_contains($api, '$_SESSION'), 'Auth API must not create or depend on native PHP sessions.');
check(str_contains($api, "'/resend-verification'") && str_contains($api, "'/verify-email'"), 'API must expose resend and verify routes.');
check(str_contains($api, "getenv('FC_EMAIL_FROM')") && str_contains($api, 'mail('), 'Production sender must use server-only sender configuration and native mail only.');
check(str_contains($api, 'str_contains($emailFrom, "\\r")') && str_contains($api, 'str_contains($emailFrom, "\\n")'), 'Email sender header must reject CR/LF injection.');
check(str_contains($api, '$appOrigin . \'/api/v9/verify-email\''), 'Verification endpoint must derive from the configured HTTPS app origin.');
check(str_contains($api, 'V9QuotaService::ensureDefaultAssignment'), 'Quota helper must run on verification, not registration.');
$verifyRoutePosition = strrpos($api, "if (\$route === '/verify-email')");
$registerRoutePosition = strpos($api, "if (\$route === '/register')");
$quotaCallbackPosition = strrpos($api, 'V9QuotaService::ensureDefaultAssignment');
check(
    is_int($verifyRoutePosition) && is_int($registerRoutePosition) &&
    $verifyRoutePosition < $quotaCallbackPosition &&
    !str_contains(substr($api, $registerRoutePosition, $verifyRoutePosition - $registerRoutePosition), 'V9QuotaService::ensureDefaultAssignment'),
    'Default quota assignment must be deferred until the verification endpoint.'
);
check(str_contains($authSource, "'pending_verification'"), 'New registrations must be pending.');
check(str_contains($authSource, 'random_bytes(32)'), 'Verification token must use at least 32 cryptographically random bytes.');
check(str_contains($authSource, "hash('sha256', \$token)"), 'Only SHA-256 verification-token hashes may be persisted.');
check(str_contains($authSource, '$now + 86400'), 'Verification token expiry must be 24 hours.');
check(str_contains($authSource, '$now - 300'), 'Resend cooldown must be five minutes.');
check(str_contains($authSource, 'FOR UPDATE'), 'MySQL verification and resend paths must lock rows.');
check(str_contains($schema, "ENUM('pending_verification', 'active', 'disabled')"), 'Fresh schema must allow pending verification and preserve active legacy status.');
check(str_contains($schema, 'CREATE TABLE IF NOT EXISTS fc_v9_email_verifications'), 'Fresh schema must include the verification-token table.');
check(str_contains($migration, "DEFAULT 'active'"), 'Migration must preserve existing active accounts as legacy-verified.');
check(str_contains($migration, 'CREATE TABLE IF NOT EXISTS fc_v9_email_verifications'), 'Manual migration must create the verification-token table.');
check(str_contains($docs, 'legacy accounts') || str_contains($docs, 'Legacy active accounts'), 'Docs must explicitly describe legacy account behavior.');

echo "V9 auth/email verification tests passed.\n";
