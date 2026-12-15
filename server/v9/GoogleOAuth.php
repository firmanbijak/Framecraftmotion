<?php
declare(strict_types=1);

namespace Framecraft\V9;

use Closure;

final class GoogleOAuth
{
    private const APP_ORIGIN = 'https://64.saiba.id';
    private const CALLBACK_PATH = '/api/v9/oauth/google/callback';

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

        return $appOrigin === self::APP_ORIGIN &&
            is_string($clientId) && trim($clientId) !== '' &&
            is_string($clientSecret) && trim($clientSecret) !== '' &&
            function_exists('curl_init');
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

    /**
     * @return array{sub: string, email: string}
     */
    public function finish(
        string $code,
        string $state,
        string $cookieState,
        string $verifier,
        string $nonce,
        string $cookieNonce
    ): array {
        if (
            $code === '' || strlen($code) > 2048 ||
            !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $state) ||
            !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $cookieState) ||
            !hash_equals($cookieState, $state) ||
            !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $verifier) ||
            !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $nonce) ||
            !preg_match('/\A[A-Za-z0-9_-]{43}\z/D', $cookieNonce) ||
            !hash_equals($cookieNonce, $nonce)
        ) {
            throw new AuthException('OAUTH_STATE_REJECTED', 403, 'Google OAuth state validation failed.');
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
        if (!is_string($idToken) || $idToken === '' || strlen($idToken) > 16384) {
            throw new AuthException('GOOGLE_ID_TOKEN_INVALID', 401, 'Google identity token is invalid.');
        }

        $claims = $this->request(
            'GET',
            'https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($idToken)
        );
        $expiry = filter_var($claims['exp'] ?? null, FILTER_VALIDATE_INT);
        $verified = ($claims['email_verified'] ?? null) === true ||
            ($claims['email_verified'] ?? null) === 'true';
        $issuer = $claims['iss'] ?? null;
        $sub = $claims['sub'] ?? null;
        $email = $claims['email'] ?? null;
        $tokenNonce = $claims['nonce'] ?? null;

        if (
            ($claims['aud'] ?? null) !== $this->clientId ||
            !in_array($issuer, ['accounts.google.com', 'https://accounts.google.com'], true) ||
            !is_int($expiry) || $expiry <= ($this->clock)() ||
            !$verified ||
            !is_string($sub) || !preg_match('/\A[A-Za-z0-9._-]{6,255}\z/D', $sub) ||
            !is_string($email) || $email === '' ||
            !is_string($tokenNonce) || !hash_equals($nonce, $tokenNonce)
        ) {
            throw new AuthException('GOOGLE_ID_TOKEN_INVALID', 401, 'Google identity could not be verified.');
        }

        return ['sub' => $sub, 'email' => $email];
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
            if (!is_string($raw)) {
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
