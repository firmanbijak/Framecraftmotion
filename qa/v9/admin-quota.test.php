<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server/v9/quota-service.php';

$passed = 0;
$failed = 0;

function check(bool $condition, string $message): void
{
    global $passed, $failed;
    if ($condition) {
        $passed++;
        echo "PASS " . $message . PHP_EOL;
    } else {
        $failed++;
        fwrite(STDERR, "FAIL " . $message . PHP_EOL);
    }
}

function expectError(string $expectedCode, callable $operation, string $message): void
{
    try {
        $operation();
        check(false, $message . ' (expected ' . $expectedCode . ')');
    } catch (FcV9QuotaError $error) {
        check($error->errorCode === $expectedCode, $message . ' (' . $error->errorCode . ')');
    }
}

function makeDatabase(): PDO
{
    $db = new PDO('sqlite::memory:');
    $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $db->exec('PRAGMA foreign_keys = ON');
    $db->exec("CREATE TABLE fc_v9_memberships (
        user_id TEXT PRIMARY KEY,
        plan TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'active',
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )");
    $db->exec("CREATE TABLE fc_v9_slots (
        user_id TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        asset_type TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (user_id, asset_id),
        FOREIGN KEY (user_id) REFERENCES fc_v9_memberships(user_id) ON DELETE RESTRICT
    )");
    return $db;
}

$db = makeDatabase();
$quota = new FcV9QuotaService($db);

check(FcV9QuotaService::limits() === ['Reguler' => 5, 'Creator' => 15, 'Pro' => 30], 'fixed plan limits are exact');
expectError('PLAN_INVALID', static function (): void {
    FcV9QuotaService::limitForPlan('Enterprise');
}, 'unknown plans are rejected');
expectError('MEMBERSHIP_NOT_FOUND', static function () use ($quota): void {
    $quota->reserve('unassigned-user', 'asset-1', 'style');
}, 'users without membership cannot reserve');

$quota->assignPlan('regular-user', 'Reguler');
$regularTypes = ['style', 'character', 'style', 'character', 'style'];
foreach ($regularTypes as $index => $type) {
    $quota->reserve('regular-user', 'regular-' . ($index + 1), $type);
}
$regularSummary = $quota->summary('regular-user');
check($regularSummary['used'] === 5 && $regularSummary['limit'] === 5 && $regularSummary['remaining'] === 0, 'Reguler accepts exactly five combined style/character slots');
expectError('QUOTA_FULL', static function () use ($quota): void {
    $quota->reserve('regular-user', 'regular-6', 'style');
}, 'Reguler sixth slot is denied');
$duplicate = $quota->reserve('regular-user', 'regular-1', 'style');
check($duplicate['result'] === 'already_reserved' && $duplicate['used'] === 5, 'duplicate reservation is idempotent');
expectError('ASSET_TYPE_CONFLICT', static function () use ($quota): void {
    $quota->reserve('regular-user', 'regular-1', 'character');
}, 'same asset ID cannot change type');
$released = $quota->release('regular-user', 'regular-1');
check($released['result'] === 'released' && $released['used'] === 4, 'release frees exactly one slot');
$quota->reserve('regular-user', 'regular-6', 'style');
check($quota->summary('regular-user')['used'] === 5, 'released slot can be reserved again');

$quota->assignPlan('creator-user', 'Creator');
for ($index = 1; $index <= 15; $index++) {
    $quota->reserve('creator-user', 'creator-' . $index, 'style');
}
check($quota->summary('creator-user')['used'] === 15, 'Creator accepts exactly fifteen slots');
expectError('QUOTA_FULL', static function () use ($quota): void {
    $quota->reserve('creator-user', 'creator-16', 'character');
}, 'Creator sixteenth slot is denied');

$quota->assignPlan('pro-user', 'Pro');
for ($index = 1; $index <= 30; $index++) {
    $quota->reserve('pro-user', 'pro-' . $index, 'character');
}
check($quota->summary('pro-user')['used'] === 30, 'Pro accepts exactly thirty slots');
expectError('QUOTA_FULL', static function () use ($quota): void {
    $quota->reserve('pro-user', 'pro-31', 'style');
}, 'Pro thirty-first slot is denied');

$quota->assignPlan('downgrade-user', 'Creator');
for ($index = 1; $index <= 7; $index++) {
    $quota->reserve('downgrade-user', 'downgrade-' . $index, 'style');
}
$downgraded = $quota->assignPlan('downgrade-user', 'Reguler');
check($downgraded['used'] === 7 && $downgraded['over_limit'] === true && $downgraded['remaining'] === 0, 'downgrade preserves assets and reports over-limit state');
expectError('QUOTA_FULL', static function () use ($quota): void {
    $quota->reserve('downgrade-user', 'downgrade-8', 'style');
}, 'over-limit account cannot create more slots');

$db->exec("UPDATE fc_v9_memberships SET status = 'inactive' WHERE user_id = 'regular-user'");
expectError('MEMBERSHIP_INACTIVE', static function () use ($quota): void {
    $quota->reserve('regular-user', 'inactive-new', 'style');
}, 'inactive membership cannot reserve');
$inactiveRelease = $quota->release('regular-user', 'regular-2');
check($inactiveRelease['result'] === 'released', 'inactive membership may release an existing slot');

expectError('ASSET_TYPE_INVALID', static function () use ($quota): void {
    $quota->reserve('pro-user', 'bad-type', 'unknown');
}, 'unknown asset types are rejected');
expectError('ASSET_ID_INVALID', static function () use ($quota): void {
    $quota->reserve('pro-user', '../bad-id', 'style');
}, 'unsafe asset identifiers are rejected');
expectError('USER_ID_INVALID', static function () use ($quota): void {
    $quota->summary('../bad-user');
}, 'unsafe user identifiers are rejected');

echo 'V9 quota tests: ' . $passed . ' passed, ' . $failed . ' failed.' . PHP_EOL;
exit($failed === 0 ? 0 : 1);
