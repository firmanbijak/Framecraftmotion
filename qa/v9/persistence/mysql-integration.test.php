<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\Persistence\PersistenceStore;

require_once __DIR__ . '/../../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../../backend/v9/QuotaPolicy.php';
require_once __DIR__ . '/../../../backend/v9/QuotaService.php';
require_once __DIR__ . '/../../../server/v9/persistence/PersistenceStore.php';

$assertions = 0;
function mysql_check(bool $condition, string $message): void
{
    global $assertions;
    $assertions++;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function mysql_expect(string $expected, callable $operation, string $message): void
{
    try {
        $operation();
    } catch (Throwable $error) {
        mysql_check($error instanceof $expected, $message . ' (received ' . get_class($error) . ')');
        return;
    }
    mysql_check(false, $message . ' (no exception)');
}

$dsn = getenv('FC_TEST_DB_DSN');
$user = getenv('FC_TEST_DB_USER');
$password = getenv('FC_TEST_DB_PASSWORD');
if (!is_string($dsn) || !str_starts_with($dsn, 'mysql:') ||
    !is_string($user) || !is_string($password)) {
    throw new RuntimeException('A disposable MySQL test database is required.');
}

$pdo = new PDO($dsn, $user, $password, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
foreach (['fc_v9_persistence_records', 'fc_v9_asset_slots', 'fc_v9_quota_assignments', 'fc_v9_sessions', 'fc_v9_users'] as $table) {
    $pdo->exec('DROP TABLE IF EXISTS ' . $table);
}
$pdo->exec('SET FOREIGN_KEY_CHECKS = 1');

$root = dirname(__DIR__, 3);
foreach ([
    $root . '/server/v9/schema.sql',
    $root . '/backend/v9/schema.sql',
    $root . '/backend/v9/persistence-schema.sql',
] as $schemaPath) {
    $sql = file_get_contents($schemaPath);
    if (!is_string($sql) || trim($sql) === '') {
        throw new RuntimeException('Missing schema: ' . basename($schemaPath));
    }
    $pdo->exec($sql);
}

$now = time();
$auth = new AuthMembership(
    $pdo,
    str_repeat('mysql-test-session-secret-', 2),
    static function () use (&$now): int {
        return $now;
    },
    3600
);

$registerUser = static function (string $email) use ($auth): int {
    $registered = $auth->register(
        $email,
        'Strong-Passphrase-42',
        static function (PDO $transaction, int $userId): void {
            V9QuotaService::ensureDefaultAssignment($transaction, $userId);
        }
    );
    return (int) $registered['user']['id'];
};

$ownerId = $registerUser('mysql-owner@example.test');
$otherOwnerId = $registerUser('mysql-other@example.test');
mysql_check(
    (string) $pdo->query('SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = ' . $ownerId)->fetchColumn() === 'regular',
    'registration invokes the real default quota assignment helper'
);

$login = $auth->login('mysql-owner@example.test', 'Strong-Passphrase-42');
$sessionToken = $login['sessionToken'];
$authenticated = $auth->authenticate($sessionToken);
mysql_check($authenticated['principal']['user_id'] === $ownerId, 'opaque session authenticates to server-derived principal');
mysql_check($auth->verifyCsrf($sessionToken, $login['csrfToken']), 'session-bound CSRF token verifies');

$characterPayload = static function (string $id): array {
    return [
        'format' => 'framecraft.character',
        'schemaVersion' => 1,
        'id' => $id,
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
};

$reserve = static function (PDO $transaction, int $userId, string $assetId, bool $creating): array {
    if ($creating) {
        return V9QuotaService::reserveCustomAssetSlot($transaction, $userId, 'character', $assetId);
    }
    V9QuotaService::requireCustomAssetSlot($transaction, $userId, 'character', $assetId);
    return ['ok' => true, 'code' => 'SLOT_OWNED'];
};
$store = new PersistenceStore($pdo, $ownerId);
$records = [];
for ($i = 1; $i <= 5; $i++) {
    $raw = json_encode($characterPayload('mysql_char_' . $i), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    $records[] = $store->saveRecord('character', null, $raw, $reserve);
}
mysql_check(count($records) === 5, 'five Reguler character reservations are persisted');
mysql_check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = $ownerId AND category = 'character' AND status = 'active'")->fetchColumn() === 5,
    'the actual quota ledger contains five active character slots');

$updateReservationCalls = 0;
$updateHandler = static function (PDO $transaction, int $userId, string $assetId, bool $creating) use (&$updateReservationCalls): array {
    if ($creating) {
        $updateReservationCalls++;
        return V9QuotaService::reserveCustomAssetSlot($transaction, $userId, 'character', $assetId);
    }
    V9QuotaService::requireCustomAssetSlot($transaction, $userId, 'character', $assetId);
    return ['ok' => true, 'code' => 'SLOT_OWNED'];
};
$store->saveRecord(
    'character',
    $records[0]['id'],
    json_encode($characterPayload('mysql_char_1'), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
    $updateHandler
);
mysql_check($updateReservationCalls === 0, 'character updates verify ownership without reserving a second slot');
mysql_expect(
    DomainException::class,
    static fn () => $store->saveRecord(
        'character',
        $records[0]['id'],
        json_encode($characterPayload('mysql_changed_id'), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserve
    ),
    'a reserved character ID cannot be changed by update'
);
mysql_expect(
    OutOfBoundsException::class,
    static fn () => (new PersistenceStore($pdo, $otherOwnerId))->saveRecord(
        'character',
        $records[0]['id'],
        json_encode($characterPayload('mysql_char_1'), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserve
    ),
    'another principal cannot update the owner record or its slot'
);

mysql_expect(
    DomainException::class,
    static fn () => $store->saveRecord(
        'character',
        null,
        json_encode($characterPayload('mysql_char_6'), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserve
    ),
    'the sixth Reguler character is rejected by the real quota helper'
);
mysql_check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = $ownerId AND kind = 'character'")->fetchColumn() === 5,
    'quota rejection does not persist a sixth character');
mysql_check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = $ownerId AND category = 'character' AND status = 'active'")->fetchColumn() === 5,
    'quota rejection does not create a sixth slot');

$pdo->exec(
    "CREATE TRIGGER reject_v9_persistence_insert
     BEFORE INSERT ON fc_v9_persistence_records
     FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'TEST_PERSISTENCE_INSERT_FAILURE'"
);
$otherStore = new PersistenceStore($pdo, $otherOwnerId);
$insertFailed = false;
try {
    $otherStore->saveRecord(
        'character',
        null,
        json_encode($characterPayload('mysql_rollback_1'), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserve
    );
} catch (PDOException $error) {
    $insertFailed = str_contains($error->getMessage(), 'TEST_PERSISTENCE_INSERT_FAILURE');
}
$pdo->exec('DROP TRIGGER reject_v9_persistence_insert');
mysql_check($insertFailed, 'injected persistence INSERT failure is observed');
mysql_check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = $otherOwnerId AND category = 'character'")->fetchColumn() === 0,
    'persistence INSERT failure rolls back the quota slot in the same transaction');
mysql_check((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = $otherOwnerId AND kind = 'character'")->fetchColumn() === 0,
    'persistence INSERT failure leaves no character record');

$foreignKey = $pdo->prepare(
    "SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'fc_v9_persistence_records'
       AND COLUMN_NAME = 'user_id'
       AND REFERENCED_TABLE_NAME = 'fc_v9_users'
       AND REFERENCED_COLUMN_NAME = 'id'"
);
$foreignKey->execute();
mysql_check((int) $foreignKey->fetchColumn() === 1, 'persistence user_id FK targets fc_v9_users.id');

$foreignKeyRules = $pdo->prepare(
    "SELECT DELETE_RULE, UPDATE_RULE
     FROM information_schema.REFERENTIAL_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND TABLE_NAME = 'fc_v9_persistence_records'
       AND CONSTRAINT_NAME = 'fk_fc_v9_persistence_user'"
);
$foreignKeyRules->execute();
$rules = $foreignKeyRules->fetch(PDO::FETCH_ASSOC);
mysql_check(
    is_array($rules) && $rules['DELETE_RULE'] === 'RESTRICT' && $rules['UPDATE_RULE'] === 'RESTRICT',
    'MySQL persistence FK uses ON DELETE RESTRICT and ON UPDATE RESTRICT'
);
$ownerIndex = $pdo->prepare(
    "SELECT COUNT(*) FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'fc_v9_persistence_records'
       AND INDEX_NAME = 'ix_fc_v9_user_kind_updated'
       AND COLUMN_NAME = 'user_id'
       AND SEQ_IN_INDEX = 1"
);
$ownerIndex->execute();
mysql_check((int) $ownerIndex->fetchColumn() === 1, 'the persistence owner FK is backed by the user_id-leading index');

$orphanRejected = false;
try {
    $pdo->exec(
        "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
         VALUES (999999999, 'project', 'rec_00000000000000000000000000000000', 'DRAFT', '{}')"
    );
} catch (PDOException) {
    $orphanRejected = true;
}
mysql_check($orphanRejected, 'MySQL rejects persistence rows with a nonexistent user_id');

$pdo->prepare('DELETE FROM fc_v9_asset_slots WHERE user_id = :user_id')->execute(['user_id' => $ownerId]);
$pdo->prepare('DELETE FROM fc_v9_quota_assignments WHERE user_id = :user_id')->execute(['user_id' => $ownerId]);
$pdo->prepare('DELETE FROM fc_v9_sessions WHERE user_id = :user_id')->execute(['user_id' => $ownerId]);
mysql_expect(
    PDOException::class,
    static fn () => $pdo->prepare('UPDATE fc_v9_users SET id = id + 1000 WHERE id = :user_id')->execute(['user_id' => $ownerId]),
    'persistence FK restricts changing the owning user ID'
);
mysql_expect(
    PDOException::class,
    static fn () => $pdo->prepare('DELETE FROM fc_v9_users WHERE id = :user_id')->execute(['user_id' => $ownerId]),
    'persistence FK restricts account deletion while owned records remain'
);
$pdo->prepare('DELETE FROM fc_v9_persistence_records WHERE user_id = :user_id')->execute(['user_id' => $ownerId]);
$pdo->prepare('DELETE FROM fc_v9_users WHERE id = :user_id')->execute(['user_id' => $ownerId]);
mysql_check(true, 'account can be deleted after its persistence records are explicitly removed');

mysql_expect(
    AuthException::class,
    static fn () => $auth->authenticate(str_repeat('z', 64)),
    'invalid opaque sessions are rejected as unauthenticated'
);

$expiryLogin = $auth->login('mysql-other@example.test', 'Strong-Passphrase-42');
$auth->authenticate($expiryLogin['sessionToken']);
$now = (int) $expiryLogin['expiresAt'];
mysql_expect(
    AuthException::class,
    static fn () => $auth->authenticate($expiryLogin['sessionToken']),
    'expired opaque sessions are rejected at the exact expiry boundary'
);

echo 'V9 MySQL persistence integration: ' . $assertions . " assertions passed.\n";
