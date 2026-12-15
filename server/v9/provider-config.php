<?php
declare(strict_types=1);

/*
 * Include-only V9 server configuration.
 * Direct HTTP access is denied; include this from trusted server-side PHP only.
 */
if (!defined('FRAMECRAFT_V9_SERVER_BOOTSTRAP')) {
    if (PHP_SAPI !== 'cli') {
        http_response_code(404);
        exit;
    }
    return;
}

const FRAMECRAFT_V9_BACKEND_ENABLED = false;
const FRAMECRAFT_V9_PAID_API_ENABLED = false;
const FRAMECRAFT_V9_PROVIDER_ENABLED = false;
const FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED = false;

/**
 * Safe status for trusted server-side diagnostics. Never returns credentials.
 *
 * @return array<string, bool|string>
 */
function framecraftV9ServerStatus(): array
{
    return [
        'backend' => 'disabled',
        'provider' => 'disabled',
        'connection' => 'not_connected',
        'paidApiEnabled' => false,
        'reason' => 'V9_BACKEND_DISABLED',
    ];
}

/**
 * Read a provider secret from the server process environment only.
 * All activation flags must be explicitly enabled in a future founder-approved change.
 */
function framecraftV9ProviderApiKey(): ?string
{
    if (
        FRAMECRAFT_V9_BACKEND_ENABLED !== true ||
        FRAMECRAFT_V9_PAID_API_ENABLED !== true ||
        FRAMECRAFT_V9_PROVIDER_ENABLED !== true
    ) {
        return null;
    }

    $key = getenv('FRAMECRAFT_V9_PROVIDER_API_KEY');
    if (!is_string($key) || trim($key) === '') {
        return null;
    }

    return $key;
}
