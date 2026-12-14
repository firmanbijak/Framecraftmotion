<?php
declare(strict_types=1);

use Framecraft\V9\AuthMembership;

require_once __DIR__ . '/../../../server/v9/AuthMembership.php';

$GLOBALS['httpAssertions'] = 0;

function http_check(bool $condition, string $message): void
{
    $GLOBALS['httpAssertions']++;
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function http_expect(array $response, int $expectedStatus, string $expectedCode, string $message): void
{
    $status = $response[0] ?? 0;
    $payload = $response[1] ?? null;
    http_check(
        $status === $expectedStatus &&
        is_array($payload) &&
        ($payload['code'] ?? null) === $expectedCode,
        $message . ' (received HTTP ' . $status . ', code ' . (is_array($payload) ? (string) ($payload['code'] ?? 'missing') : 'invalid-json') . ')'
    );
}

function http_request(string $url, array $headers, string $body): array
{
    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => implode("\r\n", $headers),
            'content' => $body,
            'ignore_errors' => true,
            'timeout' => 8,
        ],
    ]);
    $response = @file_get_contents($url, false, $context);
    $statusLine = $http_response_header[0] ?? '';
    if (!preg_match('/\\s([0-9]{3})\\s/', $statusLine, $matches)) {
        return [0, null];
    }
    $payload = is_string($response) ? json_decode($response, true) : null;
    return [(int) $matches[1], $payload];
}

function http_next_port(): int
{
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $error);
    if (!is_resource($socket)) {
        throw new RuntimeException('Unable to reserve a local HTTP test port: ' . $error);
    }
    $address = stream_socket_get_name($socket, false);
    fclose($socket);
    if (!is_string($address) || !preg_match('/:(\\d+)$/', $address, $matches)) {
        throw new RuntimeException('Unable to read the local HTTP test port.');
    }
    return (int) $matches[1];
}

function http_start_server(string $root, bool $https): array
{
    $port = http_next_port();
    putenv('FC_APP_ORIGIN=https://127.0.0.1:' . $port);
    putenv('FC_TEST_HTTPS=' . ($https ? '1' : '0'));
    $router = $root . '/router.php';
    $command = [PHP_BINARY, '-S', '127.0.0.1:' . $port, '-t', $root, $router];
    $descriptors = [
        0 => ['pipe', 'r'],
        1 => ['file', '/dev/null', 'a'],
        2 => ['file', '/dev/null', 'a'],
    ];
    $pipes = [];
    $process = proc_open($command, $descriptors, $pipes, $root);
    if (!is_resource($process)) {
        throw new RuntimeException('Unable to start the isolated PHP HTTP server.');
    }
    if (isset($pipes[0]) && is_resource($pipes[0])) {
        fclose($pipes[0]);
    }

    $ready = false;
    for ($attempt = 0; $attempt < 50; $attempt++) {
        $socket = @stream_socket_client('tcp://127.0.0.1:' . $port, $errno, $error, 0.2);
        if (is_resource($socket)) {
            fclose($socket);
            $ready = true;
            break;
        }
        usleep(100000);
    }
    if (!$ready) {
        proc_terminate($process);
        proc_close($process);
        throw new RuntimeException('The isolated PHP HTTP server did not become ready.');
    }
    return [$process, $port];
}

function http_remove_tree(string $path): void
{
    if (!is_dir($path)) {
        return;
    }
    $items = new RecursiveIteratorIterator(
        new RecursiveDirectoryIterator($path, FilesystemIterator::SKIP_DOTS),
        RecursiveIteratorIterator::CHILD_FIRST
    );
    foreach ($items as $item) {
        if ($item->isDir() && !$item->isLink()) {
            rmdir($item->getPathname());
        } else {
            unlink($item->getPathname());
        }
    }
    rmdir($path);
}

function http_counts(string $dsn, string $user, string $password, int $userId): array
{
    $pdo = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $records = $pdo->prepare('SELECT COUNT(*) FROM fc_v9_persistence_records WHERE user_id = :user_id');
    $records->execute(['user_id' => $userId]);
    $slots = $pdo->prepare('SELECT COUNT(*) FROM fc_v9_asset_slots WHERE user_id = :user_id');
    $slots->execute(['user_id' => $userId]);
    return [(int) $records->fetchColumn(), (int) $slots->fetchColumn()];
}

function http_expect_no_write(
    string $label,
    string $url,
    array $headers,
    string $body,
    int $expectedStatus,
    string $expectedCode,
    string $dsn,
    string $user,
    string $password,
    int $userId
): void {
    $before = http_counts($dsn, $user, $password, $userId);
    http_expect(http_request($url, $headers, $body), $expectedStatus, $expectedCode, $label);
    http_check(
        http_counts($dsn, $user, $password, $userId) === $before,
        $label . ' causes no persistence-record or quota-slot write'
    );
}

$dsn = getenv('FC_TEST_DB_DSN');
$user = getenv('FC_TEST_DB_USER');
$password = getenv('FC_TEST_DB_PASSWORD');
$expectedTestDsn = 'mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4';
if (
    getenv('GITHUB_ACTIONS') !== 'true' ||
    getenv('CI') !== 'true' ||
    getenv('FC_TEST_DB_DISPOSABLE') !== '1' ||
    !is_string($dsn) || !hash_equals($expectedTestDsn, $dsn) ||
    $user !== 'root' || $password !== 'root'
) {
    throw new RuntimeException('Refusing HTTP persistence tests outside the isolated GitHub Actions framecraft_test service.');
}

$pdo = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
if ($pdo->query('SELECT DATABASE()')->fetchColumn() !== 'framecraft_test') {
    throw new RuntimeException('Refusing HTTP persistence tests outside framecraft_test.');
}

$sessionSecret = bin2hex(random_bytes(32));
$auth = new AuthMembership($pdo, $sessionSecret);
$email = 'http-' . bin2hex(random_bytes(6)) . '@example.test';
$registered = $auth->register(
    $email,
    'Strong-Passphrase-42',
    static function (PDO $transaction, int $userId): void {
        // Project persistence does not consume quota; registration remains transaction-bound.
    }
);
$userId = (int) $registered['user']['id'];
$login = $auth->login($email, 'Strong-Passphrase-42');
$expiredLogin = $auth->login($email, 'Strong-Passphrase-42');
$revokedLogin = $auth->login($email, 'Strong-Passphrase-42');
$disabledLogin = $auth->login($email, 'Strong-Passphrase-42');
$pdo->prepare('UPDATE fc_v9_sessions SET expires_at = :expires_at WHERE token_hash = :token_hash')->execute([
    'expires_at' => time() - 1,
    'token_hash' => hash_hmac('sha256', $expiredLogin['sessionToken'], $sessionSecret),
]);
$auth->logout($revokedLogin['sessionToken']);
$sessionToken = $login['sessionToken'];
$csrfToken = $login['csrfToken'];


$repositoryRoot = dirname(__DIR__, 3);
$tempRoot = sys_get_temp_dir() . '/framecraft-v9-http-' . bin2hex(random_bytes(8));
foreach ([
    $tempRoot . '/api/v9',
    $tempRoot . '/server/v9/persistence',
] as $directory) {
    if (!mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Unable to create isolated HTTP test tree.');
    }
}

foreach ([
    [$repositoryRoot . '/api/v9/persistence.php', $tempRoot . '/api/v9/persistence.php'],
    [$repositoryRoot . '/server/v9/Database.php', $tempRoot . '/server/v9/Database.php'],
    [$repositoryRoot . '/server/v9/AuthMembership.php', $tempRoot . '/server/v9/AuthMembership.php'],
    [$repositoryRoot . '/server/v9/persistence/PersistenceStore.php', $tempRoot . '/server/v9/persistence/PersistenceStore.php'],
] as [$source, $destination]) {
    if (!copy($source, $destination)) {
        http_remove_tree($tempRoot);
        throw new RuntimeException('Unable to prepare isolated HTTP endpoint source.');
    }
}

$config = file_get_contents($repositoryRoot . '/server/v9/provider-config.php');
$disabledFlag = 'const FRAMECRAFT_V9_BACKEND_ENABLED = false;';
$enabledFlag = 'const FRAMECRAFT_V9_BACKEND_ENABLED = true;';
if (!is_string($config) || substr_count($config, $disabledFlag) !== 1) {
    http_remove_tree($tempRoot);
    throw new RuntimeException('Unable to prepare the isolated test-only backend gate.');
}
// This modified config exists only in the temporary test tree. The repository
// config and all production flags remain unchanged; paid/provider stay false.
$config = str_replace($disabledFlag, $enabledFlag, $config);
if (file_put_contents($tempRoot . '/server/v9/provider-config.php', $config) === false) {
    http_remove_tree($tempRoot);
    throw new RuntimeException('Unable to write the isolated test-only backend config.');
}

$routerSource = <<<'ROUTER'
<?php
declare(strict_types=1);
$path = parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH);
if (!is_string($path)) {
    http_response_code(400);
    return true;
}
$root = realpath(__DIR__);
$target = realpath(__DIR__ . $path);
if ($root === false || $target === false || !str_starts_with($target, $root . DIRECTORY_SEPARATOR) || !is_file($target)) {
    return false;
}
if (getenv('FC_TEST_HTTPS') === '1') {
    $_SERVER['HTTPS'] = 'on';
} else {
    unset($_SERVER['HTTPS']);
}
$_SERVER['SCRIPT_FILENAME'] = $target;
require $target;
return true;
ROUTER;
if (file_put_contents($tempRoot . '/router.php', $routerSource) === false) {
    http_remove_tree($tempRoot);
    throw new RuntimeException('Unable to write the isolated HTTP router.');
}

putenv('FC_V9_DB_DSN=' . $dsn);
putenv('FC_V9_DB_USER=' . $user);
putenv('FC_V9_DB_PASSWORD=' . $password);
putenv('FC_SESSION_SECRET=' . $sessionSecret);
$servers = [];

try {
    [$httpsProcess, $httpsPort] = http_start_server($tempRoot, true);
    $servers[] = $httpsProcess;
    $httpsUrl = 'http://127.0.0.1:' . $httpsPort . '/api/v9/persistence.php?kind=project';
    $origin = 'https://127.0.0.1:' . $httpsPort;
    $cookie = 'Cookie: __Host-fc_session=' . $sessionToken;
    $body = json_encode(['id' => null, 'raw' => '{}'], JSON_THROW_ON_ERROR);
    $contentType = 'Content-Type: application/json';
    $cookie = 'Cookie: __Host-fc_session=' . $sessionToken;
    $csrf = 'X-CSRF-Token: ' . $csrfToken;
    $originHeader = 'Origin: ' . $origin;

    $negativeRequests = [
        ['missing session cookie', [$contentType, $originHeader, $csrf], 401, 'UNAUTHENTICATED'],
        ['fake session cookie', [$contentType, 'Cookie: __Host-fc_session=' . str_repeat('z', 64), $originHeader, $csrf], 401, 'UNAUTHENTICATED'],
        ['expired session cookie', [$contentType, 'Cookie: __Host-fc_session=' . $expiredLogin['sessionToken'], $originHeader, 'X-CSRF-Token: ' . $expiredLogin['csrfToken']], 401, 'UNAUTHENTICATED'],
        ['revoked session cookie', [$contentType, 'Cookie: __Host-fc_session=' . $revokedLogin['sessionToken'], $originHeader, 'X-CSRF-Token: ' . $revokedLogin['csrfToken']], 401, 'UNAUTHENTICATED'],
        ['missing CSRF header', [$contentType, $cookie, $originHeader], 403, 'CSRF_REJECTED'],
        ['wrong CSRF header', [$contentType, $cookie, $originHeader, 'X-CSRF-Token: ' . str_repeat('0', 64)], 403, 'CSRF_REJECTED'],
        ['missing Origin header', [$contentType, $cookie, $csrf], 403, 'ORIGIN_REJECTED'],
        ['wrong Origin header', [$contentType, $cookie, 'Origin: https://attacker.example', $csrf], 403, 'ORIGIN_REJECTED'],
    ];
    foreach ($negativeRequests as [$label, $headers, $status, $code]) {
        http_expect_no_write($label, $httpsUrl, $headers, $body, $status, $code, $dsn, $user, $password, $userId);
    }

    // A valid session + exact Origin + CSRF reaches record validation, but the
    // deliberately invalid project envelope must not create a persistence row.
    http_expect_no_write(
        'valid session, Origin and CSRF reach payload validation',
        $httpsUrl,
        [$contentType, $cookie, $originHeader, $csrf],
        $body,
        422,
        'INVALID_RECORD',
        $dsn,
        $user,
        $password,
        $userId
    );

    [$httpProcess, $httpPort] = http_start_server($tempRoot, false);
    $servers[] = $httpProcess;
    $httpUrl = 'http://127.0.0.1:' . $httpPort . '/api/v9/persistence.php?kind=project';
    $httpOrigin = 'https://127.0.0.1:' . $httpPort;
    http_expect_no_write(
        'non-HTTPS request',
        $httpUrl,
        [$contentType, $cookie, 'Origin: ' . $httpOrigin, $csrf],
        $body,
        403,
        'HTTPS_REQUIRED',
        $dsn,
        $user,
        $password,
        $userId
    );

    $disablePdo = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $disablePdo->prepare("UPDATE fc_v9_users SET account_status = 'disabled' WHERE id = :user_id")->execute(['user_id' => $userId]);
    unset($disablePdo);
    http_expect_no_write(
        'disabled-account session',
        $httpsUrl,
        [$contentType, 'Cookie: __Host-fc_session=' . $disabledLogin['sessionToken'], $originHeader, 'X-CSRF-Token: ' . $disabledLogin['csrfToken']],
        $body,
        401,
        'UNAUTHENTICATED',
        $dsn,
        $user,
        $password,
        $userId
    );
} finally {
    foreach ($servers as $process) {
        if (is_resource($process)) {
            proc_terminate($process);
            proc_close($process);
        }
    }
    if ($userId > 0) {
        $cleanup = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $cleanup->prepare('DELETE FROM fc_v9_asset_slots WHERE user_id = :user_id')->execute(['user_id' => $userId]);
        $cleanup->prepare('DELETE FROM fc_v9_quota_assignments WHERE user_id = :user_id')->execute(['user_id' => $userId]);
        $cleanup->prepare('DELETE FROM fc_v9_sessions WHERE user_id = :user_id')->execute(['user_id' => $userId]);
        $cleanup->prepare('DELETE FROM fc_v9_persistence_records WHERE user_id = :user_id')->execute(['user_id' => $userId]);
        $cleanup->prepare('DELETE FROM fc_v9_users WHERE id = :user_id')->execute(['user_id' => $userId]);
    }
    http_remove_tree($tempRoot);
}

echo 'V9 HTTP persistence security integration: ' . $GLOBALS['httpAssertions'] . " assertions passed.\n";
