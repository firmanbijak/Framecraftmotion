<?php
declare(strict_types=1);

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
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

// The shared kill switch is authoritative and must run before secrets, auth, or PDO.
$root = dirname(__DIR__, 2);
$serverV9 = $root . '/server/v9';
$securityConfig = $serverV9 . '/provider-config.php';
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

$authFile = $serverV9 . '/AuthMembership.php';
$databaseFactory = $serverV9 . '/Database.php';
$quotaRoot = $root . '/backend/v9';
$quotaPolicyFile = $quotaRoot . '/QuotaPolicy.php';
$quotaServiceFile = $quotaRoot . '/QuotaService.php';
foreach ([$authFile, $databaseFactory, $quotaPolicyFile, $quotaServiceFile] as $dependency) {
    if (!is_file($dependency)) {
        fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }
}
require_once $authFile;
require_once $databaseFactory;
require_once $quotaPolicyFile;
require_once $quotaServiceFile;
if (!is_callable(['V9QuotaService', 'reserveCustomAssetSlot'])) {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? ''));
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    fc_v9_persistence_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
}

$isHttps = isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== '' &&
    strtolower((string) $_SERVER['HTTPS']) !== 'off';
if (!$isHttps) {
    fc_v9_persistence_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
}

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
    (string) ($originParts['path'] ?? '') !== ''
) {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
}
if (
    ($method === 'POST' && (!is_string($origin) || !hash_equals($appOrigin, $origin))) ||
    ($method === 'GET' && $origin !== '' && (!is_string($origin) || !hash_equals($appOrigin, $origin)))
) {
    fc_v9_persistence_json(403, ['ok' => false, 'code' => 'ORIGIN_REJECTED']);
}

$kind = $_GET['kind'] ?? null;
if (!is_string($kind) || !in_array($kind, ['project', 'style', 'character'], true)) {
    fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_KIND']);
}

if ($method === 'POST') {
    $contentType = strtolower(trim(explode(';', (string) ($_SERVER['CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        fc_v9_persistence_json(415, ['ok' => false, 'code' => 'JSON_REQUIRED']);
    }
}

$sessionToken = $_COOKIE['__Host-fc_session'] ?? '';
if (!is_string($sessionToken) || $sessionToken === '') {
    fc_v9_persistence_json(401, ['ok' => false, 'code' => 'UNAUTHENTICATED']);
}
$sessionSecret = getenv('FC_SESSION_SECRET');
if (!is_string($sessionSecret) || strlen($sessionSecret) < 32) {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
}

try {
    // Shared factory owns every V9 PDO connection and checks the backend gate again.
    $pdo = V9Database::connect();
    $auth = new AuthMembership($pdo, $sessionSecret);
    $authenticated = $auth->authenticate($sessionToken); // Includes server-side expiry/revocation/account checks.
    $principal = $authenticated['principal'] ?? null;
    $userId = is_array($principal) ? ($principal['user_id'] ?? null) : null;
    if (!is_int($userId) || $userId < 1) {
        fc_v9_persistence_json(401, ['ok' => false, 'code' => 'AUTH_CONTEXT_REQUIRED']);
    }

    if ($method === 'POST') {
        $requestToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($requestToken) || !$auth->verifyCsrf($sessionToken, $requestToken)) {
            fc_v9_persistence_json(403, ['ok' => false, 'code' => 'CSRF_REJECTED']);
        }
    }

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

    $record = $store->saveRecord(
        $kind,
        $body->id,
        $body->raw,
        static function (PDO $transaction, int $principalUserId, string $assetId): array {
            return V9QuotaService::reserveCustomAssetSlot(
                $transaction,
                $principalUserId,
                'character',
                $assetId
            );
        }
    );
    fc_v9_persistence_json(200, ['ok' => true, 'record' => $record]);
} catch (AuthException $error) {
    fc_v9_persistence_json($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
} catch (DomainException $error) {
    $code = $error->getMessage();
    if ($code === 'QUOTA_EXCEEDED') {
        fc_v9_persistence_json(429, ['ok' => false, 'code' => 'QUOTA_EXCEEDED']);
    }
    if ($code === 'QUOTA_SLOT_REQUIRED') {
        fc_v9_persistence_json(409, ['ok' => false, 'code' => 'QUOTA_SLOT_REQUIRED']);
    }
    error_log('V9 persistence quota operation failed.');
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
} catch (OutOfBoundsException $error) {
    fc_v9_persistence_json(404, ['ok' => false, 'code' => 'RECORD_NOT_FOUND']);
} catch (InvalidArgumentException $error) {
    fc_v9_persistence_json(422, ['ok' => false, 'code' => 'INVALID_RECORD']);
} catch (RuntimeException $error) {
    $code = in_array($error->getMessage(), ['BACKEND_DISABLED', 'BACKEND_NOT_CONFIGURED'], true)
        ? $error->getMessage()
        : 'BACKEND_UNAVAILABLE';
    fc_v9_persistence_json(503, ['ok' => false, 'code' => $code]);
} catch (Throwable $error) {
    error_log('V9 persistence request failed.');
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
