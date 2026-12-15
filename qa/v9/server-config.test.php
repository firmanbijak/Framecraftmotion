<?php
declare(strict_types=1);

define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
$sentinel = 'v9-test-secret-must-not-leak';
putenv('FRAMECRAFT_V9_PROVIDER_API_KEY=' . $sentinel);

ob_start();
require_once __DIR__ . '/../../server/v9/provider-config.php';
$includeOutput = ob_get_clean();

function check(bool $condition, string $message): void
{
    if (!$condition) {
        fwrite(STDERR, "FAIL: {$message}\n");
        exit(1);
    }
    echo "PASS: {$message}\n";
}

check($includeOutput === '', 'server config include emits no output');
check(FRAMECRAFT_V9_BACKEND_ENABLED === false, 'backend remains hard-disabled');
check(FRAMECRAFT_V9_PAID_API_ENABLED === false, 'paid API remains hard-disabled');
check(FRAMECRAFT_V9_PROVIDER_ENABLED === false, 'provider remains hard-disabled');

$status = framecraftV9ServerStatus();
check($status === [
    'backend' => 'disabled',
    'provider' => 'disabled',
    'connection' => 'not_connected',
    'paidApiEnabled' => false,
    'reason' => 'V9_BACKEND_DISABLED',
], 'status reports disabled and not connected without secrets');
check(framecraftV9ProviderApiKey() === null, 'server key is not read or released while backend and paid flags are OFF');
check(!str_contains(json_encode($status, JSON_THROW_ON_ERROR), $sentinel), 'status never exposes a configured secret');

$serverSource = file_get_contents(__DIR__ . '/../../server/v9/provider-config.php');
$htaccess = file_get_contents(__DIR__ . '/../../server/v9/.htaccess');
$mainUi = file_get_contents(__DIR__ . '/../../index.html');
$distUi = file_get_contents(__DIR__ . '/../../dist/index.html');

check(is_string($serverSource) && str_contains($serverSource, "getenv('FRAMECRAFT_V9_PROVIDER_API_KEY')"), 'provider key source is server-side environment only');
check(is_string($serverSource) && str_contains($serverSource, "http_response_code(404)"), 'direct PHP request fails closed');
check(is_string($htaccess) && str_contains($htaccess, 'Require all denied'), 'Apache direct access is denied');
check(is_string($mainUi) && !str_contains($mainUi, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'main browser UI contains no V9 key name or secret');
check(is_string($distUi) && !str_contains($distUi, 'FRAMECRAFT_V9_PROVIDER_API_KEY'), 'distribution browser UI contains no V9 key name or secret');
check(is_string($mainUi) && !str_contains($mainUi, 'server/v9/provider-config.php'), 'main UI does not load server configuration');
check(is_string($distUi) && !str_contains($distUi, 'server/v9/provider-config.php'), 'distribution UI does not load server configuration');

putenv('FRAMECRAFT_V9_PROVIDER_API_KEY');
echo "V9 server security shell: all checks passed.\n";
