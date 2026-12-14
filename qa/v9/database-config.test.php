<?php
declare(strict_types=1);

define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
define('FRAMECRAFT_V9_BACKEND_ENABLED', true);

function framecraftV9ServerStatus(): array
{
    return ['backend' => 'enabled'];
}

require_once __DIR__ . '/../../server/v9/Database.php';

$assertCode = static function (string $expected, string $label): void {
    try {
        V9Database::connect();
    } catch (RuntimeException $error) {
        if ($error->getMessage() === $expected) {
            echo 'PASS: ' . $label . "\n";
            return;
        }
        fwrite(STDERR, 'FAIL: ' . $label . '; got ' . $error->getMessage() . "\n");
        exit(1);
    }

    fwrite(STDERR, 'FAIL: ' . $label . "; connection was not rejected\n");
    exit(1);
};

putenv('FC_V9_DB_DSN=sqlite::memory:');
putenv('FC_V9_DB_USER=test');
putenv('FC_V9_DB_PASSWORD=test');
$assertCode('BACKEND_NOT_CONFIGURED', 'reject non-MySQL DSN before PDO');

putenv('FC_V9_DB_DSN=mysql:host=127.0.0.1;dbname=unused');
putenv('FC_V9_DB_USER');
putenv('FC_V9_DB_PASSWORD=test');
$assertCode('BACKEND_NOT_CONFIGURED', 'reject missing database user before PDO');

putenv('FC_V9_DB_USER=test');
putenv('FC_V9_DB_PASSWORD');
$assertCode('BACKEND_NOT_CONFIGURED', 'reject missing database password before PDO');

putenv('FC_V9_DB_DSN=mysql:unix_socket=/tmp/framecraft-v9-missing-db.sock;dbname=unused');
putenv('FC_V9_DB_USER=test');
putenv('FC_V9_DB_PASSWORD=test');
try {
    V9Database::connect();
    fwrite(STDERR, "FAIL: failed PDO connection was not rejected\n");
    exit(1);
} catch (RuntimeException $error) {
    if ($error->getMessage() !== 'BACKEND_UNAVAILABLE' || $error->getPrevious() !== null) {
        fwrite(STDERR, "FAIL: PDO failure was not sanitized\n");
        exit(1);
    }
    echo "PASS: failed PDO connection returns generic code without driver exception chain\n";
}

echo "V9 database configuration checks: 4/4 PASS\n";
