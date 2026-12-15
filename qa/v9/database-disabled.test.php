<?php
declare(strict_types=1);

define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
define('FRAMECRAFT_V9_BACKEND_ENABLED', false);

function framecraftV9ServerStatus(): array
{
    return ['backend' => 'disabled'];
}

require_once __DIR__ . '/../../server/v9/Database.php';

putenv('FC_V9_DB_DSN=mysql:host=127.0.0.1;dbname=unused');
putenv('FC_V9_DB_USER=test');
putenv('FC_V9_DB_PASSWORD=test');

try {
    V9Database::connect();
} catch (RuntimeException $error) {
    if ($error->getMessage() === 'BACKEND_DISABLED') {
        echo "PASS: disabled backend stops before PDO connection\n";
        exit(0);
    }
    fwrite(STDERR, 'FAIL: unexpected error code: ' . $error->getMessage() . "\n");
    exit(1);
}

fwrite(STDERR, "FAIL: disabled backend unexpectedly allowed a connection\n");
exit(1);
