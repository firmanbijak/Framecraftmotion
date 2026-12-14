<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\Persistence\PersistenceStore;

require_once __DIR__ . '/../../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../../server/v9/persistence/PersistenceStore.php';
require_once __DIR__ . '/../../../backend/v9/QuotaService.php';

$GLOBALS['assertions'] = 0;
function integrationCheck(bool $condition, string $message): void
{
    $GLOBALS['assertions']++;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function integrationCharacterRaw(string $id, string $name = 'Character draft'): string
{
    return json_encode([
        'format' => 'framecraft.character',
        'schemaVersion' => 1,
        'id' => $id,
        'assetVersion' => 1,
        'name' => $name,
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
    ], JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
}

function integrationRegister(AuthMembership $auth, PDO $pdo, string $email): array
{
    $auth->register($email, 'Strong-Passphrase-42');
    $lookup = $pdo->prepare('SELECT id FROM fc_v9_users WHERE email = :email');
    $lookup->execute(['email' => $email]);
    $userId = (int) $lookup->fetchColumn();
    $token = $GLOBALS['integrationVerificationTokens'][$email] ?? null;
    if (!is_string($token)) {
        throw new RuntimeException('Fake verification sender did not capture the test token.');
    }
    $auth->verifyEmail(
        $token,
        static function (PDO $transaction, int $verifiedUserId): void {
            integrationCheck($transaction->inTransaction(), 'Quota callback shares the email-verification transaction.');
            V9QuotaService::ensureDefaultAssignment($transaction, $verifiedUserId);
        }
    );
    return ['user' => ['id' => (string) $userId, 'email' => $email]];
}

function integrationQuotaHandler(): callable
{
    return static function (PDO $transaction, int $userId, string $assetId, bool $creating): array {
        if ($creating) {
            return V9QuotaService::reserveCustomAssetSlot($transaction, $userId, 'character', $assetId);
        }
        V9QuotaService::requireCustomAssetSlot($transaction, $userId, 'character', $assetId);
        return ['ok' => true, 'code' => 'SLOT_OWNED'];
    };
}

integrationCheck(in_array('sqlite', PDO::getAvailableDrivers(), true), 'pdo_sqlite is required for the integration suite.');
$pdo = new PDO('sqlite::memory:');
$pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$pdo->exec('PRAGMA foreign_keys = ON');
$pdo->exec("CREATE TABLE fc_v9_users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, membership_tier TEXT NOT NULL DEFAULT 'free', account_status TEXT NOT NULL DEFAULT 'active', role TEXT NOT NULL DEFAULT 'user', created_at INTEGER NOT NULL)");
$pdo->exec('CREATE TABLE fc_v9_email_verifications (user_id INTEGER PRIMARY KEY, token_hash TEXT NOT NULL UNIQUE, expires_at INTEGER NOT NULL, sent_at INTEGER NOT NULL, FOREIGN KEY (user_id) REFERENCES fc_v9_users(id) ON DELETE CASCADE)');
$pdo->exec('CREATE TABLE fc_v9_auth_rate_limits (action_key TEXT NOT NULL, bucket_hash TEXT NOT NULL, attempts INTEGER NOT NULL, window_started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (action_key, bucket_hash))');
$pdo->exec('CREATE TABLE fc_v9_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, FOREIGN KEY (user_id) REFERENCES fc_v9_users(id) ON DELETE CASCADE)');
$pdo->exec("CREATE TABLE fc_v9_quota_assignments (user_id INTEGER PRIMARY KEY, plan_key TEXT NOT NULL, FOREIGN KEY (user_id) REFERENCES fc_v9_users(id) ON DELETE RESTRICT)");
$pdo->exec("CREATE TABLE fc_v9_asset_slots (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, category TEXT NOT NULL, asset_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'active', UNIQUE (user_id, category, asset_id), FOREIGN KEY (user_id) REFERENCES fc_v9_quota_assignments(user_id) ON DELETE RESTRICT)");
$pdo->exec("CREATE TABLE fc_v9_persistence_records (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL, record_id TEXT NOT NULL, status TEXT NOT NULL, raw_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE (user_id, kind, record_id), FOREIGN KEY (user_id) REFERENCES fc_v9_users(id) ON DELETE RESTRICT ON UPDATE RESTRICT)");

$now = 1700000000;
$GLOBALS['integrationVerificationTokens'] = [];
$auth = new AuthMembership(
    $pdo,
    str_repeat('s', 32),
    static function () use (&$now): int { return $now; },
    3600,
    static function (string $recipient, string $token): bool {
        $GLOBALS['integrationVerificationTokens'][$recipient] = $token;
        return true;
    },
    '203.0.113.10'
);
$regularRegistration = integrationRegister($auth, $pdo, 'regular@example.com');
$regularId = (int) $regularRegistration['user']['id'];
integrationCheck($pdo->query('SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = ' . $regularId)->fetchColumn() === 'regular', 'The real registration callback creates a default regular quota assignment.');
$regularLogin = $auth->login('regular@example.com', 'Strong-Passphrase-42');
$regularToken = $regularLogin['sessionToken'];
$regularCsrf = $regularLogin['csrfToken'];
$regularPrincipal = $auth->authenticate($regularToken)['principal'];
integrationCheck($regularPrincipal['user_id'] === $regularId, 'Authenticated principal supplies the persistence owner id.');
integrationCheck($auth->verifyCsrf($regularToken, $regularCsrf), 'AuthMembership accepts the valid session CSRF token.');
integrationCheck(!$auth->verifyCsrf($regularToken, str_repeat('0', 64)), 'AuthMembership rejects an invalid session CSRF token.');

$recordsBeforeInvalidAuth = (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records")->fetchColumn();
$invalidSessionRejected = false;
try {
    $auth->authenticate(str_repeat('z', 64));
} catch (AuthException $error) {
    $invalidSessionRejected = $error->errorCode === 'UNAUTHENTICATED' && $error->httpStatus === 401;
}
integrationCheck($invalidSessionRejected, 'An invalid opaque session is rejected as unauthenticated.');
integrationCheck(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records")->fetchColumn() === $recordsBeforeInvalidAuth,
    'Failed authentication cannot create a persistence record.'
);

$handler = integrationQuotaHandler();
$regularStore = new PersistenceStore($pdo, $regularPrincipal['user_id']);
$first = $regularStore->saveRecord('character', null, integrationCharacterRaw('regular_char_01'), $handler);
integrationCheck($first['status'] === 'REVIEW_REQUIRED', 'New character remains REVIEW_REQUIRED.');
integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$regularId} AND category = 'character' AND status = 'active'")->fetchColumn() === 1, 'Character create reserves one quota slot in the same persistence transaction.');
$regularStore->saveRecord('character', $first['id'], integrationCharacterRaw('regular_char_01', 'Updated draft'), $handler);
integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$regularId} AND category = 'character' AND status = 'active'")->fetchColumn() === 1, 'Character update verifies its existing owner slot and does not reserve a duplicate.');

$creatorRegistration = integrationRegister($auth, $pdo, 'creator@example.com');
$creatorId = (int) $creatorRegistration['user']['id'];
$pdo->exec("UPDATE fc_v9_quota_assignments SET plan_key = 'creator' WHERE user_id = {$creatorId}");
$creatorLogin = $auth->login('creator@example.com', 'Strong-Passphrase-42');
$creatorPrincipal = $auth->authenticate($creatorLogin['sessionToken'])['principal'];
$creatorStore = new PersistenceStore($pdo, $creatorPrincipal['user_id']);
integrationCheck($regularStore->readRecord('character', $first['id']) !== null, 'Owner can read the character record.');
integrationCheck($creatorStore->readRecord('character', $first['id']) === null, 'A different authenticated principal cannot read another owner record.');
$crossOwnerDenied = false;
try {
    $creatorStore->saveRecord('character', $first['id'], integrationCharacterRaw('regular_char_01'), $handler);
} catch (OutOfBoundsException $error) {
    $crossOwnerDenied = true;
}
integrationCheck($crossOwnerDenied, 'A different authenticated principal cannot update another owner record.');

$spoofed = json_decode(integrationCharacterRaw('spoofed_char'), true, 32, JSON_THROW_ON_ERROR);
$spoofed['user_id'] = $creatorId;
$spoofRejected = false;
try {
    $regularStore->saveRecord('character', null, json_encode($spoofed, JSON_THROW_ON_ERROR), $handler);
} catch (InvalidArgumentException $error) {
    $spoofRejected = true;
}
integrationCheck($spoofRejected, 'A request-body user_id claim cannot select a persistence owner.');

$pdo->exec("CREATE TRIGGER fail_character_insert BEFORE INSERT ON fc_v9_persistence_records WHEN NEW.raw_json LIKE '%insert-fail%' BEGIN SELECT RAISE(ABORT, 'injected persistence insert failure'); END");
$insertFailureRolledBack = false;
try {
    $creatorStore->saveRecord('character', null, integrationCharacterRaw('creator_insert_fail', 'insert-fail'), $handler);
} catch (PDOException $error) {
    $insertFailureRolledBack = true;
}
integrationCheck($insertFailureRolledBack, 'Injected persistence insert failure is surfaced.');
integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$creatorId} AND asset_id = 'creator_insert_fail'")->fetchColumn() === 0, 'Persistence insert failure rolls back the quota reservation.');
integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = {$creatorId} AND raw_json LIKE '%creator_insert_fail%'")->fetchColumn() === 0, 'Persistence insert failure leaves no record.');
$pdo->exec('DROP TRIGGER fail_character_insert');

$quotaCases = [
    ['userId' => $regularId, 'store' => $regularStore, 'limit' => 5, 'prefix' => 'regular_limit'],
    ['userId' => $creatorId, 'store' => $creatorStore, 'limit' => 15, 'prefix' => 'creator_limit'],
];
$proRegistration = integrationRegister($auth, $pdo, 'pro@example.com');
$proId = (int) $proRegistration['user']['id'];
$pdo->exec("UPDATE fc_v9_quota_assignments SET plan_key = 'pro' WHERE user_id = {$proId}");
$proLogin = $auth->login('pro@example.com', 'Strong-Passphrase-42');
$proPrincipal = $auth->authenticate($proLogin['sessionToken'])['principal'];
$proStore = new PersistenceStore($pdo, $proPrincipal['user_id']);
$quotaCases[] = ['userId' => $proId, 'store' => $proStore, 'limit' => 30, 'prefix' => 'pro_limit'];

foreach ($quotaCases as $case) {
    $already = (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$case['userId']} AND category = 'character' AND status = 'active'")->fetchColumn();
    for ($i = $already + 1; $i <= $case['limit']; $i++) {
        $assetId = $case['prefix'] . '_' . str_pad((string) $i, 2, '0', STR_PAD_LEFT);
        $case['store']->saveRecord('character', null, integrationCharacterRaw($assetId), $handler);
    }
    integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$case['userId']} AND category = 'character' AND status = 'active'")->fetchColumn() === $case['limit'], 'Tier ' . $case['limit'] . ' reserves exactly its configured character slot limit.');
    $overId = $case['prefix'] . '_over';
    $quotaRejected = false;
    try {
        $case['store']->saveRecord('character', null, integrationCharacterRaw($overId), $handler);
    } catch (DomainException $error) {
        $quotaRejected = $error->getMessage() === 'QUOTA_EXCEEDED';
    }
    integrationCheck($quotaRejected, 'Tier ' . $case['limit'] . ' rejects the first character above its limit.');
    integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = {$case['userId']} AND asset_id = '{$overId}'")->fetchColumn() === 0, 'Quota rejection rolls back the attempted slot.');
    integrationCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = {$case['userId']} AND raw_json LIKE '%{$overId}%'")->fetchColumn() === 0, 'Quota rejection writes no persistence record.');
}

$callbackRollback = false;
$auth->register('rollback-quota@example.com', 'Strong-Passphrase-42');
$rollbackToken = $GLOBALS['integrationVerificationTokens']['rollback-quota@example.com'];
try {
    $auth->verifyEmail($rollbackToken, static function (PDO $transaction, int $userId): void {
        V9QuotaService::ensureDefaultAssignment($transaction, $userId);
        throw new RuntimeException('INJECTED_QUOTA_CALLBACK_FAILURE');
    });
} catch (AuthException $error) {
    $callbackRollback = $error->errorCode === 'BACKEND_UNAVAILABLE';
}
integrationCheck($callbackRollback, 'Injected verification quota callback failure is surfaced fail-closed.');
integrationCheck(
    $pdo->query("SELECT account_status FROM fc_v9_users WHERE email = 'rollback-quota@example.com'")->fetchColumn() === 'pending_verification',
    'Verification callback failure leaves the account pending.'
);
integrationCheck(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_quota_assignments q INNER JOIN fc_v9_users u ON u.id = q.user_id WHERE u.email = 'rollback-quota@example.com'")->fetchColumn() === 0,
    'Verification callback failure rolls back the quota assignment row.'
);
integrationCheck(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_email_verifications WHERE token_hash = '" . hash('sha256', $rollbackToken) . "'")->fetchColumn() === 1,
    'Verification callback failure restores the unconsumed token.'
);

$orphanRejected = false;
try {
    $pdo->exec("INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json) VALUES (999999, 'character', 'rec_orphan', 'REVIEW_REQUIRED', '{}')");
} catch (PDOException $error) {
    $orphanRejected = true;
}
integrationCheck($orphanRejected, 'Persistence user foreign key rejects orphan records.');
$foreignKeys = $pdo->query('PRAGMA foreign_key_list(fc_v9_persistence_records)')->fetchAll(PDO::FETCH_ASSOC);
integrationCheck(count(array_filter($foreignKeys, static fn (array $row): bool => ($row['table'] ?? '') === 'fc_v9_users' && ($row['from'] ?? '') === 'user_id' && ($row['to'] ?? '') === 'id')) === 1, 'SQLite integration schema includes the persistence user foreign key.');

$persistenceUserFk = array_values(array_filter(
    $foreignKeys,
    static fn (array $row): bool => ($row['table'] ?? '') === 'fc_v9_users' && ($row['from'] ?? '') === 'user_id' && ($row['to'] ?? '') === 'id'
))[0] ?? null;
integrationCheck(
    is_array($persistenceUserFk) &&
    strtoupper((string) ($persistenceUserFk['on_delete'] ?? '')) === 'RESTRICT' &&
    strtoupper((string) ($persistenceUserFk['on_update'] ?? '')) === 'RESTRICT',
    'Persistence user foreign key uses explicit ON DELETE RESTRICT and ON UPDATE RESTRICT.'
);

$fkOwner = integrationRegister($auth, $pdo, 'fk-owner@example.com');
$fkOwnerId = (int) $fkOwner['user']['id'];
$pdo->prepare(
    "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
     VALUES (:user_id, 'project', 'rec_aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'DRAFT', '{}')"
)->execute(['user_id' => $fkOwnerId]);
$pdo->prepare('DELETE FROM fc_v9_quota_assignments WHERE user_id = :user_id')->execute(['user_id' => $fkOwnerId]);
$deleteRestricted = false;
try {
    $pdo->prepare('DELETE FROM fc_v9_users WHERE id = :user_id')->execute(['user_id' => $fkOwnerId]);
} catch (PDOException) {
    $deleteRestricted = true;
}
integrationCheck($deleteRestricted, 'A persistence record prevents deletion of its owning user.');
$updateRestricted = false;
try {
    $pdo->prepare('UPDATE fc_v9_users SET id = id + 1000 WHERE id = :user_id')->execute(['user_id' => $fkOwnerId]);
} catch (PDOException) {
    $updateRestricted = true;
}
integrationCheck($updateRestricted, 'A persistence record prevents changing its owning user ID.');

$root = dirname(__DIR__, 3);
$api = file_get_contents($root . '/api/v9/persistence.php');
$schema = file_get_contents($root . '/backend/v9/persistence-schema.sql');
integrationCheck(is_string($api) && is_string($schema), 'Persistence integration source files are readable.');
integrationCheck(str_contains($api, 'V9Database::connect()') && str_contains($api, '$auth->authenticate($sessionToken)'), 'Persistence API uses the shared database factory and AuthMembership principal.');
integrationCheck(str_contains($api, '$auth->verifyCsrf($sessionToken, $requestToken)'), 'Persistence API uses AuthMembership CSRF verification.');
integrationCheck(str_contains($api, 'HTTP_ORIGIN') && str_contains($api, 'hash_equals($appOrigin, $origin)'), 'Persistence API enforces exact configured Origin.');
integrationCheck(!str_contains($api, 'new PDO(') && !str_contains($api, 'session_start(') && !str_contains($api, "\$_SESSION"), 'Persistence API has no private PDO or native PHP session path.');
integrationCheck(str_contains($api, 'V9QuotaService::reserveCustomAssetSlot'), 'Persistence API wires the shared quota reservation primitive.');

$cookieGuardPosition = strpos($api, "fc_v9_persistence_json(401, ['ok' => false, 'code' => 'UNAUTHENTICATED'])");
$databaseConnectPosition = strpos($api, 'V9Database::connect()');
integrationCheck(
    is_int($cookieGuardPosition) && is_int($databaseConnectPosition) && $cookieGuardPosition < $databaseConnectPosition,
    'A missing __Host-fc_session is rejected before opening the database.'
);
integrationCheck(str_contains($schema, 'REFERENCES fc_v9_users (id)') && str_contains($schema, 'ON DELETE RESTRICT ON UPDATE RESTRICT'), 'MySQL persistence schema declares the explicit user foreign key policy.');

echo 'V9 persistence/auth/quota integration: ' . $GLOBALS['assertions'] . " assertions passed. SQLite only; MySQL row-lock concurrency is not covered.\n";
