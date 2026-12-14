<?php
declare(strict_types=1);

require_once __DIR__ . '/QuotaPolicy.php';
require_once __DIR__ . '/QuotaService.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, max-age=0');
header('Vary: Cookie');

function v9_membership_json(int $status, array $payload): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

function v9_membership_backend_is_enabled(): bool
{
    return getenv('FC_V9_BACKEND_ENABLED') === '1';
}

if (PHP_SAPI !== 'cli') {
    if (!isset($_SERVER['HTTPS']) || strtolower((string) $_SERVER['HTTPS']) !== 'on') {
        v9_membership_json(403, ['ok' => false, 'code' => 'HTTPS_REQUIRED']);
    }

    // Backend remains OFF unless a separate Founder-approved server change enables it.
    if (!v9_membership_backend_is_enabled()) {
        v9_membership_json(503, ['ok' => false, 'code' => 'BACKEND_DISABLED']);
    }

    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') {
        header('Allow: GET');
        v9_membership_json(405, ['ok' => false, 'code' => 'METHOD_NOT_ALLOWED']);
    }

    ini_set('session.use_strict_mode', '1');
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
        if (!session_start()) {
            v9_membership_json(401, ['ok' => false, 'code' => 'AUTH_REQUIRED']);
        }
    }

    try {
        // Identity comes only from the existing server-side authenticated PHP session.
        // No user ID is accepted from query parameters, request bodies, or headers.
        $userId = V9QuotaService::requireAuthenticatedUser($_SESSION);
    } catch (DomainException $error) {
        v9_membership_json(401, ['ok' => false, 'code' => 'AUTH_REQUIRED']);
    }

    $dsn = getenv('FC_V9_DB_DSN');
    $dbUser = getenv('FC_V9_DB_USER');
    $dbPassword = getenv('FC_V9_DB_PASSWORD');
    if (!is_string($dsn) || $dsn === '' ||
        !is_string($dbUser) || $dbUser === '' ||
        !is_string($dbPassword) || $dbPassword === '') {
        v9_membership_json(503, ['ok' => false, 'code' => 'BACKEND_NOT_CONFIGURED']);
    }

    try {
        $pdo = new PDO($dsn, $dbUser, $dbPassword, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        ]);

        $snapshot = V9QuotaService::snapshotForUser($pdo, $userId);
        v9_membership_json(200, [
            'ok' => true,
            'membership' => ['status' => 'active'] + $snapshot,
        ]);
    } catch (DomainException $error) {
        $status = $error->getMessage() === 'MEMBERSHIP_NOT_FOUND' ? 404 : 403;
        v9_membership_json($status, ['ok' => false, 'code' => $error->getMessage()]);
    } catch (InvalidArgumentException $error) {
        v9_membership_json(403, ['ok' => false, 'code' => 'MEMBERSHIP_INVALID']);
    } catch (Throwable $error) {
        error_log('V9 membership status request failed.');
        v9_membership_json(503, ['ok' => false, 'code' => 'BACKEND_UNAVAILABLE']);
    }
}
