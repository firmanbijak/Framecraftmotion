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
$pdo->exec(
    'CREATE TABLE fc_v9_persistence_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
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
$testCharacterQuota = static function (PDO $transaction, int $userId, string $assetId, bool $creating): array {
    return ['ok' => true, 'code' => $creating ? 'RESERVED' : 'SLOT_OWNED'];
};

$projectRaw = json_encode([
    'version' => 4,
    'scenes' => [['id' => 'scene-1', 'name' => 'Scene 01', 'duration' => 6, 'code' => '<script>inert text</script>']],
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$project = $ownerA->saveRecord('project', null, $projectRaw);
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
$character = $ownerA->saveRecord('character', null, $characterRaw, $testCharacterQuota);
check($character['status'] === 'REVIEW_REQUIRED', 'character draft must remain REVIEW_REQUIRED');
check($character['raw'] === $characterRaw, 'valid character draft round-trips as inert JSON');

$beforeInvalidCharacterUpdate = $ownerA->readRecord('character', $character['id'])['raw'];
$withNoseField = $characterPayload;
$withNoseField['dna']['face']['nose'] = 'not allowed';
$withNoseRaw = json_encode($withNoseField, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
rejects(
    static fn () => $ownerA->saveRecord('character', $character['id'], $withNoseRaw, $testCharacterQuota),
    'NO NOSE face field is rejected'
);
check(
    $ownerA->readRecord('character', $character['id'])['raw'] === $beforeInvalidCharacterUpdate,
    'invalid character update leaves prior valid record unchanged'
);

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
$privateRules = file_get_contents(__DIR__ . '/../../../server/v9/persistence/.htaccess');
check(is_string($api), 'API source is available');
check(str_contains($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true'), 'shared backend flag gates API');
check(str_contains($api, 'V9Database::connect()'), 'persistence uses the shared V9 database factory');
check(!str_contains($api, 'new PDO('), 'persistence does not create a parallel PDO connection');
check(str_contains($api, '$auth->authenticate($sessionToken)'), 'owner comes from AuthMembership authenticated principal');
check(str_contains($api, '$auth->verifyCsrf($sessionToken, $requestToken)'), 'write endpoint uses AuthMembership CSRF verification');
check(str_contains($api, "getenv('FC_APP_ORIGIN')") && str_contains($api, 'HTTP_ORIGIN'), 'persistence enforces the shared exact Origin contract');
check(!str_contains($api, 'session_start(') && !str_contains($api, "\$_SESSION"), 'persistence does not create or trust native PHP sessions');
check(str_contains($api, 'V9QuotaService::reserveCustomAssetSlot'), 'character create reserves quota through the shared quota service');
check(!str_contains($api, 'Access-Control-Allow-Origin'), 'no permissive CORS');
check(!str_contains($api, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'persistence does not read provider API key');
check(is_string($privateRules) && str_contains($privateRules, 'Require all denied'), 'store source is not directly web-accessible');

echo 'V9 persistence tests: ' . $GLOBALS['assertions'] . " assertions passed.\n";
