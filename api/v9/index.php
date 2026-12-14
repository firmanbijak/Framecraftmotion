<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;

require_once __DIR__ . '/../../server/v9/AuthMembership.php';

function v9Respond(int $status, array $payload): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: DENY');
    header('Referrer-Policy: no-referrer');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function v9ReadJsonObject(): array
{
    $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        throw new AuthException('JSON_REQUIRED', 415, 'JSON request body required.');
    }

    $declaredLength = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($declaredLength > 8192) {
        throw new AuthException('REQUEST_TOO_LARGE', 413, 'Request body is too large.');
    }

    $input = fopen('php://input', 'rb');
    if ($input === false) {
        throw new AuthException('INVALID_REQUEST', 400, 'Request body is invalid.');
    }
    try {
        $raw = stream_get_contents($input, 8193);
    } finally {
        fclose($input);
    }
    if (!is_string($raw) || strlen($raw) > 8192) {
        throw new AuthException('REQUEST_TOO_LARGE', 413, 'Request body is invalid or too large.');
    }

    try {
        $data = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        throw new AuthException('INVALID_JSON', 400, 'Request JSON is invalid.');
    }

    if (!is_array($data) || array_is_list($data)) {
        throw new AuthException('INVALID_JSON', 400, 'A JSON object is required.');
    }

    return $data;
}

function v9RequireExactKeys(array $data, array $allowed): void
{
    $actual = array_keys($data);
    sort($actual);
    sort($allowed);
    if ($actual !== $allowed) {
        throw new AuthException('INVALID_INPUT', 400, 'Unexpected or missing request fields.');
    }
}

function v9RequireMethod(string $actual, string $expected): void
{
    if ($actual !== $expected) {
        throw new AuthException('METHOD_NOT_ALLOWED', 405, 'Method not allowed.');
    }
}

function v9StartPhpSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }
    if (session_status() !== PHP_SESSION_NONE || session_name('PHPSESSID') === false) {
        throw new AuthException('BACKEND_UNAVAILABLE', 503, 'PHP session is unavailable.');
    }

    $settings = [
        'session.use_strict_mode' => '1',
        'session.use_only_cookies' => '1',
        'session.use_cookies' => '1',
        'session.use_trans_sid' => '0',
        'session.cookie_httponly' => '1',
        'session.cookie_secure' => '1',
        'session.cookie_samesite' => 'Strict',
        'session.sid_length' => '64',
        'session.sid_bits_per_character' => '4',
        'session.gc_maxlifetime' => '28800',
    ];
    foreach ($settings as $name => $value) {
        if (ini_set($name, $value) === false) {
            throw new AuthException('BACKEND_DISABLED', 503, 'Secure PHP session settings are unavailable.');
        }
    }

    if (!session_set_cookie_params([
        'lifetime' => 28800,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict',
    ]) || !session_start()) {
        throw new AuthException('BACKEND_UNAVAILABLE', 503, 'PHP session could not be started.');
    }
}

function v9DestroyPhpSession(): void
{
    $name = session_name();
    if (session_status() === PHP_SESSION_ACTIVE) {
        $_SESSION = [];
        session_destroy();
    }
    if ($name !== '') {
        setcookie($name, '', [
            'expires' => 1,
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }
}

function v9SessionUserId(array $user): int
{
    $userId = filter_var(
        $user['id'] ?? null,
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );
    if (!is_int($userId)) {
        throw new AuthException('BACKEND_UNAVAILABLE', 503, 'Account ID cannot be represented safely.');
    }
    return $userId;
}

function v9RequirePhpSession(AuthMembership $service): array
{
    v9StartPhpSession();
    $sessionId = session_id();

    try {
        $result = $service->authenticate($sessionId);
        $userId = v9SessionUserId($result['user']);
        $storedUserId = $_SESSION['user_id'] ?? null;
        $storedCsrf = $_SESSION['csrf_token'] ?? null;
        $storedExpiry = $_SESSION['auth_expires_at'] ?? null;

        if (
            $storedUserId !== $userId ||
            !is_string($storedCsrf) ||
            !hash_equals($result['csrfToken'], $storedCsrf) ||
            !is_int($storedExpiry) ||
            $storedExpiry !== $result['expiresAt']
        ) {
            v9DestroyPhpSession();
            throw new AuthException('UNAUTHENTICATED', 401, 'A valid authenticated PHP session is required.');
        }

        return $result;
    } catch (AuthException $error) {
        v9DestroyPhpSession();
        throw $error;
    }
}

try {
    $isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== '' &&
        strtolower((string) $_SERVER['HTTPS']) !== 'off';
    if (!$isHttps) {
        v9Respond(503, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
    }

    $dsn = getenv('FC_DB_DSN');
    $dbUser = getenv('FC_DB_USER');
    $dbPassword = getenv('FC_DB_PASSWORD');
    $sessionSecret = getenv('FC_SESSION_SECRET');
    $appOrigin = getenv('FC_APP_ORIGIN');

    if (
        !is_string($dsn) || !str_starts_with($dsn, 'mysql:') ||
        !is_string($dbUser) || !is_string($dbPassword) ||
        !is_string($sessionSecret) || strlen($sessionSecret) < 32 ||
        !is_string($appOrigin) || $appOrigin === ''
    ) {
        v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }

    $originParts = parse_url($appOrigin);
    if (
        !is_array($originParts) ||
        strtolower((string) ($originParts['scheme'] ?? '')) !== 'https' ||
        !isset($originParts['host']) ||
        isset($originParts['user']) || isset($originParts['pass']) ||
        isset($originParts['query']) || isset($originParts['fragment']) ||
        (string) ($originParts['path'] ?? '') !== ''
    ) {
        v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }

    $method = (string) ($_SERVER['REQUEST_METHOD'] ?? '');
    $origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
    if (
        ($method !== 'GET' && !hash_equals($appOrigin, $origin)) ||
        ($method === 'GET' && $origin !== '' && !hash_equals($appOrigin, $origin))
    ) {
        v9Respond(403, ['ok' => false, 'code' => 'ORIGIN_REJECTED']);
    }

    $pdo = new PDO($dsn, $dbUser, $dbPassword, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $service = new AuthMembership($pdo, $sessionSecret);

    $path = parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
    if (!is_string($path) || !str_starts_with($path, '/api/v9')) {
        v9Respond(404, ['ok' => false, 'code' => 'NOT_FOUND']);
    }
    $route = substr($path, strlen('/api/v9'));
    if ($route === '' || $route === '/index.php') {
        $route = '/';
    }

    if ($route === '/register') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email', 'password']);
        if (!is_string($body['email']) || !is_string($body['password'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email and password must be strings.');
        }
        $result = $service->register($body['email'], $body['password']);
        v9Respond(201, ['ok' => true, 'user' => $result['user'], 'membership' => $result['membership']]);
    }

    if ($route === '/login') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email', 'password']);
        if (!is_string($body['email']) || !is_string($body['password'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email and password must be strings.');
        }
        v9StartPhpSession();
        if (!session_regenerate_id(true)) {
            v9DestroyPhpSession();
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'PHP session ID could not be rotated.');
        }

        $sessionToken = session_id();
        $result = $service->login($body['email'], $body['password'], $sessionToken);
        $userId = v9SessionUserId($result['user']);
        $_SESSION = [
            'user_id' => $userId,
            'role' => 'user',
            'csrf_token' => $result['csrfToken'],
            'auth_expires_at' => $result['expiresAt'],
        ];
        if (!session_write_close()) {
            $service->logout($sessionToken);
            v9DestroyPhpSession();
            v9Respond(503, ['ok' => false, 'code' => 'SESSION_UNAVAILABLE']);
        }
        v9Respond(200, [
            'ok' => true,
            'user' => $result['user'],
            'membership' => $result['membership'],
            'csrfToken' => $result['csrfToken'],
            'expiresAt' => $result['expiresAt'],
        ]);
    }

    if ($route === '/me' || $route === '/membership') {
        v9RequireMethod($method, 'GET');
        $result = v9RequirePhpSession($service);
        if (!session_write_close()) {
            throw new AuthException('BACKEND_UNAVAILABLE', 503, 'PHP session could not be saved.');
        }
        v9Respond(200, [
            'ok' => true,
            'user' => $result['user'],
            'membership' => $result['membership'],
            'csrfToken' => $result['csrfToken'],
            'expiresAt' => $result['expiresAt'],
        ]);
    }

    if ($route === '/logout') {
        v9RequireMethod($method, 'POST');
        $result = v9RequirePhpSession($service);
        $sessionToken = session_id();
        $csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        $storedCsrf = $_SESSION['csrf_token'] ?? null;
        if (
            !is_string($csrf) ||
            !is_string($storedCsrf) ||
            !hash_equals($storedCsrf, $csrf) ||
            !$service->verifyCsrf($sessionToken, $csrf)
        ) {
            throw new AuthException('CSRF_REJECTED', 403, 'CSRF token is invalid.');
        }
        $service->logout($sessionToken);
        v9DestroyPhpSession();
        v9Respond(200, ['ok' => true, 'status' => 'logged_out']);
    }

    v9Respond(404, ['ok' => false, 'code' => 'NOT_FOUND']);
} catch (AuthException $error) {
    if (isset($route) && $route === '/login') {
        v9DestroyPhpSession();
    }
    v9Respond($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
} catch (Throwable) {
    if (isset($route) && $route === '/login') {
        v9DestroyPhpSession();
    }
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
