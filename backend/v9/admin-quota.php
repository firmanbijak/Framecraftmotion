<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;

require_once __DIR__ . '/QuotaPolicy.php';
require_once __DIR__ . '/QuotaService.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');

function v9_admin_json(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function v9_backend_is_enabled(): bool
{
    return defined('FRAMECRAFT_V9_BACKEND_ENABLED') &&
        FRAMECRAFT_V9_BACKEND_ENABLED === true;
}

if (PHP_SAPI !== 'cli') {
    // The single backend kill switch is owned by PR #103 and defaults OFF.
    $root = dirname(__DIR__, 2);
    $securityConfig = $root . '/server/v9/provider-config.php';
    if (!is_file($securityConfig)) {
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }
    if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
        define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
    }
    require_once $securityConfig;

    if (!v9_backend_is_enabled()) {
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }

    $isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== '' &&
        strtolower((string) $_SERVER['HTTPS']) !== 'off';
    if (!$isHttps) {
        v9_admin_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
    }

    // Match #106's exact same-origin rule for this state-changing endpoint.
    $appOrigin = getenv('FC_APP_ORIGIN');
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $originParts = is_string($appOrigin) ? parse_url($appOrigin) : false;
    if (
        !is_string($appOrigin) || $appOrigin === '' ||
        !is_array($originParts) ||
        strtolower((string) ($originParts['scheme'] ?? '')) !== 'https' ||
        !isset($originParts['host']) ||
        isset($originParts['user']) || isset($originParts['pass']) ||
        isset($originParts['query']) || isset($originParts['fragment']) ||
        (string) ($originParts['path'] ?? '') !== '' ||
        !is_string($origin) || !hash_equals($appOrigin, $origin)
    ) {
        v9_admin_json(403, ['ok' => false, 'code' => 'ORIGIN_REJECTED']);
    }

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        header('Allow: POST');
        v9_admin_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
    }

    $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        v9_admin_json(415, ['ok' => false, 'code' => 'JSON_REQUIRED']);
    }

    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    if ($contentLength > 2048) {
        v9_admin_json(413, ['ok' => false, 'code' => 'REQUEST_TOO_LARGE']);
    }

    $raw = file_get_contents('php://input', false, null, 0, 2049);
    if (!is_string($raw) || strlen($raw) > 2048) {
        v9_admin_json(413, ['ok' => false, 'code' => 'REQUEST_TOO_LARGE']);
    }

    $payload = json_decode($raw, true, 8);
    if (!is_array($payload) || json_last_error() !== JSON_ERROR_NONE) {
        v9_admin_json(400, ['ok' => false, 'code' => 'INVALID_JSON']);
    }

    $keys = array_keys($payload);
    sort($keys);
    if ($keys !== ['plan_key', 'user_id'] ||
        !isset($payload['user_id'], $payload['plan_key']) ||
        !is_int($payload['user_id']) || $payload['user_id'] < 1 ||
        !is_string($payload['plan_key'])) {
        v9_admin_json(400, ['ok' => false, 'code' => 'INVALID_REQUEST']);
    }

    try {
        V9QuotaPolicy::limitFor($payload['plan_key']);
    } catch (InvalidArgumentException $error) {
        v9_admin_json(422, ['ok' => false, 'code' => 'UNKNOWN_PLAN']);
    }

    // #106 owns the opaque auth cookie/principal; #108 owns the shared PDO factory.
    // Missing unmerged dependencies remain a hard failure, never a fallback.
    $authFile = $root . '/server/v9/AuthMembership.php';
    $databaseFile = $root . '/server/v9/Database.php';
    if (!is_file($authFile) || !is_file($databaseFile)) {
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }
    require_once $databaseFile;
    require_once $authFile;

    $sessionToken = $_COOKIE['__Host-fc_session'] ?? '';
    if (!is_string($sessionToken) || $sessionToken === '') {
        v9_admin_json(401, ['ok' => false, 'code' => 'UNAUTHENTICATED']);
    }

    $sessionSecret = getenv('FC_SESSION_SECRET');
    if (!is_string($sessionSecret) || strlen($sessionSecret) < 32) {
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
    }

    try {
        $pdo = V9Database::connect();
        $auth = new AuthMembership($pdo, $sessionSecret);
        $authenticated = $auth->authenticate($sessionToken);
        $principal = $authenticated['principal'] ?? null;
        if (!is_array($principal)) {
            v9_admin_json(401, ['ok' => false, 'code' => 'AUTH_CONTEXT_REQUIRED']);
        }

        V9QuotaService::requireAdmin($principal);

        $requestToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($requestToken) || !$auth->verifyCsrf($sessionToken, $requestToken)) {
            v9_admin_json(403, ['ok' => false, 'code' => 'CSRF_REJECTED']);
        }

        V9QuotaService::assignPlan($pdo, $payload['user_id'], $payload['plan_key']);
        $quota = V9QuotaService::snapshotForUser($pdo, $payload['user_id']);
        v9_admin_json(200, [
            'ok' => true,
            'user_id' => $payload['user_id'],
            'quota' => $quota,
        ]);
    } catch (AuthException $error) {
        v9_admin_json($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
    } catch (RuntimeException $error) {
        $code = in_array($error->getMessage(), [
            'BACKEND_DISABLED',
            'BACKEND_NOT_CONFIGURED',
            'BACKEND_UNAVAILABLE',
        ], true) ? $error->getMessage() : 'BACKEND_UNAVAILABLE';
        v9_admin_json(503, ['ok' => false, 'code' => $code]);
    } catch (DomainException $error) {
        $status = $error->getMessage() === 'QUOTA_ASSIGNMENT_NOT_FOUND' ? 404 : 403;
        v9_admin_json($status, ['ok' => false, 'code' => $error->getMessage()]);
    } catch (InvalidArgumentException $error) {
        v9_admin_json(422, ['ok' => false, 'code' => 'INVALID_PLAN']);
    } catch (Throwable $error) {
        error_log('V9 admin quota request failed.');
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
    }
}
