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

$now = 1700000000;
$service = new AuthMembership(
    $pdo,
    str_repeat('s', 32),
    static function () use (&$now): int {
        return $now;
    },
    3600
);

$registered = $service->register('Creator@Example.com', 'Strong-Passphrase-42');
check($registered['user']['email'] === 'creator@example.com', 'Email must be normalized.');
check($registered['membership']['tier'] === 'free', 'Registration must assign the free tier.');
check($registered['membership']['paid'] === false, 'Paid entitlement must remain disabled.');
check($registered['membership']['entitlements'] === [], 'No paid entitlements may be issued.');
expectCode('EMAIL_UNAVAILABLE', static fn () => $service->register('creator@example.com', 'Another-Passphrase-42'));
expectCode('INVALID_INPUT', static fn () => $service->register('not-an-email', 'Strong-Passphrase-42'));
expectCode('INVALID_INPUT', static fn () => $service->register('short@example.com', 'short'));

$login = $service->login('CREATOR@example.com', 'Strong-Passphrase-42');
$token = $login['sessionToken'];
$csrf = $login['csrfToken'];
check(preg_match('/\A[a-f0-9]{64}\z/D', $token) === 1, 'Session token must be opaque random hex.');
check(preg_match('/\A[a-f0-9]{64}\z/D', $csrf) === 1, 'CSRF token must be bounded.');
check(!array_key_exists('password_hash', $login['user']), 'Password hash must never leave the server.');
check($login['membership']['tier'] === 'free' && $login['membership']['paid'] === false, 'Login must return free-only membership.');

$authenticated = $service->authenticate($token);
check($authenticated['user']['email'] === 'creator@example.com', 'Session must resolve the registered user.');
check($authenticated['membership']['tier'] === 'free', 'Authenticated membership must remain free.');
check($service->verifyCsrf($token, $csrf), 'Valid CSRF token must be accepted.');
check(!$service->verifyCsrf($token, str_repeat('0', 64)), 'Invalid CSRF token must be rejected.');
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate(str_repeat('z', 64)));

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
foreach (['FC_SESSION_SECRET', 'FC_DB_PASSWORD', 'FC_DB_DSN', 'AuthMembership'] as $forbidden) {
    check(!str_contains($publicDistribution, $forbidden), 'Server-only value leaked into dist: ' . $forbidden);
}

$serverProtection = file_get_contents($root . '/server/v9/.htaccess');
check(is_string($serverProtection) && str_contains($serverProtection, 'Require all denied'), 'Server-only directory must deny direct HTTP access.');

echo "V9 auth/membership tests passed.\n";
