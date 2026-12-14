<?php
declare(strict_types=1);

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
    $securityConfig = dirname(__DIR__, 2) . '/server/v9/provider-config.php';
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

    if (!isset($_SERVER['HTTPS']) || strtolower((string) $_SERVER['HTTPS']) !== 'on') {
        v9_admin_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
    }

    // Authentication/session lifecycle belongs to the upstream auth layer, not V9 quota.
    if (session_status() !== PHP_SESSION_ACTIVE || !isset($_SESSION) || !is_array($_SESSION)) {
        v9_admin_json(503, ['ok' => false, 'code' => 'AUTH_CONTEXT_REQUIRED']);
    }

    try {
        V9QuotaService::requireAdmin($_SESSION);
    } catch (DomainException $error) {
        v9_admin_json(403, ['ok' => false, 'code' => 'ADMIN_REQUIRED']);
    }

    $sessionToken = $_SESSION['csrf_token'] ?? null;
    $requestToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (!is_string($sessionToken) || $sessionToken === '' ||
        !is_string($requestToken) || $requestToken === '' ||
        !hash_equals($sessionToken, $requestToken)) {
        v9_admin_json(403, ['ok' => false, 'code' => 'CSRF_REJECTED']);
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

    $dsn = getenv('FC_V9_DB_DSN');
    $dbUser = getenv('FC_V9_DB_USER');
    $dbPassword = getenv('FC_V9_DB_PASSWORD');
    if (!is_string($dsn) || $dsn === '' ||
        !is_string($dbUser) || $dbUser === '' ||
        !is_string($dbPassword) || $dbPassword === '') {
        v9_admin_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
    }

    try {
        $pdo = new PDO($dsn, $dbUser, $dbPassword, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        V9QuotaService::assignPlan($pdo, $payload['user_id'], $payload['plan_key']);
        $quota = V9QuotaService::snapshotForUser($pdo, $payload['user_id']);
        v9_admin_json(200, [
            'ok' => true,
            'user_id' => $payload['user_id'],
            'quota' => $quota,
        ]);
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
