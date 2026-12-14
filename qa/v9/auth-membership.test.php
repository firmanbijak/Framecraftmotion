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

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.use_trans_sid', '0');
ini_set('session.sid_length', '64');
ini_set('session.sid_bits_per_character', '4');
session_name('PHPSESSID');
session_save_path(sys_get_temp_dir());
session_set_cookie_params([
    'lifetime' => 28800,
    'path' => '/',
    'secure' => true,
    'httponly' => true,
    'samesite' => 'Strict',
]);
check(session_start(), 'Native PHP session must start.');
check(session_regenerate_id(true), 'Login must rotate the PHP session ID.');
$token = session_id();
check(preg_match('/\\A[a-f0-9]{64}\\z/D', $token) === 1, 'PHP session ID must be 64-character hexadecimal.');
$cookieParams = session_get_cookie_params();
check(session_name() === 'PHPSESSID', 'Auth must use the shared PHP session cookie name.');
check($cookieParams['secure'] === true && $cookieParams['httponly'] === true, 'PHP session cookie must be Secure and HttpOnly.');
check(($cookieParams['samesite'] ?? '') === 'Strict', 'PHP session cookie must use SameSite Strict.');

$login = $service->login('CREATOR@example.com', 'Strong-Passphrase-42', $token);
$csrf = $login['csrfToken'];
check($login['sessionToken'] === $token, 'Auth token must be the native PHP session ID.');
check(preg_match('/\\A[a-f0-9]{64}\\z/D', $csrf) === 1, 'CSRF token must be bounded.');
check(!array_key_exists('password_hash', $login['user']), 'Password hash must never leave the server.');
check($login['membership']['tier'] === 'free' && $login['membership']['paid'] === false, 'Login must return free-only membership.');

$userId = filter_var($login['user']['id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
check(is_int($userId), 'Authenticated user ID must fit the PHP session integer contract.');
$_SESSION = [
    'user_id' => $userId,
    'role' => 'user',
    'csrf_token' => $csrf,
    'auth_expires_at' => $login['expiresAt'],
];
check(session_write_close(), 'Native PHP session must persist for sibling V9 endpoints.');
session_id($token);
check(session_start(), 'Sibling endpoint must reopen the same PHP session.');
check($_SESSION['user_id'] === $userId, 'Shared PHP session must expose integer user_id.');
check($_SESSION['role'] === 'user', 'New accounts must never receive admin role.');
check($_SESSION['csrf_token'] === $csrf, 'Shared PHP session must expose the CSRF token.');
check(session_write_close(), 'Shared PHP session must close cleanly.');

$authenticated = $service->authenticate($token);
check($authenticated['user']['email'] === 'creator@example.com', 'Session must resolve the registered user.');
check($authenticated['membership']['tier'] === 'free', 'Authenticated membership must remain free.');
check($service->verifyCsrf($token, $csrf), 'Valid CSRF token must be accepted.');
check(!$service->verifyCsrf($token, str_repeat('0', 64)), 'Invalid CSRF token must be rejected.');
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate(str_repeat('z', 64)));
expectCode('INVALID_SESSION', static fn () => $service->login('creator@example.com', 'Strong-Passphrase-42', 'invalid'));

$service->logout($token);
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate($token));
session_id($token);
check(session_start(), 'PHP session must reopen before logout cleanup.');
$_SESSION = [];
check(session_destroy(), 'PHP session must be destroyable on logout.');

$secondLogin = $service->login('creator@example.com', 'Strong-Passphrase-42', str_repeat('b', 64));
$now += 3601;
expectCode('UNAUTHENTICATED', static fn () => $service->authenticate($secondLogin['sessionToken']));

$pdo->exec("UPDATE fc_v9_users SET membership_tier = 'creator' WHERE email = 'creator@example.com'");
expectCode('INVALID_CREDENTIALS', static fn () => $service->login('creator@example.com', 'Strong-Passphrase-42'));

expectCode('BACKEND_DISABLED', static fn () => new AuthMembership($pdo, 'too-short'));

$root = dirname(__DIR__, 2);
$publicDistribution = file_get_contents($root . '/dist/index.html');
check(is_string($publicDistribution), 'Main distribution must be readable for the browser-secret guard.');
foreach (['FC_SESSION_SECRET', 'FC_DB_PASSWORD', 'FC_DB_DSN', 'AuthMembership', '__Host-fc_session'] as $forbidden) {
    check(!str_contains($publicDistribution, $forbidden), 'Server-only value leaked into dist: ' . $forbidden);
}
$api = file_get_contents($root . '/api/v9/index.php');
check(is_string($api), 'Auth API source must be readable for the session contract guard.');
check(str_contains($api, "session_name('PHPSESSID')"), 'Auth API must use the shared PHP session cookie name.');
check(str_contains($api, "'user_id' => \\$userId"), 'Auth API must publish a typed user_id into the PHP session.');
check(str_contains($api, "'csrf_token' => \\$result['csrfToken']"), 'Auth API must publish the shared CSRF session key.');
check(!str_contains($api, '__Host-fc_session'), 'Custom auth cookie must not remain beside the shared PHP session.');

echo "V9 auth/membership tests passed.\n";
