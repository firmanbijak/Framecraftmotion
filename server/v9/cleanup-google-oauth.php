<?php
declare(strict_types=1);

// This maintenance entrypoint is CLI-only; it is not an HTTP endpoint.
if (PHP_SAPI !== 'cli') {
    http_response_code(404);
    exit(1);
}

if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
    define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
}
require_once __DIR__ . '/provider-config.php';

// Skip without opening a database connection while either feature gate is OFF.
if (
    !defined('FRAMECRAFT_V9_BACKEND_ENABLED') || FRAMECRAFT_V9_BACKEND_ENABLED !== true ||
    !defined('FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED') || FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED !== true
) {
    fwrite(STDOUT, "SKIPPED: V9 backend or Google OAuth is disabled; no database connection opened.\n");
    exit(0);
}

require_once __DIR__ . '/AuthMembership.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/GoogleOAuth.php';

try {
    $sessionSecret = getenv('FC_SESSION_SECRET');
    if (!is_string($sessionSecret) || strlen($sessionSecret) < 32) {
        throw new RuntimeException('Cleanup configuration is unavailable.');
    }

    $db = V9Database::connect();
    $store = new \Framecraft\V9\GoogleOAuthStore($db, $sessionSecret);
    $counts = $store->purgeExpired();

    fwrite(
        STDOUT,
        sprintf(
            "V9 Google OAuth cleanup complete: flows=%d google_limits=%d link_rate_limits=%d\n",
            $counts['flows'],
            $counts['google_limits'],
            $counts['link_rate_limits']
        )
    );
} catch (Throwable) {
    // Do not emit credentials, DSNs, SQL, hashes, or exception details to cron mail/logs.
    fwrite(STDERR, "V9 Google OAuth cleanup failed; inspect server-side configuration and database health.\n");
    exit(1);
}
