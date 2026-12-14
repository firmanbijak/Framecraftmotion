<?php
declare(strict_types=1);

use Framecraft\V9\Persistence\PersistenceStore;

require_once dirname(__DIR__, 2) . '/server/v9/persistence/PersistenceStore.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'; base-uri 'none'");

function fc_v9_persistence_json(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode(
        $payload,
        JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE |
        JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT
    );
    exit;
}

$securityConfig = dirname(__DIR__, 2) . '/server/v9/provider-config.php';
if (!is_file($securityConfig)) {
    fc_v9_persistence_json(503, ['ok' => false, 'status' => 'disabled', 'code' => 'BACKEND_DISABLED']);
}
if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
    define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
}
require_once $securityConfig;
if (!defined('FRAMECRAFT_V9_BACKEND_ENABLED') || FRAMECRAFT_V9_BACKEND_ENABLED !== true) {
    fc_v9_persistence_json(503, ['ok' => false, 'status' => 'disabled', 'code' => 'BACKEND_DISABLED']);
}

if (
    !isset($_SERVER['HTTPS']) ||
    !in_array(strtolower((string) $_SERVER['HTTPS']), ['on', '1'], true)
) {
    fc_v9_persistence_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
}

ini_set('session.use_strict_mode', '1');
ini_set('session.use_only_cookies', '1');
ini_set('session.cookie_httponly', '1');
ini_set('session.cookie_secure', '1');
ini_set('session.cookie_samesite', 'Strict');

if (session_status() !== PHP_SESSION_ACTIVE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'secure' => true,
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
    session_start();
}

$userId = $_SESSION['user_id'] ?? null;
if (!is_int($userId) || $userId < 1) {
    fc_v9_persistence_json(401, ['ok' => false, 'code' => 'AUTH_REQUIRED']);
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? ''));
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    fc_v9_persistence_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
}

$kind = $_GET['kind'] ?? null;
if (!is_string($kind) || !in_array($kind, ['project', 'style', 'character'], true)) {
    fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_KIND']);
}

if ($method === 'POST') {
    $sessionToken = $_SESSION['csrf_token'] ?? null;
    $requestToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (
        !is_string($sessionToken) || $sessionToken === '' ||
        !is_string($requestToken) || $requestToken === '' ||
        !hash_equals($sessionToken, $requestToken)
    ) {
        fc_v9_persistence_json(403, ['ok' => false, 'code' => 'CSRF_REJECTED']);
    }

    $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        fc_v9_persistence_json(415, ['ok' => false, 'code' => 'JSON_REQUIRED']);
    }
}

$dsn = getenv('FC_V9_DB_DSN');
$dbUser = getenv('FC_V9_DB_USER');
$dbPassword = getenv('FC_V9_DB_PASSWORD');
if (
    !is_string($dsn) || !str_starts_with($dsn, 'mysql:') ||
    !is_string($dbUser) || $dbUser === '' ||
    !is_string($dbPassword) || $dbPassword === ''
) {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
}

try {
    $pdo = new PDO($dsn, $dbUser, $dbPassword, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_EMULATE_PREPARES => false,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $store = new PersistenceStore($pdo, $userId);

    if ($method === 'GET') {
        $recordId = $_GET['id'] ?? null;
        if ($recordId === null) {
            fc_v9_persistence_json(200, [
                'ok' => true,
                'records' => $store->listRecords($kind),
            ]);
        }
        if (!is_string($recordId)) {
            fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_RECORD_ID']);
        }
        $record = $store->readRecord($kind, $recordId);
        if ($record === null) {
            fc_v9_persistence_json(404, ['ok' => false, 'code' => 'RECORD_NOT_FOUND']);
        }
        fc_v9_persistence_json(200, ['ok' => true, 'record' => $record]);
    }

    $contentLength = isset($_SERVER['CONTENT_LENGTH']) ? (int) $_SERVER['CONTENT_LENGTH'] : 0;
    $maxRequestBytes = 21 * 1024 * 1024;
    if ($contentLength > $maxRequestBytes) {
        fc_v9_persistence_json(413, ['ok' => false, 'code' => 'REQUEST_TOO_LARGE']);
    }
    $bodyRaw = file_get_contents('php://input', false, null, 0, $maxRequestBytes + 1);
    if (!is_string($bodyRaw) || strlen($bodyRaw) > $maxRequestBytes) {
        fc_v9_persistence_json(413, ['ok' => false, 'code' => 'REQUEST_TOO_LARGE']);
    }

    $body = PersistenceStore::decodeObject($bodyRaw, $maxRequestBytes, [
        'depth' => 8,
        'nodes' => 16,
        'string' => 20 * 1024 * 1024,
        'aggregate' => 21 * 1024 * 1024,
        'array' => 4,
        'object' => 4,
    ]);
    $keys = array_keys(get_object_vars($body));
    sort($keys, SORT_STRING);
    if ($keys !== ['id', 'raw'] || !is_string($body->raw ?? null)) {
        fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_REQUEST']);
    }
    if (($body->id ?? null) !== null && !is_string($body->id)) {
        fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_RECORD_ID']);
    }

    $record = $store->saveRecord($kind, $body->id, $body->raw);
    fc_v9_persistence_json(200, ['ok' => true, 'record' => $record]);
} catch (InvalidArgumentException $error) {
    fc_v9_persistence_json(422, ['ok' => false, 'code' => 'INVALID_RECORD']);
} catch (OutOfBoundsException $error) {
    fc_v9_persistence_json(404, ['ok' => false, 'code' => 'RECORD_NOT_FOUND']);
} catch (Throwable $error) {
    error_log('V9 persistence request failed.');
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
