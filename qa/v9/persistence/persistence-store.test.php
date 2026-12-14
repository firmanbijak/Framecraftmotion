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
    'prompt' => 'This is a small style draft. It has a clear visual direction. The palette remains consistent. The scenes stay inert.',
    'look' => '2d',
    'finish' => 'clean',
    'colors' => ['#112233', '#445566', '#778899'],
    'pace' => 'santai',
    'mascot' => '',
    'background' => [
        'paper' => ['top' => '#ffffff', 'bottom' => '#000000', 'pattern' => 'neutral'],
        'dusk' => ['top' => '#ffffff', 'bottom' => '#000000', 'pattern' => 'neutral'],
        'night' => ['top' => '#ffffff', 'bottom' => '#000000', 'pattern' => 'neutral'],
    ],
    'tags' => [],
    'demo' => [
        ['text' => 'A small story moves forward', 'emphasis' => 'story', 'theme' => 'paper', 'visual' => '', 'duration' => 3, 'code' => 'inert'],
        ['text' => 'A calm character waits nearby', 'emphasis' => 'calm', 'theme' => 'dusk', 'visual' => '', 'duration' => 3, 'code' => 'inert'],
        ['text' => 'A bright idea changes everything', 'emphasis' => 'bright', 'theme' => 'paper', 'visual' => '', 'duration' => 3, 'code' => 'inert'],
        ['text' => 'A final scene closes gently', 'emphasis' => 'final', 'theme' => 'night', 'visual' => '', 'duration' => 3, 'code' => 'inert'],
    ],
    'metadata' => ['createdAt' => '2026-12-14T00:00:00.000Z', 'updatedAt' => '2026-12-14T00:00:00.000Z'],
    'completionMarker' => '=== AKHIR PERINTAH ===',
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$style = $ownerA->saveRecord('style', null, $styleRaw);
check($style['status'] === 'REVIEW_REQUIRED', 'style draft must never be auto-approved');
check($style['raw'] === $styleRaw, 'style draft round-trips as inert JSON');

$characterRaw = json_encode([
    'format' => 'framecraft.character',
    'schemaVersion' => 1,
    'id' => 'char_test_01',
    'assetVersion' => 1,
    'name' => 'Character draft',
    'sourceClass' => 'personal',
    'owner' => 'user:41',
    'namespace' => 'personal:41',
    'license' => ['id' => 'license-local', 'version' => '1', 'reference' => 'local'],
    'dna' => [
        'silhouette' => 'Rounded head and compact torso',
        'proportions' => ['headToBody' => 1.2, 'torsoToLegs' => 1.0, 'shoulderToHip' => 1.0, 'armToTorso' => 1.0],
        'anatomy' => ['hands' => 'small hands', 'fingers' => 'four fingers', 'wrists' => 'continuous wrists'],
        'face' => ['eyes' => 'Large expressive eyes', 'eyebrows' => 'Soft curved brows', 'mouth' => 'Small expressive mouth', 'expressionNotes' => ''],
        'clothingAccessories' => [],
        'palette' => ['#112233'],
        'personality' => 'Calm',
        'actingStyle' => 'Eye-led gestures',
        'poses' => ['Standing'],
        'expressions' => ['Calm', 'Surprised'],
        'references' => [],
    ],
    'rig' => ['id' => 'rig-basic', 'version' => '1', 'type' => '2d articulated', 'contractVersion' => '2d-rig/1', 'parameters' => (object) []],
    'dependencies' => [],
], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
$character = $ownerA->saveRecord('character', null, $characterRaw);
check($character['status'] === 'REVIEW_REQUIRED', 'character draft must remain REVIEW_REQUIRED');
check($character['raw'] === $characterRaw, 'character draft round-trips as inert JSON');

$beforeInvalidStyleUpdate = $ownerA->readRecord('style', $style['id'])['raw'];
$invalidStyle = json_decode($styleRaw, true, 512, JSON_THROW_ON_ERROR);
$invalidStyle['schemaVersion'] = 2;
rejects(
    static fn () => $ownerA->saveRecord('style', $style['id'], json_encode($invalidStyle, JSON_THROW_ON_ERROR)),
    'unsupported style schema version'
);
check($ownerA->readRecord('style', $style['id'])['raw'] === $beforeInvalidStyleUpdate, 'invalid style update preserves prior record');

$beforeInvalidCharacterUpdate = $ownerA->readRecord('character', $character['id'])['raw'];
$invalidCharacter = json_decode($characterRaw, true, 512, JSON_THROW_ON_ERROR);
$invalidCharacter['schemaVersion'] = 2;
rejects(
    static fn () => $ownerA->saveRecord('character', $character['id'], json_encode($invalidCharacter, JSON_THROW_ON_ERROR)),
    'unsupported character schema version'
);
check($ownerA->readRecord('character', $character['id'])['raw'] === $beforeInvalidCharacterUpdate, 'invalid character update preserves prior record');

rejects(
    static fn () => PersistenceStore::validateRaw('project', '{"version":4,"version":4,"scenes":[{"id":"s","name":"Scene","duration":6,"code":""}]}'),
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

$styleUpdate = $ownerA->saveRecord('style', $style['id'], $styleRaw);
check($styleUpdate['status'] === 'REVIEW_REQUIRED', 'style update cannot change review status');
check(count($ownerA->listRecords('project')) === 1, 'owner list is scoped by kind');
check(count($ownerA->listRecords('style')) === 1, 'style record is listed');
check(count($ownerA->listRecords('character')) === 1, 'character record is listed');

$api = file_get_contents(__DIR__ . '/../../../api/v9/persistence.php');
$privateRules = file_get_contents(__DIR__ . '/../../../server/v9/persistence/.htaccess');
check(is_string($api), 'API source is available');
check(str_contains($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true'), 'shared backend flag gates API');
check(str_contains($api, "getenv('FC_V9_DB_PASSWORD')"), 'DB password is server environment only');
check(str_contains($api, 'HTTP_X_CSRF_TOKEN'), 'write endpoint requires CSRF token');
check(str_contains($api, "\$_SESSION['user_id']"), 'owner comes from authenticated session');
check(!str_contains($api, 'Access-Control-Allow-Origin'), 'no permissive CORS');
check(!str_contains($api, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'persistence does not read provider API key');
check(is_string($privateRules) && str_contains($privateRules, 'Require all denied'), 'store source is not directly web-accessible');

echo 'V9 persistence tests: ' . $GLOBALS['assertions'] . " assertions passed.\n";
