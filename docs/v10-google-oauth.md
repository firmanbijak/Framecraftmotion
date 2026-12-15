# V10 Google Login — explicit link-only, server-side draft

Backend, Paid API, Provider, Google OAuth and payment remain hard OFF. No credentials, deployment, migration or live Google call.

- Server-only environment: FC_GOOGLE_CLIENT_ID and FC_GOOGLE_CLIENT_SECRET. No secret or credential is embedded in browser code. Exact callback: https://64.saiba.id/api/v9/auth/google/callback.
- Google OAuth has its own explicit server flag, FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED=false, in addition to the shared backend hard-OFF gate. The production defaults remain false.
- Start: random state, PKCE S256 verifier and nonce. Server DB stores verifier and nonce plus HMACs of state and random browser binding; only the opaque binding is placed in a Secure/HttpOnly/SameSite=None cookie for Google's cross-site form_post callback. Five-minute expiry. Callback atomically consumes/deletes matching state before any external token request and rejects replay.
- Authorization response uses Google's documented response_mode=form_post, so callback code/state are in the POST body rather than the callback URL query string. This avoids putting them in the ordinary request URI access log; operators must still ensure custom request-body logging is disabled. Google documents form_post as a supported response mode: https://developers.google.com/identity/openid-connect/reference.
- Token exchange uses fixed HTTPS endpoints. Verify compact JWS RS256 signature against matching RSA kid from Google's fixed JWKS endpoint with OpenSSL; reject algorithm/key confusion, untrusted key URLs, invalid issuer, exact configured audience, expired/future/stale iat, nonce mismatch and unverified email claim.
- Google login succeeds only for an existing explicitly linked active account; the verified email is an additional equality check, never an account lookup key. No automatic creation or auto-linking.
- Explicit linking is separate: user must already have a live Framecraft session, pass same-origin CSRF validation, re-enter their current password, and complete Google consent. The callback checks that the same session remains active before inserting a unique subject-to-user mapping. No matching-email auto-link.
- Fixed-window rate limits use separate buckets: Google callback allows 120 attempts per server-observed REMOTE_ADDR per 600-second window; Google start allows 10 attempts per REMOTE_ADDR per 900-second window. The start/IP budget is reserved before re-authentication and shared across login/link starts. Google link re-authentication has a 5-attempt account budget and a 3-attempt active-session budget, each per 900-second window and reserved before password verification; 5 attempts per cryptographically verified Google subject are allowed per 900-second window across IPs. HMAC-only keys, atomic DB writes, no forwarded-header trust; storage failure fails closed.
- SQL migration is a review artifact only. Before activation, verify MySQL concurrency, actual Google callback/JWKS, browser cookie behavior and link/login acceptance. No migration applied.

## Scheduled expiry cleanup (required before activation)

- Configure a server-side cPanel cron to run every five minutes:
  ```sh
  */5 * * * * /usr/bin/php /absolute/path/to/server/v9/cleanup-google-oauth.php
  ```
  Replace the PHP binary and absolute path with the host's verified values. This PR does not configure a live cron or deploy the script.
- The script is CLI-only, exposes no HTTP cleanup route, and skips before opening PDO unless both `FRAMECRAFT_V9_BACKEND_ENABLED` and `FRAMECRAFT_V9_GOOGLE_OAUTH_ENABLED` are explicitly true. It uses the existing server-side `FC_V9_DB_*` and `FC_SESSION_SECRET` environment only; no credentials are placed in source or browser code.
- Each run deletes at most 500 rows per table in one transaction: expired `fc_v9_google_flows` (`expires_at <= now`), expired `fc_v9_google_limits` windows (`window_start <= now - 900`, the longest current OAuth limiter window), and only the `g_link_reauth` / `g_link_reauth_session` rows in `fc_v9_auth_rate_limits`. Login/register limiter rows are never deleted. Callback's 600-second buckets may remain for up to 300 extra seconds because the table does not store bucket scope; no active OAuth window is deleted.
- A database/SQL failure rolls back the cleanup transaction and exits non-zero with a generic message; the job does not log DSNs, credentials, raw IPs, bucket hashes or exception details. Monitor the cron exit status/output. Do not suppress failure output.
- QA uses generated ephemeral RSA keys and fake transport, never real Google credentials. NO NOSE REVIEW_REQUIRED; HOLD merge/deploy/activation.
