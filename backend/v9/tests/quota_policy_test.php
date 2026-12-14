<?php
declare(strict_types=1);

require_once __DIR__ . '/../QuotaPolicy.php';
require_once __DIR__ . '/../QuotaService.php';

define('FRAMECRAFT_V9_BACKEND_ENABLED', false);
require_once __DIR__ . '/../admin-quota.php';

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

v9_check(
    defined('FRAMECRAFT_V9_BACKEND_ENABLED') && FRAMECRAFT_V9_BACKEND_ENABLED === false,
    'shared server backend flag defaults OFF'
);
v9_check(!v9_backend_is_enabled(), 'quota endpoint remains disabled unless the shared server flag is exactly true');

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

v9_check(V9QuotaService::requireAdmin(['user_id' => 42, 'role' => 'admin']) === 42,
    'trusted auth principal admin is admitted');
foreach ([
    ['user_id' => 42, 'role' => 'user'],
    ['user_id' => '42', 'role' => 'admin'],
    ['role' => 'admin'],
    [],
] as $principal) {
    try {
        V9QuotaService::requireAdmin($principal);
        v9_check(false, 'non-admin or incomplete principal is rejected');
    } catch (DomainException $error) {
        v9_check($error->getMessage() === 'ADMIN_REQUIRED', 'non-admin or incomplete principal fails closed');
    }
}

$quotaDb = new PDO('sqlite::memory:');
$quotaDb->exec('PRAGMA foreign_keys = ON');
$quotaDb->exec('CREATE TABLE fc_v9_users (id INTEGER PRIMARY KEY)');
$quotaDb->exec('INSERT INTO fc_v9_users (id) VALUES (42)');
$quotaDb->exec(
    'CREATE TABLE fc_v9_quota_assignments (
        user_id INTEGER PRIMARY KEY REFERENCES fc_v9_users (id),
        plan_key TEXT NOT NULL
    )'
);
$quotaDb->beginTransaction();
V9QuotaService::ensureDefaultAssignment($quotaDb, 42);
$quotaDb->commit();
$quotaLookup = $quotaDb->prepare('SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = :user_id');
$quotaLookup->execute(['user_id' => 42]);
v9_check($quotaLookup->fetchColumn() === 'regular', 'new Free account receives the default regular quota');

try {
    V9QuotaService::ensureDefaultAssignment($quotaDb, 42);
    v9_check(false, 'default quota assignment requires the caller transaction');
} catch (LogicException $error) {
    v9_check($error->getMessage() === 'QUOTA_ASSIGNMENT_TRANSACTION_REQUIRED',
        'default quota assignment refuses to run outside the account transaction');
}

$quotaDb->exec("UPDATE fc_v9_quota_assignments SET plan_key = 'pro' WHERE user_id = 42");
$quotaDb->beginTransaction();
V9QuotaService::ensureDefaultAssignment($quotaDb, 42);
$quotaDb->commit();
$quotaLookup->execute(['user_id' => 42]);
v9_check($quotaLookup->fetchColumn() === 'pro', 'existing admin-assigned quota tier is never overwritten');

v9_expect_invalid(
    static fn () => V9QuotaService::ensureDefaultAssignment($quotaDb, 0),
    'default quota assignment rejects invalid user IDs'
);

try {
    $quotaDb->beginTransaction();
    V9QuotaService::ensureDefaultAssignment($quotaDb, 99);
    $quotaDb->commit();
    v9_check(false, 'quota assignment cannot be created for a missing account');
} catch (PDOException $error) {
    if ($quotaDb->inTransaction()) {
        $quotaDb->rollBack();
    }
    v9_check(true, 'account foreign key rejects orphan quota assignments');
}

try {
    V9QuotaService::reserveCustomAssetSlot($quotaDb, 42, 'character', 'slot-without-transaction');
    v9_check(false, 'slot reservation must require the caller asset transaction');
} catch (LogicException $error) {
    v9_check($error->getMessage() === 'QUOTA_RESERVATION_TRANSACTION_REQUIRED',
        'slot reservation refuses to create or commit a separate transaction');
}

$serviceSource = file_get_contents(__DIR__ . '/../QuotaService.php');
$endpointSource = file_get_contents(__DIR__ . '/../admin-quota.php');
$schemaSource = file_get_contents(__DIR__ . '/../schema.sql');
$repositoryRoot = dirname(__DIR__, 3);
$workflowSource = file_get_contents($repositoryRoot . '/.github/workflows/v9-admin-quota-qa.yml');
$docsSource = file_get_contents($repositoryRoot . '/docs/quota/v9-admin-quota.md');
$legacyFlag = 'FC_V9_BACKEND_' . 'ENABLED';

v9_check(
    is_string($endpointSource) &&
    strpos($endpointSource, 'FRAMECRAFT_V9_BACKEND_ENABLED') !== false &&
    strpos($endpointSource, 'server/v9/provider-config.php') !== false,
    'admin endpoint uses the shared server-side backend flag'
);
v9_check(
    is_string($workflowSource) &&
    strpos($workflowSource, 'FRAMECRAFT_V9_BACKEND_ENABLED') !== false &&
    strpos($workflowSource, 'server/v9/provider-config.php') !== false,
    'QA workflow checks the shared server-side backend flag'
);
v9_check(
    is_string($docsSource) &&
    strpos($docsSource, 'FRAMECRAFT_V9_BACKEND_ENABLED') !== false,
    'quota documentation uses the shared server-side backend flag'
);
v9_check(
    is_string($docsSource) &&
    strpos($docsSource, 'The merged #106 registration route invokes') !== false &&
    strpos($docsSource, 'same PDO transaction') !== false,
    'quota documentation records the merged #106 default-assignment callback and shared transaction'
);
v9_check(
    is_string($docsSource) &&
    strpos($docsSource, 'reserveCustomAssetSlot()') !== false &&
    strpos($docsSource, 'same PDO transaction') !== false &&
    strpos($docsSource, 'Character updates do not reserve a second slot') !== false,
    'quota documentation records persistence reservation and update ownership'
);
foreach ([$endpointSource, $workflowSource, $docsSource] as $source) {
    v9_check(is_string($source) && strpos($source, $legacyFlag) === false,
        'legacy backend activation flag is absent from endpoint, workflow, and documentation');
}

v9_check(is_string($serviceSource) && strpos($serviceSource, 'FOR UPDATE') !== false,
    'quota writes lock the quota assignment row');
v9_check(strpos($serviceSource, 'beginTransaction') !== false &&
    strpos($serviceSource, 'rollBack') !== false, 'quota writes use rollback-safe transactions');
v9_check(strpos($serviceSource, 'INSERT INTO fc_v9_asset_slots') !== false,
    'slot reservation is performed server-side');
v9_check(strpos($serviceSource, 'QUOTA_RESERVATION_TRANSACTION_REQUIRED') !== false,
    'slot reservation requires the caller transaction');
v9_check(strpos($serviceSource, 'ON DUPLICATE KEY UPDATE plan_key') !== false &&
    strpos($serviceSource, 'fc_v9_users WHERE id') !== false,
    'admin assignment creates or updates a tier only for an existing account');
v9_check(strpos($schemaSource, 'REFERENCES fc_v9_users (id)') !== false,
    'quota assignment rows cannot outlive or orphan their account');
v9_check(is_string($endpointSource) &&
    strpos($endpointSource, '__Host-fc_session') !== false &&
    strpos($endpointSource, "['principal']") !== false &&
    strpos($endpointSource, '->authenticate(') !== false,
    'quota endpoint consumes the opaque server-authenticated principal from #106');
v9_check(strpos($endpointSource, 'session_start') === false &&
    strpos($endpointSource, 'PHPSESSID') === false &&
    strpos($endpointSource, '$_SESSION') === false &&
    strpos($endpointSource, 'setcookie(') === false &&
    strpos($endpointSource, 'AuthMembership::login') === false &&
    strpos($endpointSource, 'AuthMembership::register') === false &&
    strpos($endpointSource, 'AuthMembership::logout') === false,
    'quota endpoint does not create or own auth sessions or cookies');
v9_check(strpos($endpointSource, 'new AuthMembership(') !== false &&
    strpos($endpointSource, '->authenticate(') !== false &&
    strpos($endpointSource, 'verifyCsrf') !== false &&
    strpos($endpointSource, 'FC_SESSION_SECRET') !== false,
    'quota endpoint validates the server-issued auth token and CSRF through #106');
v9_check(strpos($endpointSource, 'V9Database::connect()') !== false &&
    strpos($endpointSource, 'new PDO(') === false &&
    strpos($endpointSource, 'FC_V9_DB_DSN') === false,
    'quota endpoint delegates V9 DB configuration and PDO creation to #108');
v9_check(strpos($endpointSource, 'FC_APP_ORIGIN') !== false &&
    strpos($endpointSource, 'HTTP_ORIGIN') !== false &&
    strpos($endpointSource, 'ORIGIN_REJECTED') !== false,
    'admin mutation requires the exact configured same-origin');
v9_check(strpos($endpointSource, 'HTTPS_REQUIRED') !== false &&
    strpos($endpointSource, 'V9QuotaService::requireAdmin($principal)') !== false &&
    strpos($serviceSource, "['role']") !== false,
    'admin endpoint requires HTTPS and a trusted database-derived admin principal');
v9_check(strpos($serviceSource, 'ensureDefaultAssignment') !== false &&
    strpos($serviceSource, 'QUOTA_ASSIGNMENT_TRANSACTION_REQUIRED') !== false,
    'default regular quota assignment is idempotent and requires the caller transaction');
v9_check(strpos($endpointSource, 'Access-Control-Allow-Origin') === false,
    'admin endpoint does not enable cross-origin access');
v9_check(is_string($schemaSource) && strpos($schemaSource, 'ENGINE=InnoDB') !== false &&
    strpos($schemaSource, 'FOREIGN KEY') !== false &&
    strpos($schemaSource, 'fc_v9_quota_assignments') !== false,
    'quota schema uses InnoDB and quota-assignment ownership');
v9_check(strpos($serviceSource, 'requireAuthenticatedUser') === false,
    'quota service does not implement user authentication');
v9_check(strpos($schemaSource, 'fc_v9_memberships') === false,
    'quota schema does not own membership storage');
v9_check(!is_file(__DIR__ . '/../membership-status.php'),
    'this PR does not expose a membership-status endpoint');

echo 'V9 quota/admin checks: ' . $checks . " PASS\n";
