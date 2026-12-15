# V9 — server-only authentication and free membership

Status: auth/session foundation merged; backend remains OFF, and integration consumers remain subject to separate review.

## Included in this slice

- PHP 8.1+ server API for register, login, current-session, membership-read and logout under /api/v9.
- Passwords use PHP password_hash() / password_verify().
- Login permits up to 5 attempts per IP + normalized email in a 15-minute window; failed attempts count and a successful login clears that bucket. The next attempt after five returns generic HTTP 429 with Retry-After.
- Registration permits up to 5 attempts per IP + normalized email in a 60-minute window; duplicate/pending registration attempts count toward the same limit and return generic HTTP 202 until the threshold.
- Rate-limit bucket keys are HMAC-SHA256 values derived server-side from action, canonicalized REMOTE_ADDR and normalized email using server-only FC_SESSION_SECRET. Raw IP/email are never persisted; X-Forwarded-For is ignored.
- Rate-limit writes use atomic SQLite/MySQL upserts and fail closed with HTTP 503 if storage is unavailable. Fresh schema and a separate idempotent manual migration are included; no migration is run by this PR.
- New registrations enter `pending_verification`; no session, active membership, or quota assignment is issued until a single-use email token is verified.
- Verification tokens contain 32 cryptographically random bytes, only SHA-256 hashes are stored, tokens expire after 24 hours, and successful verification consumes the token atomically.
- Resend uses a 5-minute cooldown and replaces the previous token. Resend responses are generic for unknown, active, pending, and cooling-down addresses.
- The email sender is injected into `AuthMembership`. QA uses a fake sender only. The API uses PHP's native `mail()` only behind the existing hard-OFF backend gate, with `FC_EMAIL_FROM` and the exact HTTPS `FC_APP_ORIGIN` read from server environment; no paid provider or secret is added.
- #106 is the sole issuer and verifier of the opaque __Host-fc_session cookie (Secure, HttpOnly, SameSite=Strict, Path=/, no Domain). Only its HMAC-SHA256 token hash is stored in fc_v9_sessions; the raw token is never returned in JSON.
- AuthMembership::authenticate($token) returns an internal server-only principal { user_id: positive integer, role: "user" | "admin" }, derived from the database. The principal is not included in browser responses.
- AuthMembership::verifyCsrf($token, $providedToken) validates the session-bound CSRF token for sibling server endpoints.
- User role is stored in fc_v9_users.role, defaults to user, and is never accepted from registration/request JSON. An admin role may only be provisioned by trusted server-side administration.
- Registration creates a pending account only. It does not issue a session, active membership, or quota assignment. After valid email verification, #106 invokes #101's V9QuotaService::ensureDefaultAssignment() through a required callback in the same transaction that consumes the token and activates the account. The quota policy, helper, schema, admin endpoint, reservation, and slot ledger remain owned by #101. If the helper/schema is absent or the callback fails, verification fails closed and the token/account activation are rolled back.

## Canonical shared V9 gate and database

- The API loads server/v9/provider-config.php and requires FRAMECRAFT_V9_BACKEND_ENABLED === true before reading environment variables, authenticating a session, or connecting to a database.
- The API uses V9Database::connect() from PR #108 and the canonical server environment names FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.
- Missing shared config/factory, missing activation constant, or a false backend flag returns BACKEND_DISABLED. PR #103 currently hard-codes the backend flag false; paid API and provider flags also remain hard OFF.
- The auth signing secret (FC_SESSION_SECRET, at least 32 random bytes), exact HTTPS app origin (FC_APP_ORIGIN), and mail sender address (FC_EMAIL_FROM) are read only by PHP from the server environment. The sender address must be a valid email with no CR/LF; the message subject and headers are static.
- The shared security shell #103 and database factory #108 are merged dependencies. The backend flag remains hard OFF, so this API continues to return disabled until separate explicit activation approval.

## Explicitly not included

No payment provider, billing, paid plans, paid entitlement grants, upgrade endpoint, admin endpoint/panel, quota policy/reservation/slot implementation, project persistence UI for verification/resend, password reset, or MFA. #106 only invokes #101's default-assignment helper; it does not copy or own quota logic. Free membership is not a paid entitlement. NO NOSE remains REVIEW_REQUIRED.

## Integration contract with sibling drafts

- The merged #101 admin quota endpoint consumes the __Host-fc_session cookie through AuthMembership::authenticate(), passes the database-derived principal to V9QuotaService::requireAdmin(), validates writes with AuthMembership::verifyCsrf(), and uses V9Database::connect().
- #101 is the sole owner of admin authorization endpoints and quota policy/assignment/reservation/slot operations. It consumes the database-derived principal and CSRF/session contract from #106. During email verification, #106 calls #101's ensureDefaultAssignment() helper through a callback inside the same token-consumption/account-activation transaction; a missing helper/schema or callback error aborts verification and rolls back activation.
- The persistence integration follow-up consumes the same server-only principal and shared V9Database factory. Character create reserves quota in the same PDO transaction as persistence; character update verifies the existing owner slot without double reservation.
- Existing databases need a separately reviewed manual schema update to add fc_v9_users.role; CREATE TABLE IF NOT EXISTS does not alter an existing table.

## Routes

- POST /api/v9/register — JSON {email, password} only; returns identical generic HTTP 202 status and body for new, active, pending and delivery-failed addresses, without session or account data. New accounts remain pending; failed delivery rolls back account creation and emits a server-only address-free diagnostic. Input validation, rate limits and unavailable backend checks remain enforced.
- POST /api/v9/resend-verification — JSON {email}; generic HTTP 202 response, 5-minute cooldown.
- POST /api/v9/verify-email — JSON {token}; consumes a valid token once, activates the account, and creates the default quota assignment in the same transaction.
- POST /api/v9/login — JSON {email, password}; issues the opaque HttpOnly session cookie and returns the CSRF token.
- GET /api/v9/me — validates the opaque session and returns the authenticated user and Free membership.
- GET /api/v9/membership — returns the same server-authoritative Free membership status.
- POST /api/v9/logout — requires exact same-origin and X-CSRF-Token, then revokes the HMAC-backed session.

The browser must never receive database credentials, FC_SESSION_SECRET, or the internal principal as an authority token. Do not put secrets or session tokens in JavaScript, HTML, localStorage, or source maps.

## Email verification migration and legacy accounts

- Fresh installs use `server/v9/schema.sql`; existing installs have a separate manual `server/v9/email-verification-migration.sql`.
- The migration extends the account-status enum with `pending_verification` and adds the token table. It leaves every existing `active` account active; legacy accounts are treated as already verified and remain able to log in.
- The token table stores only `user_id`, SHA-256 `token_hash`, `expires_at`, and `sent_at`; it contains no raw token or email address.
- The production API sender uses PHP `mail()` only when the existing backend gate is explicitly enabled and valid server-only `FC_EMAIL_FROM` is configured. It builds the verification endpoint from exact `FC_APP_ORIGIN`; CR/LF sender-header injection is rejected. No external/paid mail provider is called.


## Rate-limit storage and operations

- Login: 5 attempts per 15 minutes per HMAC(IP + normalized email) bucket; successful login clears the bucket. Pending-account login failures count.
- Registration: 5 attempts per 60 minutes per HMAC(IP + normalized email) bucket. Duplicate registration attempts count; the account remains pending and the response remains generic HTTP 202 until the next attempt is rejected with HTTP 429.
- The API takes client IP only from PHP `REMOTE_ADDR`; it does not trust `X-Forwarded-For`. If a trusted reverse proxy is introduced later, proxy allowlisting and canonical client-IP handling require a separate review.
- Storage contains only action key, HMAC bucket hash, attempts, window start and updated timestamp. No raw email or IP is stored.
- Atomic SQLite/MySQL upserts enforce the fixed window. Missing table, unsupported driver, invalid REMOTE_ADDR or storage failure returns HTTP 503 and stops authentication.
- Existing databases require `server/v9/auth-rate-limits-migration.sql` through a separately approved migration process. It is not run here.
- No scheduled cleanup is included; cleanup cadence and production-like MySQL/InnoDB concurrency evidence remain operational follow-ups.

## Release boundary

Source and focused tests only. QA injects a fake sender; no real email is sent. No live MySQL, schema migration, database provisioning, secret setup, hosting configuration, deployment, payment, or provider activation was performed. The API requires HTTPS and an exact same-origin Origin header for state-changing requests; it does not enable CORS.

Direct HTTP access to server/v9 is owned by the shared security foundation PR #103 through server/v9/.htaccess. Auth, security and database foundations are merged; the persistence integration and independent exact-HEAD reviews remain required. Keep the backend hard OFF until all gates and any separately approved manual schema work are complete. GitHub Pages is static hosting and cannot execute this PHP API.
