<?php
declare(strict_types=1);

require_once __DIR__ . '/../QuotaPolicy.php';
require_once __DIR__ . '/../QuotaService.php';
require_once __DIR__ . '/../admin-quota.php';
require_once __DIR__ . '/../membership-status.php';

$checks = 0;

function v9_check(bool $condition, string $message): void
{
    global $checks;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
    $checks++;
}

function v9_expect_invalid(callable $callback, string $message): void
{
    try {
        $callback();
    } catch (InvalidArgumentException $error) {
        v9_check(true, $message);
        return;
    }
    v9_check(false, $message);
}

putenv('FC_V9_BACKEND_ENABLED');
v9_check(!v9_backend_is_enabled(), 'backend defaults OFF when its server activation flag is missing');
putenv('FC_V9_BACKEND_ENABLED=0');
v9_check(!v9_backend_is_enabled(), 'backend remains OFF unless activation flag is exactly 1');
putenv('FC_V9_BACKEND_ENABLED=1');
v9_check(v9_backend_is_enabled(), 'backend activation requires the explicit server-side flag');
putenv('FC_V9_BACKEND_ENABLED');

$previousBackendFlag = getenv('FC_V9_BACKEND_ENABLED');
putenv('FC_V9_BACKEND_ENABLED');
v9_check(!v9_membership_backend_is_enabled(), 'membership status endpoint defaults OFF');
putenv('FC_V9_BACKEND_ENABLED=0');
v9_check(!v9_membership_backend_is_enabled(), 'membership status endpoint rejects a non-1 activation flag');
putenv('FC_V9_BACKEND_ENABLED=1');
v9_check(v9_membership_backend_is_enabled(), 'membership status endpoint requires explicit server-side activation');
if ($previousBackendFlag === false) {
    putenv('FC_V9_BACKEND_ENABLED');
} else {
    putenv('FC_V9_BACKEND_ENABLED=' . $previousBackendFlag);
}

$expected = [
    'regular' => ['Reguler', 5],
    'creator' => ['Creator', 15],
    'pro' => ['Pro', 30],
];

$plans = V9QuotaPolicy::plans();
foreach ($expected as $key => $definition) {
    v9_check(isset($plans[$key]), $key . ' plan exists');
    v9_check($plans[$key]['label'] === $definition[0], $key . ' label is correct');
    v9_check($plans[$key]['limit_per_category'] === $definition[1], $key . ' quota is correct');
    v9_check(V9QuotaPolicy::limitFor($key) === $definition[1], $key . ' lookup is correct');
}

$regular = V9QuotaPolicy::snapshot('regular', 8, 2);
v9_check($regular['limits'] === ['character' => 5, 'style' => 5], 'Reguler has separate 5/5 limits');
v9_check($regular['remaining'] === ['character' => 0, 'style' => 3], 'over-limit usage clamps remaining to zero');
v9_check($regular['can_create'] === ['character' => false, 'style' => true], 'each category is enforced independently');

$creator = V9QuotaPolicy::snapshot('creator', 10, 15);
v9_check($creator['remaining'] === ['character' => 5, 'style' => 0], 'Creator reports 15/15 independently');

$pro = V9QuotaPolicy::snapshot('pro', 29, 30);
v9_check($pro['remaining'] === ['character' => 1, 'style' => 0], 'Pro reports 30/30 independently');

v9_check(V9QuotaPolicy::canCreate('creator', 'character', 14), 'Creator permits the final available character slot');
v9_check(!V9QuotaPolicy::canCreate('creator', 'character', 15), 'Creator blocks at the character limit');
v9_check(!V9QuotaPolicy::canCreate('unknown', 'character', 0), 'unknown plan fails closed');
v9_check(!V9QuotaPolicy::canCreate('pro', 'unknown-category', 0), 'unknown category fails closed');
v9_check(!V9QuotaPolicy::canCreate('pro', 'style', -1), 'negative usage fails closed');

v9_expect_invalid(function () {
    V9QuotaPolicy::limitFor('enterprise');
}, 'unknown plan lookup is rejected');
v9_expect_invalid(function () {
    V9QuotaPolicy::snapshot('regular', -1, 0);
}, 'negative usage snapshot is rejected');

v9_check(V9QuotaService::requireAuthenticatedUser(['user_id' => 42]) === 42,
    'authenticated user identity is accepted from a trusted server session');
foreach ([
    ['user_id' => '42'],
    ['user_id' => 0],
    ['user_id' => -1],
    ['role' => 'admin'],
    [],
] as $session) {
    try {
        V9QuotaService::requireAuthenticatedUser($session);
        v9_check(false, 'missing or invalid authenticated session identity is rejected');
    } catch (DomainException $error) {
        v9_check($error->getMessage() === 'AUTH_REQUIRED', 'invalid user session fails closed');
    }
}

v9_check(V9QuotaService::requireAdmin(['user_id' => 42, 'role' => 'admin']) === 42,
    'trusted server session admin is admitted');
foreach ([
    ['user_id' => 42, 'role' => 'user'],
    ['user_id' => '42', 'role' => 'admin'],
    ['role' => 'admin'],
    [],
] as $session) {
    try {
        V9QuotaService::requireAdmin($session);
        v9_check(false, 'non-admin or incomplete session is rejected');
    } catch (DomainException $error) {
        v9_check($error->getMessage() === 'ADMIN_REQUIRED', 'non-admin or incomplete session fails closed');
    }
}

$serviceSource = file_get_contents(__DIR__ . '/../QuotaService.php');
$endpointSource = file_get_contents(__DIR__ . '/../admin-quota.php');
$membershipEndpointSource = file_get_contents(__DIR__ . '/../membership-status.php');
$schemaSource = file_get_contents(__DIR__ . '/../schema.sql');

v9_check(is_string($serviceSource) && strpos($serviceSource, 'FOR UPDATE') !== false,
    'quota writes lock the membership row');
v9_check(strpos($serviceSource, 'beginTransaction') !== false &&
    strpos($serviceSource, 'rollBack') !== false, 'quota writes use rollback-safe transactions');
v9_check(strpos($serviceSource, 'INSERT INTO fc_v9_asset_slots') !== false,
    'slot reservation is performed server-side');
v9_check(is_string($endpointSource) && strpos($endpointSource, 'hash_equals') !== false,
    'admin mutation checks a session-bound CSRF token');
v9_check(strpos($endpointSource, 'HTTPS_REQUIRED') !== false &&
    strpos($endpointSource, 'V9QuotaService::requireAdmin($_SESSION)') !== false &&
    strpos($serviceSource, "['role']") !== false, 'admin endpoint requires HTTPS and admin session');
v9_check(strpos($endpointSource, 'FC_V9_DB_DSN') !== false &&
    strpos($endpointSource, 'FC_V9_DB_PASSWORD') !== false, 'database credentials are read from server environment');
v9_check(strpos($endpointSource, 'Access-Control-Allow-Origin') === false,
    'admin endpoint does not enable cross-origin access');
v9_check(is_string($membershipEndpointSource) &&
    strpos($membershipEndpointSource, 'HTTPS_REQUIRED') !== false &&
    strpos($membershipEndpointSource, "getenv('FC_V9_BACKEND_ENABLED') === '1'") !== false,
    'membership status requires HTTPS and explicit backend activation');
v9_check(strpos($membershipEndpointSource, "V9QuotaService::requireAuthenticatedUser($_SESSION)") !== false,
    'membership status trusts only the server-side authenticated session');
v9_check(strpos($membershipEndpointSource, "V9QuotaService::snapshotForUser") !== false,
    'membership status reads the authenticated user membership snapshot');
v9_check(strpos($membershipEndpointSource, 'REQUEST_METHOD') !== false &&
    strpos($membershipEndpointSource, "'GET'") !== false,
    'membership status is read-only GET');
v9_check(strpos($membershipEndpointSource, '$_GET') === false &&
    strpos($membershipEndpointSource, '$_POST') === false &&
    strpos($membershipEndpointSource, 'Access-Control-Allow-Origin') === false,
    'membership status accepts no client identity and enables no CORS');
v9_check(is_string($schemaSource) && strpos($schemaSource, 'ENGINE=InnoDB') !== false &&
    strpos($schemaSource, 'FOREIGN KEY') !== false, 'quota ledger schema uses InnoDB and membership ownership');

echo 'V9 quota/auth/membership checks: ' . $checks . " PASS\n";
