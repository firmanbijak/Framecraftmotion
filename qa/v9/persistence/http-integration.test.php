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

function http_request(string $url, array $headers, string $body, string $method = 'POST'): array
{
    $options = [
        'method' => $method,
        'header' => implode("\r\n", $headers),
        'ignore_errors' => true,
        'timeout' => 8,
    ];
    if ($method !== 'GET' && $body !== '') {
        $options['content'] = $body;
    }
    $context = stream_context_create(['http' => $options]);
    $response = @file_get_contents($url, false, $context);
    $statusLine = $http_response_header[0] ?? '';
    if (!preg_match('/\\s([0-9]{3})\\s/', $statusLine, $matches)) {
        return [0, null, is_string($response) ? $response : ''];
    }
    $payload = is_string($response) ? json_decode($response, true) : null;
    return [(int) $matches[1], $payload, is_string($response) ? $response : ''];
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

function http_start_server(string $root, bool $https, bool $mailSucceeds = true): array
{
    $port = http_next_port();
    putenv('FC_APP_ORIGIN=https://127.0.0.1:' . $port);
    putenv('FC_TEST_HTTPS=' . ($https ? '1' : '0'));
    $router = $root . '/router.php';
    $command = [PHP_BINARY, '-d', 'sendmail_path=' . ($mailSucceeds ? '/bin/true' : '/bin/false'), '-S', '127.0.0.1:' . $port, '-t', $root, $router];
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
$verificationTokens = [];
$auth = new AuthMembership(
    $pdo,
    $sessionSecret,
    verificationSender: static function (string $recipient, string $token) use (&$verificationTokens): bool {
        $verificationTokens[$recipient] = $token;
        return true;
    },
    clientIp: '127.0.0.1'
);
$email = 'http-' . bin2hex(random_bytes(6)) . '@example.test';
$auth->register($email, 'Strong-Passphrase-42');
$userLookup = $pdo->prepare('SELECT id FROM fc_v9_users WHERE email = :email');
$userLookup->execute(['email' => $email]);
$userId = (int) $userLookup->fetchColumn();
$auth->verifyEmail(
    $verificationTokens[$email],
    static function (PDO $transaction, int $verifiedUserId): void {
        // This HTTP persistence fixture does not exercise quota ownership.
    }
);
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

$otherEmail = 'http-other-' . bin2hex(random_bytes(6)) . '@example.test';
$auth->register($otherEmail, 'Strong-Passphrase-42');
$otherLookup = $pdo->prepare('SELECT id FROM fc_v9_users WHERE email = :email');
$otherLookup->execute(['email' => $otherEmail]);
$otherUserId = (int) $otherLookup->fetchColumn();
$auth->verifyEmail(
    $verificationTokens[$otherEmail],
    static function (PDO $transaction, int $verifiedUserId): void {
        // Project persistence fixture intentionally does not create quota rows.
    }
);
$otherLogin = $auth->login($otherEmail, 'Strong-Passphrase-42');
$otherSessionToken = $otherLogin['sessionToken'];

$ownedRecordId = 'rec_' . bin2hex(random_bytes(16));
$seedRecord = $pdo->prepare(
    "INSERT INTO fc_v9_persistence_records (user_id, kind, record_id, status, raw_json)
     VALUES (:user_id, 'project', :record_id, 'DRAFT', '{}')"
);
$seedRecord->execute([
    'user_id' => $userId,
    'record_id' => $ownedRecordId,
]);


$repositoryRoot = dirname(__DIR__, 3);
$tempRoot = sys_get_temp_dir() . '/framecraft-v9-http-' . bin2hex(random_bytes(8));
foreach ([
    $tempRoot . '/api/v9',
    $tempRoot . '/backend/v9',
    $tempRoot . '/server/v9/persistence',
] as $directory) {
    if (!mkdir($directory, 0700, true) && !is_dir($directory)) {
        throw new RuntimeException('Unable to create isolated HTTP test tree.');
    }
}

foreach ([
    [$repositoryRoot . '/api/v9/persistence.php', $tempRoot . '/api/v9/persistence.php'],
    [$repositoryRoot . '/api/v9/index.php', $tempRoot . '/api/v9/index.php'],
    [$repositoryRoot . '/backend/v9/QuotaPolicy.php', $tempRoot . '/backend/v9/QuotaPolicy.php'],
    [$repositoryRoot . '/backend/v9/QuotaService.php', $tempRoot . '/backend/v9/QuotaService.php'],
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
// Preserve the production-default OFF config for the early-exit request.
// Only the temporary endpoint copy is enabled for subsequent positive/negative
// boundary tests; paid/provider remain false.
$enabledConfig = str_replace($disabledFlag, $enabledFlag, $config);
if (file_put_contents($tempRoot . '/server/v9/provider-config.php', $config) === false) {
    http_remove_tree($tempRoot);
    throw new RuntimeException('Unable to write the isolated backend-OFF config.');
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
$targetPath = $path;
if (
    $root !== false &&
    ($path === '/api/v9' || (str_starts_with($path, '/api/v9/') && !is_file(__DIR__ . $path)))
) {
    $targetPath = '/api/v9/index.php';
}
$target = realpath(__DIR__ . $targetPath);
if ($root === false || $target === false || !str_starts_with($target, $root . DIRECTORY_SEPARATOR) || !is_file($target)) {
    return false;
}
$testHttps = $_SERVER['HTTP_X_TEST_HTTPS'] ?? getenv('FC_TEST_HTTPS');
$testHttpsValues = [
    '__NULL__' => null,
    '__EMPTY__' => '',
    '__SPACE_PREFIX_ON__' => ' on',
    '__SPACE_SUFFIX_ON__' => 'on ',
    '__SPACE_PREFIX_ONE__' => ' 1',
    '__SPACE_SUFFIX_ONE__' => '1 ',
];
if (!is_string($testHttps) || $testHttps === '__UNSET__') {
    unset($_SERVER['HTTPS']);
} elseif (array_key_exists($testHttps, $testHttpsValues)) {
    $_SERVER['HTTPS'] = $testHttpsValues[$testHttps];
} else {
    // Preserve each literal test value; do not normalize or trim test inputs.
    $_SERVER['HTTPS'] = $testHttps;
}
$_SERVER['SCRIPT_FILENAME'] = $target;
require $target;
return true;
ROUTER;
if (file_put_contents($tempRoot . '/router.php', $routerSource) === false) {
    http_remove_tree($tempRoot);
    throw new RuntimeException('Unable to write the isolated HTTP router.');
}

putenv('FC_V9_DB_USER=' . $user);
putenv('FC_SESSION_SECRET=' . $sessionSecret);
putenv('FC_EMAIL_FROM=verification@example.test');
$servers = [];

try {
    // Backend-OFF must exit before attempting to connect. The intentionally
    // closed loopback port makes a DB connection attempt observable.
    putenv('FC_V9_DB_DSN=mysql:host=127.0.0.1;port=1;dbname=framecraft_test;charset=utf8mb4;connect_timeout=1');
    putenv('FC_V9_DB_PASSWORD=do-not-expose-db-password');
    [$disabledProcess, $disabledPort] = http_start_server($tempRoot, true);
    $servers[] = $disabledProcess;
    $disabledOrigin = 'https://127.0.0.1:' . $disabledPort;
    http_expect(
        http_request(
            'http://127.0.0.1:' . $disabledPort . '/api/v9/persistence.php?kind=project',
            ['Content-Type: application/json', 'Origin: ' . $disabledOrigin],
            '{"id":null,"raw":"{}"}'
        ),
        503,
        'BACKEND_DISABLED',
        'backend-OFF gate exits before cookie validation or DB connection'
    );
    proc_terminate($disabledProcess);
    proc_close($disabledProcess);
    $servers = [];

    if (file_put_contents($tempRoot . '/server/v9/provider-config.php', $enabledConfig) === false) {
        throw new RuntimeException('Unable to write the isolated test-only backend config.');
    }
    putenv('FC_V9_DB_DSN=' . $dsn);
    putenv('FC_V9_DB_PASSWORD=' . $password);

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

    // Compare actual HTTP status, decoded shape and raw JSON bytes, without authentication.
    $registerUrl = 'http://127.0.0.1:' . $httpsPort . '/api/v9/register';
    $registerHeaders = [$contentType, $originHeader];
    $newRegisterEmail = 'http-register-' . bin2hex(random_bytes(6)) . '@example.test';
    $registerBody = static fn (string $address, string $password = 'Strong-Passphrase-42'): string =>
        json_encode(['email' => $address, 'password' => $password], JSON_THROW_ON_ERROR);
    $sessionCountBeforeRegister = (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn();
    $firstRegister = http_request($registerUrl, $registerHeaders, $registerBody($newRegisterEmail));
    $duplicateRegister = http_request($registerUrl, $registerHeaders, $registerBody($email, 'Different-Passphrase-42'));
    $repeatRegister = http_request($registerUrl, $registerHeaders, $registerBody($newRegisterEmail, 'Different-Passphrase-42'));
    http_check($firstRegister[0] === 202 && $firstRegister[1] === [
        'ok' => true, 'status' => 'verification_pending', 'message' => 'If this address can be verified, instructions will be sent.',
    ], 'new registration returns only the generic accepted envelope');
    http_check($firstRegister === $duplicateRegister && $firstRegister === $repeatRegister,
        'new, existing and repeated registration have identical HTTP status, shape and raw body');
    http_check((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === $sessionCountBeforeRegister,
        'register never issues a session');
    $newLookup = $pdo->prepare("SELECT COUNT(*) FROM fc_v9_users WHERE email = :email AND account_status = 'pending_verification'");
    $newLookup->execute(['email' => $newRegisterEmail]);
    http_check((int) $newLookup->fetchColumn() === 1, 'new registration creates exactly one pending account');
    http_check($firstRegister[1] !== null && !array_key_exists('user', $firstRegister[1]) &&
        !array_key_exists('membership', $firstRegister[1]), 'no user or membership data returned');
    http_expect(http_request($registerUrl, $registerHeaders, $registerBody($email, 'short')),
        400, 'INVALID_INPUT', 'duplicate registration does not bypass password validation');
    http_expect(http_request($registerUrl, $registerHeaders, $registerBody('not-an-email')),
        400, 'INVALID_INPUT', 'invalid email remains rejected');

    // Test the delivery-failure path with a disposable sender, never actual email.
    [$failedMailProcess, $failedMailPort] = http_start_server($tempRoot, true, false);
    $servers[] = $failedMailProcess;
    $failedMailUrl = 'http://127.0.0.1:' . $failedMailPort . '/api/v9/register';
    $failedMailHeaders = [$contentType, 'Origin: https://127.0.0.1:' . $failedMailPort];
    $failedMailAddress = 'http-mail-failure-' . bin2hex(random_bytes(6)) . '@example.test';
    $failedNew = http_request($failedMailUrl, $failedMailHeaders, $registerBody($failedMailAddress));
    $failedExisting = http_request($failedMailUrl, $failedMailHeaders, $registerBody($email));
    http_check($failedNew === $firstRegister && $failedExisting === $firstRegister,
        'failed delivery and existing address have the same raw HTTP 202 response as accepted registration');
    $failedLookup = $pdo->prepare('SELECT COUNT(*) FROM fc_v9_users WHERE email = :email');
    $failedLookup->execute(['email' => $failedMailAddress]);
    http_check((int) $failedLookup->fetchColumn() === 0, 'failed delivery rolls back account creation');
    http_check((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === $sessionCountBeforeRegister,
        'failed delivery does not issue a session');

    $authMeUrl = 'http://127.0.0.1:' . $httpsPort . '/api/v9/me';
    foreach (['on', 'On', 'oN', 'ON', '1'] as $acceptedHttpsValue) {
        $authMe = http_request(
            $authMeUrl,
            [$cookie, $originHeader, 'X-Test-HTTPS: ' . $acceptedHttpsValue],
            '',
            'GET'
        );
        http_check(
            ($authMe[0] ?? 0) === 200 &&
            is_array($authMe[1]) &&
            ($authMe[1]['ok'] ?? false) === true &&
            (int) ($authMe[1]['user']['id'] ?? 0) === $userId &&
            is_string($authMe[1]['csrfToken'] ?? null),
            'auth entrypoint authenticates __Host-fc_session via AuthMembership under HTTPS=' . $acceptedHttpsValue
        );
    }

    $otherCookie = 'Cookie: __Host-fc_session=' . $otherSessionToken;
    $otherCsrf = 'X-CSRF-Token: ' . $otherLogin['csrfToken'];
    $authLogoutUrl = 'http://127.0.0.1:' . $httpsPort . '/api/v9/logout';
    $authRouteNegativeRequests = [
        ['missing Origin on auth route', [$otherCookie, $otherCsrf, 'X-Test-HTTPS: on'], 403, 'ORIGIN_REJECTED'],
        ['wrong Origin on auth route', [$otherCookie, 'Origin: https://attacker.example', $otherCsrf, 'X-Test-HTTPS: on'], 403, 'ORIGIN_REJECTED'],
        ['missing CSRF on auth route', [$otherCookie, $originHeader, 'X-Test-HTTPS: on'], 403, 'CSRF_REJECTED'],
        ['wrong CSRF on auth route', [$otherCookie, $originHeader, 'X-CSRF-Token: ' . str_repeat('0', 64), 'X-Test-HTTPS: on'], 403, 'CSRF_REJECTED'],
    ];
    foreach ($authRouteNegativeRequests as [$label, $headers, $status, $code]) {
        http_expect(
            http_request($authLogoutUrl, $headers, ''),
            $status,
            $code,
            $label
        );
    }
    $otherMeAfterRejectedLogout = http_request(
        'http://127.0.0.1:' . $httpsPort . '/api/v9/me',
        [$otherCookie, $originHeader, 'X-Test-HTTPS: on'],
        '',
        'GET'
    );
    http_check(
        ($otherMeAfterRejectedLogout[0] ?? 0) === 200 &&
        (int) ($otherMeAfterRejectedLogout[1]['user']['id'] ?? 0) === $otherUserId,
        'rejected auth-route Origin/CSRF requests do not revoke the valid session'
    );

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

    $ownerRead = http_request(
        $httpsUrl . '&id=' . rawurlencode($ownedRecordId),
        [$cookie, $originHeader],
        '',
        'GET'
    );
    http_check(
        ($ownerRead[0] ?? 0) === 200 && is_array($ownerRead[1]['record'] ?? null),
        'record owner can read the seeded persistence record over HTTP'
    );
    http_expect(
        http_request(
            $httpsUrl . '&id=' . rawurlencode($ownedRecordId),
            ['Cookie: __Host-fc_session=' . $otherSessionToken, $originHeader],
            '',
            'GET'
        ),
        404,
        'RECORD_NOT_FOUND',
        'a different authenticated principal cannot read another user record'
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
    http_expect(
        http_request(
            'http://127.0.0.1:' . $httpPort . '/api/v9/logout',
            [$otherCookie, 'Origin: ' . $httpOrigin, $otherCsrf],
            ''
        ),
        503,
        'HTTPS_REQUIRED',
        'non-HTTPS auth route is rejected before session or logout handling'
    );

    // Force the actual V9Database factory to fail after the endpoint's
    // security checks. The response must remain generic and must not disclose
    // the DSN, credentials, SQLSTATE, or underlying PDO exception.
    putenv('FC_V9_DB_DSN=mysql:host=127.0.0.1;port=1;dbname=framecraft_test;charset=utf8mb4;connect_timeout=1');
    putenv('FC_V9_DB_PASSWORD=do-not-expose-db-password');
    [$failureProcess, $failurePort] = http_start_server($tempRoot, true);
    $servers[] = $failureProcess;
    $failureOrigin = 'https://127.0.0.1:' . $failurePort;
    $beforeDbFailure = http_counts($dsn, $user, $password, $userId);
    $dbFailure = http_request(
        'http://127.0.0.1:' . $failurePort . '/api/v9/persistence.php?kind=project',
        [$contentType, $cookie, 'Origin: ' . $failureOrigin, $csrf],
        $body
    );
    http_expect($dbFailure, 503, 'BACKEND_UNAVAILABLE', 'database connection failure returns a generic unavailable response');
    http_check(
        http_counts($dsn, $user, $password, $userId) === $beforeDbFailure,
        'database connection failure causes no persistence-record or quota-slot write'
    );
    http_check(
        ($dbFailure[1] ?? null) === ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE'],
        'database connection failure response contains only the sanitized public error code'
    );
    http_check(
        !preg_match('/127\\.0\\.0\\.1|do-not-expose-db-password|SQLSTATE|PDOException|FC_V9_DB_DSN/i', (string) ($dbFailure[2] ?? '')),
        'database connection failure does not expose DSN, credentials, or exception details'
    );

    // Exercise the shared auth register entrypoint under actual HTTP requests.
    // A closed DB port makes a false HTTPS acceptance observable as
    // BACKEND_UNAVAILABLE instead of the required HTTPS_REQUIRED response.
    $authRegisterUrl = 'http://127.0.0.1:' . $failurePort . '/api/v9/register';
    $authRegisterBody = json_encode([
        'email' => 'https-' . bin2hex(random_bytes(6)) . '@example.test',
        'password' => 'Strong-Passphrase-42',
    ], JSON_THROW_ON_ERROR);
    foreach ([
        ['unset', '__UNSET__'],
        ['null', '__NULL__'],
        ['empty', '__EMPTY__'],
        ['off', 'off'],
        ['uppercase off', 'OFF'],
        ['mixed-case off', 'Off'],
        ['zero', '0'],
        ['false', 'false'],
        ['uppercase false', 'FALSE'],
        ['mixed-case false', 'False'],
        ['no', 'no'],
        ['uppercase no', 'NO'],
        ['mixed-case no', 'No'],
        ['true', 'true'],
        ['uppercase true', 'TRUE'],
        ['mixed-case true', 'True'],
        ['unknown', 'random-https-value'],
        ['space before on', '__SPACE_PREFIX_ON__'],
        ['space after on', '__SPACE_SUFFIX_ON__'],
        ['space before 1', '__SPACE_PREFIX_ONE__'],
        ['space after 1', '__SPACE_SUFFIX_ONE__'],
    ] as [$label, $httpsValue]) {
        http_expect(
            http_request(
                $authRegisterUrl,
                [$contentType, 'Origin: ' . $failureOrigin, 'X-Test-HTTPS: ' . $httpsValue],
                $authRegisterBody
            ),
            503,
            'HTTPS_REQUIRED',
            'auth entrypoint rejects HTTPS=' . $label
        );
    }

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
    foreach ([$userId, $otherUserId] as $cleanupUserId) {
        if ($cleanupUserId < 1) {
            continue;
        }
        $cleanup = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
        $cleanup->prepare('DELETE FROM fc_v9_asset_slots WHERE user_id = :user_id')->execute(['user_id' => $cleanupUserId]);
        $cleanup->prepare('DELETE FROM fc_v9_quota_assignments WHERE user_id = :user_id')->execute(['user_id' => $cleanupUserId]);
        $cleanup->prepare('DELETE FROM fc_v9_sessions WHERE user_id = :user_id')->execute(['user_id' => $cleanupUserId]);
        $cleanup->prepare('DELETE FROM fc_v9_persistence_records WHERE user_id = :user_id')->execute(['user_id' => $cleanupUserId]);
        $cleanup->prepare('DELETE FROM fc_v9_users WHERE id = :user_id')->execute(['user_id' => $cleanupUserId]);
    }
    http_remove_tree($tempRoot);
}

echo 'V9 HTTP persistence security integration: ' . $GLOBALS['httpAssertions'] . " assertions passed.\n";
