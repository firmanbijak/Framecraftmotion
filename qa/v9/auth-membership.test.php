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
$service = new AuthMembership(
    $pdo,
    str_repeat('s', 32),
    static function () use (&$now): int {
        return $now;
    },
    3600,
    '203.0.113.10'
);

$assignDefaultQuota = static function (PDO $transaction, int $userId): void {
    check($transaction->inTransaction(), 'Quota assignment must share the account-creation transaction.');
    V9QuotaService::ensureDefaultAssignment($transaction, $userId);
};

$registered = $service->register(
    'Creator@Example.com',
    'Strong-Passphrase-42',
    $assignDefaultQuota
);
check($registered['user']['email'] === 'creator@example.com', 'Email must be normalized.');
check($registered['membership']['tier'] === 'free', 'Registration must assign the free tier.');
check($registered['membership']['paid'] === false, 'Paid entitlement must remain disabled.');
check($registered['membership']['entitlements'] === [], 'No paid entitlements may be issued.');
$userId = (int) $registered['user']['id'];
check(
    $pdo->query('SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = ' . $userId)->fetchColumn() === 'regular',
    'Registration must create the default regular quota assignment in the same transaction.'
);
check(
    $pdo->query("SELECT role FROM fc_v9_users WHERE email = 'creator@example.com'")->fetchColumn() === 'user',
    'Registration must assign the user role server-side.'
);

expectCode(
    'EMAIL_UNAVAILABLE',
    static fn () => $service->register('creator@example.com', 'Another-Passphrase-42', $assignDefaultQuota)
);
expectCode('INVALID_INPUT', static fn () => $service->register('not-an-email', 'Strong-Passphrase-42', $assignDefaultQuota));
expectCode('INVALID_INPUT', static fn () => $service->register('short@example.com', 'short', $assignDefaultQuota));

$pdo->exec(
    "CREATE TRIGGER reject_quota_assignment
     BEFORE INSERT ON fc_v9_quota_assignments
     BEGIN
         SELECT RAISE(ABORT, 'QUOTA_ASSIGNMENT_FAILED');
     END"
);
$callbackFailed = false;
try {
    $service->register(
        'rollback@example.com',
        'Strong-Passphrase-43',
        $assignDefaultQuota
    );
} catch (PDOException $error) {
    $callbackFailed = str_contains($error->getMessage(), 'QUOTA_ASSIGNMENT_FAILED');
} finally {
    $pdo->exec('DROP TRIGGER reject_quota_assignment');
}
check($callbackFailed, 'Real default quota helper failure must abort registration.');
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_users WHERE email = 'rollback@example.com'")->fetchColumn() === 0,
    'Failed quota assignment must roll back the new account.'
);

$login = $service->login('CREATOR@example.com', 'Strong-Passphrase-42');
$token = $login['sessionToken'];
$csrf = $login['csrfToken'];
$userId = (int) $registered['user']['id'];
check(preg_match('/\A[a-f0-9]{64}\z/D', $token) === 1, 'Session token must be opaque random hex.');
check(preg_match('/\A[a-f0-9]{64}\z/D', $csrf) === 1, 'CSRF token must be bounded.');
check(!array_key_exists('password_hash', $login['user']), 'Password hash must never leave the server.');
check(!array_key_exists('role', $login['user']), 'Internal role must not be exposed in the public user response.');
check($login['membership']['tier'] === 'free' && $login['membership']['paid'] === false, 'Login must return free-only membership.');
check($login['principal']['user_id'] === $userId, 'Login must expose an integer server-side user_id principal.');
check($login['principal']['role'] === 'user', 'New accounts must receive the default user role only.');

$authenticated = $service->authenticate($token);
check($authenticated['user']['email'] === 'creator@example.com', 'Session must resolve the registered user.');
check($authenticated['membership']['tier'] === 'free', 'Authenticated membership must remain free.');
check($authenticated['principal']['user_id'] === $userId, 'Authenticated principal must contain the account ID as an integer.');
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
$pdo->exec("UPDATE fc_v9_users SET membership_tier = 'free' WHERE email = 'creator@example.com'");
$service->login('creator@example.com', 'Strong-Passphrase-42');

expectCode('BACKEND_DISABLED', static fn () => new AuthMembership($pdo, 'too-short'));



// Login: five failed attempts are permitted; the next request is blocked for the
// remainder of the 15-minute window. A valid login clears the failure bucket.
for ($attempt = 1; $attempt <= 5; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login('creator@example.com', 'Wrong-Passphrase-42')
    );
}
try {
    $service->login('creator@example.com', 'Wrong-Passphrase-42');
    throw new RuntimeException('Sixth failed login attempt must be rate limited.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED', 'Sixth login attempt must return generic RATE_LIMITED.');
    check($error->httpStatus === 429, 'Login rate limit must use HTTP 429.');
    check($error->retryAfterSeconds === 900, 'Login Retry-After must match the remaining 15-minute window.');
    check(!str_contains($error->getMessage(), 'creator@example.com'), 'Rate-limit response must not disclose the email.');
}

$now += 900;
expectCode(
    'INVALID_CREDENTIALS',
    static fn () => $service->login('creator@example.com', 'Wrong-Passphrase-42')
);

for ($attempt = 1; $attempt <= 3; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login('creator@example.com', 'Wrong-Passphrase-43')
    );
}
$resetLogin = $service->login('creator@example.com', 'Strong-Passphrase-42');
check(is_string($resetLogin['sessionToken']), 'Successful login must remain possible below the threshold.');
for ($attempt = 1; $attempt <= 5; $attempt++) {
    expectCode(
        'INVALID_CREDENTIALS',
        static fn () => $service->login('creator@example.com', 'Wrong-Passphrase-44')
    );
}
try {
    $service->login('creator@example.com', 'Wrong-Passphrase-44');
    throw new RuntimeException('Login bucket must refill after a successful-login reset.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED', 'Login failure counter must be reset by successful login.');
}

$registerEmail = 'limited-register@example.com';
$service->register($registerEmail, 'Strong-Passphrase-45', $assignDefaultQuota);
for ($attempt = 2; $attempt <= 5; $attempt++) {
    expectCode(
        'EMAIL_UNAVAILABLE',
        static fn () => $service->register($registerEmail, 'Another-Passphrase-45', $assignDefaultQuota)
    );
}
try {
    $service->register($registerEmail, 'Another-Passphrase-45', $assignDefaultQuota);
    throw new RuntimeException('Sixth registration attempt must be rate limited.');
} catch (AuthException $error) {
    check($error->errorCode === 'RATE_LIMITED', 'Sixth registration attempt must return generic RATE_LIMITED.');
    check($error->httpStatus === 429, 'Registration rate limit must use HTTP 429.');
    check($error->retryAfterSeconds === 3600, 'Registration Retry-After must match the remaining one-hour window.');
    check(!str_contains($error->getMessage(), $registerEmail), 'Registration rate-limit response must not disclose the email.');
}
$now += 3600;
expectCode(
    'EMAIL_UNAVAILABLE',
    static fn () => $service->register($registerEmail, 'Another-Passphrase-45', $assignDefaultQuota)
);

$rateRows = $pdo->query('SELECT action_key, bucket_hash, attempts, window_started_at, updated_at FROM fc_v9_auth_rate_limits')
    ->fetchAll(PDO::FETCH_ASSOC);
check(count($rateRows) > 0, 'Rate-limit attempts must be persisted.');
foreach ($rateRows as $rateRow) {
    check(
        preg_match('/\\A[a-f0-9]{64}\\z/D', (string) $rateRow['bucket_hash']) === 1,
        'Only a SHA-256 HMAC bucket key may be stored.'
    );
    check(
        !str_contains(serialize($rateRow), 'creator@example.com') &&
        !str_contains(serialize($rateRow), 'limited-register@example.com') &&
        !str_contains(serialize($rateRow), '203.0.113.10'),
        'Raw email and client IP must never be stored in rate-limit rows.'
    );
}
$rateColumns = $pdo->query('PRAGMA table_info(fc_v9_auth_rate_limits)')
    ->fetchAll(PDO::FETCH_COLUMN, 1);
check(
    $rateColumns === ['action_key', 'bucket_hash', 'attempts', 'window_started_at', 'updated_at'],
    'Rate-limit storage schema must contain hashes and counters only.'
);

$brokenRateDb = new PDO('sqlite::memory:');
$brokenRateService = new AuthMembership($brokenRateDb, str_repeat('s', 32), clientIp: '203.0.113.11');
expectCode(
    'BACKEND_UNAVAILABLE',
    static fn () => $brokenRateService->login('missing@example.com', 'Wrong-Passphrase-46')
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
check(is_string($api) && is_string($authSource) && is_string($schema), 'Auth API, service, and schema sources must be readable.');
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
check(str_contains($api, 'V9QuotaService::ensureDefaultAssignment'), 'Registration must invoke #101 default assignment helper.');
$routeAssignmentPosition = strpos($api, '$route = substr($path, strlen(\'/api/v9\'));');
$quotaGuardPosition = strpos($api, 'if (!is_file($quotaServicePath) || !is_file($quotaPolicyPath))');
$quotaRequirePosition = strpos($api, 'require_once $quotaServicePath;');
$quotaCallbackPosition = strpos($api, 'V9QuotaService::ensureDefaultAssignment');
check(
    is_int($routeAssignmentPosition) && is_int($quotaGuardPosition) &&
    is_int($quotaRequirePosition) && is_int($quotaCallbackPosition) &&
    $gatePosition < $routeAssignmentPosition && $routeAssignmentPosition < $quotaGuardPosition &&
    $quotaGuardPosition < $quotaRequirePosition && $quotaRequirePosition < $databasePosition &&
    $databasePosition < $quotaCallbackPosition,
    'Quota dependency must fail closed before PDO, then run only inside registration.'
);
$callbackDefinitionPosition = strpos($authSource, 'callable $afterAccountCreated');
$callbackCallPosition = strpos($authSource, '$afterAccountCreated($this->db, $userId);');
$commitPosition = strpos($authSource, '$this->db->commit();');
check(
    is_int($callbackDefinitionPosition) && is_int($callbackCallPosition) && is_int($commitPosition) &&
    $callbackDefinitionPosition < $callbackCallPosition && $callbackCallPosition < $commitPosition,
    'Account-created callback must run inside the transaction before commit.'
);
check(!str_contains($authSource, 'QuotaService') && !str_contains($authSource, 'quota_assignments'), 'Auth service must remain separate from quota ownership.');
check(str_contains($schema, "role ENUM('user', 'admin') NOT NULL DEFAULT 'user'"), 'User schema must default to user and support trusted admin role.');
check(str_contains($schema, 'CREATE TABLE IF NOT EXISTS fc_v9_auth_rate_limits'), 'Fresh schema must include the auth rate-limit table.');
check(str_contains($authSource, 'return hash_hmac(') && str_contains($authSource, "'sha256'"), 'Rate-limit buckets must be HMAC keyed server-side.');
check(str_contains($api, "'REMOTE_ADDR'") && !str_contains($api, 'HTTP_X_FORWARDED_FOR'), 'API must use REMOTE_ADDR only and ignore forwarded client IP headers.');
check(str_contains($api, "header('Retry-After: '"), 'API must emit Retry-After for 429 rate-limit responses.');
check(str_contains($authSource, "'RATE_LIMITED'"), 'Rate-limit responses must use a generic code.');


$persistenceApi = file_get_contents($root . '/api/v9/persistence.php');
check(is_string($persistenceApi), 'Persistence API source must be readable for the HTTPS activation guard.');

$httpsGuard = 'in_array(strtolower((string) $_SERVER[\'HTTPS\']), [\'on\', \'1\'], true)';
check(
    str_contains($api, $httpsGuard) && str_contains($api, 'HTTPS_REQUIRED'),
    'Auth API must fail closed unless the server explicitly reports HTTPS on/1.'
);
check(
    str_contains($persistenceApi, $httpsGuard) && str_contains($persistenceApi, 'HTTPS_REQUIRED'),
    'Persistence API must fail closed unless the server explicitly reports HTTPS on/1.'
);

$httpsOriginGuard = "strtolower((string) (\$originParts['scheme'] ?? '')) !== 'https'";
check(
    str_contains($api, $httpsOriginGuard) && str_contains($persistenceApi, $httpsOriginGuard),
    'Both auth and persistence APIs must reject a configured application origin that is not HTTPS.'
);

$exactOriginGuard = 'hash_equals($appOrigin, $origin)';
check(
    str_contains($api, $exactOriginGuard) && str_contains($persistenceApi, $exactOriginGuard),
    'Both APIs must compare a supplied request Origin exactly with the server-only FC_APP_ORIGIN value.'
);

echo "V9 auth/membership tests passed.\n";
