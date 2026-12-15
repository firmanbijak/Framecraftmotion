<?php
declare(strict_types=1);

namespace Framecraft\V9;

use Closure;
use PDO;

final class GoogleOAuth
{
    private const APP_ORIGIN = 'https://64.saiba.id';
    private const CALLBACK_PATH = '/api/v9/auth/google/callback';

    private string $clientId;
    private string $clientSecret;
    private string $redirectUri;
    private Closure $clock;
    private ?Closure $transport;

    public function __construct(
        string $clientId,
        string $clientSecret,
        string $redirectUri,
        ?callable $transport = null,
        ?callable $clock = null
    ) {
        if (trim($clientId) === '' || trim($clientSecret) === '') {
            throw new AuthException('GOOGLE_OAUTH_NOT_CONFIGURED', 503, 'Google OAuth is not configured.');
        }
        if ($redirectUri !== self::APP_ORIGIN . self::CALLBACK_PATH) {
            throw new AuthException('GOOGLE_OAUTH_NOT_CONFIGURED', 503, 'Google redirect URI is not the approved HTTPS callback.');
        }

        $this->clientId = $clientId;
        $this->clientSecret = $clientSecret;
        $this->redirectUri = $redirectUri;
        $this->clock = $clock === null
            ? static fn (): int => time()
            : Closure::fromCallable($clock);
        $this->transport = $transport === null ? null : Closure::fromCallable($transport);
    }

    public static function isConfigured(string $appOrigin): bool
    {
        $clientId = getenv('FC_GOOGLE_CLIENT_ID');
        $clientSecret = getenv('FC_GOOGLE_CLIENT_SECRET');

        return defined('FRAMECRAFT_V9_BACKEND_ENABLED') &&
            FRAMECRAFT_V9_BACKEND_ENABLED === true &&
            defined('FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED') &&
            FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED === true &&
            $appOrigin === self::APP_ORIGIN &&
            is_string($clientId) && trim($clientId) !== '' &&
            is_string($clientSecret) && trim($clientSecret) !== '' &&
            function_exists('curl_init') && function_exists('openssl_verify');
    }

    public static function fromEnvironment(string $appOrigin): self
    {
        if (!self::isConfigured($appOrigin)) {
            throw new AuthException('GOOGLE_OAUTH_NOT_CONFIGURED', 503, 'Google OAuth is not configured.');
        }

        return new self(
            (string) getenv('FC_GOOGLE_CLIENT_ID'),
            (string) getenv('FC_GOOGLE_CLIENT_SECRET'),
            $appOrigin . self::CALLBACK_PATH
        );
    }

    /**
     * @return array{authorizationUrl: string, state: string, verifier: string, nonce: string}
     */
    public function start(): array
    {
        $state = $this->base64Url(random_bytes(32));
        $verifier = $this->base64Url(random_bytes(32));
        $nonce = $this->base64Url(random_bytes(32));
        $challenge = $this->base64Url(hash('sha256', $verifier, true));

        $query = http_build_query([
            'client_id' => $this->clientId,
            'redirect_uri' => $this->redirectUri,
            'response_type' => 'code',
            'response_mode' => 'form_post',
            'scope' => 'openid email',
            'state' => $state,
            'nonce' => $nonce,
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
            'prompt' => 'select_account',
        ], '', '&', PHP_QUERY_RFC3986);

        return [
            'authorizationUrl' => 'https://accounts.google.com/o/oauth2/v2/auth?' . $query,
            'state' => $state,
            'verifier' => $verifier,
            'nonce' => $nonce,
        ];
    }

    /** Only call after atomically consuming the server-side flow. */
    public function finish(string $code, array $flow): array
    {
        $verifier = $flow['verifier'] ?? '';
        $nonce = $flow['nonce'] ?? '';
        if ($code === '' || strlen($code) > 2048 ||
            !is_string($verifier) || !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $verifier) ||
            !is_string($nonce) || !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $nonce)) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
        }
        $tokens = $this->request('POST', 'https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => $this->clientId,
            'client_secret' => $this->clientSecret,
            'redirect_uri' => $this->redirectUri,
            'grant_type' => 'authorization_code',
            'code_verifier' => $verifier,
        ]);
        $idToken = $tokens['id_token'] ?? null;
        if (!is_string($idToken) || strlen($idToken) > 16384) {
            throw self::invalidToken();
        }
        return $this->verifyIdToken($idToken, $nonce);
    }

    private static function invalidToken(): AuthException
    {
        return new AuthException('GOOGLE_ID_TOKEN_INVALID', 401, 'Google sign-in could not be completed.');
    }

    private function decodeBase64Url(string $value): string
    {
        if ($value === '' || !preg_match('/\A[A-Za-z0-9_-]+\z/D', $value)) {
            throw self::invalidToken();
        }
        $decoded = base64_decode(strtr($value, '-_', '+/'), true);
        if (!is_string($decoded) || $this->base64Url($decoded) !== $value) {
            throw self::invalidToken();
        }
        return $decoded;
    }

    private function decodeObject(string $value): array
    {
        try {
            $decoded = json_decode($this->decodeBase64Url($value), true, 12, JSON_THROW_ON_ERROR);
        } catch (\JsonException) {
            throw self::invalidToken();
        }
        if (!is_array($decoded) || array_is_list($decoded)) {
            throw self::invalidToken();
        }
        return $decoded;
    }

    private function der(int $tag, string $body): string
    {
        $length = strlen($body);
        if ($length < 128) {
            return chr($tag) . chr($length) . $body;
        }
        $bytes = ltrim(pack('N', $length), "\0");
        return chr($tag) . chr(128 | strlen($bytes)) . $bytes . $body;
    }

    private function rsaPem(array $key): string
    {
        if (!is_string($key['n'] ?? null) || !is_string($key['e'] ?? null)) {
            throw self::invalidToken();
        }
        $n = $this->decodeBase64Url($key['n']);
        $e = $this->decodeBase64Url($key['e']);
        if (strlen($n) < 256 || strlen($n) > 512 || strlen($e) < 1 || strlen($e) > 4 ||
            ord($n[0]) < 128 || $e[0] === "\0" || (ord($e[strlen($e) - 1]) & 1) !== 1) {
            throw self::invalidToken();
        }
        $integer = fn (string $v): string => $this->der(2, (ord($v[0]) >= 128 ? "\0" : '') . $v);
        $rsa = $this->der(48, $integer($n) . $integer($e));
        // SubjectPublicKeyInfo: rsaEncryption OID + NULL, then RSA public key BIT STRING.
        $spki = $this->der(48, hex2bin('300d06092a864886f70d0101010500') . $this->der(3, "\0" . $rsa));
        return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode($spki), 64, "\n") . "-----END PUBLIC KEY-----\n";
    }

    private function verifyIdToken(string $jwt, string $nonce): array
    {
        $parts = explode('.', $jwt);
        if (count($parts) !== 3 || !function_exists('openssl_verify')) {
            throw self::invalidToken();
        }
        [$encodedHeader, $encodedClaims, $encodedSignature] = $parts;
        $header = $this->decodeObject($encodedHeader);
        $kid = $header['kid'] ?? null;
        if (($header['alg'] ?? null) !== 'RS256' || !is_string($kid) || $kid === '' || strlen($kid) > 128 ||
            array_intersect(['crit', 'jku', 'jwk', 'x5u', 'x5c', 'b64'], array_keys($header))) {
            throw self::invalidToken();
        }
        // Never follow a key URL supplied by the token. Only Google's fixed HTTPS JWKS.
        $jwks = $this->request('GET', 'https://www.googleapis.com/oauth2/v3/certs');
        $keys = $jwks['keys'] ?? null;
        if (!is_array($keys) || count($keys) > 32) {
            throw self::invalidToken();
        }
        $matching = array_values(array_filter($keys, static fn ($key): bool =>
            is_array($key) && ($key['kid'] ?? null) === $kid));
        if (count($matching) !== 1) {
            throw self::invalidToken();
        }
        $key = $matching[0];
        if (($key['kty'] ?? null) !== 'RSA' || ($key['alg'] ?? 'RS256') !== 'RS256' ||
            ($key['use'] ?? 'sig') !== 'sig' ||
            (isset($key['key_ops']) && (!is_array($key['key_ops']) || !in_array('verify', $key['key_ops'], true)))) {
            throw self::invalidToken();
        }
        $publicKey = openssl_pkey_get_public($this->rsaPem($key));
        if ($publicKey === false ||
            openssl_verify($encodedHeader . '.' . $encodedClaims, $this->decodeBase64Url($encodedSignature),
                $publicKey, OPENSSL_ALGO_SHA256) !== 1) {
            throw self::invalidToken();
        }

        // Claims are parsed only after verifying the original compact JWS bytes.
        $claims = $this->decodeObject($encodedClaims);
        $now = ($this->clock)();
        $exp = $claims['exp'] ?? null;
        $iat = $claims['iat'] ?? null;
        $sub = $claims['sub'] ?? null;
        $tokenNonce = $claims['nonce'] ?? null;
        if (($claims['aud'] ?? null) !== $this->clientId ||
            (array_key_exists('azp', $claims) && $claims['azp'] !== $this->clientId) ||
            !in_array($claims['iss'] ?? null, ['accounts.google.com', 'https://accounts.google.com'], true) ||
            !is_int($exp) || !is_int($iat) || $iat <= 0 || $exp <= $now || $exp <= $iat ||
            $iat > $now + 60 || $iat < $now - 3660 ||
            (array_key_exists('nbf', $claims) && (!is_int($claims['nbf']) || $claims['nbf'] > $now)) ||
            ($claims['email_verified'] ?? null) !== true ||
            !is_string($sub) || !preg_match('/\A[A-Za-z0-9._-]{6,255}\z/D', $sub) ||
            !is_string($tokenNonce) || !hash_equals($nonce, $tokenNonce)) {
            throw self::invalidToken();
        }
        // Email is a verified additional constraint, never an identity lookup or public response.
        $email = $claims['email'] ?? null;
        if (!is_string($email) || strlen($email) > 254 || filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            throw self::invalidToken();
        }
        return ['sub' => $sub, 'email' => strtolower($email)];
    }

    private function request(string $method, string $url, ?array $form = null): array
    {
        if ($this->transport !== null) {
            $response = ($this->transport)($method, $url, $form);
            if (
                !is_array($response) ||
                !is_int($response['status'] ?? null) ||
                !is_array($response['body'] ?? null)
            ) {
                throw new AuthException('GOOGLE_OAUTH_UPSTREAM_FAILED', 503, 'Google OAuth response was unavailable.');
            }
            $status = $response['status'];
            $body = $response['body'];
        } else {
            if (!function_exists('curl_init')) {
                throw new AuthException('GOOGLE_OAUTH_UNAVAILABLE', 503, 'Secure server HTTP support is unavailable.');
            }
            $handle = curl_init($url);
            if ($handle === false) {
                throw new AuthException('GOOGLE_OAUTH_UNAVAILABLE', 503, 'Google OAuth request could not start.');
            }
            $options = [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_CONNECTTIMEOUT => 4,
                CURLOPT_TIMEOUT => 8,
                CURLOPT_SSL_VERIFYPEER => true,
                CURLOPT_SSL_VERIFYHOST => 2,
                CURLOPT_FOLLOWLOCATION => false,
                CURLOPT_PROTOCOLS => CURLPROTO_HTTPS,
                CURLOPT_HTTPHEADER => ['Accept: application/json'],
            ];
            if ($method === 'POST') {
                $options[CURLOPT_POST] = true;
                $options[CURLOPT_POSTFIELDS] = http_build_query($form ?? [], '', '&', PHP_QUERY_RFC3986);
                $options[CURLOPT_HTTPHEADER] = [
                    'Accept: application/json',
                    'Content-Type: application/x-www-form-urlencoded',
                ];
            }
            curl_setopt_array($handle, $options);
            $raw = curl_exec($handle);
            $status = (int) curl_getinfo($handle, CURLINFO_RESPONSE_CODE);
            curl_close($handle);
            if (!is_string($raw) || strlen($raw) > 131072) {
                throw new AuthException('GOOGLE_OAUTH_UPSTREAM_FAILED', 503, 'Google OAuth request failed.');
            }
            try {
                $body = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
            } catch (\JsonException) {
                throw new AuthException('GOOGLE_OAUTH_UPSTREAM_FAILED', 503, 'Google OAuth response was invalid.');
            }
            if (!is_array($body)) {
                throw new AuthException('GOOGLE_OAUTH_UPSTREAM_FAILED', 503, 'Google OAuth response was invalid.');
            }
        }

        if ($status < 200 || $status >= 300) {
            throw new AuthException('GOOGLE_OAUTH_UPSTREAM_FAILED', 503, 'Google OAuth provider rejected the request.');
        }
        return $body;
    }

    private function base64Url(string $value): string
    {
        return rtrim(strtr(base64_encode($value), '+/', '-_'), '=');
    }
}


/** DB-backed OAuth-only flow and rate limits; separate from register/login quotas. */
final class GoogleOAuthStore
{
    /** Longest current OAuth limiter window; keep aligned with reserve() policies. */
    private const MAX_LIMIT_WINDOW_SECONDS = 900;

    public function __construct(private PDO $db, private string $secret, private ?Closure $clock = null)
    {
        if (strlen($secret) < 32) {
            throw new AuthException('GOOGLE_OAUTH_FAILED', 503, 'Google sign-in could not be completed.');
        }
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    }

    private function now(): int
    {
        return $this->clock === null ? time() : ($this->clock)();
    }

    private function digest(string $domain, string $value): string
    {
        return hash_hmac('sha256', 'fc-google-v1:' . $domain . "\0" . $value, $this->secret);
    }

    private function reject(): AuthException
    {
        return new AuthException('GOOGLE_OAUTH_FAILED', 401, 'Google sign-in could not be completed.');
    }

    public function save(
        array $flow,
        string $purpose = 'login',
        ?int $userId = null,
        ?string $sessionTokenHash = null
    ): string {
        if (
            !in_array($purpose, ['login', 'link'], true) ||
            ($purpose === 'login' && ($userId !== null || $sessionTokenHash !== null)) ||
            ($purpose === 'link' && (
                !is_int($userId) || $userId < 1 ||
                !is_string($sessionTokenHash) || !preg_match('/^[a-f0-9]{64}$/D', $sessionTokenHash)
            ))
        ) {
            throw $this->reject();
        }
        $binding = bin2hex(random_bytes(32));
        $statement = $this->db->prepare(
            'INSERT INTO fc_v9_google_flows
                (state_hash, binding_hash, verifier, nonce, expires_at, purpose, user_id, session_token_hash)
             VALUES (:state, :binding, :verifier, :nonce, :expires, :purpose, :user_id, :session_hash)'
        );
        $statement->execute([
            'state' => $this->digest('state', $flow['state']),
            'binding' => $this->digest('binding', $binding),
            'verifier' => $flow['verifier'],
            'nonce' => $flow['nonce'],
            'expires' => $this->now() + 300,
            'purpose' => $purpose,
            'user_id' => $userId,
            'session_hash' => $sessionTokenHash,
        ]);
        return $binding;
    }

    public function consume(string $state, string $binding): array
    {
        if (!preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $state) || !preg_match('/\A[a-f0-9]{64}\z/D', $binding) ||
            $this->db->inTransaction()) {
            throw $this->reject();
        }
        $params = ['state' => $this->digest('state', $state), 'binding' => $this->digest('binding', $binding)];
        $this->db->beginTransaction();
        try {
            $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
            if (!in_array($driver, ['mysql', 'sqlite'], true)) {
                throw $this->reject();
            }
            $lookup = $this->db->prepare(
                'SELECT verifier, nonce, expires_at, purpose, user_id, session_token_hash
                 FROM fc_v9_google_flows
                 WHERE state_hash = :state AND binding_hash = :binding' .
                ($driver === 'mysql' ? ' FOR UPDATE' : '')
            );
            $lookup->execute($params);
            $row = $lookup->fetch(PDO::FETCH_ASSOC);
            $lookup->closeCursor();
            if (!is_array($row)) {
                throw $this->reject();
            }
            $delete = $this->db->prepare('DELETE FROM fc_v9_google_flows WHERE state_hash = :state AND binding_hash = :binding');
            $delete->execute($params);
            if ($delete->rowCount() !== 1) {
                throw $this->reject();
            }
            $this->db->commit(); // Irrevocably consumed before any external token request.
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
        if ((int) $row['expires_at'] <= $this->now()) {
            throw $this->reject();
        }
        if (
            !in_array($row['purpose'] ?? null, ['login', 'link'], true) ||
            ($row['purpose'] === 'link' && (
                !is_numeric($row['user_id']) || (int) $row['user_id'] < 1 ||
                !is_string($row['session_token_hash']) ||
                !preg_match('/^[a-f0-9]{64}$/D', $row['session_token_hash'])
            )) ||
            ($row['purpose'] === 'login' && ($row['user_id'] !== null || $row['session_token_hash'] !== null))
        ) {
            throw $this->reject();
        }
        return [
            'verifier' => $row['verifier'],
            'nonce' => $row['nonce'],
            'purpose' => $row['purpose'],
            'userId' => $row['user_id'] === null ? null : (int) $row['user_id'],
            'sessionTokenHash' => $row['session_token_hash'],
        ];
    }

    public function allowIp(string $route, string $ip): bool
    {
        $packed = inet_pton($ip);
        if ($packed === false || !in_array($route, ['start', 'callback'], true)) {
            throw $this->reject();
        }
        if (strlen($packed) === 16 && substr($packed, 0, 12) === hex2bin('00000000000000000000ffff')) {
            $packed = substr($packed, 12);
        }
        if ($route === 'callback') {
            return $this->reserve('ip-callback', $packed, 120, 600);
        }
        return $this->reserve('ip-start', $packed, 10, 900);
    }

    public function allowIdentity(string $subject): bool
    {
        return $this->reserve('identity', $subject, 5);
    }


    /**
     * Bounded, transactional expiry cleanup for OAuth-only tables and link re-auth buckets.
     * Run from the trusted CLI cron; unrelated login/register limiter rows are never deleted.
     *
     * @return array{flows:int, google_limits:int, link_rate_limits:int}
     */
    public function purgeExpired(int $batchSize = 500): array
    {
        if ($this->db->inTransaction() || $batchSize < 1 || $batchSize > 5000) {
            throw new \RuntimeException('Google OAuth expiry cleanup is unavailable.');
        }

        $driver = (string) $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if (!in_array($driver, ['mysql', 'sqlite'], true)) {
            throw new \RuntimeException('Google OAuth expiry cleanup is unavailable.');
        }

        $now = $this->now();
        // The table stores no bucket scope, so retain every Google bucket through the
        // longest current fixed window (900s). This safely covers callback's 600s window.
        $limitCutoff = $now - self::MAX_LIMIT_WINDOW_SECONDS;
        $limit = (string) $batchSize;

        if ($driver === 'mysql') {
            $flowSql = 'DELETE FROM fc_v9_google_flows
                        WHERE expires_at <= :now
                        ORDER BY expires_at ASC
                        LIMIT ' . $limit;
            $googleLimitSql = 'DELETE FROM fc_v9_google_limits
                               WHERE window_start <= :cutoff
                               ORDER BY window_start ASC
                               LIMIT ' . $limit;
            $linkLimitSql = "DELETE FROM fc_v9_auth_rate_limits
                             WHERE action_key IN ('g_link_reauth', 'g_link_reauth_session')
                               AND window_started_at <= :cutoff
                             ORDER BY window_started_at ASC
                             LIMIT " . $limit;
        } else {
            $flowSql = 'DELETE FROM fc_v9_google_flows
                        WHERE rowid IN (
                            SELECT rowid FROM fc_v9_google_flows
                            WHERE expires_at <= :now
                            ORDER BY expires_at ASC
                            LIMIT ' . $limit . '
                        )';
            $googleLimitSql = 'DELETE FROM fc_v9_google_limits
                               WHERE rowid IN (
                                   SELECT rowid FROM fc_v9_google_limits
                                   WHERE window_start <= :cutoff
                                   ORDER BY window_start ASC
                                   LIMIT ' . $limit . '
                               )';
            $linkLimitSql = "DELETE FROM fc_v9_auth_rate_limits
                             WHERE rowid IN (
                                 SELECT rowid FROM fc_v9_auth_rate_limits
                                 WHERE action_key IN ('g_link_reauth', 'g_link_reauth_session')
                                   AND window_started_at <= :cutoff
                                 ORDER BY window_started_at ASC
                                 LIMIT " . $limit . "
                             )";
        }

        try {
            if (!$this->db->beginTransaction()) {
                throw new \RuntimeException('Google OAuth expiry cleanup transaction did not start.');
            }

            $flows = $this->db->prepare($flowSql);
            $flows->execute(['now' => $now]);
            $flowCount = $flows->rowCount();

            $googleLimits = $this->db->prepare($googleLimitSql);
            $googleLimits->execute(['cutoff' => $limitCutoff]);
            $googleLimitCount = $googleLimits->rowCount();

            $linkLimits = $this->db->prepare($linkLimitSql);
            $linkLimits->execute(['cutoff' => $limitCutoff]);
            $linkLimitCount = $linkLimits->rowCount();

            if (!$this->db->commit()) {
                throw new \RuntimeException('Google OAuth expiry cleanup transaction did not commit.');
            }
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) {
                try {
                    $this->db->rollBack();
                } catch (\Throwable) {
                    // Preserve the original failure; the caller receives a generic failure.
                }
            }
            throw new \RuntimeException('Google OAuth expiry cleanup failed.', 0, $error);
        }

        return [
            'flows' => $flowCount,
            'google_limits' => $googleLimitCount,
            'link_rate_limits' => $linkLimitCount,
        ];
    }

    private function reserve(string $scope, string $value, int $cap, int $windowSeconds = 900): bool
    {
        if ($this->db->inTransaction() || $windowSeconds < 1) {
            throw $this->reject();
        }
        $window = intdiv($this->now(), $windowSeconds) * $windowSeconds;
        $hash = $this->digest($scope, $value);
        $driver = $this->db->getAttribute(PDO::ATTR_DRIVER_NAME);
        $this->db->beginTransaction();
        try {
            $sql = 'INSERT INTO fc_v9_google_limits (bucket_hash, window_start, attempts) VALUES (:bucket, :window, 1)';
            if ($driver === 'mysql') {
                $sql .= ' ON DUPLICATE KEY UPDATE attempts = LEAST(attempts + 1, :cap)';
            } elseif ($driver === 'sqlite') {
                $sql .= ' ON CONFLICT(bucket_hash, window_start) DO UPDATE SET attempts = MIN(attempts + 1, :cap)';
            } else {
                throw $this->reject();
            }
            $params = ['bucket' => $hash, 'window' => $window];
            $write = $this->db->prepare($sql);
            $write->bindValue(':bucket', $hash, PDO::PARAM_STR);
            $write->bindValue(':window', $window, PDO::PARAM_INT);
            $write->bindValue(':cap', $cap + 1, PDO::PARAM_INT);
            $write->execute();
            $read = $this->db->prepare('SELECT attempts FROM fc_v9_google_limits WHERE bucket_hash = :bucket AND window_start = :window');
            $read->execute($params);
            $attempts = $read->fetchColumn();
            $read->closeCursor();
            if ($attempts === false) {
                throw $this->reject();
            }
            $this->db->commit();
            return (int) $attempts <= $cap;
        } catch (\Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }
}
