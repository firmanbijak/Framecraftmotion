<?php
declare(strict_types=1);

use Framecraft\\V9\\AuthException;
use Framecraft\\V9\\AuthMembership;
use Framecraft\\V9\\GoogleOAuthStore;

require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';

function mysqlOauthCheck(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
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
$target = $pdo->query('SELECT DATABASE() AS database_name, @@port AS server_port')->fetch();
mysqlOauthCheck(
    is_array($target) && ($target['database_name'] ?? null) === 'framecraft_test' &&
    (int) ($target['server_port'] ?? 0) === 3306,
    'connected to the explicitly disposable framecraft_test database on port 3306'
);

$pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
try {
    foreach (['fc_v9_google_limits', 'fc_v9_auth_rate_limits', 'fc_v9_sessions', 'fc_v9_users'] as $table) {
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
$pdo->exec(
    "CREATE TABLE fc_v9_auth_rate_limits (
        action_key VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        attempts INT UNSIGNED NOT NULL,
        window_started_at BIGINT NOT NULL,
        updated_at BIGINT NOT NULL,
        PRIMARY KEY (action_key, bucket_hash)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
);
$pdo->exec(
    "CREATE TABLE fc_v9_google_limits (
        bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
        window_start BIGINT NOT NULL,
        attempts INT UNSIGNED NOT NULL,
        PRIMARY KEY (bucket_hash, window_start)
     ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4"
);

$engines = $pdo->query(
    "SELECT TABLE_NAME, ENGINE FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME IN ('fc_v9_users','fc_v9_sessions','fc_v9_auth_rate_limits','fc_v9_google_limits')"
)->fetchAll(PDO::FETCH_KEY_PAIR);
mysqlOauthCheck(count($engines) === 4 && count(array_filter($engines, static fn ($engine): bool => $engine === 'InnoDB')) === 4,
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

    echo "V9 Google OAuth MySQL/InnoDB concurrency: 12 simultaneous requests; IP 10 allowed/2 denied; account 5 password checks/5 denied; PASS.\n";
} finally {
    if (is_file($barrier)) {
        unlink($barrier);
    }
    if ($pdo instanceof PDO) {
        $pdo->exec('SET FOREIGN_KEY_CHECKS = 0');
        try {
            foreach (['fc_v9_google_limits', 'fc_v9_auth_rate_limits', 'fc_v9_sessions', 'fc_v9_users'] as $table) {
                $pdo->exec('DROP TABLE IF EXISTS ' . $table);
            }
        } finally {
            $pdo->exec('SET FOREIGN_KEY_CHECKS = 1');
        }
    }
}
