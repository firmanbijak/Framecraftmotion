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
    $request = static function (string $path, string $cookie = '', string $origin = '') use ($port): array {
        $opts = ['method' => 'GET', 'ignore_errors' => true, 'follow_location' => 0, 'timeout' => 5];
        $requestHeaders = [];
        if ($cookie !== '') $requestHeaders[] = 'Cookie: ' . $cookie;
        if ($origin !== '') $requestHeaders[] = 'Origin: ' . $origin;
        if ($requestHeaders !== []) $opts['header'] = implode("\r\n", $requestHeaders);
        $body = file_get_contents('http://127.0.0.1:' . $port . '/api/v9/oauth/google/' . $path, false, stream_context_create(['http' => $opts]));
        $headers = $http_response_header ?? [];
        preg_match('/\s(\d{3})\s/', $headers[0] ?? '', $match);
        return [(int) ($match[1] ?? 0), $body, $headers];
    };
    $headerValue = static function (array $response, string $name): string {
        foreach ($response[2] as $line) if (stripos($line, $name . ': ') === 0) return substr($line, strlen($name) + 2);
        return '';
    };
    googleCheck($request('start', '', 'https://attacker.example')[0] === 403, 'foreign cross-origin start rejected');
    googleCheck($request('status', '', 'https://attacker.example')[0] === 403, 'foreign cross-origin status rejected');
    $startFlow = static function () use ($request, $headerValue): array {
        $response = $request('start');
        googleCheck($response[0] === 302, 'HTTP start redirects: ' . $response[0] . ' ' . $response[1]);
        $location = $headerValue($response, 'Location');
        parse_str((string) parse_url($location, PHP_URL_QUERY), $values);
        $cookies = implode("\n", $response[2]);
        googleCheck(preg_match('/Set-Cookie: (__Host-fc_google_binding=[a-f0-9]{64});/i', $cookies, $match) === 1, 'only opaque binding cookie');
        googleCheck(!str_contains($cookies, 'fc_google_verifier') && !str_contains($cookies, 'fc_google_nonce') && !str_contains($cookies, 'fc_google_state'), 'no verifier, nonce or state cookies');
        return [$values['state'], $values['nonce'], $match[1]];
    };
    $runCallback = static function (string $subject, string $email) use ($startFlow, $request, $fixture, $key, $jwk, $claims): array {
        [$state, $nonce, $cookie] = $startFlow();
        $jwt = signJwt(array_replace($claims, ['sub' => $subject, 'email' => $email, 'nonce' => $nonce, 'iat' => time(), 'exp' => time() + 300]), $key);
        file_put_contents($fixture . '/transport.json', json_encode(['jwt' => $jwt, 'keys' => [$jwk]], JSON_THROW_ON_ERROR));
        $path = 'callback?' . http_build_query(['state' => $state, 'code' => 'qa-code']);
        googleCheck($request($path, $cookie, 'https://attacker.example')[0] === 403, 'foreign callback origin rejected without consuming state');
        return [$request($path, $cookie, 'https://accounts.google.com'), $path, $cookie];
    };
    [$linkedResponse, $replayPath, $replayCookie] = $runCallback('linked-subject', 'linked@example.test');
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
    googleCheck($publicResponse($request($replayPath, $replayCookie)) === $expected, 'replay generic response');
    googleCheck(file_get_contents($fixture . '/calls.txt') === $beforeReplay, 'replay never exchanges code again');
    googleCheck((int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_users')->fetchColumn() === 3 &&
        (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_google_identities')->fetchColumn() === 2 &&
        (int) $httpDb->query('SELECT COUNT(*) FROM fc_v9_sessions')->fetchColumn() === 1, 'HTTP path never auto-creates or auto-links or issues fake session');
    for ($i = 0; $i < 6; $i++) $startFlow();
    $limited = $request('start');
    googleCheck($limited[0] === 429 && json_decode($limited[1], true) === ['ok' => false, 'code' => 'GOOGLE_OAUTH_FAILED'], 'HTTP start rate limit enforced');
    // Five prior callbacks (including replay), five malformed callbacks fill the IP bucket.
    for ($i = 0; $i < 5; $i++) googleCheck($publicResponse($request('callback')) === $expected, 'malformed callback generic');
    $beforeLimit = file_get_contents($fixture . '/calls.txt');
    $liveStore = new \Framecraft\V9\GoogleOAuthStore($httpDb, str_repeat('g', 32));
    $limitedFlow = $oauth->start();
    $limitedBinding = $liveStore->save($limitedFlow);
    googleCheck($publicResponse($request('callback?' . http_build_query(['state' => $limitedFlow['state'], 'code' => 'qa-code']), '__Host-fc_google_binding=' . $limitedBinding)) === $expected, 'HTTP callback rate limit generic');
    googleCheck(file_get_contents($fixture . '/calls.txt') === $beforeLimit, 'rate limited callback never exchanges code');
    googleExpectCode('GOOGLE_OAUTH_FAILED', static fn () => $liveStore->consume($limitedFlow['state'], $limitedBinding));
    echo "Google OAuth isolated HTTP: status/body/redirect equality, session boundary, replay, start/callback limits PASS.\n";
} catch (Throwable $fixtureError) {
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
