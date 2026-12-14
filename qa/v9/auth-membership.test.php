<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server/v9/AuthMembership.php';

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
    "CREATE TABLE fc_v9_quota_assignments (
        user_id INTEGER PRIMARY KEY,
        plan_key TEXT NOT NULL DEFAULT 'regular'
    )"
);

$now = 1700000000;
$service = new AuthMembership(
    $pdo,
    str_repeat('s', 32),
    static function () use (&$now): int {
        return $now;
    },
    3600
);

$assignmentRanInTransaction = false;
$ensureDefaultAssignment = static function (PDO $db, int $userId) use (&$assignmentRanInTransaction): void {
    $assignmentRanInTransaction = $db->inTransaction();
    $statement = $db->prepare(
        "INSERT INTO fc_v9_quota_assignments (user_id, plan_key)
         VALUES (:user_id, 'regular')"
    );
    $statement->execute(['user_id' => $userId]);
};

$registered = $service->register('Creator@Example.com', 'Strong-Passphrase-42', $ensureDefaultAssignment);
check($registered['user']['email'] === 'creator@example.com', 'Email must be normalized.');
check($registered['membership']['tier'] === 'free', 'Registration must assign the free tier.');
check($registered['membership']['paid'] === false, 'Paid entitlement must remain disabled.');
check($registered['membership']['entitlements'] === [], 'No paid entitlements may be issued.');
check($assignmentRanInTransaction, 'Default regular quota assignment must share the account transaction.');
check(
    $pdo->query("SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = " . (int) $registered['user']['id'])->fetchColumn() === 'regular',
    'Registration must create the default regular quota assignment.'
);
check(
    $pdo->query("SELECT role FROM fc_v9_users WHERE email = 'creator@example.com'")->fetchColumn() === 'user',
    'Registration must assign the user role server-side.'
);

$rollbackObserved = false;
try {
    $service->register(
        'rollback@example.com',
        'Strong-Passphrase-42',
        static function (PDO $db, int $userId): void {
            throw new RuntimeException('default quota assignment unavailable');
        }
    );
} catch (RuntimeException $error) {
    $rollbackObserved = $error->getMessage() === 'default quota assignment unavailable';
}
check($rollbackObserved, 'Registration must fail if default quota assignment fails.');
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_users WHERE email = 'rollback@example.com'")->fetchColumn() === 0,
    'Failed default quota assignment must roll back account creation.'
);

$falseAssignmentObserved = false;
try {
    $service->register(
        'false-assignment@example.com',
        'Strong-Passphrase-42',
        static fn (PDO $db, int $userId): bool => false
    );
} catch (RuntimeException $error) {
    $falseAssignmentObserved = $error->getMessage() === 'Default quota assignment failed.';
}
check($falseAssignmentObserved, 'A false quota-assignment result must fail closed.');
check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_users WHERE email = 'false-assignment@example.com'")->fetchColumn() === 0,
    'A false quota-assignment result must roll back account creation.'
);

expectCode(
    'EMAIL_UNAVAILABLE',
    static fn () => $service->register('creator@example.com', 'Another-Passphrase-42', $ensureDefaultAssignment)
);
expectCode('INVALID_INPUT', static fn () => $service->register('not-an-email', 'Strong-Passphrase-42', $ensureDefaultAssignment));
expectCode('INVALID_INPUT', static fn () => $service->register('short@example.com', 'short', $ensureDefaultAssignment));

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

expectCode('BACKEND_DISABLED', static fn () => new AuthMembership($pdo, 'too-short'));

$root = dirname(__DIR__, 2);
$publicDistribution = file_get_contents($root . '/dist/index.html');
check(is_string($publicDistribution), 'Main distribution must be readable for the browser-secret guard.');
foreach (['FC_V9_DB_PASSWORD', 'FC_SESSION_SECRET', 'FRAMECRAFT_V9_PROVIDER_API_KEY', 'AuthMembership', '__Host-fc_session'] as $forbidden) {
    check(!str_contains($publicDistribution, $forbidden), 'Server-only value leaked into dist: ' . $forbidden);
}

$api = file_get_contents($root . '/api/v9/index.php');
$schema = file_get_contents($root . '/server/v9/schema.sql');
check(is_string($api) && is_string($schema), 'Auth API and schema sources must be readable.');
$gatePosition = strpos($api, 'FRAMECRAFT_V9_BACKEND_ENABLED');
$secretPosition = strpos($api, "getenv('FC_SESSION_SECRET')");
$databasePosition = strpos($api, 'V9Database::connect()');
check(
    is_int($gatePosition) && is_int($secretPosition) && is_int($databasePosition) &&
    $gatePosition < $secretPosition && $gatePosition < $databasePosition,
    'Shared backend gate must precede environment and database work.'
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
check(str_contains($api, 'V9QuotaService::ensureDefaultAssignment'), 'Registration must call the quota owner default-assignment contract.');
check(str_contains($schema, "role ENUM('user', 'admin') NOT NULL DEFAULT 'user'"), 'User schema must default to user and support trusted admin role.');

echo "V9 auth/membership tests passed.\n";
