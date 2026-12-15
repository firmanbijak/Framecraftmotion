<?php
declare(strict_types=1);

require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';
require_once __DIR__ . '/../../backend/v9/QuotaService.php';

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\GoogleOAuth;

function googleCheck(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException($message);
    }
}

function googleExpectCode(string $expected, callable $operation): void
{
    try {
        $operation();
    } catch (AuthException $error) {
        googleCheck($error->errorCode === $expected, 'Expected ' . $expected . ', received ' . $error->errorCode);
        return;
    }
    throw new RuntimeException('Expected AuthException ' . $expected . '.');
}

$now = 1700000000;
$transportCalls = [];
$oauth = new GoogleOAuth(
    'google-client-id-placeholder',
    'google-client-secret-placeholder',
    'https://64.saiba.id/api/v9/oauth/google/callback',
    static function (string $method, string $url, ?array $form) use (&$transportCalls, &$flow, &$now): array {
        $transportCalls[] = [$method, $url, $form];
        if ($method === 'POST') {
            return ['status' => 200, 'body' => ['id_token' => 'mock-id-token']];
        }
        return [
            'status' => 200,
            'body' => [
                'aud' => 'google-client-id-placeholder',
                'iss' => 'https://accounts.google.com',
                'exp' => (string) ($now + 3600),
                'email_verified' => 'true',
                'sub' => 'google-sub-123456',
                'email' => 'google-new@example.com',
                'nonce' => $flow['nonce'],
            ],
        ];
    },
    static function () use (&$now): int {
        return $now;
    }
);
$flow = $oauth->start();
$query = [];
parse_str((string) parse_url($flow['authorizationUrl'], PHP_URL_QUERY), $query);
googleCheck(str_starts_with($flow['authorizationUrl'], 'https://accounts.google.com/o/oauth2/v2/auth?'), "Authorization URL must target Google's HTTPS endpoint.");
googleCheck(($query['redirect_uri'] ?? '') === 'https://64.saiba.id/api/v9/oauth/google/callback', 'Callback URI must be the approved HTTPS route.');
googleCheck(($query['scope'] ?? '') === 'openid email', 'OAuth must request only OpenID and verified email.');
googleCheck(($query['code_challenge_method'] ?? '') === 'S256', 'OAuth must use PKCE S256.');
googleCheck(isset($query['state'], $query['nonce'], $query['code_challenge']), 'OAuth must include state, nonce and PKCE challenge.');
googleCheck(strlen($flow['state']) === 43 && strlen($flow['verifier']) === 43 && strlen($flow['nonce']) === 43, 'State, verifier and nonce must be high-entropy base64url values.');

$badState = $flow['state'] === str_repeat('A', 43) ? str_repeat('B', 43) : str_repeat('A', 43);
googleExpectCode('OAUTH_STATE_REJECTED', static fn () => $oauth->finish(
    'mock-code',
    $badState,
    $flow['state'],
    $flow['verifier'],
    $flow['nonce'],
    $flow['nonce']
));
googleCheck(count($transportCalls) === 0, 'State mismatch must stop before any Google token request.');

$identity = $oauth->finish(
    'mock-code',
    $flow['state'],
    $flow['state'],
    $flow['verifier'],
    $flow['nonce'],
    $flow['nonce']
);
googleCheck($identity['sub'] === 'google-sub-123456', 'Verified Google subject must be returned server-side.');
googleCheck($identity['email'] === 'google-new@example.com', 'Verified Google email must be returned server-side.');
googleCheck(count($transportCalls) === 2, 'Successful OAuth completion must exchange the code and verify the ID token.');
googleCheck(($transportCalls[0][2]['code_verifier'] ?? '') === $flow['verifier'], 'Token exchange must include the server-held PKCE verifier.');

$badAudienceOAuth = new GoogleOAuth(
    'google-client-id-placeholder',
    'google-client-secret-placeholder',
    'https://64.saiba.id/api/v9/oauth/google/callback',
    static function (string $method, string $url, ?array $form) use (&$flow, &$now): array {
        if ($method === 'POST') {
            return ['status' => 200, 'body' => ['id_token' => 'mock-id-token']];
        }
        return [
            'status' => 200,
            'body' => [
                'aud' => 'wrong-client',
                'iss' => 'https://accounts.google.com',
                'exp' => (string) ($now + 3600),
                'email_verified' => 'true',
                'sub' => 'google-sub-123456',
                'email' => 'google-new@example.com',
                'nonce' => $flow['nonce'],
            ],
        ];
    },
    static function () use (&$now): int {
        return $now;
    }
);
googleExpectCode('GOOGLE_ID_TOKEN_INVALID', static fn () => $badAudienceOAuth->finish(
    'mock-code',
    $flow['state'],
    $flow['state'],
    $flow['verifier'],
    $flow['nonce'],
    $flow['nonce']
));

putenv('FC_GOOGLE_CLIENT_ID');
putenv('FC_GOOGLE_CLIENT_SECRET');
googleCheck(!GoogleOAuth::isConfigured('https://64.saiba.id'), 'Missing server-only Google keys must leave OAuth unconfigured.');

$pdo = new PDO('sqlite::memory:');
$pdo->exec(
    "CREATE TABLE fc_v9_users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        membership_tier TEXT NOT NULL DEFAULT 'free',
        account_status TEXT NOT NULL DEFAULT 'active',
        role TEXT NOT NULL DEFAULT 'user',
        created_at INTEGER NOT NULL
    )"
);
$pdo->exec(
    'CREATE TABLE fc_v9_sessions (
        token_hash TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_google_identities (
        google_sub TEXT PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id) ON DELETE CASCADE
    )'
);
$pdo->exec(
    'CREATE TABLE fc_v9_quota_assignments (
        user_id INTEGER PRIMARY KEY,
        plan_key TEXT NOT NULL
    )'
);
$service = new AuthMembership(
    $pdo,
    str_repeat('g', 32),
    static function () use (&$now): int {
        return $now;
    },
    3600
);
$assignDefaultQuota = static function (PDO $transaction, int $userId): void {
    googleCheck($transaction->inTransaction(), 'Google account quota must share the account transaction.');
    V9QuotaService::ensureDefaultAssignment($transaction, $userId);
};

$googleLogin = $service->loginWithGoogleIdentity('google-sub-123456', 'Google-New@Example.com', $assignDefaultQuota);
googleCheck($googleLogin['user']['email'] === 'google-new@example.com', 'Google account email must be normalized.');
googleCheck($googleLogin['membership']['tier'] === 'free', 'Google-created account must be Free.');
googleCheck($googleLogin['membership']['paid'] === false && $googleLogin['membership']['entitlements'] === [], 'Google login must never grant paid entitlement.');
$googleUserId = (int) $googleLogin['user']['id'];
googleCheck(
    $pdo->query('SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = ' . $googleUserId)->fetchColumn() === 'regular',
    'Google-created account must receive the default Free quota assignment.'
);
googleCheck($service->authenticate($googleLogin['sessionToken'])['user']['id'] === (string) $googleUserId, 'Google login must issue the existing V9 session format.');

$repeatLogin = $service->loginWithGoogleIdentity('google-sub-123456', 'google-new@example.com', $assignDefaultQuota);
googleCheck($repeatLogin['user']['id'] === (string) $googleUserId, 'A known Google subject must resolve to the same account.');

$existing = $service->register('existing@example.com', 'Existing-Strong-Passphrase-42', $assignDefaultQuota);
googleExpectCode(
    'GOOGLE_ACCOUNT_LINK_REQUIRED',
    static fn () => $service->loginWithGoogleIdentity('google-sub-existing-123', 'existing@example.com', $assignDefaultQuota)
);
googleCheck(
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_identities WHERE google_sub = 'google-sub-existing-123'")->fetchColumn() === 0,
    'An existing email account must never be auto-linked by email alone.'
);

$root = dirname(__DIR__, 2);
$api = file_get_contents($root . '/api/v9/index.php');
$config = file_get_contents($root . '/server/v9/provider-config.php');
$dist = file_get_contents($root . '/dist/index.html');
$ui = file_get_contents($root . '/js/auth-ui.js');
googleCheck(is_string($api) && is_string($config) && is_string($dist) && is_string($ui), 'Google OAuth sources must be readable.');
$gate = strpos($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true');
$googleInclude = strpos($api, "require_once __DIR__ . '/../../server/v9/GoogleOAuth.php'");
googleCheck(is_int($gate) && is_int($googleInclude) && $gate < $googleInclude, 'The shared hard-OFF gate must run before Google OAuth code is loaded.');
googleCheck(str_contains($api, 'GoogleOAuth::isConfigured($appOrigin)'), 'Google status must be derived from server-side configuration.');
googleCheck(str_contains($api, "setcookie('__Host-fc_google_state'"), 'OAuth state must be held in a server-issued HttpOnly cookie.');
googleCheck(str_contains($api, "setcookie('__Host-fc_google_verifier'"), 'PKCE verifier must be held in a server-issued HttpOnly cookie.');
googleCheck(str_contains($api, "setcookie('__Host-fc_google_nonce'"), 'OIDC nonce must be held in a server-issued HttpOnly cookie.');
googleCheck(str_contains($api, "'httponly' => true") && str_contains($api, "'secure' => true"), 'OAuth and session cookies must be Secure and HttpOnly.');
googleCheck(str_contains($api, "header('Location: ' . \\$appOrigin . '/', true, 303)"), 'Successful OAuth must return to the exact app origin.');
googleCheck(str_contains($config, 'const FRAMECRAFT_V9_BACKEND_ENABLED = false;'), 'Backend must remain hard OFF.');
googleCheck(str_contains($config, 'const FRAMECRAFT_V9_PAID_API_ENABLED = false;'), 'Paid API must remain hard OFF.');
googleCheck(str_contains($config, 'const FRAMECRAFT_V9_PROVIDER_ENABLED = false;'), 'Provider must remain hard OFF.');
googleCheck(!str_contains($dist, 'FC_GOOGLE_CLIENT_SECRET') && !str_contains($dist, 'google-client-secret'), 'No Google secret may enter the browser distribution.');
googleCheck(!str_contains($ui, 'accounts.google.com') && !str_contains($ui, 'client_secret'), 'Browser code must not call Google or contain secrets.');

echo "V9 Google OAuth tests passed (mock transport; no live Google call).\\n";
