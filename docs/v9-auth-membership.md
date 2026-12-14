# V9 — server-only authentication and free membership

Status: draft implementation, not deployed and not production-certified.

## Included in this slice

- PHP 8.1+ server API for register, login, current-session, membership-read and logout under /api/v9.
- Passwords use PHP password_hash() / password_verify().
- #106 is the sole issuer and verifier of the opaque __Host-fc_session cookie (Secure, HttpOnly, SameSite=Strict, Path=/, no Domain). Only its HMAC-SHA256 token hash is stored in fc_v9_sessions; the raw token is never returned in JSON.
- AuthMembership::authenticate($token) returns an internal server-only principal { user_id: positive integer, role: "user" | "admin" }, derived from the database. The principal is not included in browser responses.
- AuthMembership::verifyCsrf($token, $providedToken) validates the session-bound CSRF token for sibling server endpoints.
- User role is stored in fc_v9_users.role, defaults to user, and is never accepted from registration/request JSON. An admin role may only be provisioned by trusted server-side administration.
- Registration creates Free membership only (paid=false, entitlements=[]) and calls V9QuotaService::ensureDefaultAssignment($pdo, $userId) inside the same PDO transaction as user creation. If the quota service/method is unavailable or the assignment fails, the account insert rolls back and registration fails closed.

## Canonical shared V9 gate and database

- The API loads server/v9/provider-config.php and requires FRAMECRAFT_V9_BACKEND_ENABLED === true before reading environment variables, authenticating a session, or connecting to a database.
- The API uses V9Database::connect() from PR #108 and the canonical server environment names FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.
- Missing shared config/factory, missing activation constant, or a false backend flag returns BACKEND_DISABLED. PR #103 currently hard-codes the backend flag false; paid API and provider flags also remain hard OFF.
- The auth signing secret (FC_SESSION_SECRET, at least 32 random bytes) and exact HTTPS app origin (FC_APP_ORIGIN) are read only by PHP from the server environment.
- The shared security shell #103 and database factory #108 are separate unmerged dependencies. Until they are available on the integration base and the backend is explicitly approved, this API remains disabled.

## Explicitly not included

No payment provider, billing, paid plans, paid entitlement grants, upgrade endpoint, admin panel, quota policy/slot implementation, project persistence, email verification, password reset, MFA, or rate limiting. Free membership is not a paid entitlement. NO NOSE remains REVIEW_REQUIRED.

## Integration contract with sibling drafts

- #101 at observed live HEAD 202c2d79191c7b17fa4c95cd8dde57b8ff70cfe9 now consumes the __Host-fc_session cookie through AuthMembership::authenticate(), passes the database-derived principal to V9QuotaService::requireAdmin(), validates writes with AuthMembership::verifyCsrf(), and uses V9Database::connect(). Its source-level auth/session consumer is aligned; the branch remains separate and unmerged, so combined integration on develop is not yet verified.
- #101 at the observed HEAD provides V9QuotaService::ensureDefaultAssignment(PDO $pdo, int $userId). The method requires the caller's transaction, validates and preserves an existing assignment, and inserts regular only when no assignment exists. #106 invokes it in the account-creation transaction and fails closed if the file/method is unavailable, throws, or returns false. Since #101 is a separate unmerged branch, its service file is not yet present on the #106 branch/integration base.
- #107 must consume the same server-only principal and shared V9Database factory; its current PHP-session/local-PDO contract is not yet aligned. This PR does not modify #107.
- Existing databases need a separately reviewed manual schema update to add fc_v9_users.role; CREATE TABLE IF NOT EXISTS does not alter an existing table.

## Routes

- POST /api/v9/register — JSON {email, password} only; no client-supplied role or plan.
- POST /api/v9/login — JSON {email, password}; issues the opaque HttpOnly session cookie and returns the CSRF token.
- GET /api/v9/me — validates the opaque session and returns the authenticated user and Free membership.
- GET /api/v9/membership — returns the same server-authoritative Free membership status.
- POST /api/v9/logout — requires exact same-origin and X-CSRF-Token, then revokes the HMAC-backed session.

The browser must never receive database credentials, FC_SESSION_SECRET, or the internal principal as an authority token. Do not put secrets or session tokens in JavaScript, HTML, localStorage, or source maps.

## Release boundary

Source and focused tests only. No live MySQL, schema migration, database provisioning, secret setup, hosting configuration, deployment, payment, or provider activation was performed. The API requires HTTPS and an exact same-origin Origin header for state-changing requests; it does not enable CORS.

Direct HTTP access to server/v9 is owned by the shared security foundation PR #103 through server/v9/.htaccess. Keep #106 unmerged and undeployed until #103/#108 dependencies and the #101/#107 consumers are aligned and reviewed. GitHub Pages is static hosting and cannot execute this PHP API.
