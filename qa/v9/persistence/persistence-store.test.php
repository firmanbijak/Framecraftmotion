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
$pdo->exec(
    'CREATE TABLE fc_v9_asset_slots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        category TEXT NOT NULL,
        asset_id TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT \'active\',
        UNIQUE (user_id, category, asset_id)
    )'
);

$ownerA = new PersistenceStore($pdo, 41);
$ownerB = new PersistenceStore($pdo, 42);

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
$reservationCalls = 0;
$reserveCharacter = static function (PDO $transaction, int $userId, string $assetId) use (&$reservationCalls): array {
    check($transaction->inTransaction(), 'Character quota reservation shares the persistence transaction.');
    check($userId === 41, 'Character quota owner comes from the server-side store principal.');
    check($assetId === 'char_test_01', 'Character quota asset ID comes from the validated character envelope.');
    $reservationCalls++;
    $insert = $transaction->prepare(
        "INSERT INTO fc_v9_asset_slots (user_id, category, asset_id, status)
         VALUES (:user_id, 'character', :asset_id, 'active')"
    );
    $insert->execute(['user_id' => $userId, 'asset_id' => $assetId]);
    return ['ok' => true, 'code' => 'RESERVED'];
};
$character = $ownerA->saveRecord('character', null, $characterRaw, $reserveCharacter);
check($character['status'] === 'REVIEW_REQUIRED', 'character draft must remain REVIEW_REQUIRED');
check($character['raw'] === $characterRaw, 'valid character draft round-trips as inert JSON');
check($reservationCalls === 1, 'new character invokes quota reservation exactly once');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character'")->fetchColumn() === 1,
    'new character and quota slot are persisted together');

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


$beforeReservationCalls = $reservationCalls;
$ownerA->saveRecord(
    'character',
    $character['id'],
    $characterRaw,
    static function (): array {
        throw new RuntimeException('Updates must not reserve another quota slot.');
    }
);
check($reservationCalls === $beforeReservationCalls, 'character update does not reserve a second slot');

$changedCharacterId = $characterPayload;
$changedCharacterId['id'] = 'char_changed_id';
rejects(
    static fn () => $ownerA->saveRecord(
        'character',
        $character['id'],
        json_encode($changedCharacterId, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserveCharacter
    ),
    'character asset ID is immutable after reservation'
);

$quotaFailurePayload = $characterPayload;
$quotaFailurePayload['id'] = 'char_quota_full';
$quotaFailureRaw = json_encode($quotaFailurePayload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$recordsBeforeQuotaFailure = (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = 41 AND kind = 'character'")->fetchColumn();
$slotsBeforeQuotaFailure = (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character'")->fetchColumn();
$quotaRejected = false;
try {
    $ownerA->saveRecord(
        'character',
        null,
        $quotaFailureRaw,
        static function (PDO $transaction, int $userId, string $assetId): array {
            check($transaction->inTransaction(), 'Quota rejection occurs inside the asset transaction.');
            return ['ok' => false, 'code' => 'QUOTA_EXCEEDED'];
        }
    );
} catch (DomainException $error) {
    $quotaRejected = $error->getMessage() === 'QUOTA_EXCEEDED';
}
check($quotaRejected, 'quota rejection is surfaced as QUOTA_EXCEEDED');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = 41 AND kind = 'character'")->fetchColumn() === $recordsBeforeQuotaFailure,
    'quota rejection does not insert a persistence record');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND category = 'character'")->fetchColumn() === $slotsBeforeQuotaFailure,
    'quota rejection does not create a slot');

$pdo->exec(
    "CREATE TRIGGER reject_character_record
     BEFORE INSERT ON fc_v9_persistence_records
     WHEN NEW.kind = 'character'
     BEGIN
         SELECT RAISE(ABORT, 'PERSISTENCE_INSERT_FAILED');
     END"
);
$rollbackPayload = $characterPayload;
$rollbackPayload['id'] = 'char_rollback_01';
$rollbackRaw = json_encode($rollbackPayload, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$insertFailed = false;
try {
    $ownerA->saveRecord('character', null, $rollbackRaw, static function (PDO $transaction, int $userId, string $assetId): array {
        check($transaction->inTransaction(), 'Injected persistence failure follows reservation inside the transaction.');
        $insert = $transaction->prepare(
            "INSERT INTO fc_v9_asset_slots (user_id, category, asset_id, status)
             VALUES (:user_id, 'character', :asset_id, 'active')"
        );
        $insert->execute(['user_id' => $userId, 'asset_id' => $assetId]);
        return ['ok' => true, 'code' => 'RESERVED'];
    });
} catch (PDOException $error) {
    $insertFailed = str_contains($error->getMessage(), 'PERSISTENCE_INSERT_FAILED');
}
$pdo->exec('DROP TRIGGER reject_character_record');
check($insertFailed, 'injected persistence insert failure is observed');
check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = 41 AND asset_id = 'char_rollback_01'")->fetchColumn() === 0,
    'failed persistence insert rolls back the quota reservation');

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
check(str_contains($api, '__Host-fc_session'), 'persistence consumes the canonical opaque V9 cookie');
check(str_contains($api, 'new AuthMembership(') && str_contains($api, '->authenticate('), 'persistence authenticates through AuthMembership');
check(str_contains($api, "['principal']") && str_contains($api, "['user_id']"), 'persistence owner comes from the server-authenticated principal');
check(str_contains($api, '->verifyCsrf(') && str_contains($api, 'HTTP_X_CSRF_TOKEN'), 'write endpoint uses the shared AuthMembership CSRF verifier');
check(str_contains($api, 'V9Database::connect()'), 'persistence uses the shared database factory');
check(str_contains($api, 'V9QuotaService::reserveCustomAssetSlot('), 'persistence invokes the canonical quota reservation helper');
check(!str_contains($api, 'session_start(') && !str_contains($api, 'PHPSESSID') && !str_contains($api, '$_SESSION'),
    'persistence does not use a parallel native PHP session');
check(!str_contains($api, 'new PDO(') && !str_contains($api, "getenv('FC_V9_DB_PASSWORD')"),
    'persistence does not construct PDO or read database credentials directly');
check(!str_contains($api, 'Access-Control-Allow-Origin'), 'no permissive CORS');
check(!str_contains($api, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'persistence does not read provider API key');
$storeSource = file_get_contents(__DIR__ . '/../../../server/v9/persistence/PersistenceStore.php');
$schemaSource = file_get_contents(__DIR__ . '/../../../backend/v9/persistence-schema.sql');
check(is_string($storeSource) && str_contains($storeSource, '$reserveCustomAssetSlot($this->pdo, $this->userId, $assetId)'),
    'store invokes the supplied reservation callback inside its transaction');
check(is_string($schemaSource) && str_contains($schemaSource, 'REFERENCES fc_v9_users (id)') &&
    str_contains($schemaSource, 'ON DELETE RESTRICT'),
    'persistence schema references the canonical user table with explicit delete behavior');
check(is_string($privateRules) && str_contains($privateRules, 'Require all denied'), 'store source is not directly web-accessible');

echo 'V9 persistence tests: ' . $GLOBALS['assertions'] . " assertions passed.\n";
