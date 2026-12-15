<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\GoogleOAuth;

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

    // The top-level Google redirect may carry Google's Origin; all other cross-origin GETs stay rejected.
    $isGoogleCallback = $method === 'GET' && $route === '/oauth/google/callback';
    $isTrustedGoogleCallbackOrigin = $isGoogleCallback &&
        ($origin === '' || hash_equals('https://accounts.google.com', $origin));
    if (
        ($method !== 'GET' && !hash_equals($appOrigin, $origin)) ||
        ($method === 'GET' && $origin !== '' && !hash_equals($appOrigin, $origin) && !$isTrustedGoogleCallbackOrigin)
    ) {
        v9Respond(403, ['ok' => false, 'code' => 'ORIGIN_REJECTED']);
    }

    // OAuth is an optional route family; password/verification routes must not depend on it.
    if (in_array($route, ['/oauth/google/status', '/oauth/google/start', '/oauth/google/callback'], true)) {
        if (!is_file(__DIR__ . '/../../server/v9/GoogleOAuth.php')) {
            v9Respond(503, ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED']);
        }
        require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';
    }

    if ($route === '/oauth/google/status') {
        v9RequireMethod($method, 'GET');
        if (!GoogleOAuth::isConfigured($appOrigin)) {
            v9Respond(503, ['ok' => false, 'code' => 'GOOGLE_OAUTH_NOT_CONFIGURED']);
        }
        v9Respond(200, ['ok' => true, 'enabled' => true]);
    }

    // Default quota is granted only after the email token is verified.
    if ($route === '/verify-email') {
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
    $emailFrom = getenv('FC_EMAIL_FROM');
    $verificationSender = null;
    if (
        is_string($emailFrom) &&
        $emailFrom !== '' &&
        !str_contains($emailFrom, "\r") &&
        !str_contains($emailFrom, "\n") &&
        filter_var($emailFrom, FILTER_VALIDATE_EMAIL) !== false
    ) {
        $verificationSender = static function (string $recipient, string $token) use ($emailFrom, $appOrigin): bool {
            if (
                filter_var($recipient, FILTER_VALIDATE_EMAIL) === false ||
                !preg_match('/\A[a-f0-9]{64}\z/D', $token) ||
                str_contains($emailFrom, "\r") ||
                str_contains($emailFrom, "\n")
            ) {
                return false;
            }
            $endpoint = $appOrigin . '/api/v9/verify-email';
            $payload = json_encode(['token' => $token], JSON_UNESCAPED_SLASHES);
            if (!is_string($payload)) {
                return false;
            }
            $message = "Verify your Framecraft email within 24 hours.\n\n" .
                "Send an HTTPS POST request to {$endpoint} with this JSON body:\n{$payload}\n\n" .
                "If you did not request this account, ignore this message.";
            $headers = "From: Framecraft <{$emailFrom}>\r\nContent-Type: text/plain; charset=UTF-8";
            return mail($recipient, 'Verify your Framecraft email', $message, $headers);
        };
    }
    $remoteAddress = $_SERVER['REMOTE_ADDR'] ?? '';
    $service = new AuthMembership(
        $pdo,
        $sessionSecret,
        verificationSender: $verificationSender,
        clientIp: is_string($remoteAddress) ? $remoteAddress : ''
    );

    if ($route === '/oauth/google/start') {
        v9RequireMethod($method, 'GET');
        try {
            $oauth = GoogleOAuth::fromEnvironment($appOrigin);
            $store = new \Framecraft\V9\GoogleOAuthStore($pdo, $sessionSecret);
            $ip = $_SERVER['REMOTE_ADDR'] ?? '';
            if (!is_string($ip) || !$store->allowIp('start', $ip)) {
                v9Respond(429, ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED']);
            }
            $flow = $oauth->start();
            $binding = $store->save($flow);
            if (!setcookie('__Host-fc_google_binding', $binding, [
                'expires' => time() + 300, 'path' => '/', 'secure' => true,
                'httponly' => true, 'samesite' => 'Lax',
            ])) {
                $store->consume($flow['state'], $binding);
                v9Respond(503, ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED']);
            }
            header('Cache-Control: no-store, private');
            header('Referrer-Policy: no-referrer');
            header('Location: ' . $flow['authorizationUrl'], true, 302);
            exit;
        } catch (\Throwable) {
            v9Respond(503, ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED']);
        }
    }

    if ($route === '/oauth/google/callback') {
        v9RequireMethod($method, 'GET');
        $state = $_GET['state'] ?? '';
        $code = $_GET['code'] ?? '';
        $binding = $_COOKIE['__Host-fc_google_binding'] ?? '';
        setcookie('__Host-fc_google_binding', '', [
            'expires' => 1, 'path' => '/', 'secure' => true,
            'httponly' => true, 'samesite' => 'Lax',
        ]);
        try {
            $store = new \Framecraft\V9\GoogleOAuthStore($pdo, $sessionSecret);
            $ip = $_SERVER['REMOTE_ADDR'] ?? '';
            $allowed = is_string($ip) && $store->allowIp('callback', $ip);
            if (!is_string($state) || !is_string($binding)) {
                throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
            }
            $flow = $store->consume($state, $binding);
            if (!$allowed || !is_string($code) || isset($_GET['error'])) {
                throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
            }
            $oauth = GoogleOAuth::fromEnvironment($appOrigin);
            $identity = $oauth->finish($code, $flow);
            if (!$store->allowIdentity($identity['sub'])) {
                throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
            }
            $result = $service->loginWithGoogleIdentity($identity['sub'], $identity['email']);
            $sessionToken = $result['sessionToken'];
            if (!setcookie('__Host-fc_session', $sessionToken, [
                'expires' => $result['expiresAt'], 'path' => '/', 'secure' => true,
                'httponly' => true, 'samesite' => 'Strict',
            ])) {
                $service->logout($sessionToken);
            }
        } catch (\Throwable) {
            // All failed attempts get the same redirect as success, without identity or account hints.
        }
        header('Cache-Control: no-store, private');
        header('Referrer-Policy: no-referrer');
        header('Location: ' . $appOrigin . '/?google=done', true, 303);
        exit;
    }

    if ($route === '/register') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email', 'password']);
        if (!is_string($body['email']) || !is_string($body['password'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email and password must be strings.');
        }
        try {
            $service->register($body['email'], $body['password']);
        } catch (AuthException $error) {
            if ($error->errorCode !== 'EMAIL_DELIVERY_UNAVAILABLE') {
                throw $error;
            }
            // The transaction was rolled back. Do not disclose delivery failure
            // only for new addresses; record an address-free operational signal.
            error_log('V9 registration verification delivery unavailable');
        }
        v9Respond(202, [
            'ok' => true,
            'status' => 'verification_pending',
            'message' => 'If this address can be verified, instructions will be sent.',
        ]);
    }

    if ($route === '/resend-verification') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['email']);
        if (!is_string($body['email'])) {
            throw new AuthException('INVALID_INPUT', 400, 'Email must be a string.');
        }
        $service->resendVerification($body['email']);
        v9Respond(202, [
            'ok' => true,
            'status' => 'accepted',
            'message' => 'If this address can be verified, instructions will be sent.',
        ]);
    }

    if ($route === '/verify-email') {
        v9RequireMethod($method, 'POST');
        $body = v9ReadJsonObject();
        v9RequireExactKeys($body, ['token']);
        if (!is_string($body['token'])) {
            throw new AuthException('VERIFICATION_INVALID', 400, 'Verification token is invalid or expired.');
        }
        $service->verifyEmail(
            $body['token'],
            static function (\PDO $transaction, int $userId): void {
                V9QuotaService::ensureDefaultAssignment($transaction, $userId);
            }
        );
        v9Respond(200, ['ok' => true, 'status' => 'verified']);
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
    if ($error->httpStatus === 429 && $error->retryAfterSeconds > 0) {
        header('Retry-After: ' . (string) $error->retryAfterSeconds);
    }
    v9Respond($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
} catch (Throwable) {
    v9Respond(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
