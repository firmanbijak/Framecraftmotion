<?php
declare(strict_types=1);

// Included by google-oauth.test.php. Exercise the real HTTP route in an
// isolated loopback copy with a disposable SQLite DB and mocked Google transport.
// Never modify production config or make a live Google request.
$fixture = sys_get_temp_dir() . '/fc-google-qa-' . bin2hex(random_bytes(8));
mkdir($fixture . '/api/v9', 0700, true);
mkdir($fixture . '/server/v9', 0700, true);
$process = null;
try {
    foreach (['api/v9/index.php', 'server/v9/AuthMembership.php'] as $file) {
        if (!copy($root . '/' . $file, $fixture . '/' . $file)) throw new RuntimeException('fixture copy failed');
    }
    // Diagnostic only in the temporary fixture copy; no production error body changes.
    $fixtureApi = file_get_contents($fixture . '/api/v9/index.php');
    $fixtureApi = str_replace('catch (\Throwable) {', 'catch (\Throwable $fixtureError) { error_log(get_class($fixtureError) . ": " . $fixtureError->getMessage());', $fixtureApi);
    file_put_contents($fixture . '/api/v9/index.php', $fixtureApi);
    $googleSource = file_get_contents($root . '/server/v9/GoogleOAuth.php');
    $needle = '$appOrigin . self::CALLBACK_PATH' . "\n        );";
    googleCheck(substr_count($googleSource, $needle) === 1, 'fixture transport injection anchor');
    $googleSource = str_replace($needle, '$appOrigin . self::CALLBACK_PATH, \\googleFixtureTransport(...)' . "\n        );", $googleSource);
    file_put_contents($fixture . '/server/v9/GoogleOAuth.php', $googleSource);
    $fixtureConfig = str_replace('const FRAMECRAFT_V9_BACKEND_ENABLED = false;', 'const FRAMECRAFT_V9_BACKEND_ENABLED = true;', $config);
    $fixtureConfig = str_replace('const FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED = false;', 'const FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED = true;', $fixtureConfig);
    file_put_contents($fixture . '/server/v9/provider-config.php', $fixtureConfig);
    file_put_contents($fixture . '/server/v9/Database.php', <<<'DB'
<?php
final class V9Database {
    public static function connect(): PDO {
        return new PDO('sqlite:' . __DIR__ . '/../../test.sqlite', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    }
}
DB
    );
    file_put_contents($fixture . '/router.php', <<<'ROUTER'
<?php
function googleFixtureTransport(string $method, string $url, ?array $form): array {
    $fixture = json_decode(file_get_contents(__DIR__ . '/transport.json'), true, 16, JSON_THROW_ON_ERROR);
    if ($method === 'POST' && $url === 'https://oauth2.googleapis.com/token' && ($form['code'] ?? '') === 'qa-code') {
        file_put_contents(__DIR__ . '/calls.txt', "exchange\n", FILE_APPEND);
        return ['status' => 200, 'body' => ['id_token' => $fixture['jwt']]];
    }
    if ($method === 'GET' && $url === 'https://www.googleapis.com/oauth2/v3/certs') {
        return ['status' => 200, 'body' => ['keys' => $fixture['keys']]];
    }
    throw new RuntimeException('unexpected mock transport request');
}
$_SERVER['HTTPS'] = 'on';
putenv('FC_APP_ORIGIN=https://64.saiba.id');
putenv('FC_SESSION_SECRET=' . str_repeat('g', 32));
putenv('FC_GOOGLE_CLIENT_ID=google-client-id-placeholder');
putenv('FC_GOOGLE_CLIENT_SECRET=google-client-secret-placeholder');
require __DIR__ . '/api/v9/index.php';
ROUTER
    );
    $httpDb = new PDO('sqlite:' . $fixture . '/test.sqlite');
    fixtureDb($httpDb);
    $socket = stream_socket_server('tcp://127.0.0.1:0', $errno, $errstr);
    if ($socket === false) throw new RuntimeException('fixture port unavailable');
    $port = (int) substr(strrchr(stream_socket_get_name($socket, false), ':'), 1);
    fclose($socket);
    $process = proc_open([PHP_BINARY, '-S', '127.0.0.1:' . $port, $fixture . '/router.php'],
        [0 => ['pipe', 'r'], 1 => ['file', $fixture . '/server.log', 'a'], 2 => ['file', $fixture . '/server.log', 'a']], $pipes, $fixture);
    if (!is_resource($process)) throw new RuntimeException('fixture server unavailable');
    fclose($pipes[0]);
    for ($i = 0; $i < 50; $i++) {
        $probe = @stream_socket_client('tcp://127.0.0.1:' . $port, $errno, $errstr, 0.1);
        if (is_resource($probe)) { fclose($probe); break; }
        usleep(100000);
    }
    $request = static function (
        string $path,
        string $cookie = '',
        string $origin = '',
        string $method = 'GET',
        string $body = '',
        array $extraHeaders = []
    ) use ($port): array {
        $opts = ['method' => $method, 'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 5];
        $requestHeaders = [];
        if ($cookie !== '') $requestHeaders[] = 'Cookie: ' . $cookie;
        if ($origin !== '') $requestHeaders[] = 'Origin: ' . $origin;
        foreach ($extraHeaders as $name => $value) $requestHeaders[] = $name . ': ' . $value;
        if ($body !== '') $opts['content'] = $body;
        if ($requestHeaders !== []) $opts['header'] = implode("\r\n", $requestHeaders);
        $responseBody = file_get_contents('http://127.0.0.1:' . $port . '/api/v9/' . ltrim($path, '/'), false, stream_context_create(['http' => $opts]));
        $headers = $http_response_header ?? [];
        preg_match('/\s(\d{3})\s/', $headers[0] ?? '', $match);
        return [(int) ($match[1] ?? 0), $responseBody, $headers];
    };
    $headerValue = static function (array $response, string $name): string {
        foreach ($response[2] as $line) if (stripos($line, $name . ': ') === 0) return substr($line, strlen($name) + 2);
        return '';
    };
    googleCheck($request('auth/google/start', '', 'https://attacker.example')[0] === 403, 'foreign cross-origin start rejected');
    googleCheck($request('auth/google/status', '', 'https://attacker.example')[0] === 403, 'foreign cross-origin status rejected');
    $startFlow = static function () use ($request, $headerValue): array {
        $response = $request('auth/google/start');
        googleCheck($response[0] === 302, 'HTTP start redirects: ' . $response[0] . ' ' . $response[1]);
        $location = $headerValue($response, 'Location');
        parse_str((string) parse_url($location, PHP_URL_QUERY), $values);
        $cookies = implode("\n", $response[2]);
        googleCheck(preg_match('/Set-Cookie: (__Host-fc_google_binding=[a-f0-9]{64});/i', $cookies, $match) === 1, 'only opaque binding cookie');
        googleCheck(str_contains($cookies, 'SameSite=None'), 'binding cookie supports cross-site form_post');
        googleCheck(!str_contains($cookies, 'fc_google_verifier') && !str_contains($cookies, 'fc_google_nonce') && !str_contains($cookies, 'fc_google_state'), 'no verifier, nonce or state cookies');
        return [$values['state'], $values['nonce'], $match[1]];
    };
    $runCallback = static function (string $subject, string $email) use ($startFlow, $request, $fixture, $key, $jwk, $claims): array {
        [$state, $nonce, $cookie] = $startFlow();
        $jwt = signJwt(array_replace($claims, ['sub' => $subject, 'email' => $email, 'nonce' => $nonce, 'iat' => time(), 'exp' => time() + 300]), $key);
        file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $jwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
        $path = 'auth/google/callback';
        $body = http_build_query(['state' => $state, 'code' => 'qa-code']);
        $headers = ['Content-Type' => 'application/x-www-form-urlencoded'];
        googleCheck($request($path, $cookie, 'https://attacker.example', 'POST', $body, $headers)[0] === 403, 'foreign callback origin rejected without consuming state');
        return [$request($path, $cookie, 'https://accounts.google.com', 'POST', $body, $headers), $path, $cookie, $body];
    };
    [$linkedResponse, $replayPath, $replayCookie, $replayBody] = $runCallback('linked-subject', 'linked@example.test');
    [$unlinkedResponse] = $runCallback('unlinked-subject', 'unlinked@example.test');
    [$unknownResponse] = $runCallback('unknown-subject', 'unknown@example.test');
    [$disabledResponse] = $runCallback('disabled-subject', 'disabled@example.test');
    $publicResponse = static fn (array $response): array => [$response[0], $response[1], $headerValue($response, 'Location')];
    $expected = [303, '', 'https://64.saiba.id/?google=done'];
    foreach ([$linkedResponse, $unlinkedResponse, $unknownResponse, $disabledResponse] as $response) {
        googleCheck($publicResponse($response) === $expected, 'identical HTTP status/body/redirect for linked, unlinked, unknown and disabled');
        googleCheck(!str_contains(implode("\n", $response[2]) . $response[1], '@example.test'), 'no email in HTTP headers or body');
    }
    googleCheck(preg_match('/Set-Cookie: __Host-fc_session=[a-f0-9]{64};/i', implode("\n", $linkedResponse[2])) === 1, 'only linked account gets real cookie');
    foreach ([$unlinkedResponse, $unknownResponse, $disabledResponse] as $response) googleCheck(!str_contains(implode("\n", $response[2]), '__Host-fc_session='), 'rejection has no session cookie');
    $beforeReplay = file_get_contents($fixture . '/calls.txt');
    googleCheck($publicResponse($request($replayPath, $replayCookie, 'https://accounts.google.com', 'POST', $replayBody, ['Content-Type' => 'application/x-www-form-urlencoded'])) === $expected, 'replay generic response');
    googleCheck(file_get_contents($fixture . '/calls.txt') === $beforeReplay, 'replay never exchanges code again');
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_users')->fetchColumn() === 3 &&
        (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 2 &&
        (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === 1, 'HTTP path never auto-creates or auto-links or issues fake session');
    // Explicit link requires an active session, CSRF and fresh password; callback binds to that session hash.
    $linkSessionToken = str_repeat('b', 64);
    $linkSessionHash = hash_hmac('sha256', $linkSessionToken, str_repeat('g', 32));
    $httpDb->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,2,:expires,:created)')
        ->execute(['hash' => $linkSessionHash, 'expires' => time() + 3600, 'created' => time()]);
    $linkCsrf = hash_hmac('sha256', 'csrf:' . $linkSessionToken, str_repeat('g', 32));
    $linkStartRequest = static fn (string $password): array => $request(
        'auth/google/link/start', '__Host-fc_session=' . $linkSessionToken, 'https://64.saiba.id', 'POST',
        json_encode(['password' => $password], JSON_THROW_ON_ERROR),
        ['Content-Type' => 'application/json', 'X-CSRF-Token' => $linkCsrf]
    );
    $wrongLinkStart = $linkStartRequest('WrongPassword');
    googleCheck($wrongLinkStart[0] === 401 && json_decode($wrongLinkStart[1], true) === ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED'],
        'wrong password remains generic while consuming IP and account budget');
    $runLink = static function (string $email) use ($linkStartRequest, $request, $fixture, $key, $jwk, $claims): array {
        $linkStart = $linkStartRequest('LinkPass12345');
        googleCheck($linkStart[0] === 200, 'explicit link start accepted after reauth');
        $linkPayload = json_decode($linkStart[1], true);
        googleCheck(is_array($linkPayload) && ($linkPayload['ok'] ?? false) === true, 'link start returns authorization URL');
        $linkQuery = [];
        parse_str((string) parse_url((string) ($linkPayload['authorizationUrl'] ?? ''), PHP_URL_QUERY), $linkQuery);
        googleCheck(preg_match('/Set-Cookie: (__Host-fc_google_binding=[a-f0-9]{64});/i', implode("\n", $linkStart[2]), $linkCookieMatch) === 1, 'link uses opaque binding');
        $linkJwt = signJwt(array_replace($claims, [
            'sub' => 'new-link-subject', 'email' => $email,
            'nonce' => (string) ($linkQuery['nonce'] ?? ''), 'iat' => time(), 'exp' => time() + 300,
        ]), $key);
        file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $linkJwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
        return $request('auth/google/callback', $linkCookieMatch[1], 'https://accounts.google.com', 'POST',
            http_build_query(['state' => (string) ($linkQuery['state'] ?? ''), 'code' => 'qa-code']),
            ['Content-Type' => 'application/x-www-form-urlencoded']);
    };
    $wrongEmail = $runLink('different@example.test');
    googleCheck($publicResponse($wrongEmail) === $expected, 'mismatched verified email rejected generically');
    googleCheck(!str_contains(implode("\n", $wrongEmail[2]), '__Host-fc_session='), 'mismatch creates no session');
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 2, 'mismatch creates no identity');
    $linkCallback = $runLink('unlinked@example.test');
    googleCheck($linkCallback[0] === 303 && $headerValue($linkCallback, 'Location') === 'https://64.saiba.id/?google=linked',
        'matching email link callback completes without changing session');
    googleCheck((int) $httpDb->query("SELECT user_id FROM fc_v9_google_identities WHERE google_sub = 'new-link-subject'")->fetchColumn() === 2,
        'link callback attaches only to existing reauthenticated user');
    googleCheck(!str_contains(implode("\n", $linkCallback[2]), '__Host-fc_session='), 'link never issues a new login session');
    $logout = $request('logout', '__Host-fc_session=' . $linkSessionToken, 'https://64.saiba.id', 'POST', '', ['X-CSRF-Token' => $linkCsrf]);
    googleCheck($logout[0] === 200, 'linked user logs out');
    googleCheck($request('me', '__Host-fc_session=' . $linkSessionToken)[0] === 401, 'old session revoked');
    [$newLogin] = $runCallback('new-link-subject', 'unlinked@example.test');
    googleCheck($publicResponse($newLogin) === $expected && preg_match('/Set-Cookie: (__Host-fc_session=([a-f0-9]{64}));/i', implode("\n", $newLogin[2]), $newSession) === 1, 'Google login after logout issues real session');
    $me = $request('me', $newSession[1]);
    $meBody = json_decode($me[1], true);
    googleCheck($me[0] === 200 && ($meBody['user']['id'] ?? null) === '2', 'Google login restores original user');

    // CSRF must be present and valid before a link flow can be created.
    $linkStartForSession = static function (string $sessionCookie, string $password, ?string $csrfToken) use ($request): array {
        $headers = ['Content-Type' => 'application/json'];
        if ($csrfToken !== null) $headers['X-CSRF-Token'] = $csrfToken;
        return $request('auth/google/link/start', $sessionCookie, 'https://64.saiba.id', 'POST',
            json_encode(['password' => $password], JSON_THROW_ON_ERROR), $headers);
    };
    $flowCountBeforeCsrf = (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_flows')->fetchColumn();
    $invalidCsrf = $linkStartForSession($newSession[1], 'LinkPass12345', 'invalid-csrf-token');
    $missingCsrf = $linkStartForSession($newSession[1], 'LinkPass12345', null);
    foreach ([$invalidCsrf, $missingCsrf] as $csrfFailure) {
        googleCheck($csrfFailure[0] === 403 &&
            json_decode($csrfFailure[1], true) === ['ok' => false, 'code' => 'CSRF_REJECTED'],
            'missing or invalid CSRF is rejected before link creation');
    }
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_flows')->fetchColumn() === $flowCountBeforeCsrf,
        'CSRF rejection creates no OAuth flow');

    // A link flow is bound to the original session; revoking it before callback must prevent linking.
    $revokedLinkStart = $linkStartForSession($newSession[1], 'LinkPass12345', (string) ($meBody['csrfToken'] ?? ''));
    googleCheck($revokedLinkStart[0] === 200, 'authenticated link flow starts before session revocation');
    $revokedLinkPayload = json_decode($revokedLinkStart[1], true);
    $revokedLinkQuery = [];
    parse_str((string) parse_url((string) ($revokedLinkPayload['authorizationUrl'] ?? ''), PHP_URL_QUERY), $revokedLinkQuery);
    googleCheck(preg_match('/Set-Cookie: (__Host-fc_google_binding=[a-f0-9]{64});/i',
        implode("\n", $revokedLinkStart[2]), $revokedBindingMatch) === 1, 'revoked-session flow has only an opaque binding cookie');
    $revokedJwt = signJwt(array_replace($claims, [
        'sub' => 'revoked-link-subject', 'email' => 'unlinked@example.test',
        'nonce' => (string) ($revokedLinkQuery['nonce'] ?? ''), 'iat' => time(), 'exp' => time() + 300,
    ]), $key);
    file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $revokedJwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
    $httpDb->prepare('DELETE FROM fc_v9_sessions WHERE token_hash = :hash')
        ->execute(['hash' => hash_hmac('sha256', $newSession[2], str_repeat('g', 32))]);
    $identitiesBeforeRevokedCallback = (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn();
    $revokedCallback = $request('auth/google/callback', $revokedBindingMatch[1], 'https://accounts.google.com', 'POST',
        http_build_query(['state' => (string) ($revokedLinkQuery['state'] ?? ''), 'code' => 'qa-code']),
        ['Content-Type' => 'application/x-www-form-urlencoded']);
    googleCheck($publicResponse($revokedCallback) === $expected, 'revoked session callback has the same generic redirect');
    googleCheck(!str_contains(implode("\n", $revokedCallback[2]), '__Host-fc_session='),
        'revoked session callback issues no session cookie');
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === $identitiesBeforeRevokedCallback,
        'revoked session callback creates no Google identity mapping');

    // Force the account bucket to its threshold, then compare its HTTP response to wrong-password.
    $throttleSessionToken = str_repeat('d', 64);
    $throttleSessionHash = hash_hmac('sha256', $throttleSessionToken, str_repeat('g', 32));
    $httpDb->prepare('INSERT INTO fc_v9_sessions (token_hash,user_id,expires_at,created_at) VALUES (:hash,2,:expires,:created)')
        ->execute(['hash' => $throttleSessionHash, 'expires' => time() + 3600, 'created' => time()]);
    $accountBucketHash = hash_hmac('sha256',
        "framecraft-v9-auth-rate-limit:v1\0g_link_reauth\0\0" . '2', str_repeat('g', 32));
    $nowForThrottle = time();
    $httpDb->prepare('INSERT INTO fc_v9_auth_rate_limits (action_key,bucket_hash,attempts,window_started_at,updated_at)
        VALUES (\'g_link_reauth\',:bucket,5,:started,:updated)
        ON CONFLICT(action_key,bucket_hash) DO UPDATE SET attempts=5,window_started_at=:reset,updated_at=:touch')
        ->execute(['bucket' => $accountBucketHash, 'started' => $nowForThrottle, 'updated' => $nowForThrottle,
            'reset' => $nowForThrottle, 'touch' => $nowForThrottle]);
    $throttleCsrf = hash_hmac('sha256', 'csrf:' . $throttleSessionToken, str_repeat('g', 32));
    $flowCountBeforeThrottle = (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_flows')->fetchColumn();
    $throttledLinkStart = $linkStartForSession('__Host-fc_session=' . $throttleSessionToken, 'LinkPass12345', $throttleCsrf);
    googleCheck($throttledLinkStart[0] === 401 &&
        json_decode($throttledLinkStart[1], true) === ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED'],
        'exhausted account budget has the same status/body as wrong password');
    googleCheck($headerValue($throttledLinkStart, 'Retry-After') === '',
        'account throttle does not expose a Retry-After timing hint');
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_flows')->fetchColumn() === $flowCountBeforeThrottle,
        'account throttle creates no OAuth flow');

    $limited = $request('auth/google/start');
    googleCheck($limited[0] === 429 && json_decode($limited[1], true) === ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED'], 'HTTP start rate limit enforced');
    // Eight successful callbacks, one replay and two malformed callbacks have consumed 11 callback attempts.
    for ($i = 0; $i < 2; $i++) {
        googleCheck($publicResponse($request('auth/google/callback', '', 'https://accounts.google.com', 'POST', '', ['Content-Type' => 'application/x-www-form-urlencoded'])) === $expected, 'malformed callback remains generic');
    }
    $liveStore = new \Framecraft\V9\GoogleOAuthStore($httpDb, str_repeat('g', 32));
    // Use the same route/IP bucket to advance from 10 to 119 without 109 redundant HTTP round trips.
    for ($i = 0; $i < 108; $i++) {
        googleCheck($liveStore->allowIp('callback', '127.0.0.1'), 'callback bucket admits attempts 12 through 119 in the 600-second window');
    }

    $allowedFlow = $oauth->start();
    $allowedBinding = $liveStore->save($allowedFlow);
    $allowedJwt = signJwt(array_replace($claims, [
        'sub' => 'linked-subject', 'email' => 'linked@example.test',
        'nonce' => $allowedFlow['nonce'], 'iat' => time(), 'exp' => time() + 300,
    ]), $key);
    file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $allowedJwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
    $before120 = file_get_contents($fixture . '/calls.txt');
    $allowed120 = $request('auth/google/callback', '__Host-fc_google_binding=' . $allowedBinding,
        'https://accounts.google.com', 'POST', http_build_query(['state' => $allowedFlow['state'], 'code' => 'qa-code']),
        ['Content-Type' => 'application/x-www-form-urlencoded']);
    googleCheck($publicResponse($allowed120) === $expected &&
        preg_match('/Set-Cookie: __Host-fc_session=[a-f0-9]{64};/i', implode("\\n", $allowed120[2])) === 1 &&
        file_get_contents($fixture . '/calls.txt') !== $before120,
        'HTTP callback attempt 120 is admitted and completes the existing linked-account flow');

    $blockedFlow = $oauth->start();
    $blockedBinding = $liveStore->save($blockedFlow);
    $blockedJwt = signJwt(array_replace($claims, [
        'sub' => 'linked-subject', 'email' => 'linked@example.test',
        'nonce' => $blockedFlow['nonce'], 'iat' => time(), 'exp' => time() + 300,
    ]), $key);
    file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $blockedJwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
    $before121 = file_get_contents($fixture . '/calls.txt');
    $blocked121 = $request('auth/google/callback', '__Host-fc_google_binding=' . $blockedBinding,
        'https://accounts.google.com', 'POST', http_build_query(['state' => $blockedFlow['state'], 'code' => 'qa-code']),
        ['Content-Type' => 'application/x-www-form-urlencoded']);
    googleCheck($publicResponse($blocked121) === $expected, 'HTTP callback attempt 121 returns the same generic redirect');
    googleCheck(file_get_contents($fixture . '/calls.txt') === $before121,
        'HTTP callback attempt 121 is denied before token exchange');
    echo "Google OAuth isolated HTTP: callback 120/600 boundary, start 10/900, generic responses, session boundary and replay PASS.\\n";} catch (Throwable $fixtureError) {
    if (is_file($fixture . '/server.log')) {
        fwrite(STDERR, file_get_contents($fixture . '/server.log'));
    }
    throw $fixtureError;
} finally {
    if (is_resource($process)) { proc_terminate($process); proc_close($process); }
    unset($httpDb, $liveStore);
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($fixture, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST);
    foreach ($files as $file) { if ($file->isDir()) rmdir($file->getPathname()); else unlink($file->getPathname()); }
    rmdir($fixture);
}
