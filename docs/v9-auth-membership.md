# V9 — server-only authentication and free membership

Status: draft implementation, not deployed and not production-certified.

## Included in this slice

- PHP 8.1+ / PDO / MySQL-compatible server API.
- Register, login, current-session, membership-read and logout routes under /api/v9.
- Passwords are stored using PHP password_hash and checked with password_verify.
- Login uses the native PHP `PHPSESSID` session with strict mode, 64-character hexadecimal IDs, and a Secure + HttpOnly + SameSite=Strict cookie (8-hour lifetime). The session ID is never returned in JSON; only its HMAC-SHA256 hash is stored in `fc_v9_sessions`.
- Logout requires a server-derived CSRF token.
- Registration assigns only the free membership tier. Membership responses always set paid=false and entitlements=[].
- Request bodies are bounded and reject unknown fields. Database and session secrets are read only from server environment variables.

## Explicitly not included

No payment provider, billing, paid plans, paid entitlement grants, upgrade endpoint, admin panel, quota enforcement, project sync/storage, email verification, password reset, MFA, or rate limiting. The proposed Free/Creator/Professional/Studio slot numbers in the Master PRD remain illustrative and are not implemented or treated as approved policy. This slice does not make any paid capability available.

## Shared PHP session contract

After successful login, this PR rotates the native PHP session ID and stores the following server-side session values:

- `$_SESSION['user_id']`: positive PHP integer, matching the account ID.
- `$_SESSION['role']`: always `user` for accounts created by this PR; no admin role is granted.
- `$_SESSION['csrf_token']`: the CSRF token returned to the caller and sent as `X-CSRF-Token` for writes.
- `$_SESSION['auth_expires_at']`: server-side Unix expiry timestamp.

The PHP session uses the shared `PHPSESSID` cookie name. The session ID is 64 hexadecimal characters, regenerated on login, strict-mode validated, and never returned in JSON. #107 already starts the native PHP session and consumes `user_id` / `csrf_token`. #101 consumes the same `user_id`, `role`, and `csrf_token` keys, but its current endpoint requires an already-active PHP session and does not itself call `session_start()`; a trusted shared bootstrap or a separately reviewed #101 change must start the same PHP session before its auth-context check. Normal accounts remain `role=user`, so #101's admin-only operation stays denied. No admin grant is introduced here.

#106 validates the session ID against the HMAC-backed session row and checks the PHP session values on `/me`, `/membership`, and `/logout`. The current #101/#107 consumers do not validate `auth_expires_at` or the HMAC-backed session row themselves; they must enforce the shared expiry/auth middleware before production activation. This PR does not modify those other workstreams.

## Server configuration

Configure these values in the PHP-FPM/cPanel server environment only:

- FC_DB_DSN — a MySQL PDO DSN, for example mysql:host=localhost;dbname=framecraft;charset=utf8mb4
- FC_DB_USER — database user
- FC_DB_PASSWORD — database password
- FC_SESSION_SECRET — at least 32 random bytes; never commit it
- FC_APP_ORIGIN — exact HTTPS origin, with no path, such as https://studio.example.com

Apply server/v9/schema.sql manually after review. The API requires HTTPS and an exact same-origin Origin header for state-changing requests. The API does not enable CORS.

Direct HTTP access to server/v9 is owned by the shared security foundation PR #103 through server/v9/.htaccess; this auth/membership PR intentionally does not duplicate that shared file. Keep #106 unmerged and undeployed unless the #103 deny rule is present in the target branch and hosting configuration. The committed relative include assumes server/v9 is a sibling of api/v9 under the project root. If relocating server/v9 outside the public document root, update the require_once path in api/v9/index.php to that private absolute path. Only api/v9/index.php is intended as the public PHP entry point. GitHub Pages is static hosting and cannot execute this PHP API.

## Routes

- POST /api/v9/register — JSON {email, password}; creates a free account, but does not create a login session.
- POST /api/v9/login — JSON {email, password}; creates an HttpOnly session cookie and returns a CSRF token.
- GET /api/v9/me — returns the authenticated user and free membership.
- GET /api/v9/membership — returns the same server-authoritative free membership status.
- POST /api/v9/logout — requires X-CSRF-Token and revokes the session.

The browser must never receive FC_DB_PASSWORD or FC_SESSION_SECRET. Do not put database credentials, signing secrets, or session tokens in JavaScript, HTML, localStorage, or source maps.

## Release boundary

This PR is source and tests only. No hosting, deployment, database provisioning, secret configuration, payment, or external paid service is performed. The auth API still uses its existing `FC_DB_*` environment names; #101/#108 use `FC_V9_DB_*`. A same-database environment mapping/shared-factory decision remains separate and is not changed by this session-only alignment. Before production use, add and review email verification, abuse/rate controls, password recovery, operational logging without secrets, backup/restore, and a deployment-specific HTTPS/origin review.

NO NOSE remains REVIEW_REQUIRED; this backend slice does not change character visual approval.
