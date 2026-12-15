# V9 — server-only authentication and free membership

Status: auth/session foundation merged; backend remains OFF, and integration consumers remain subject to separate review.

## Included in this slice

- PHP 8.1+ server API for register, login, current-session, membership-read and logout under /api/v9.
- Passwords use PHP password_hash() / password_verify().
- Login permits up to 5 attempts per IP + normalized email in a 15-minute window; the next attempt returns generic HTTP 429 with Retry-After. Failed login attempts are counted, and successful login clears that bucket.
- Registration permits up to 5 attempts per IP + normalized email in a 60-minute window; the next attempt returns generic HTTP 429 with Retry-After.
- Rate-limit bucket keys are HMAC-SHA256 values derived server-side from the action, canonicalized REMOTE_ADDR and normalized email using the existing server-only FC_SESSION_SECRET. Raw IP/email values are not stored. X-Forwarded-For is intentionally ignored.
- Rate-limit writes use atomic SQLite/MySQL upserts and fail closed with HTTP 503 if storage is unavailable. The required fc_v9_auth_rate_limits schema is included in schema.sql and a separate idempotent migration; migrations are manual and were not run.
- #106 is the sole issuer and verifier of the opaque __Host-fc_session cookie (Secure, HttpOnly, SameSite=Strict, Path=/, no Domain). Only its HMAC-SHA256 token hash is stored in fc_v9_sessions; the raw token is never returned in JSON.
- AuthMembership::authenticate($token) returns an internal server-only principal { user_id: positive integer, role: "user" | "admin" }, derived from the database. The principal is not included in browser responses.
- AuthMembership::verifyCsrf($token, $providedToken) validates the session-bound CSRF token for sibling server endpoints.
- User role is stored in fc_v9_users.role, defaults to user, and is never accepted from registration/request JSON. An admin role may only be provisioned by trusted server-side administration.
- Registration creates Free membership only (paid=false, entitlements=[]). During account creation, #106 invokes #101's V9QuotaService::ensureDefaultAssignment() through a required callback inside the same PDO transaction. The quota policy, helper, schema, admin endpoint, reservation, and slot ledger remain owned by #101. If the helper/schema is absent or the callback fails, registration fails closed and the new account is rolled back.

## Canonical shared V9 gate and database

- The API loads server/v9/provider-config.php and requires FRAMECRAFT_V9_BACKEND_ENABLED === true before reading environment variables, authenticating a session, or connecting to a database.
- The API uses V9Database::connect() from PR #108 and the canonical server environment names FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.
- Missing shared config/factory, missing activation constant, or a false backend flag returns BACKEND_DISABLED. PR #103 currently hard-codes the backend flag false; paid API and provider flags also remain hard OFF.
- The auth signing secret (FC_SESSION_SECRET, at least 32 random bytes) and exact HTTPS app origin (FC_APP_ORIGIN) are read only by PHP from the server environment.
- The shared security shell #103 and database factory #108 are merged dependencies. The backend flag remains hard OFF, so this API continues to return disabled until separate explicit activation approval.

## Explicitly not included

No payment provider, billing, paid plans, paid entitlement grants, upgrade endpoint, admin endpoint/panel, quota policy/reservation/slot implementation, project persistence, email verification, password reset, or MFA. #106 only invokes #101's default-assignment helper; it does not copy or own quota logic. Free membership is not a paid entitlement. NO NOSE remains REVIEW_REQUIRED.

## Integration contract with sibling drafts

- The merged #101 admin quota endpoint consumes the __Host-fc_session cookie through AuthMembership::authenticate(), passes the database-derived principal to V9QuotaService::requireAdmin(), validates writes with AuthMembership::verifyCsrf(), and uses V9Database::connect().
- #101 is the sole owner of admin authorization endpoints and quota policy/assignment/reservation/slot operations. It consumes the database-derived principal and CSRF/session contract from #106. During registration, #106 calls #101's ensureDefaultAssignment() helper through a callback inside the same account-creation transaction; a missing helper/schema or callback error aborts registration and rolls back the account.
- The persistence integration follow-up consumes the same server-only principal and shared V9Database factory. Character create reserves quota in the same PDO transaction as persistence; character update verifies the existing owner slot without double reservation.
- Existing databases need a separately reviewed manual schema update to add fc_v9_users.role; CREATE TABLE IF NOT EXISTS does not alter an existing table.

## Routes

- POST /api/v9/register — JSON {email, password} only; no client-supplied role or plan. Valid new and existing addresses receive the same generic HTTP 202 body, without user/membership details or a session. Login is a separate request; invalid inputs and rate limits remain enforced.
- POST /api/v9/login — JSON {email, password}; issues the opaque HttpOnly session cookie and returns the CSRF token.
- GET /api/v9/me — validates the opaque session and returns the authenticated user and Free membership.
- GET /api/v9/membership — returns the same server-authoritative Free membership status.
- POST /api/v9/logout — requires exact same-origin and X-CSRF-Token, then revokes the HMAC-backed session.

The browser must never receive database credentials, FC_SESSION_SECRET, or the internal principal as an authority token. Do not put secrets or session tokens in JavaScript, HTML, localStorage, or source maps.

## Release boundary

Source and focused tests only. No live MySQL, schema migration, database provisioning, secret setup, hosting configuration, deployment, payment, or provider activation was performed. The API requires HTTPS and an exact same-origin Origin header for state-changing requests; it does not enable CORS.

Direct HTTP access to server/v9 is owned by the shared security foundation PR #103 through server/v9/.htaccess. Auth, security and database foundations are merged; the persistence integration and independent exact-HEAD reviews remain required. Keep the backend hard OFF until all gates and any separately approved manual schema work are complete. GitHub Pages is static hosting and cannot execute this PHP API.


## Rate-limit storage and operations

- Apply server/v9/auth-rate-limits-migration.sql manually only after a separate approved deployment/migration decision. No hosting/database migration is performed by this PR.
- fc_v9_auth_rate_limits stores only action_key, an HMAC bucket hash, attempt count, window start, and last update time. The updated_at index supports later cleanup.
- A scheduled cleanup policy is not included. An operator may later remove rows whose updated_at is older than 24 hours after an approved operational process exists.
- REMOTE_ADDR is used as received by PHP. Forwarded headers are not trusted. If a trusted reverse-proxy deployment is introduced, proxy allowlisting and canonical client-IP handling require a separate review.
- The 5-attempt policy is a proposed default pending Firman's approval. CAPTCHA/escalation, adaptive controls, and a production concurrency/load test remain follow-up items.
