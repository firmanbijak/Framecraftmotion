<?php
declare(strict_types=1);

define('FRAMECRAFT_V9_SERVER_BOOTSTRAP', true);
require_once __DIR__ . '/../../server/v9/provider-config.php';
require_once __DIR__ . '/../../server/v9/AuthMembership.php';
require_once __DIR__ . '/../../server/v9/GoogleOAuth.php';

use Framecraft\V9\AuthException;
use Framecraft\V9\AuthMembership;
use Framecraft\V9\GoogleOAuth;
use Framecraft\V9\GoogleOAuthStore;

$count = 0;
function googleCheck(bool $condition, string $message): void
{
    $GLOBALS['count']++;
    if (!$condition) throw new RuntimeException($message);
}
function googleExpectCode(string $expected, callable $operation): array
{
    try {
        $operation();
    } catch (AuthException $error) {
        googleCheck($error->errorCode === $expected, 'Expected ' . $expected . ', received ' . $error->errorCode);
        return [$error->httpStatus, $error->errorCode, $error->getMessage()];
    }
    throw new RuntimeException('Expected AuthException ' . $expected);
}
function b64(string $bytes): string
{
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}
function signJwt(array $claims, $key, array $header = ['alg' => 'RS256', 'kid' => 'qa-key']): string
{
    $data = b64(json_encode($header, JSON_THROW_ON_ERROR)) . '.' . b64(json_encode($claims, JSON_THROW_ON_ERROR));
    if (!openssl_sign($data, $signature, $key, OPENSSL_ALGO_SHA256)) throw new RuntimeException('QA signing failed');
    return $data . '.' . b64($signature);
}
function fixtureDb(PDO $pdo): void
{
    $pdo->exec("CREATE TABLE fc_v9_users (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, membership_tier TEXT NOT NULL DEFAULT 'free', account_status TEXT NOT NULL DEFAULT 'active', role TEXT NOT NULL DEFAULT 'user', created_at INTEGER NOT NULL)");
    $pdo->exec('CREATE TABLE fc_v9_sessions (token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL)');
    $pdo->exec('CREATE TABLE fc_v9_google_identities (google_sub TEXT PRIMARY KEY, user_id INTEGER NOT NULL UNIQUE, created_at INTEGER NOT NULL)');
    $pdo->exec("CREATE TABLE fc_v9_google_flows (state_hash TEXT PRIMARY KEY, binding_hash TEXT NOT NULL, verifier TEXT NOT NULL, nonce TEXT NOT NULL, expires_at INTEGER NOT NULL, purpose TEXT NOT NULL DEFAULT 'login', user_id INTEGER NULL, session_token_hash TEXT NULL)");
    $pdo->exec('CREATE TABLE fc_v9_google_limits (bucket_hash TEXT NOT NULL, window_start INTEGER NOT NULL, attempts INTEGER NOT NULL, PRIMARY KEY (bucket_hash, window_start))');
    $pdo->exec('CREATE TABLE fc_v9_auth_rate_limits (action_key TEXT NOT NULL, bucket_hash TEXT NOT NULL, attempts INTEGER NOT NULL, window_started_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, PRIMARY KEY (action_key, bucket_hash))');
    $pdo->exec("INSERT INTO fc_v9_users (id,email,password_hash,account_status,created_at) VALUES (1,'linked@example.test','unused','active',1),(2,'unlinked@example.test','unused','active',1),(3,'disabled@example.test','unused','disabled',1)");
    $pdo->prepare('UPDATE fc_v9_users SET password_hash = :hash WHERE id = 2')->execute(['hash' => password_hash('LinkPass12345', PASSWORD_DEFAULT)]);
    $pdo->exec("INSERT INTO fc_v9_google_identities VALUES ('linked-subject',1,1),('disabled-subject',3,1)");
}
$key = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
$wrongKey = openssl_pkey_new(['private_key_bits' => 2048, 'private_key_type' => OPENSSL_KEYTYPE_RSA]);
if ($key === false || $wrongKey === false) throw new RuntimeException('QA RSA generation failed');
$details = openssl_pkey_get_details($key);
$jwk = ['kid' => 'qa-key', 'kty' => 'RSA', 'alg' => 'RS256', 'use' => 'sig',
    'n' => b64($details['rsa']['n']), 'e' => b64($details['rsa']['e'])];
$now = 1700000000;
$clock = static function () use (&$now): int { return $now; };
$token = '';
$calls = [];
$keys = [$jwk];
$oauth = new GoogleOAuth('google-client-id-placeholder', 'google-client-secret-placeholder',
    'https://64.saiba.id/api/v9/auth/google/callback',
    static function (string $method, string $url, ?array $form) use (&$token, &$calls, &$keys): array {
        $calls[] = [$method, $url, $form];
        return ['status' => 200, 'body' => $method === 'POST' ? ['id_token' => $token] : ['keys' => $keys]];
    }, $clock);
$pdo = new PDO('sqlite::memory:');
fixtureDb($pdo);
$store = new GoogleOAuthStore($pdo, str_repeat('g', 32), $clock);
$flow = $oauth->start();
parse_str((string) parse_url($flow['authorizationUrl'], PHP_URL_QUERY), $query);
googleCheck(str_starts_with($flow['authorizationUrl'], 'https://accounts.google.com/o/oauth2/v2/auth?'), 'fixed Google URL');
googleCheck($query['redirect_uri'] === 'https://64.saiba.id/api/v9/auth/google/callback', 'fixed callback');
googleCheck($query['response_mode'] === 'form_post', 'callback response uses POST body, not query string');
googleCheck($query['code_challenge_method'] === 'S256' && $query['code_challenge'] === b64(hash('sha256', $flow['verifier'], true)), 'PKCE S256');
googleCheck($query['nonce'] === $flow['nonce'] && $query['state'] === $flow['state'], 'nonce and state');
$binding = $store->save($flow);
$row = $pdo->query('SELECT * FROM fc_v9_google_flows')->fetch(PDO::FETCH_ASSOC);
googleCheck($row['state_hash'] !== $flow['state'] && $row['binding_hash'] !== $binding && $row['verifier'] === $flow['verifier'] && $row['nonce'] === $flow['nonce'], 'DB stores hashed state/binding and server-only verifier/nonce');
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $store->consume($flow['state'], str_repeat('0', 64)));
googleCheck(count($calls) === 0, 'wrong binding stops before upstream');
$consumed = $store->consume($flow['state'], $binding);
googleCheck($consumed === ['verifier' => $flow['verifier'], 'nonce' => $flow['nonce'], 'purpose' => 'login', 'userId' => null, 'sessionTokenHash' => null], 'server state recovered as login flow');
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $store->consume($flow['state'], $binding));
googleCheck((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_google_flows')->fetchColumn() === 0, 'state deleted before exchange');
$expired = $oauth->start();
$expiredBinding = $store->save($expired);
$now += 300;
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $store->consume($expired['state'], $expiredBinding));
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $store->consume($expired['state'], $expiredBinding));

$claims = ['iss' => 'https://accounts.google.com', 'aud' => 'google-client-id-placeholder',
    'exp' => $now + 3600, 'iat' => $now, 'nonce' => $flow['nonce'], 'sub' => 'linked-subject',
    'email_verified' => true, 'email' => 'linked@example.test'];
$token = signJwt($claims, $key);
googleCheck($oauth->finish('qa-code', $consumed) === ['sub' => 'linked-subject', 'email' => 'linked@example.test'], 'valid signed ID token supplies server-only subject and verified email');
googleCheck($calls[0][1] === 'https://oauth2.googleapis.com/token' && $calls[0][2]['code_verifier'] === $flow['verifier'], 'fixed token endpoint and server verifier');
googleCheck($calls[1][1] === 'https://www.googleapis.com/oauth2/v3/certs', 'fixed JWKS endpoint');
foreach ([
    ['iss' => 'https://evil.example'], ['aud' => 'wrong-client'], ['aud' => ['google-client-id-placeholder']],
    ['azp' => 'wrong-client'], ['exp' => $now], ['exp' => '1800000000'], ['iat' => $now + 61],
    ['iat' => $now - 3661], ['iat' => null], ['nonce' => 'wrong-nonce'], ['email_verified' => false], ['email' => null], ['email' => 'not-an-email'],
    ['sub' => 'invalid subject'], ['nbf' => $now + 1],
] as $bad) {
    $token = signJwt(array_replace($claims, $bad), $key);
    googleExpectCode('GOOGLE_ID_TOKEN_INVALID', static fn () => $oauth->finish('qa-code', $consumed));
}
$token = signJwt($claims, $wrongKey);
googleExpectCode('GOOGLE_ID_TOKEN_INVALID', static fn () => $oauth->finish('qa-code', $consumed));
foreach ([['alg' => 'none', 'kid' => 'qa-key'], ['alg' => 'HS256', 'kid' => 'qa-key'],
    ['alg' => 'RS256', 'kid' => 'unknown'], ['alg' => 'RS256', 'kid' => 'qa-key', 'jku' => 'https://evil.example']] as $header) {
    $token = signJwt($claims, $key, $header);
    googleExpectCode('GOOGLE_ID_TOKEN_INVALID', static fn () => $oauth->finish('qa-code', $consumed));
}
$token = signJwt($claims, $key);
$keys = [$jwk, $jwk];
googleExpectCode('GOOGLE_ID_TOKEN_INVALID', static fn () => $oauth->finish('qa-code', $consumed));
$keys = [$jwk];
for ($i = 0; $i < 10; $i++) {
    googleCheck($store->allowIp('start', '203.0.113.1'), 'start allowed below its 10 / 900-second cap');
    googleCheck($store->allowIp('callback', '203.0.113.1'), 'callback allowed below its separate 120 / 600-second cap');
}
googleCheck(!$store->allowIp('start', '::ffff:203.0.113.1'), 'start attempt 11 remains blocked; IPv4-mapped address normalizes');
googleCheck($store->allowIp('callback', '::ffff:203.0.113.1'), 'callback remains allowed after 10 attempts; IPv4-mapped address normalizes');
googleCheck($store->allowIp('start', '203.0.113.2'), 'different IP separate');
for ($i = 0; $i < 5; $i++) googleCheck($store->allowIdentity('linked-subject'), 'identity allowed below cap');
googleCheck(!$store->allowIdentity('linked-subject'), 'identity limit independent of IP');
googleCheck($store->allowIdentity('unlinked-subject'), 'other identity separate');
$now += 900;
googleCheck($store->allowIp('start', '203.0.113.1') && $store->allowIdentity('linked-subject'), 'start and identity 900-second windows reset');

$callbackBoundaryIp = '203.0.113.3';
for ($i = 0; $i < 120; $i++) {
    googleCheck($store->allowIp('callback', $callbackBoundaryIp), 'callback attempts 1 through 120 are allowed in one 600-second fixed window');
}
googleCheck(!$store->allowIp('callback', $callbackBoundaryIp), 'callback attempt 121 is blocked in the same 600-second fixed window');
googleCheck($store->allowIp('start', $callbackBoundaryIp), 'callback and start retain distinct IP buckets');
$now = (intdiv($now, 600) + 1) * 600;
googleCheck($store->allowIp('callback', $callbackBoundaryIp), 'callback budget resets at the next 600-second fixed-window boundary');
googleCheck(!str_contains(serialize($pdo->query('SELECT * FROM fc_v9_google_limits')->fetchAll()), 'linked-subject'), 'no raw subject in rate rows');
$reauthVerifierCalls = 0;
$reauthVerifier = static function (string $password, string $hash) use (&$reauthVerifierCalls): bool {
    $reauthVerifierCalls++;
    return password_verify($password, $hash);
};
$service = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.7', $reauthVerifier);
$unlinked = googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('unlinked-subject', 'unlinked@example.test'));
$unknown = googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('unknown-subject', 'unknown@example.test'));
$disabled = googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('disabled-subject', 'disabled@example.test'));
$mismatch = googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('linked-subject', 'different@example.test'));
$pdo->exec("UPDATE fc_v9_users SET account_status = 'pending_verification' WHERE id = 1");
$pending = googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('linked-subject', 'linked@example.test'));
$pdo->exec("UPDATE fc_v9_users SET account_status = 'active' WHERE id = 1");
googleCheck($unlinked === $unknown && $unknown === $disabled && $disabled === $pending && $pending === $mismatch, 'identical generic failures');
googleCheck((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === 0, 'no session for rejection');
googleCheck((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_users')->fetchColumn() === 3 && (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 2, 'no account creation or automatic link');
$result = $service->loginWithGoogleIdentity('linked-subject', 'linked@example.test');
googleCheck(array_keys($result) === ['sessionToken', 'expiresAt'], 'only server session material, no email');
googleCheck($service->authenticate($result['sessionToken'])['user']['id'] === '1', 'existing linked account receives real session');

$sessionToken = str_repeat('b', 64);
$sessionTokenHash = hash_hmac('sha256', $sessionToken, str_repeat('g', 32));
$pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,2,:expires,:created)')
    ->execute(['hash' => $sessionTokenHash, 'expires' => $now + 3600, 'created' => $now]);
$reauth = $service->reauthenticateForGoogleLink($sessionToken, 'LinkPass12345');
googleCheck($reauth === ['userId' => 2, 'sessionTokenHash' => $sessionTokenHash], 'link flow binds to current authenticated session');
googleCheck($reauthVerifierCalls === 1, 'valid reauthentication invokes password verifier once');
for ($i = 0; $i < 4; $i++) {
    $attemptToken = str_repeat(chr(ord('c') + $i), 64);
    $attemptHash = hash_hmac('sha256', $attemptToken, str_repeat('g', 32));
    $pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,2,:expires,:created)')
        ->execute(['hash' => $attemptHash, 'expires' => $now + 3600, 'created' => $now]);
    $attemptService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.' . (8 + $i), $reauthVerifier);
    googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $attemptService->reauthenticateForGoogleLink($attemptToken, 'WrongPassword'));
}
$limitedAccountToken = str_repeat('a', 64);
$limitedAccountHash = hash_hmac('sha256', $limitedAccountToken, str_repeat('g', 32));
$pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,2,:expires,:created)')
    ->execute(['hash' => $limitedAccountHash, 'expires' => $now + 3600, 'created' => $now]);
$accountLimitService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.20', $reauthVerifier);
googleExpectCode('RATE_LIMITED', static fn () => $accountLimitService->reauthenticateForGoogleLink($limitedAccountToken, 'LinkPass12345'));
googleCheck($reauthVerifierCalls === 5, 'account budget survives session and IP rotation and rejects before verifier');
$pdo->prepare('UPDATE fc_v9_users SET password_hash = :hash WHERE id = 1')
    ->execute(['hash' => password_hash('LinkPass12345', PASSWORD_DEFAULT)]);
$otherAccountToken = str_repeat('9', 64);
$otherAccountHash = hash_hmac('sha256', $otherAccountToken, str_repeat('g', 32));
$pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,1,:expires,:created)')
    ->execute(['hash' => $otherAccountHash, 'expires' => $now + 3600, 'created' => $now]);
$otherAccountService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.8');
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $otherAccountService->reauthenticateForGoogleLink($otherAccountToken, 'WrongPassword'));

$sessionBudgetPassword = 'SessionPass12345';
$pdo->prepare('INSERT INTO fc_v9_users (id,email,password_hash,account_status,created_at) VALUES (4,:email,:hash,\'active\',:created)')
    ->execute(['email' => 'session-budget@example.test', 'hash' => password_hash($sessionBudgetPassword, PASSWORD_DEFAULT), 'created' => $now]);
$sessionAToken = str_repeat('8', 64);
$sessionAHash = hash_hmac('sha256', $sessionAToken, str_repeat('g', 32));
$pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,4,:expires,:created)')
    ->execute(['hash' => $sessionAHash, 'expires' => $now + 3600, 'created' => $now]);
$sessionVerifierCalls = 0;
$sessionVerifier = static function (string $password, string $hash) use (&$sessionVerifierCalls): bool {
    $sessionVerifierCalls++;
    return password_verify($password, $hash);
};
$sessionService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.9', $sessionVerifier);
for ($i = 0; $i < 3; $i++) {
    googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $sessionService->reauthenticateForGoogleLink($sessionAToken, 'WrongPassword'));
}
googleCheck($sessionVerifierCalls === 3, 'wrong passwords consume the per-session budget');
$rotatedIpSessionService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.10', $sessionVerifier);
googleExpectCode('RATE_LIMITED', static fn () => $rotatedIpSessionService->reauthenticateForGoogleLink($sessionAToken, $sessionBudgetPassword));
googleCheck($sessionVerifierCalls === 3, 'session budget survives IP rotation and rejects before verifier');
$sessionBToken = str_repeat('0', 64);
$sessionBHash = hash_hmac('sha256', $sessionBToken, str_repeat('g', 32));
$pdo->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,4,:expires,:created)')
    ->execute(['hash' => $sessionBHash, 'expires' => $now + 3600, 'created' => $now]);
$secondSessionForAccountService = new AuthMembership($pdo, str_repeat('g', 32), $clock, 3600, null, '203.0.113.11', $sessionVerifier);
$sessionBReauth = $secondSessionForAccountService->reauthenticateForGoogleLink($sessionBToken, $sessionBudgetPassword);
googleCheck($sessionBReauth === ['userId' => 4, 'sessionTokenHash' => $sessionBHash], 'fresh session has an independent session budget within account budget');
googleCheck($sessionVerifierCalls === 4, 'fresh session under account budget reaches verifier');
$linkFlow = $oauth->start();
$linkBinding = $store->save($linkFlow, 'link', $reauth['userId'], $reauth['sessionTokenHash']);
$linkConsumed = $store->consume($linkFlow['state'], $linkBinding);
googleCheck($linkConsumed['purpose'] === 'link' && $linkConsumed['userId'] === 2 &&
    hash_equals($linkConsumed['sessionTokenHash'], $sessionTokenHash), 'one-time flow carries server-side link intent');
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->linkGoogleIdentityForSession(2, $sessionTokenHash, 'new-link-subject', 'different@example.test'));
googleCheck((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 2, 'mismatched verified email leaves mapping unchanged');
$service->linkGoogleIdentityForSession(2, $sessionTokenHash, 'new-link-subject', 'unlinked@example.test');
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->linkGoogleIdentityForSession(2, $sessionTokenHash, 'new-link-subject', 'different@example.test'));
googleCheck((int) $pdo->query("SELECT user_id FROM fc_v9_google_identities WHERE google_sub = 'new-link-subject'")->fetchColumn() === 2,
    'explicit reauthenticated link maps verified subject to existing user');
$service->logout($sessionToken);
googleExpectCode('UNAUTHENTICATED', static fn () => $service->authenticate($sessionToken));
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->linkGoogleIdentityForSession(2, $sessionTokenHash, 'revoked-session-sub', 'unlinked@example.test'));
googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $service->loginWithGoogleIdentity('new-link-subject', 'different@example.test'));
$linkedAgain = $service->loginWithGoogleIdentity('new-link-subject', 'unlinked@example.test');
googleCheck($service->authenticate($linkedAgain['sessionToken'])['user']['id'] === '2', 'link then logout then Google login restores same existing account');
googleCheck((int) $pdo->query('SELECT COUNT(*) FROM fc_v9_users')->fetchColumn() === 4 &&
    (int) $pdo->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 3,
    'linking never creates a user and retains unique identity mapping');

// Expiry cleanup is bounded, transactional, and scoped only to OAuth limiter rows.
$purgeNow = $now + 10000;
$purgeStore = new GoogleOAuthStore($pdo, str_repeat('g', 32), static fn (): int => $purgeNow);
$pdo->exec('DELETE FROM fc_v9_google_flows');
$pdo->exec('DELETE FROM fc_v9_google_limits');
$pdo->exec("DELETE FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth', 'g_link_reauth_session', 'login', 'register')");

$insertPurgeFlow = $pdo->prepare(
    'INSERT INTO fc_v9_google_flows
        (state_hash,binding_hash,verifier,nonce,expires_at,purpose,user_id,session_token_hash)
     VALUES (:state,:binding,:verifier,:nonce,:expires,:purpose,NULL,NULL)'
);
for ($i = 1; $i <= 3; $i++) {
    $insertPurgeFlow->execute([
        'state' => hash('sha256', 'expired-flow-' . $i),
        'binding' => hash('sha256', 'expired-binding-' . $i),
        'verifier' => str_repeat('v', 43),
        'nonce' => str_repeat('n', 43),
        'expires' => $purgeNow - 1,
        'purpose' => 'login',
    ]);
}
$insertPurgeFlow->execute([
    'state' => hash('sha256', 'active-flow'),
    'binding' => hash('sha256', 'active-binding'),
    'verifier' => str_repeat('v', 43),
    'nonce' => str_repeat('n', 43),
    'expires' => $purgeNow + 1,
]);

$insertPurgeGoogleLimit = $pdo->prepare(
    'INSERT INTO fc_v9_google_limits (bucket_hash,window_start,attempts) VALUES (:bucket,:window,1)'
);
for ($i = 1; $i <= 3; $i++) {
    $insertPurgeGoogleLimit->execute([
        'bucket' => hash('sha256', 'expired-google-limit-' . $i),
        'window' => $purgeNow - 900,
    ]);
}
$insertPurgeGoogleLimit->execute([
    'bucket' => hash('sha256', 'active-google-limit'),
    'window' => $purgeNow - 899,
]);

$insertPurgeAuthLimit = $pdo->prepare(
    'INSERT INTO fc_v9_auth_rate_limits
        (action_key,bucket_hash,attempts,window_started_at,updated_at)
     VALUES (:action,:bucket,1,:window,:updated)'
);
for ($i = 1; $i <= 3; $i++) {
    $insertPurgeAuthLimit->execute([
        'action' => $i % 2 === 0 ? 'g_link_reauth_session' : 'g_link_reauth',
        'bucket' => hash('sha256', 'expired-link-limit-' . $i),
        'window' => $purgeNow - 900,
        'updated' => $purgeNow - 900,
    ]);
}
foreach (['g_link_reauth', 'g_link_reauth_session'] as $action) {
    $insertPurgeAuthLimit->execute([
        'action' => $action,
        'bucket' => hash('sha256', 'active-link-limit-' . $action),
        'window' => $purgeNow - 899,
        'updated' => $purgeNow - 1,
    ]);
}
$loginBucket = hash('sha256', 'unrelated-login-limit');
$registerBucket = hash('sha256', 'unrelated-register-limit');
foreach (['login' => $loginBucket, 'register' => $registerBucket] as $action => $bucket) {
    $insertPurgeAuthLimit->execute([
        'action' => $action,
        'bucket' => $bucket,
        'window' => $purgeNow - 10000,
        'updated' => $purgeNow - 10000,
    ]);
}

$purgeFirst = $purgeStore->purgeExpired(2);
googleCheck($purgeFirst === ['flows' => 2, 'google_limits' => 2, 'link_rate_limits' => 2],
    'cleanup deletes no more than two expired rows from each table per run');
$cutoff = $purgeNow - 900;
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at <= {$purgeNow}")->fetchColumn() === 1,
    'first cleanup leaves one expired flow for the next bounded run');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start <= {$cutoff}")->fetchColumn() === 1,
    'first cleanup leaves one expired Google limiter row for the next bounded run');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at <= {$cutoff}")->fetchColumn() === 1,
    'first cleanup leaves one expired Google link limiter row for the next bounded run');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('login','register')")->fetchColumn() === 2,
    'cleanup preserves unrelated login and register limiter rows');
$purgeSecond = $purgeStore->purgeExpired(2);
googleCheck($purgeSecond === ['flows' => 1, 'google_limits' => 1, 'link_rate_limits' => 1],
    'second scheduled cleanup removes the remaining expired rows');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at <= {$purgeNow}")->fetchColumn() === 0 &&
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start <= {$cutoff}")->fetchColumn() === 0 &&
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at <= {$cutoff}")->fetchColumn() === 0,
    'no expired OAuth flow or limiter rows remain after bounded follow-up');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_flows WHERE expires_at > {$purgeNow}")->fetchColumn() === 1 &&
    (int) $pdo->query("SELECT COUNT(*) FROM fc_v9_google_limits WHERE window_start > {$cutoff}")->fetchColumn() === 1,
    'cleanup preserves unexpired OAuth flows and limiter windows');
googleCheck((int) $pdo->query("SELECT COUNT(*) FROM fc_v9_auth_rate_limits WHERE action_key IN ('g_link_reauth','g_link_reauth_session') AND window_started_at > {$cutoff}")->fetchColumn() === 2,
    'cleanup preserves active Google link re-auth limiter rows across repeated runs');
$invalidPurgeBatchRejected = false;
try {
    $purgeStore->purgeExpired(0);
} catch (RuntimeException) {
    $invalidPurgeBatchRejected = true;
}
googleCheck($invalidPurgeBatchRejected, 'cleanup rejects an invalid batch size before database work');

$root = dirname(__DIR__, 2);
$cleanupScript = file_get_contents($root . '/server/v9/cleanup-google-oauth.php');
googleCheck(is_string($cleanupScript) &&
    str_contains($cleanupScript, "PHP_SAPI !== 'cli'") &&
    str_contains($cleanupScript, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true') &&
    str_contains($cleanupScript, 'FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED !== true') &&
    str_contains($cleanupScript, '$store->purgeExpired()'),
    'scheduled cleanup is CLI-only and skips before DB while either hard-OFF gate is false');
$api = file_get_contents($root . '/api/v9/index.php');
$config = file_get_contents($root . '/server/v9/provider-config.php');
$ui = file_get_contents($root . '/js/auth-ui.js');
$dist = file_get_contents($root . '/dist/index.html');
googleCheck(strpos($api, 'FRAMECRAFT_V9_BACKEND_ENABLED !== true') < strpos($api, "require_once __DIR__ . '/../../server/v9/GoogleOAuth.php'"), 'hard OFF before OAuth');
foreach (['BACKEND', 'PAID_API', 'PROVIDER', 'GOOGLE_OAUTH'] as $flag) googleCheck(str_contains($config, 'const FRAMECRAFT_V9_' . $flag . '_ENABLED = false;'), 'hard OFF ' . $flag);
googleCheck(!str_contains($ui, 'google=link_required') && !str_contains($dist, 'google=link_required'), 'no existence hint in canonical or dist');
googleCheck(!str_contains($dist, 'FC_GOOGLE_CLIENT_SECRET') && !str_contains($dist, 'google-client-secret'), 'no Google secret in dist');
$callbackStart = strpos($api, "if (\$route === '/auth/google/callback')");
$callbackEnd = strpos($api, "if (\$route === '/register')", $callbackStart);
$callback = substr($api, $callbackStart, $callbackEnd - $callbackStart);
googleCheck(substr_count($callback, "header('Location: '") === 1 && str_contains($callback, "header('Location: ' . \$redirect, true, 303"), 'one fixed generic callback response');
googleCheck(!str_contains($callback, 'v9Respond(') && !str_contains($callback, 'echo ') && !str_contains($callback, 'json_encode('), 'callback cannot emit email or per-account body');
googleCheck(strpos($callback, '$store->consume(') < strpos($callback, '$oauth->finish(') && strpos($callback, '$store->allowIdentity(') < strpos($callback, '$service->loginWithGoogleIdentity('), 'consume before exchange, verified identity limit before lookup');
    googleCheck(str_contains($callback, '$_POST') && !str_contains($callback, '$_GET'), 'form_post callback never reads query parameters');
    $linkRouteStart = strpos($api, "if (\$route === '/auth/google/link/start')");
$linkRouteEnd = strpos($api, "if (\$route === '/auth/google/callback')", $linkRouteStart);
$linkRoute = is_int($linkRouteStart) && is_int($linkRouteEnd) ? substr($api, $linkRouteStart, $linkRouteEnd - $linkRouteStart) : '';
$ipLimitOffset = strpos($linkRoute, "allowIp('start'");
$reauthOffset = strpos($linkRoute, 'reauthenticateForGoogleLink');
googleCheck(str_contains($api, 'auth/google/link/start') && str_contains($api, 'verifyCsrf($sessionToken, $csrf)') && str_contains($linkRoute, 'reauthenticateForGoogleLink'), 'link route requires session, CSRF and fresh password');
googleCheck(is_int($ipLimitOffset) && is_int($reauthOffset) && $ipLimitOffset < $reauthOffset, 'link route applies IP budget before password reauthentication');
googleCheck(str_contains($linkRoute, 'catch (AuthException)') &&
    str_contains($linkRoute, "v9Respond(401, ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED'])") &&
    !str_contains($linkRoute, '$error->httpStatus') &&
    !str_contains($linkRoute, "header('Retry-After'"),
    'wrong password, exhausted budget and limiter outage share one generic HTTP response');
$authSource = file_get_contents($root . '/server/v9/AuthMembership.php');
googleCheck(str_contains($authSource, "'g_link_reauth' => ['limit' => 5, 'window' => 900]") &&
    str_contains($authSource, "'g_link_reauth_session' => ['limit' => 3, 'window' => 900]") &&
    str_contains($authSource, "recordRateLimitAttempt('g_link_reauth', (string) \$userId, false)") &&
    str_contains($authSource, "recordRateLimitAttempt('g_link_reauth_session', \$sessionTokenHash, false)"),
    'Google link reauthentication has independent account and session budgets before password verification');
googleCheck(str_contains($callback, "allowIp('callback'"), 'callback route has an IP budget');
putenv('FC_GOOGLE_CLIENT_ID=qa-client-id');
putenv('FC_GOOGLE_CLIENT_SECRET=qa-client-secret');
googleCheck(defined('FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED') && FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED === false, 'Google OAuth has an explicit server hard-OFF flag');
googleCheck(!GoogleOAuth::isConfigured('https://64.saiba.id'), 'Google OAuth stays disabled even when server-side credentials are present');
putenv('FC_GOOGLE_CLIENT_ID');
putenv('FC_GOOGLE_CLIENT_SECRET');
googleCheck(!GoogleOAuth::isConfigured('https://64.saiba.id'), 'missing credentials fail closed');

require __DIR__ . '/google-oauth-http.fixture.php';

echo "V9 Google OAuth tests: {$count} assertions passed (generated RSA, SQLite, mock transport; no live Google call).\n";
