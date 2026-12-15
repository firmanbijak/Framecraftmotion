<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;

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

// Every V9 API must honor the single shared hard-OFF gate before env, auth, or PDO work.
$serverV9 = dirname(__DIR__, 2) . '/server/v9';
$securityConfig = $serverV9 . '/provider-config.php';
if (!is_file($securityConfig)) {
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}
if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
    define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
}
require_once $securityConfig;
if (!defined('FRAMECRAFT_V9_BACKEND_ENABLED') || FRAMECRAFT_V9_BACKEND_ENABLED !== true) {
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}

$databaseFactory = $serverV9 . '/Database.php';
if (!is_file($databaseFactory)) {
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}
require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';
require_once $databaseFactory;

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

function v9SessionCookie(): string
{
    $token = $_COOKIE['__Host-fc_session'] ?? '';
    return is_string($token) ? $token : '';
}

try {
    $isHttps = isset($_SERVER['HTTPS']) &&
        in_array(strtolower((string) $_SERVER['HTTPS']), ['on', '1'], true);
    if (!$isHttps) {
        v9Respond(503, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
    }

    $sessionSecret = getenv('FC_SESSION_SECRET');
    $appOrigin = getenv('FC_APP_ORIGIN');

    if (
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
    $path = parse_url((string) ($_SERVER['REQUEST_URI'] ?? ''), PHP_URL_PATH);
    if (!is_string($path) || !str_starts_with($path, '/api/v9')) {
        v9Respond(404, ['ok' => false, 'code' => 'NOT_FOUND']);
    }
    $route = substr($path, strlen('/api/v9'));
    if ($route === '' || $route === '/index.php') {
        $route = '/';
    }

    // Google is the only cross-site GET callback; state + nonce + PKCE protect this route.
    $isGoogleCallback = $method === 'GET' && $route === '/oauth/google/callback';
    if (
        ($method !== 'GET' && !hash_equals($appOrigin, $origin)) ||
        ($method === 'GET' && $origin !== '' && !hash_equals($appOrigin, $origin) && !$isGoogleCallback)
    ) {
        v9Respond(403, ['ok' => false, 'code' => 'ORIGIN_REJECTED']);
    }

    if ($route === '/oauth/google/status') {
        v9RequireMethod($method, 'GET');
        if (!GoogleOAuth::isConfigured($appOrigin)) {
            v9Respond(503, ['ok' => false, 'code' => 'GOOGLE_OAUTH_NOT_CONFIGURED']);
        }
        v9Respond(200, ['ok' => true, 'enabled' => true]);
    }

    if ($route === '/oauth/google/start') {
        v9RequireMethod($method, 'GET');
        $oauth = GoogleOAuth::fromEnvironment($appOrigin);
        $flow = $oauth->start();
        $cookieOptions = [
            'expires' => time() + 300,
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Lax',
        ];
        $cookieSet =
            setcookie('__Host-fc_google_state', $flow['state'], $cookieOptions) &&
            setcookie('__Host-fc_google_verifier', $flow['verifier'], $cookieOptions) &&
            setcookie('__Host-fc_google_nonce', $flow['nonce'], $cookieOptions);
        if (!$cookieSet) {
            foreach (['__Host-fc_google_state', '__Host-fc_google_verifier', '__Host-fc_google_nonce'] as $cookieName) {
                setcookie($cookieName, '', [
                    'expires' => 1,
                    'path' => '/',
                    'secure' => true,
                    'httponly' => true,
                    'samesite' => 'Lax',
                ]);
            }
            v9Respond(503, ['ok' => false, 'code' => 'OAUTH_COOKIE_UNAVAILABLE']);
        }
        header('Location: ' . $flow['authorizationUrl'], true, 302);
        exit;
    }

    // Registration must atomically create the default quota assignment owned by #101.
    if ($route === '/oauth/google/callback') {
        v9RequireMethod($method, 'GET');
        $state = $_GET['state'] ?? '';
        $code = $_GET['code'] ?? '';
        $cookieState = $_COOKIE['__Host-fc_google_state'] ?? '';
        $verifier = $_COOKIE['__Host-fc_google_verifier'] ?? '';
        $nonce = $_COOKIE['__Host-fc_google_nonce'] ?? '';

        foreach (['__Host-fc_google_state', '__Host-fc_google_verifier', '__Host-fc_google_nonce'] as $cookieName) {
            setcookie($cookieName, '', [
                'expires' => 1,
                'path' => '/',
                'secure' => true,
                'httponly' => true,
                'samesite' => 'Lax',
            ]);
        }

        try {
            $oauth = GoogleOAuth::fromEnvironment($appOrigin);
            if (
                !is_string($state) || !is_string($code) ||
                !is_string($cookieState) || !is_string($verifier) || !is_string($nonce)
            ) {
                throw new AuthException('OAUTH_STATE_REJECTED', 403, 'Google OAuth state is invalid.');
            }
            $identity = $oauth->finish($code, $state, $cookieState, $verifier, $nonce, $nonce);

            $quotaRoot = dirname(__DIR__, 2) . '/backend/v9';
            $quotaServicePath = $quotaRoot . '/QuotaService.php';
            $quotaPolicyPath = $quotaRoot . '/QuotaPolicy.php';
            if (!is_file($quotaServicePath) || !is_file($quotaPolicyPath)) {
                throw new AuthException('BACKEND_DISABLED', 503, 'Free membership assignment is unavailable.');
            }
            require_once $quotaServicePath;
            if (!is_callable(['V9QuotaService', 'ensureDefaultAssignment'])) {
                throw new AuthException('BACKEND_DISABLED', 503, 'Free membership assignment is unavailable.');
            }

            $result = $service->loginWithGoogleIdentity(
                $identity['sub'],
                $identity['email'],
                static function (\PDO $transaction, int $userId): void {
                    V9QuotaService::ensureDefaultAssignment($transaction, $userId);
                }
            );
            $sessionToken = $result['sessionToken'];
            $cookieSet = setcookie('__Host-fc_session', $sessionToken, [
                'expires' => $result['expiresAt'],
                'path' => '/',
                'secure' => true,
                'httponly' => true,
                'samesite' => 'Strict',
            ]);
            if (!$cookieSet) {
                $service->logout($sessionToken);
                throw new AuthException('SESSION_COOKIE_UNAVAILABLE', 503, 'Secure session cookie could not be issued.');
            }

            header('Location: ' . $appOrigin . '/', true, 303);
            exit;
        } catch (AuthException $error) {
            $resultCode = $error->errorCode === 'GOOGLE_ACCOUNT_LINK_REQUIRED' ? 'link_required' : 'failed';
            header('Location: ' . $appOrigin . '/?google=' . $resultCode, true, 303);
            exit;
        } catch (\Throwable) {
            header('Location: ' . $appOrigin . '/?google=failed', true, 303);
            exit;
        }
    }

    if ($route === '/register') {
        $quotaRoot = dirname(__DIR__, 2) . '/backend/v9';
        $quotaServicePath = $quotaRoot . '/QuotaService.php';
        $quotaPolicyPath = $quotaRoot . '/QuotaPolicy.php';
        if (!is_file($quotaServicePath) || !is_file($quotaPolicyPath)) {
            v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
        }
        require_once $quotaServicePath;
        if (!is_callable(['V9QuotaService', 'ensureDefaultAssignment'])) {
            v9Respond(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
        }
    }

    try {
        $pdo = V9Database::connect();
    } catch (RuntimeException $error) {
        $code = in_array($error->getMessage(), ['BACKEND_DISABLED', 'BACKEND_NOT_CONFIGURED'], true)
            ? $error->getMessage()
            : 'BACKEND_UNAVAILABLE';
        v9Respond(503, ['ok' => false, 'code' => $code]);
    } catch (Throwable) {
        v9Respond(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
    }
    $service = new AuthMembership($pdo, $sessionSecret);

    if ($route === '/register') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email', 'password']);
        if (!is_string($body['email']) || !is_string($body['password'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email and password must be strings.');
        }
        $result = $service->register(
            $body['email'],
            $body['password'],
            static function (\PDO $transaction, int $userId): void {
                V9QuotaService::ensureDefaultAssignment($transaction, $userId);
            }
        );
        v9Respond(201, ['ok' => true, 'user' => $result['user'], 'membership' => $result['membership']]);
    }

    if ($route === '/login') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email', 'password']);
        if (!is_string($body['email']) || !is_string($body['password'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email and password must be strings.');
        }
        $result = $service->login($body['email'], $body['password']);
        $sessionToken = $result['sessionToken'];
        $cookieSet = setcookie('__Host-fc_session', $sessionToken, [
            'expires' => $result['expiresAt'],
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        if (!$cookieSet) {
            $service->logout($sessionToken);
            v9Respond(503, ['ok' => false, 'code' => 'SESSION_COOKIE_UNAVAILABLE']);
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
        $result = $service->authenticate(v9SessionCookie());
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
        $token = v9SessionCookie();
        $service->authenticate($token);
        $csrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($csrf) || !$service->verifyCsrf($token, $csrf)) {
            throw new AuthException('CSRF_REJECTED', 403, 'CSRF token is invalid.');
        }
        $service->logout($token);
        setcookie('__Host-fc_session', '', [
            'expires' => 1,
            'path' => '/',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        v9Respond(200, ['ok' => true, 'status' => 'logged_out']);
    }

    v9Respond(404, ['ok' => false, 'code' => 'NOT_FOUND']);
} catch (AuthException $error) {
    v9Respond($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
} catch (Throwable) {
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
