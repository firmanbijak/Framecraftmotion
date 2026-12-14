<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');

function fc_v9_respond(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

/* Default OFF. This gate runs before session, database, or request processing. */
if (getenv('FC_V9_ENABLED') !== '1') {
    fc_v9_respond(503, ['ok' => false, 'code' => 'V9_DISABLED']);
}
if (empty($_SERVER['HTTPS']) || $_SERVER['HTTPS'] === 'off') {
    fc_v9_respond(503, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
}

ini_set('session.use_strict_mode', '1');
session_set_cookie_params([
    'lifetime' => 0,
    'path' => '/',
    'secure' => true,
    'httponly' => true,
    'samesite' => 'Strict',
]);
if (session_status() !== PHP_SESSION_ACTIVE && !session_start()) {
    fc_v9_respond(503, ['ok' => false, 'code' => 'SESSION_UNAVAILABLE']);
}

/*
 * These values must be written by the existing trusted server-side login
 * handler. Never populate them from query, form, or JSON input.
 */
$userId = $_SESSION['fc_authenticated_user_id'] ?? null;
$role = $_SESSION['fc_authenticated_role'] ?? null;
if (!is_string($userId) || $userId === '' || !is_string($role)) {
    fc_v9_respond(401, ['ok' => false, 'code' => 'AUTH_REQUIRED']);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$payload = [];
if ($method === 'GET') {
    $action = is_string($_GET['action'] ?? null) ? $_GET['action'] : 'summary';
} elseif ($method === 'POST') {
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    $originHost = is_string($origin) ? parse_url($origin, PHP_URL_HOST) : false;
    $requestHost = (string) ($_SERVER['HTTP_HOST'] ?? '');
    $requestHost = strtolower((string) preg_replace('/:\\d+$/', '', $requestHost));
    if (!is_string($originHost) || strtolower($originHost) !== $requestHost) {
        fc_v9_respond(403, ['ok' => false, 'code' => 'ORIGIN_DENIED']);
    }
    $sessionCsrf = $_SESSION['fc_csrf_token'] ?? null;
    $headerCsrf = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
    if (!is_string($sessionCsrf) || strlen($sessionCsrf) < 32 ||
        !is_string($headerCsrf) || !hash_equals($sessionCsrf, $headerCsrf)) {
        fc_v9_respond(403, ['ok' => false, 'code' => 'CSRF_DENIED']);
    }
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 8192) {
        fc_v9_respond(413, ['ok' => false, 'code' => 'PAYLOAD_TOO_LARGE']);
    }
    try {
        $decoded = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        fc_v9_respond(400, ['ok' => false, 'code' => 'JSON_INVALID']);
    }
    if (!is_array($decoded)) {
        fc_v9_respond(400, ['ok' => false, 'code' => 'JSON_INVALID']);
    }
    $payload = $decoded;
    $action = is_string($payload['action'] ?? null) ? $payload['action'] : '';
} else {
    header('Allow: GET, POST');
    fc_v9_respond(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
}

$dsn = getenv('FC_V9_DB_DSN') ?: '';
$dbUser = getenv('FC_V9_DB_USER') ?: '';
$dbPassword = getenv('FC_V9_DB_PASSWORD') ?: '';
if (!str_starts_with($dsn, 'mysql:') || $dbUser === '') {
    fc_v9_respond(503, ['ok' => false, 'code' => 'DATABASE_NOT_CONFIGURED']);
}

try {
    require_once __DIR__ . '/quota-service.php';
    $pdo = new PDO($dsn, $dbUser, $dbPassword, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
    $service = new FcV9QuotaService($pdo);

    if ($method === 'GET' && $action === 'summary') {
        $data = $service->summary($userId);
    } elseif ($method === 'GET' && $action === 'admin_summary') {
        if ($role !== 'admin') {
            fc_v9_respond(403, ['ok' => false, 'code' => 'ADMIN_REQUIRED']);
        }
        $targetUserId = $_GET['user_id'] ?? null;
        if (!is_string($targetUserId)) {
            fc_v9_respond(400, ['ok' => false, 'code' => 'USER_ID_INVALID']);
        }
        $data = $service->summary($targetUserId);
    } elseif ($method === 'POST' && $action === 'reserve') {
        $assetId = $payload['asset_id'] ?? null;
        $assetType = $payload['asset_type'] ?? null;
        if (!is_string($assetId) || !is_string($assetType)) {
            fc_v9_respond(400, ['ok' => false, 'code' => 'ASSET_INPUT_INVALID']);
        }
        $data = $service->reserve($userId, $assetId, $assetType);
    } elseif ($method === 'POST' && $action === 'release') {
        $assetId = $payload['asset_id'] ?? null;
        if (!is_string($assetId)) {
            fc_v9_respond(400, ['ok' => false, 'code' => 'ASSET_ID_INVALID']);
        }
        $data = $service->release($userId, $assetId);
    } elseif ($method === 'POST' && $action === 'admin_assign') {
        if ($role !== 'admin') {
            fc_v9_respond(403, ['ok' => false, 'code' => 'ADMIN_REQUIRED']);
        }
        $targetUserId = $payload['user_id'] ?? null;
        $plan = $payload['plan'] ?? null;
        if (!is_string($targetUserId) || !is_string($plan)) {
            fc_v9_respond(400, ['ok' => false, 'code' => 'ADMIN_INPUT_INVALID']);
        }
        $data = $service->assignPlan($targetUserId, $plan);
    } else {
        fc_v9_respond(404, ['ok' => false, 'code' => 'ACTION_NOT_FOUND']);
    }

    fc_v9_respond(200, ['ok' => true, 'data' => $data]);
} catch (FcV9QuotaError $error) {
    $status = in_array($error->errorCode, ['QUOTA_FULL', 'ASSET_TYPE_CONFLICT'], true) ? 409
        : (in_array($error->errorCode, ['MEMBERSHIP_NOT_FOUND', 'MEMBERSHIP_INACTIVE'], true) ? 403 : 400);
    fc_v9_respond($status, ['ok' => false, 'code' => $error->errorCode]);
} catch (Throwable $error) {
    /* Do not leak database/session details; fail closed on authority errors. */
    fc_v9_respond(503, ['ok' => false, 'code' => 'QUOTA_AUTHORITY_UNAVAILABLE']);
}
