<?php
declare(strict_types=1);

/*
 * Include-only V9 database connection factory.
 * The caller must load the shared server-security shell first.
 */
if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
    if (PHP_SAPI !== 'cli') {
        http_response_code(404);
        exit;
    }
    return;
}

final class V9Database
{
    public static function connect(): PDO
    {
        if (
            !function_exists('framecraftV9ServerStatus') ||
            !defined('FRAMECRAFT_V9_BACKEND_ENABLED') ||
            constant('FRAMECRAFT_V9_BACKEND_ENABLED') !== true
        ) {
            throw new RuntimeException('BACKEND_DISABLED');
        }

        $dsn = getenv('FC_V9_DB_DSN');
        $dbUser = getenv('FC_V9_DB_USER');
        $dbPassword = getenv('FC_V9_DB_PASSWORD');

        if (
            !is_string($dsn) ||
            !str_starts_with($dsn, 'mysql:') ||
            !is_string($dbUser) ||
            trim($dbUser) === '' ||
            !is_string($dbPassword) ||
            $dbPassword === ''
        ) {
            throw new RuntimeException('BACKEND_NOT_CONFIGURED');
        }

        try {
            return new PDO($dsn, $dbUser, $dbPassword, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]);
        } catch (PDOException) {
            // Do not chain the driver exception: it may contain infrastructure details.
            throw new RuntimeException('BACKEND_UNAVAILABLE');
        }
    }
}
