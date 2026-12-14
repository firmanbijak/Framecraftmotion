<?php
declare(strict_types=1);

use Framecraft\V9\Persistence\PersistenceStore;

$GLOBALS['assertions'] = 0;

require_once __DIR__ . '/../../../server/v9/persistence/PersistenceStore.php';

function check(bool $condition, string $message): void
{
    $GLOBALS['assertions']++;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function rejects(callable $callback, string $message): void
{
    try {
        $callback();
    } catch (\InvalidArgumentException $error) {
        $GLOBALS['assertions']++;
        return;
    }
    throw new RuntimeException('FAIL: expected rejection — ' . $message);
}

check(in_array('sqlite', PDO::getAvailableDrivers(), true), 'pdo_sqlite is required by the focused test');

$pdo = new \PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('PRAGMA foreign_keys = ON');
$pdo->exec('CREATE TABLE fc_v9_users (id INTEGER PRIMARY KEY)');
$pdo->exec('INSERT INTO fc_v9_users (id) VALUES (41), (42)');
$pdo->exec(
    'CREATE TABLE fc_v9_quota_assignments (
        user_id INTEGER PRIMARY KEY REFERENCES fc_v9_users (id),
        plan_key TEXT NOT NULL
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_asset_slots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES fc_v9_quota_assignments (user_id),
        category TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT \'active\',
        UNIQUE (user_id, category, asset_id)
    )'
);
$pdo->exec("INSERT INTO fc_v9_quota_assignments (user_id, plan_key) VALUES (41, 'regular'), (42, 'regular')");
$pdo->exec(
    'CREATE TABLE fc_v9_persistence_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL REFERENCES fc_v9_users (id),
        kind TEXT NOT NULL,
        record_id TEXT NOT NULL,
        status TEXT NOT NULL,
        raw_json TEXT NOT NULL,
        created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (user_id, kind, record_id)
    )'
);

$ownerA = new PersistenceStore($pdo, 41);
$ownerB = new PersistenceStore($pdo, 42);

$projectRaw = json_encode([
    'version' => 4,
    'scenes' => [['id' => 'scene-1', 'name' => 'Scene 01', 'duration' => 6, 'code' => '<script>inert text</script>']],
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$project = $ownerA->saveRecord('project', null, $projectRaw);
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41")->fetchColumn() === 0, 'project saves do not reserve custom-asset slots');
check($project['status'] === 'DRAFT', 'project must be stored as DRAFT');
check(preg_match('/\Arec_[a-f0-9]{32}\z/D', $project['id']) === 1, 'server generates opaque record id');
check($project['raw'] === $projectRaw, 'raw project JSON round-trips exactly');
check($ownerA->readRecord('project', $project['id'])['raw'] === $projectRaw, 'owner can read own project');
check($ownerB->readRecord('project', $project['id']) === null, 'other owner cannot read record');
check($ownerB->listRecords('project') === [], 'other owner cannot list record');

$updatedProjectRaw = json_encode([
    'version' => 4,
    'scenes' => [['id' => 'scene-1', 'name' => 'Scene 01', 'duration' => 6, 'code' => 'updated inert text']],
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$updatedProject = $ownerA->saveRecord('project', $project['id'], $updatedProjectRaw);
check($updatedProject['status'] === 'DRAFT', 'project status remains server-controlled');
check($updatedProject['raw'] === $updatedProjectRaw, 'owner can update own record');

$beforeInvalidUpdate = $ownerA->readRecord('project', $project['id'])['raw'];
rejects(
    static fn () => $ownerA->saveRecord('project', $project['id'], '{"version":5,"scenes":[{}]}'),
    'unsupported project version'
);
check(
    $ownerA->readRecord('project', $project['id'])['raw'] === $beforeInvalidUpdate,
    'invalid update must leave prior record unchanged'
);

$styleRaw = json_encode([
    'format' => 'framecraft.style',
    'schemaVersion' => 1,
    'id' => 'custom-blue',
    'name' => 'Blue draft',
    'sourceMode' => 'manual',
    'prompt' => 'draft prompt',
    'look' => (object) [],
    'finish' => (object) [],
    'colors' => [],
    'pace' => (object) [],
    'mascot' => (object) [],
    'background' => (object) [],
    'tags' => [],
    'demo' => [],
    'metadata' => (object) [],
    'completionMarker' => '=== AKHIR PERINTAH ===',
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
rejects(
    static fn () => $ownerA->saveRecord('style', null, $styleRaw),
    'style writes remain blocked while the production pattern registry is unavailable'
);
check($ownerA->listRecords('style') === [], 'unverified styles are not persisted');

$characterPayload = [
    'format' => 'framecraft.character',
    'schemaVersion' => 1,
    'id' => 'char_test_01',
    'assetVersion' => 1,
    'name' => 'Character draft',
    'sourceClass' => 'personal',
    'owner' => 'untrusted-client-claim',
    'namespace' => 'untrusted-client-namespace',
    'license' => ['id' => 'license-basic', 'version' => '1', 'reference' => 'license-reference'],
    'dna' => [
        'silhouette' => 'Round',
        'proportions' => ['headToBody' => 1, 'torsoToLegs' => 1, 'shoulderToHip' => 1, 'armToTorso' => 1],
        'anatomy' => ['hands' => 'Open hands', 'fingers' => 'Five fingers per hand', 'wrists' => 'Continuous narrow wrists'],
        'face' => ['eyes' => 'Large expressive eyes', 'eyebrows' => 'Soft curved brows', 'mouth' => 'Small expressive mouth', 'expressionNotes' => ''],
        'clothingAccessories' => ['Blue jacket'],
        'palette' => ['#FFFFFF'],
        'personality' => 'Friendly',
        'actingStyle' => 'Calm',
        'poses' => ['Neutral standing'],
        'expressions' => ['Calm', 'Happy'],
        'references' => [],
    ],
    'rig' => [
        'id' => 'rig-test-01',
        'version' => 1,
        'type' => '2d articulated',
        'contractVersion' => '2d-rig/1',
        'parameters' => (object) [],
    ],
    'dependencies' => [],
];
$characterRaw = json_encode($characterPayload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$character = $ownerA->saveRecord('character', null, $characterRaw);
check($character['status'] === 'REVIEW_REQUIRED', 'character draft must remain REVIEW_REQUIRED');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character' AND status = 'active'")->fetchColumn() === 1, 'new character reserves exactly one quota slot in the save transaction');
$ownerA->saveRecord('character', $character['id'], $characterRaw);
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character' AND status = 'active'")->fetchColumn() === 1, 'character updates do not reserve an additional slot');
check($character['raw'] === $characterRaw, 'valid character draft round-trips as inert JSON');

$pdo->exec("CREATE TRIGGER reject_character_insert BEFORE INSERT ON fc_v9_persistence_records WHEN NEW.kind = 'character' BEGIN SELECT RAISE(ABORT, 'forced persistence insert failure'); END");
$slotsBeforeFailedInsert = (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character' AND status = 'active'")->fetchColumn();
try {
    $ownerA->saveRecord('character', null, $characterRaw);
    check(false, 'persistence insert failure must abort the save');
} catch (\PDOException $error) {
    check(true, 'persistence insert failure is surfaced');
}
$pdo->exec('DROP TRIGGER reject_character_insert');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character' AND status = 'active'")->fetchColumn() === $slotsBeforeFailedInsert, 'failed character insert rolls back its quota reservation');

$beforeInvalidCharacterUpdate = $ownerA->readRecord('character', $character['id'])['raw'];
$withNoseField = $characterPayload;
$withNoseField['dna']['face']['nose'] = 'not allowed';
$withNoseRaw = json_encode($withNoseField, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
rejects(
    static fn () => $ownerA->saveRecord('character', $character['id'], $withNoseRaw),
    'NO NOSE face field is rejected'
);
check(
    $ownerA->readRecord('character', $character['id'])['raw'] === $beforeInvalidCharacterUpdate,
    'invalid character update leaves prior valid record unchanged'
);

for ($slot = 1; $slot <= 4; $slot++) {
    $seed = $pdo->prepare("INSERT INTO fc_v9_asset_slots (user_id, category, asset_id, status) VALUES (41, 'character', :asset_id, 'active')");
    $seed->execute(['asset_id' => 'existing-slot-' . $slot]);
}
try {
    $ownerA->saveRecord('character', null, $characterRaw);
    check(false, 'regular quota blocks a sixth custom character');
} catch (\DomainException $error) {
    check($error->getMessage() === 'QUOTA_EXCEEDED', 'quota exhaustion rejects character creation');
}
check(count($ownerA->listRecords('character')) === 1, 'quota rejection does not insert a character record');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character' AND status = 'active'")->fetchColumn() === 5, 'quota rejection leaves the slot ledger at its limit');
$pdo->exec('DELETE FROM fc_v9_quota_assignments WHERE user_id = 42');
try {
    $ownerB->saveRecord('character', null, $characterRaw);
    check(false, 'missing quota assignment must fail closed');
} catch (\DomainException $error) {
    check($error->getMessage() === 'QUOTA_ASSIGNMENT_NOT_FOUND', 'missing quota assignment blocks character creation');
}

$invalidSourceClass = $characterPayload;
$invalidSourceClass['sourceClass'] = 'untrusted';
rejects(
    static fn () => $ownerA->saveRecord('character', $character['id'], json_encode($invalidSourceClass, JSON_THROW_ON_ERROR)),
    'unsupported character source class is rejected'
);

rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"version":4,"scenes":[{}]}'),
    'duplicate JSON keys'
);
rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"scenes":[{}],"__proto__":{}}'),
    'prototype-sensitive JSON key'
);
rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"scenes":[{}],"status":"APPROVED"}'),
    'client-supplied project status'
);
rejects(
    static fn () => PersistenceStore::validateRaw('style', '{"format":"framecraft.style","schemaVersion":1,"id":"x","reviewStatus":"APPROVED"}'),
    'style review status injection / unexpected fields'
);
rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"scenes":[null]}'),
    'corrupt project scene'
);

rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"scenes":[]}'),
    'empty project scenes'
);
rejects(
    static fn () => PersistenceStore::validateRaw('unknown', '{}'),
    'unknown record kind'
);
rejects(
    static fn () => PersistenceStore::validateRaw('style', str_repeat('x', 327681)),
    'oversized style'
);

check(count($ownerA->listRecords('project')) === 1, 'owner list is scoped by kind');
check(count($ownerA->listRecords('style')) === 0, 'style remains blocked without an approved pattern registry');
check(count($ownerA->listRecords('character')) === 1, 'character record is listed');

$api = file_get_contents(__DIR__ . '/../../../api/v9/persistence.php');
$storeSource = file_get_contents(__DIR__ . '/../../../server/v9/persistence/PersistenceStore.php');
$schemaSource = file_get_contents(__DIR__ . '/../../../backend/v9/persistence-schema.sql');
$privateRules = file_get_contents(__DIR__ . '/../../../server/v9/persistence/.htaccess');
check(is_string($api) && is_string($storeSource) && is_string($schemaSource), 'API, store, and schema sources are available');
check(str_contains($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true'), 'shared backend flag gates API');
check(str_contains($api, "'__Host-fc_session'"), 'API reads the canonical opaque session cookie');
check(str_contains($api, 'new AuthMembership($pdo, $sessionSecret)'), 'API uses the canonical AuthMembership service');
check(str_contains($api, '->authenticate($sessionToken)'), 'API authenticates the opaque cookie against the database');
check(str_contains($api, '->verifyCsrf($sessionToken, $requestToken)'), 'POST requires AuthMembership CSRF verification');
check(str_contains($api, 'V9Database::connect()'), 'API uses the shared V9 database factory');
check(!str_contains($api, 'new PDO('), 'API does not create a parallel PDO connection');
check(!str_contains($api, 'session_start(') && !str_contains($api, '$_SESSION'), 'API does not use native PHP sessions');
check(!str_contains($api, "getenv('FC_V9_DB_DSN')"), 'API does not read database credentials directly');
check(str_contains($api, 'HTTP_ORIGIN') && str_contains($api, 'ORIGIN_REJECTED'), 'state-changing requests require the configured exact origin');
$gatePosition = strpos($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true');
$authLoadPosition = strpos($api, 'require_once $authFile;');
$databaseLoadPosition = strpos($api, 'require_once $databaseFactory;');
$connectPosition = strpos($api, 'V9Database::connect()');
check(is_int($gatePosition) && is_int($authLoadPosition) && is_int($databaseLoadPosition) && is_int($connectPosition) && $gatePosition < $authLoadPosition && $gatePosition < $databaseLoadPosition && $databaseLoadPosition < $connectPosition, 'hard-OFF gate precedes auth and database work');
$reservationPosition = strpos($storeSource, 'V9QuotaService::reserveCustomAssetSlot');
$transactionPosition = strpos($storeSource, '$this->pdo->beginTransaction();');
$insertPosition = strpos($storeSource, "INSERT INTO ' . self::TABLE");
check(is_int($reservationPosition) && is_int($transactionPosition) && is_int($insertPosition) && $transactionPosition < $reservationPosition && $reservationPosition < $insertPosition, 'new-character quota reservation occurs inside the save transaction before insert');
check(str_contains($schemaSource, 'FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)'), 'persistence schema enforces the user foreign key');
check(!str_contains($api, 'Access-Control-Allow-Origin'), 'no permissive CORS');
check(!str_contains($api, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'persistence does not read provider API key');
check(is_string($privateRules) && str_contains($privateRules, 'Require all denied'), 'store source is not directly web-accessible');

echo 'V9 persistence tests: ' . $GLOBALS['assertions'] . " assertions passed.\n";
