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

function mysql_validate_disposable_target(
    ?string $dsn, ?string $user, ?string $password,
    ?string $githubActions, ?string $ci, ?string $disposable
): void {
    $expectedTestDsn = 'mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4';
    if (
        $githubActions !== 'true' || $ci !== 'true' || $disposable !== '1' ||
        !is_string($dsn) || !hash_equals($expectedTestDsn, $dsn) ||
        $user !== 'root' || $password !== 'root'
    ) {
        throw new RuntimeException('Refusing destructive MySQL setup: only the explicitly disposable GitHub Actions 127.0.0.1:3306/framecraft_test target is allowed.');
    }
}

$dsn = getenv('FC_TEST_DB_DSN');
$user = getenv('FC_TEST_DB_USER');
$password = getenv('FC_TEST_DB_PASSWORD');

// Negative guard tests run before PDO creation and before SET/DROP.
mysql_expect(RuntimeException::class, static fn () => mysql_validate_disposable_target(
    'mysql:host=192.0.2.10;port=3306;dbname=framecraft_test;charset=utf8mb4',
    'root', 'root', 'true', 'true', '1'
), 'non-loopback MySQL host is rejected before destructive setup');
mysql_expect(RuntimeException::class, static fn () => mysql_validate_disposable_target(
    'mysql:host=127.0.0.1;port=3306;dbname=production;charset=utf8mb4',
    'root', 'root', 'true', 'true', '1'
), 'non-test database is rejected before destructive setup');
mysql_expect(RuntimeException::class, static fn () => mysql_validate_disposable_target(
    'mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4',
    'root', 'root', 'true', 'true', '0'
), 'missing disposable opt-in is rejected before destructive setup');
mysql_validate_disposable_target(
    is_string($dsn) ? $dsn : null,
    is_string($user) ? $user : null,
    is_string($password) ? $password : null,
    is_string(getenv('GITHUB_ACTIONS')) ? getenv('GITHUB_ACTIONS') : null,
    is_string(getenv('CI')) ? getenv('CI') : null,
    is_string(getenv('FC_TEST_DB_DISPOSABLE')) ? getenv('FC_TEST_DB_DISPOSABLE') : null
);

$pdo = new PDO($dsn, $user, $password, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);
$target = $pdo->query('SELECT DATABASE() AS database_name, @@port AS server_port')->fetch(PDO::FETCH_ASSOC);
$connectionStatus = null;
try {
    $connectionStatus = $pdo->getAttribute(PDO::ATTR_CONNECTION_STATUS);
} catch (Throwable) {
    // Some PDO MySQL builds do not expose connection status; exact DSN and port remain mandatory.
}
if (
    !is_array($target) ||
    ($target['database_name'] ?? null) !== 'framecraft_test' ||
    (int) ($target['server_port'] ?? 0) !== 3306 ||
    (is_string($connectionStatus) && $connectionStatus !== '' && !str_contains($connectionStatus, '127.0.0.1'))
) {
    throw new RuntimeException('Refusing destructive MySQL setup: actual connection is not the expected loopback framecraft_test service.');
}
mysql_check(true, 'actual MySQL connection confirms framecraft_test on port 3306 and loopback when driver status is available');

$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
try {
    foreach (['fc_v9_persistence_records', 'fc_v9_asset_slots', 'fc_v9_quota_assignments', 'fc_v9_sessions', 'fc_v9_email_verifications', 'fc_v9_auth_rate_limits', 'fc_v9_users'] as $table) {
        $pdo->exec('DROP TABLE IF EXISTS ' . $table);
    }
} finally {
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
}

$root = dirname(__DIR__, 3);

// Rehearse the checked-in manual migration only in the guarded disposable DB.
// Orphan rows must make ALTER fail while leaving every legacy row untouched.
$migrationPath = $root . '/backend/v9/migrations/20261215-persistence-user-fk.sql';
$migrationSql = file_get_contents($migrationPath);
if (!is_string($migrationSql) || trim($migrationSql) === '') {
    throw new RuntimeException('Missing legacy persistence FK migration SQL.');
}
$extractMigrationStatement = static function (string $pattern, string $label) use ($migrationSql): string {
    if (!preg_match($pattern, $migrationSql, $matches)) {
        throw new RuntimeException('Migration rehearsal could not locate ' . $label . ' in the checked-in SQL file.');
    }
    return $matches[0];
};
$orphanPreflightSql = $extractMigrationStatement(
    '~SELECT r\.user_id, COUNT\(\*\) AS orphan_records.*?GROUP BY r\.user_id;~s',
    'orphan preflight'
);
$indexPreflightSql = $extractMigrationStatement(
    '~SELECT INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME.*?SEQ_IN_INDEX = 1;~s',
    'supporting-index preflight'
);
$constraintPreflightSql = $extractMigrationStatement(
    '~SELECT CONSTRAINT_NAME.*?REFERENCED_COLUMN_NAME = \'id\';~s',
    'existing-constraint preflight'
);
$addForeignKeySql = $extractMigrationStatement(
    '~ALTER TABLE fc_v9_persistence_records.*?ON DELETE RESTRICT ON UPDATE RESTRICT;~s',
    'foreign-key ALTER statement'
);
$createLegacyTables = static function (PDO $connection): void {
    $connection->exec(
        'CREATE TABLE fc_v9_users (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            PRIMARY KEY (id)
         ) ENGINE=InnoDB'
    );
    $connection->exec(
        "CREATE TABLE fc_v9_persistence_records (
            id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id BIGINT UNSIGNED NOT NULL,
            kind ENUM('project', 'style', 'character') NOT NULL,
            record_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            status ENUM('DRAFT', 'REVIEW_REQUIRED') NOT NULL,
            raw_json LONGTEXT NOT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_fc_v9_user_kind_record (user_id, kind, record_id),
            KEY ix_fc_v9_user_kind_updated (user_id, kind, updated_at)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
};
$createLegacyTables($pdo);
$pdo->exec('INSERT INTO fc_v9_users (id) VALUES (1001)');
$pdo->exec(
    "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
     VALUES (999999, 'project', 'rec_00000000000000000000000000000001', 'DRAFT', '{}')"
);
$orphanRows = $pdo->query($orphanPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
$orphanIndexes = $pdo->query($indexPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
$orphanConstraints = $pdo->query($constraintPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
mysql_check(count($orphanRows) === 1 && (int) $orphanRows[0]['user_id'] === 999999, 'legacy migration preflight detects an existing orphan owner');
mysql_check(count(array_filter($orphanIndexes, static fn (array $row): bool =>
    ($row['INDEX_NAME'] ?? '') === 'ix_fc_v9_user_kind_updated' &&
    (int) ($row['SEQ_IN_INDEX'] ?? 0) === 1 &&
    ($row['COLUMN_NAME'] ?? '') === 'user_id'
)) === 1, 'legacy migration preflight confirms the user_id-leading supporting index');
mysql_check($orphanConstraints === [], 'legacy migration preflight confirms no equivalent FK exists before rehearsal');
mysql_expect(PDOException::class, static fn () => $pdo->exec($addForeignKeySql), 'legacy migration ALTER fails safely when orphan records exist');
mysql_check(
    (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = 999999')->fetchColumn() === 1,
    'orphan migration failure preserves the legacy record without delete or backfill'
);
mysql_check($pdo->query($constraintPreflightSql)->fetchAll(PDO::FETCH_ASSOC) === [], 'orphan migration failure leaves the FK unapplied');

// Valid legacy rehearsal: preflight passes, the actual ALTER runs, and the
// resulting FK/index/RESTRICT rules reject future orphan rows.
$pdo->exec('DROP TABLE fc_v9_persistence_records');
$pdo->exec('DROP TABLE fc_v9_users');
$createLegacyTables($pdo);
$pdo->exec('INSERT INTO fc_v9_users (id) VALUES (1002)');
$pdo->exec(
    "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
     VALUES (1002, 'project', 'rec_00000000000000000000000000000002', 'DRAFT', '{}')"
);
$validOrphans = $pdo->query($orphanPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
$validIndexes = $pdo->query($indexPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
$validConstraints = $pdo->query($constraintPreflightSql)->fetchAll(PDO::FETCH_ASSOC);
mysql_check($validOrphans === [], 'valid legacy migration preflight has no orphan rows');
mysql_check(count(array_filter($validIndexes, static fn (array $row): bool =>
    ($row['INDEX_NAME'] ?? '') === 'ix_fc_v9_user_kind_updated' &&
    (int) ($row['SEQ_IN_INDEX'] ?? 0) === 1 &&
    ($row['COLUMN_NAME'] ?? '') === 'user_id'
)) === 1, 'valid legacy migration preflight confirms the supporting owner index');
mysql_check($validConstraints === [], 'valid legacy migration preflight confirms FK is absent before migration');
$pdo->exec($addForeignKeySql);
$rehearsedFk = $pdo->query(
    "SELECT COUNT(*) FROM information_schema.KEY_COLUMN_USAGE
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'fc_v9_persistence_records'
       AND COLUMN_NAME = 'user_id'
       AND REFERENCED_TABLE_NAME = 'fc_v9_users'
       AND REFERENCED_COLUMN_NAME = 'id'"
)->fetchColumn();
mysql_check((int) $rehearsedFk === 1, 'legacy migration rehearsal installs user_id → fc_v9_users.id');
$rehearsedRules = $pdo->query(
    "SELECT DELETE_RULE, UPDATE_RULE
     FROM information_schema.REFERENTIAL_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND TABLE_NAME = 'fc_v9_persistence_records'
       AND CONSTRAINT_NAME = 'fk_fc_v9_persistence_user'"
)->fetch(PDO::FETCH_ASSOC);
mysql_check(
    is_array($rehearsedRules) &&
    $rehearsedRules['DELETE_RULE'] === 'RESTRICT' &&
    $rehearsedRules['UPDATE_RULE'] === 'RESTRICT',
    'legacy migration rehearsal installs explicit RESTRICT/RESTRICT rules'
);
$rehearsedOrphanRejected = false;
try {
    $pdo->exec(
        "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
         VALUES (999998, 'project', 'rec_00000000000000000000000000000003', 'DRAFT', '{}')"
    );
} catch (PDOException) {
    $rehearsedOrphanRejected = true;
}
mysql_check($rehearsedOrphanRejected, 'legacy migrated FK rejects new orphan records');
$pdo->exec('DROP TABLE fc_v9_persistence_records');
$pdo->exec('DROP TABLE fc_v9_users');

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
$verificationTokens = [];
$auth = new AuthMembership(
    $pdo,
    str_repeat('mysql-test-session-secret-', 2),
    static function () use (&$now): int {
        return $now;
    },
    3600,
    static function (string $recipient, string $token) use (&$verificationTokens): bool {
        $verificationTokens[$recipient] = $token;
        return true;
    },
    '127.0.0.1'
);

$registerUser = static function (string $email) use ($auth, $pdo, &$verificationTokens): int {
    $auth->register($email, 'Strong-Passphrase-42');
    $lookup = $pdo->prepare('SELECT id FROM fc_v9_users WHERE email = :email');
    $lookup->execute(['email' => $email]);
    $userId = (int) $lookup->fetchColumn();
    $token = $verificationTokens[$email] ?? null;
    if (!is_string($token)) {
        throw new RuntimeException('Fake MySQL email sender did not capture the verification token.');
    }
    $auth->verifyEmail(
        $token,
        static function (PDO $transaction, int $verifiedUserId): void {
            V9QuotaService::ensureDefaultAssignment($transaction, $verifiedUserId);
        }
    );
    return $userId;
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

// Prove MySQL/InnoDB serializes two simultaneous creates competing for the
// final Regular slot. Each worker uses a fresh PDO connection and the real
// PersistenceStore + quota reservation path.
if (!function_exists('pcntl_fork') || !function_exists('pcntl_waitpid')) {
    throw new RuntimeException('pcntl is required for the MySQL final-slot concurrency test.');
}
$raceOwnerId = $registerUser('mysql-race@example.test');
$raceStore = new PersistenceStore($pdo, $raceOwnerId);
for ($i = 1; $i <= 4; $i++) {
    $raceStore->saveRecord(
        'character',
        null,
        json_encode($characterPayload('mysql_race_fill_' . $i), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
        $reserve
    );
}
mysql_check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = $raceOwnerId AND category = 'character' AND status = 'active'")->fetchColumn() === 4,
    'concurrency fixture starts with exactly four active Regular slots'
);

// Do not fork while this process owns a live PDO connection. MySQL protocol
// shutdown on a forked descriptor can otherwise close the parent's session.
unset($store, $raceStore, $registerUser, $auth);
$pdo = null;

$workers = [];
for ($i = 1; $i <= 2; $i++) {
    $pair = stream_socket_pair(STREAM_PF_UNIX, STREAM_SOCK_STREAM, STREAM_IPPROTO_IP);
    if ($pair === false) {
        throw new RuntimeException('Unable to create the MySQL concurrency worker barrier.');
    }
    $pid = pcntl_fork();
    if ($pid === -1) {
        fclose($pair[0]);
        fclose($pair[1]);
        throw new RuntimeException('Unable to fork the MySQL concurrency worker.');
    }
    if ($pid === 0) {
        fclose($pair[0]);
        foreach ($workers as $existingWorker) {
            if (is_resource($existingWorker['socket'])) {
                fclose($existingWorker['socket']);
            }
        }
        // Do not reuse the parent's inherited connection after fork.
        unset($store, $raceStore, $registerUser, $auth, $pdo);
        $workerExit = 1;
        $workerResult = ['result' => 'error'];
        try {
            $workerPdo = new PDO($dsn, $user, $password, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
            $workerStore = new PersistenceStore($workerPdo, $raceOwnerId);
            if (fwrite($pair[1], 'R') !== 1) {
                throw new RuntimeException('Concurrency worker could not report readiness.');
            }
            if (fread($pair[1], 1) !== 'G') {
                throw new RuntimeException('Concurrency barrier was not released.');
            }
            $workerStore->saveRecord(
                'character',
                null,
                json_encode($characterPayload('mysql_race_worker_' . $i), JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR),
                $reserve
            );
            $workerResult = ['result' => 'created'];
            $workerExit = 0;
        } catch (DomainException $error) {
            if ($error->getMessage() === 'QUOTA_EXCEEDED') {
                $workerResult = ['result' => 'rejected'];
                $workerExit = 0;
            } else {
                $workerResult = ['result' => 'error', 'type' => get_class($error)];
            }
        } catch (Throwable $error) {
            $workerResult = ['result' => 'error', 'type' => get_class($error)];
        }
        fwrite($pair[1], json_encode($workerResult, JSON_THROW_ON_ERROR));
        fclose($pair[1]);
        exit($workerExit);
    }
    fclose($pair[1]);
    $workers[] = ['pid' => $pid, 'socket' => $pair[0]];
}

// Wait until both independent MySQL connections are ready before releasing
// either worker, so the final-slot attempts genuinely overlap.
foreach ($workers as $worker) {
    if (fread($worker['socket'], 1) !== 'R') {
        throw new RuntimeException('A MySQL concurrency worker did not become ready.');
    }
}
foreach ($workers as $worker) {
    if (fwrite($worker['socket'], 'G') !== 1) {
        throw new RuntimeException('Unable to release a MySQL concurrency worker.');
    }
}
$raceResults = [];
foreach ($workers as $worker) {
    $waited = pcntl_waitpid($worker['pid'], $status);
    $output = stream_get_contents($worker['socket']);
    fclose($worker['socket']);
    $decoded = json_decode($output, true);
    if (
        $waited !== $worker['pid'] ||
        !pcntl_wifexited($status) ||
        pcntl_wexitstatus($status) !== 0 ||
        !is_array($decoded)
    ) {
        throw new RuntimeException('A MySQL final-slot concurrency worker failed.');
    }
    $raceResults[] = $decoded['result'] ?? 'error';
}
// Reconnect in the parent after all forked workers have exited.
$pdo = new PDO($dsn, $user, $password, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);
$auth = new AuthMembership(
    $pdo,
    str_repeat('mysql-test-session-secret-', 2),
    static function () use (&$now): int {
        return $now;
    },
    3600,
    clientIp: '127.0.0.1'
);
$store = new PersistenceStore($pdo, $ownerId);

sort($raceResults);
mysql_check(
    $raceResults === ['created', 'rejected'],
    'two concurrent final-slot creates serialize: exactly one succeeds and one receives QUOTA_EXCEEDED'
);
mysql_check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = $raceOwnerId AND category = 'character' AND status = 'active'")->fetchColumn() === 5,
    'concurrent final-slot race leaves exactly five active quota slots'
);
mysql_check(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = $raceOwnerId AND kind = 'character'")->fetchColumn() === 5,
    'concurrent final-slot race persists exactly five character records'
);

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
