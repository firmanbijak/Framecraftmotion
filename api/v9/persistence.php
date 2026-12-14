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

$root = dirname(__DIR__, 2);
$securityConfig = $root . '/server/v9/provider-config.php';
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

$databaseFactory = $root . '/server/v9/Database.php';
$authMembershipPath = $root . '/server/v9/AuthMembership.php';
if (!is_file($databaseFactory) || !is_file($authMembershipPath)) {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}
require_once $databaseFactory;
require_once $authMembershipPath;

if (
    !isset($_SERVER['HTTPS']) ||
    !in_array(strtolower((string) $_SERVER['HTTPS']), ['on', '1'], true)
) {
    fc_v9_persistence_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
}

$sessionSecret = getenv('FC_SESSION_SECRET');
$appOrigin = getenv('FC_APP_ORIGIN');
if (!is_string($sessionSecret) || strlen($sessionSecret) < 32 || !is_string($appOrigin) || $appOrigin === '') {
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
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
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
}

$method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? ''));
if (!in_array($method, ['GET', 'POST'], true)) {
    header('Allow: GET, POST');
    fc_v9_persistence_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
}
$origin = (string) ($_SERVER['HTTP_ORIGIN'] ?? '');
if (
    ($method !== 'GET' && !hash_equals($appOrigin, $origin)) ||
    ($method === 'GET' && $origin !== '' && !hash_equals($appOrigin, $origin))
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

// Reject a missing session before opening the database; invalid tokens are checked by AuthMembership.
$sessionToken = $_COOKIE['__Host-fc_session'] ?? '';
if (!is_string($sessionToken) || $sessionToken === '') {
    fc_v9_persistence_json(401, ['ok' => false, 'code' => 'UNAUTHENTICATED']);
}

$characterQuotaPath = $root . '/backend/v9/QuotaService.php';
if ($method === 'POST' && $kind === 'character') {
    if (!is_file($characterQuotaPath) || !is_file($root . '/backend/v9/QuotaPolicy.php')) {
        fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }
    require_once $characterQuotaPath;
    if (
        !is_callable(['V9QuotaService', 'reserveCustomAssetSlot']) ||
        !is_callable(['V9QuotaService', 'requireCustomAssetSlot'])
    ) {
        fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }
}

try {
    $pdo = V9Database::connect();
    $auth = new AuthMembership($pdo, $sessionSecret);
    $authenticated = $auth->authenticate($sessionToken);
    $principal = $authenticated['principal'] ?? null;
    $userId = is_array($principal) ? ($principal['user_id'] ?? null) : null;
    if (!is_int($userId) || $userId < 1) {
        throw new AuthException('UNAUTHENTICATED', 401, 'A valid server-side principal is required.');
    }

    if ($method === 'POST') {
        $requestToken = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
        if (!is_string($requestToken) || !$auth->verifyCsrf($sessionToken, $requestToken)) {
            throw new AuthException('CSRF_REJECTED', 403, 'CSRF token is invalid.');
        }
    }

    $store = new PersistenceStore($pdo, $userId);
    if ($method === 'GET') {
        $recordId = $_GET['id'] ?? null;
        if ($recordId === null) {
            fc_v9_persistence_json(200, ['ok' => true, 'records' => $store->listRecords($kind)]);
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
        'depth' => 8, 'nodes' => 16, 'string' => 20 * 1024 * 1024,
        'aggregate' => 21 * 1024 * 1024, 'array' => 4, 'object' => 4,
    ]);
    $keys = array_keys(get_object_vars($body));
    sort($keys, SORT_STRING);
    if ($keys !== ['id', 'raw'] || !is_string($body->raw ?? null)) {
        fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_REQUEST']);
    }
    if (($body->id ?? null) !== null && !is_string($body->id)) {
        fc_v9_persistence_json(400, ['ok' => false, 'code' => 'INVALID_RECORD_ID']);
    }

    $characterQuota = null;
    if ($kind === 'character') {
        $characterQuota = static function (PDO $transaction, int $principalUserId, string $assetId, bool $creating): array {
            if ($creating) {
                return V9QuotaService::reserveCustomAssetSlot($transaction, $principalUserId, 'character', $assetId);
            }
            V9QuotaService::requireCustomAssetSlot($transaction, $principalUserId, 'character', $assetId);
            return ['ok' => true, 'code' => 'SLOT_OWNED'];
        };
    }
    $record = $store->saveRecord($kind, $body->id, $body->raw, $characterQuota);
    fc_v9_persistence_json(200, ['ok' => true, 'record' => $record]);
} catch (AuthException $error) {
    fc_v9_persistence_json($error->httpStatus, ['ok' => false, 'code' => $error->errorCode]);
} catch (InvalidArgumentException $error) {
    fc_v9_persistence_json(422, ['ok' => false, 'code' => 'INVALID_RECORD']);
} catch (OutOfBoundsException $error) {
    fc_v9_persistence_json(404, ['ok' => false, 'code' => 'RECORD_NOT_FOUND']);
} catch (DomainException $error) {
    if ($error->getMessage() === 'QUOTA_EXCEEDED') {
        fc_v9_persistence_json(409, ['ok' => false, 'code' => 'QUOTA_EXCEEDED']);
    }
    if ($error->getMessage() === 'QUOTA_SLOT_NOT_FOUND' || $error->getMessage() === 'CHARACTER_ID_IMMUTABLE') {
        fc_v9_persistence_json(409, ['ok' => false, 'code' => $error->getMessage()]);
    }
    error_log('V9 persistence quota integration failed.');
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
} catch (Throwable $error) {
    error_log('V9 persistence request failed.');
    fc_v9_persistence_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
}
