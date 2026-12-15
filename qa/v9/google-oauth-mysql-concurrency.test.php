<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\GoogleOAuthStore;

require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';

function mysqlOauthCheck(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function mysqlOauthEnableStrictMode(PDO $pdo): void
{
    $pdo->exec("SET SESSION sql_mode = CONCAT_WS(',', @@SESSION.sql_mode, 'STRICT_ALL_TABLES')");
    $sqlMode = (string) $pdo->query('SELECT @@SESSION.sql_mode')->fetchColumn();
    mysqlOauthCheck(str_contains($sqlMode, 'STRICT_ALL_TABLES'), 'strict MySQL SQL mode is enabled');
}

$dsn = getenv('FC_TEST_DB_DSN');
$dbUser = getenv('FC_TEST_DB_USER');
$dbPassword = getenv('FC_TEST_DB_PASSWORD');
if (
    getenv('GITHUB_ACTIONS') !== 'true' || getenv('CI') !== 'true' ||
    getenv('FC_TEST_DB_DISPOSABLE') !== '1' ||
    $dsn !== 'mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4' ||
    $dbUser !== 'root' || $dbPassword !== 'root'
) {
    throw new RuntimeException('Refusing destructive setup: only the disposable GitHub Actions loopback framecraft_test database is allowed.');
}
if (!extension_loaded('pdo_mysql') || !extension_loaded('pcntl')) {
    throw new RuntimeException('The MySQL concurrency test requires PDO MySQL and pcntl.');
}

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];
$pdo = new PDO($dsn, $dbUser, $dbPassword, $options);
mysqlOauthEnableStrictMode($pdo);
$target = $pdo->query('SELECT DATABASE() AS database_name, @@port AS server_port')->fetch();
mysqlOauthCheck(
    is_array($target) && ($target['database_name'] ?? null) === 'framecraft_test' &&
    (int) ($target['server_port'] ?? 0) === 3306,
    'connected to the explicitly disposable framecraft_test database on port 3306'
);

$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
try {
    foreach (['fc_v9_google_flows', 'fc_v9_google_limits', 'fc_v9_auth_rate_limits', 'fc_v9_sessions', 'fc_v9_users'] as $table) {
        $pdo->exec('DROP TABLE IF EXISTS ' . $table);
    }
} finally {
    $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
}

$pdo->exec(
    "CREATE TABLE fc_v9_users (
        id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
        email VARCHAR(254) NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        membership_tier VARCHAR(32) NOT NULL DEFAULT 'free',
        account_status VARCHAR(32) NOT NULL DEFAULT 'active',
        role VARCHAR(32) NOT NULL DEFAULT 'user',
        created_at BIGINT NOT NULL,
        PRIMARY KEY (id),
        UNIQUE KEY uq_fc_v9_users_email (email)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
);
$pdo->exec(
    "CREATE TABLE fc_v9_sessions (
        token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        user_id BIGINT UNSIGNED NOT NULL,
        expires_at BIGINT NOT NULL,
        created_at BIGINT NOT NULL,
        PRIMARY KEY (token_hash),
        KEY ix_fc_v9_sessions_user (user_id)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
);
$canonicalSchema = file_get_contents(__DIR__ . '/../../server/v9/schema.sql');
if (
    !is_string($canonicalSchema) ||
    preg_match('/CREATE TABLE IF NOT EXISTS fc_v9_auth_rate_limits\s*\([\s\S]*?\)\s*ENGINE=InnoDB[^;]*;/i', $canonicalSchema, $rateLimitDdl) !== 1
) {
    throw new RuntimeException('Unable to load the canonical V9 auth rate-limit table DDL.');
}
$pdo->exec($rateLimitDdl[0]);
$actionKeyLength = (int) $pdo->query(
    "SELECT CHARACTER_MAXIMUM_LENGTH FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'fc_v9_auth_rate_limits'
       AND COLUMN_NAME = 'action_key'"
)->fetchColumn();
mysqlOauthCheck($actionKeyLength === 32, 'concurrency fixture uses canonical schema action_key VARCHAR(32)');
foreach (['fc_v9_google_flows', 'fc_v9_google_limits'] as $tableName) {
    $pattern = '/CREATE TABLE IF NOT EXISTS ' . preg_quote($tableName, '/') . '\s*\([\s\S]*?\)\s*ENGINE=InnoDB[^;]*;/i';
    if (preg_match($pattern, $canonicalSchema, $tableDdl) !== 1) {
        throw new RuntimeException('Unable to load canonical DDL for ' . $tableName . '.');
    }
    $pdo->exec($tableDdl[0]);
}

$engines = $pdo->query(
    "SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN ('fc_v9_users','fc_v9_sessions','fc_v9_auth_rate_limits','fc_v9_google_flows','fc_v9_google_limits')"
)->fetchAll(PDO::FETCH_KEY_PAIR);
mysqlOauthCheck(count($engines) === 5 && count(array_filter($engines, static fn ($engine): bool => $engine === 'InnoDB')) === 5,
    'all OAuth limiter and session fixture tables use InnoDB');

$secret = str_repeat('g', 32);
$now = time();
$passwordHash = password_hash('LinkPass12345', PASSWORD_DEFAULT);
if (!is_string($passwordHash)) {
    throw new RuntimeException('Unable to create the disposable test password hash.');
}
$insertUser = $pdo->prepare(
    "INSERT INTO fc_v9_users (email,password_hash,membership_tier,account_status,role,created_at)
     VALUES ('oauth-mysql-concurrency@example.test',:password_hash,'free','active','user',:created_at)"
);
$insertUser->execute(['password_hash' => $passwordHash, 'created_at' => $now]);
$userId = (int) $pdo->lastInsertId();

$tokens = [];
$insertSession = $pdo->prepare(
    'INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at)
     VALUES (:token_hash,:user_id,:expires_at,:created_at)'
);
for ($i = 0; $i < 12; $i++) {
    $token = bin2hex(random_bytes(32));
    $tokens[] = $token;
    $insertSession->execute([
        'token_hash' => hash_hmac('sha256', $token, $secret),
        'user_id' => $userId,
        'expires_at' => $now + 3600,
        'created_at' => $now,
    ]);
}
$pdo = null;

$barrier = sys_get_temp_dir() . '/fc-google-mysql-' . bin2hex(random_bytes(8));
$children = [];
try {
    foreach ($tokens as $token) {
        $pid = pcntl_fork();
        if ($pid === -1) {
            throw new RuntimeException('Unable to fork a concurrent OAuth limiter worker.');
        }
        if ($pid === 0) {
            $deadline = microtime(true) + 10;
            while (!is_file($barrier) && microtime(true) < $deadline) {
                usleep(1000);
            }
            if (!is_file($barrier)) {
                exit(20);
            }
            try {
                $db = new PDO($dsn, $dbUser, $dbPassword, $options);
                mysqlOauthEnableStrictMode($db);
                // Match the API route order: reserve the server-observed IP budget before re-auth.
                $googleStore = new GoogleOAuthStore($db, $secret);
                if (!$googleStore->allowIp('start', '203.0.113.44')) {
                    exit(4);
                }
                $service = new AuthMembership($db, $secret, null, 3600, null, null);
                $service->reauthenticateForGoogleLink($token, 'WrongPassword');
                exit(10); // Wrong credentials must never be accepted.
            } catch (AuthException $error) {
                if ($error->errorCode === 'GOOGLE_OAUTH_FAILED') {
                    exit(0); // Reached password verification; wrong password was rejected.
                }
                if ($error->errorCode === 'RATE_LIMITED') {
                    exit(2); // Account-wide re-auth budget stopped the request.
                }
                fwrite(STDERR, 'Unexpected auth result: ' . $error->errorCode . PHP_EOL);
                exit(3);
            } catch (Throwable $error) {
                fwrite(STDERR, 'Unexpected worker error: ' . get_class($error) . PHP_EOL);
                exit(3);
            }
        }
        $children[$pid] = true;
    }

    // Release all workers together so unique-key updates contend on the same InnoDB buckets.
    file_put_contents($barrier, 'go', LOCK_EX);
    $counts = ['password_reached' => 0, 'account_limited' => 0, 'ip_limited' => 0];
    foreach (array_keys($children) as $pid) {
        $waited = pcntl_waitpid($pid, $status);
        if ($waited !== $pid || !pcntl_wifexited($status)) {
            throw new RuntimeException('A concurrent OAuth limiter worker did not exit normally.');
        }
        $code = pcntl_wexitstatus($status);
        if ($code === 0) $counts['password_reached']++;
        elseif ($code === 2) $counts['account_limited']++;
        elseif ($code === 4) $counts['ip_limited']++;
        else throw new RuntimeException('Unexpected OAuth limiter worker exit code: ' . $code);
    }

    $pdo = new PDO($dsn, $dbUser, $dbPassword, $options);
    mysqlOauthEnableStrictMode($pdo);
    $ipAttempts = (int) $pdo->query('SELECT attempts FROM fc_v9_google_limits')->fetchColumn();
    $accountAttempts = (int) $pdo->query(
        "SELECT attempts FROM fc_v9_auth_rate_limits WHERE action_key = 'g_link_reauth'"
    )->fetchColumn();
    $sessionRows = (int) $pdo->query(
        "SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key = 'g_link_reauth_session'"
    )->fetchColumn();

    mysqlOauthCheck($counts['password_reached'] === 5, 'exactly five concurrent requests reach password verification');
    mysqlOauthCheck($counts['account_limited'] === 5, 'five additional IP-allowed requests hit the account budget');
    mysqlOauthCheck($counts['ip_limited'] === 2, 'two concurrent requests are stopped by the per-IP budget');
    mysqlOauthCheck($ipAttempts === 11, 'InnoDB IP bucket saturates at limit plus one');
    mysqlOauthCheck($accountAttempts === 6, 'InnoDB account bucket saturates at limit plus one');
    mysqlOauthCheck($sessionRows === 5, 'only requests admitted by the account budget reserve session buckets');

    // Reset only the disposable test buckets, then race four requests on the same active session.
    // Account/IP budgets allow all four; the 3-per-session bucket must stop exactly one.
    $pdo->exec("DELETE FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth', 'g_link_reauth_session')");
    $pdo = null;
    $sessionTokens = array_fill(0, 4, $tokens[0]);
    if (is_file($barrier)) {
        unlink($barrier);
    }
    $sessionChildren = [];
    foreach ($sessionTokens as $token) {
        $pid = pcntl_fork();
        if ($pid === -1) {
            throw new RuntimeException('Unable to fork a same-session OAuth limiter worker.');
        }
        if ($pid === 0) {
            $deadline = microtime(true) + 10;
            while (!is_file($barrier) && microtime(true) < $deadline) {
                usleep(1000);
            }
            if (!is_file($barrier)) {
                exit(20);
            }
            try {
                $db = new PDO($dsn, $dbUser, $dbPassword, $options);
                mysqlOauthEnableStrictMode($db);
                $googleStore = new GoogleOAuthStore($db, $secret);
                if (!$googleStore->allowIp('start', '203.0.113.45')) {
                    exit(4);
                }
                $service = new AuthMembership($db, $secret, null, 3600, null, null);
                $service->reauthenticateForGoogleLink($token, 'WrongPassword');
                exit(10);
            } catch (AuthException $error) {
                if ($error->errorCode === 'GOOGLE_OAUTH_FAILED') {
                    exit(0); // Passed both budgets and reached password verification.
                }
                if ($error->errorCode === 'RATE_LIMITED') {
                    exit(2); // The same-session 3-attempt budget stopped this request.
                }
                fwrite(STDERR, 'Unexpected same-session auth result: ' . $error->errorCode . PHP_EOL);
                exit(3);
            } catch (Throwable $error) {
                fwrite(STDERR, 'Unexpected same-session worker error: ' . get_class($error) . PHP_EOL);
                exit(3);
            }
        }
        $sessionChildren[$pid] = true;
    }

    file_put_contents($barrier, 'go', LOCK_EX);
    $sessionCounts = ['password_reached' => 0, 'session_limited' => 0, 'ip_limited' => 0];
    foreach (array_keys($sessionChildren) as $pid) {
        $waited = pcntl_waitpid($pid, $status);
        if ($waited !== $pid || !pcntl_wifexited($status)) {
            throw new RuntimeException('A same-session OAuth limiter worker did not exit normally.');
        }
        $code = pcntl_wexitstatus($status);
        if ($code === 0) $sessionCounts['password_reached']++;
        elseif ($code === 2) $sessionCounts['session_limited']++;
        elseif ($code === 4) $sessionCounts['ip_limited']++;
        else throw new RuntimeException('Unexpected same-session worker exit code: ' . $code);
    }

    $pdo = new PDO($dsn, $dbUser, $dbPassword, $options);
    mysqlOauthEnableStrictMode($pdo);
    $sessionAttempts = $pdo->query(
        "SELECT attempts FROM fc_v9_auth_rate_limits WHERE action_key = 'g_link_reauth_session'"
    )->fetchColumn();
    $sameSessionAccountAttempts = $pdo->query(
        "SELECT attempts FROM fc_v9_auth_rate_limits WHERE action_key = 'g_link_reauth'"
    )->fetchColumn();
    mysqlOauthCheck($sessionCounts['password_reached'] === 3, 'exactly three same-session requests reach password verification');
    mysqlOauthCheck($sessionCounts['session_limited'] === 1, 'the fourth same-session request is rate limited');
    mysqlOauthCheck($sessionCounts['ip_limited'] === 0, 'same-session test requests all pass the independent IP budget');
    mysqlOauthCheck((int) $sessionAttempts === 4, 'canonical VARCHAR column stores the full same-session bucket key and four attempts');
    mysqlOauthCheck((int) $sameSessionAccountAttempts === 4, 'all four same-session requests pass the separate account budget');

    // Simulate an existing installation and prove the manual migration upgrades it safely twice.
    $pdo->exec('DROP TABLE fc_v9_auth_rate_limits');
    $pdo->exec(
        "CREATE TABLE fc_v9_auth_rate_limits (
            action_key VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
            attempts SMALLINT UNSIGNED NOT NULL,
            window_started_at BIGINT NOT NULL,
            updated_at BIGINT UNSIGNED NOT NULL,
            PRIMARY KEY (action_key, bucket_hash),
            KEY idx_fc_v9_auth_rate_limits_updated (updated_at)
         ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
    );
    $migrationSql = file_get_contents(__DIR__ . '/../../server/v9/auth-rate-limits-migration.sql');
    if (!is_string($migrationSql)) {
        throw new RuntimeException('Unable to load the V9 auth rate-limit migration.');
    }
    $applyMigration = static function () use ($pdo, $migrationSql): void {
        foreach (explode(';', $migrationSql) as $statement) {
            $statement = trim($statement);
            if ($statement !== '') {
                $pdo->exec($statement);
            }
        }
    };
    $applyMigration();
    $applyMigration();
    $migratedActionKeyLength = (int) $pdo->query(
        "SELECT CHARACTER_MAXIMUM_LENGTH FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'fc_v9_auth_rate_limits'
           AND COLUMN_NAME = 'action_key'"
    )->fetchColumn();
    mysqlOauthCheck($migratedActionKeyLength === 32, 'idempotent migration upgrades an existing VARCHAR(16) column to VARCHAR(32)');
    $migrationInsert = $pdo->prepare(
        'INSERT INTO fc_v9_auth_rate_limits
            (action_key, bucket_hash, attempts, window_started_at, updated_at)
         VALUES (:action_key, :bucket_hash, 1, 1000, 1000)'
    );
    $migrationInsert->execute([
        'action_key' => 'g_link_reauth_session',
        'bucket_hash' => str_repeat('a', 64),
    ]);
    $storedMigrationKey = $pdo->query('SELECT action_key FROM fc_v9_auth_rate_limits')->fetchColumn();
    mysqlOauthCheck($storedMigrationKey === 'g_link_reauth_session', 'migrated strict-mode schema round-trips the full 21-character session key');


    // Exercise the actual MySQL DELETE/LIMIT path against canonical production DDL.
    $pdo->exec('DELETE FROM fc_v9_google_flows');
    $pdo->exec('DELETE FROM fc_v9_google_limits');
    $pdo->exec('DELETE FROM fc_v9_auth_rate_limits');
    $cleanupNow = time() + 10000;
    $cleanupStore = new GoogleOAuthStore($pdo, $secret, static fn (): int => $cleanupNow);

    $flowInsert = $pdo->prepare(
        'INSERT INTO fc_v9_google_flows
            (state_hash,binding_hash,verifier,nonce,expires_at,purpose,user_id,session_token_hash)
         VALUES (:state,:binding,:verifier,:nonce,:expires,:purpose,NULL,NULL)'
    );
    for ($i = 1; $i <= 3; $i++) {
        $flowInsert->execute([
            'state' => hash('sha256', 'mysql-expired-flow-' . $i),
            'binding' => hash('sha256', 'mysql-expired-binding-' . $i),
            'verifier' => str_repeat('v', 43),
            'nonce' => str_repeat('n', 43),
            'expires' => $cleanupNow - 1,
            'purpose' => 'login',
        ]);
    }
    $flowInsert->execute([
        'state' => hash('sha256', 'mysql-active-flow'),
        'binding' => hash('sha256', 'mysql-active-binding'),
        'verifier' => str_repeat('v', 43),
        'nonce' => str_repeat('n', 43),
        'expires' => $cleanupNow + 1,
        'purpose' => 'login',
    ]);

    $googleLimitInsert = $pdo->prepare(
        'INSERT INTO fc_v9_google_limits (bucket_hash,window_start,attempts) VALUES (:bucket,:window,1)'
    );
    for ($i = 1; $i <= 3; $i++) {
        $googleLimitInsert->execute([
            'bucket' => hash('sha256', 'mysql-expired-google-limit-' . $i),
            'window' => $cleanupNow - 900,
        ]);
    }
    $googleLimitInsert->execute([
        'bucket' => hash('sha256', 'mysql-active-google-limit'),
        'window' => $cleanupNow - 899,
    ]);

    $authLimitInsert = $pdo->prepare(
        'INSERT INTO fc_v9_auth_rate_limits
            (action_key,bucket_hash,attempts,window_started_at,updated_at)
         VALUES (:action,:bucket,1,:window,:updated)'
    );
    for ($i = 1; $i <= 3; $i++) {
        $authLimitInsert->execute([
            'action' => $i % 2 === 0 ? 'g_link_reauth_session' : 'g_link_reauth',
            'bucket' => hash('sha256', 'mysql-expired-link-limit-' . $i),
            'window' => $cleanupNow - 900,
            'updated' => $cleanupNow - 900,
        ]);
    }
    foreach (['g_link_reauth', 'g_link_reauth_session'] as $action) {
        $authLimitInsert->execute([
            'action' => $action,
            'bucket' => hash('sha256', 'mysql-active-link-limit-' . $action),
            'window' => $cleanupNow - 899,
            'updated' => $cleanupNow - 1,
        ]);
    }
    $loginBucket = hash('sha256', 'mysql-unrelated-login-limit');
    $registerBucket = hash('sha256', 'mysql-unrelated-register-limit');
    foreach (['login' => $loginBucket, 'register' => $registerBucket] as $action => $bucket) {
        $authLimitInsert->execute([
            'action' => $action,
            'bucket' => $bucket,
            'window' => $cleanupNow - 10000,
            'updated' => $cleanupNow - 10000,
        ]);
    }

    $cleanupFirst = $cleanupStore->purgeExpired(2);
    mysqlOauthCheck($cleanupFirst === ['flows' => 2, 'google_limits' => 2, 'link_rate_limits' => 2],
        'MySQL cleanup is bounded to two rows per table and deletes expired OAuth records');
    $cleanupCutoff = $cleanupNow - 900;
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at <= {$cleanupNow}")->fetchColumn() === 1,
        'MySQL first cleanup leaves one expired flow for the next run');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start <= {$cleanupCutoff}")->fetchColumn() === 1,
        'MySQL first cleanup leaves one expired Google limiter row for the next run');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at <= {$cleanupCutoff}")->fetchColumn() === 1,
        'MySQL first cleanup leaves one expired link limiter row for the next run');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('login','register')")->fetchColumn() === 2,
        'MySQL cleanup preserves unrelated login and register limiter rows');

    $cleanupSecond = $cleanupStore->purgeExpired(2);
    mysqlOauthCheck($cleanupSecond === ['flows' => 1, 'google_limits' => 1, 'link_rate_limits' => 1],
        'MySQL follow-up cleanup removes the remaining expired rows');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at <= {$cleanupNow}")->fetchColumn() === 0 &&
        (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start <= {$cleanupCutoff}")->fetchColumn() === 0 &&
        (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at <= {$cleanupCutoff}")->fetchColumn() === 0,
        'MySQL bounded cleanup removes every expired OAuth flow and limiter row');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at > {$cleanupNow}")->fetchColumn() === 1 &&
        (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start > {$cleanupCutoff}")->fetchColumn() === 1,
        'MySQL cleanup preserves active flow and limiter windows');
    mysqlOauthCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at > {$cleanupCutoff}")->fetchColumn() === 2,
        'MySQL cleanup preserves active Google link re-auth limiter rows across repeated runs');

    echo "V9 Google OAuth MySQL/InnoDB concurrency + expiry cleanup: strict mode + canonical schema; IP 10/2; account 5/5; same session 3/1; idempotent legacy migration; bounded purge flows/google/link-limits 2+1; PASS.\n";
} finally {
    if (is_file($barrier)) {
        unlink($barrier);
    }
    if ($pdo instanceof PDO) {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        try {
            foreach (['fc_v9_google_flows', 'fc_v9_google_limits', 'fc_v9_auth_rate_limits', 'fc_v9_sessions', 'fc_v9_users'] as $table) {
                $pdo->exec('DROP TABLE IF EXISTS ' . $table);
            }
        } finally {
            $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
    }
}
