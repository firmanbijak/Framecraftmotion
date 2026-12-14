# V9 — server-only authentication and free membership

Status: draft implementation, not deployed and not production-certified.

## Included in this slice

- PHP 8.1+ / PDO / MySQL-compatible server API.
- Register, login, current-session, membership-read and logout routes under /api/v9.
- Passwords are stored using PHP password_hash and checked with password_verify.
- Session tokens are random, held in a Secure + HttpOnly + SameSite=Strict __Host cookie, and stored server-side only as HMAC-SHA256 hashes.
- Logout requires a server-derived CSRF token.
- Registration assigns only the free membership tier. Membership responses always set paid=false and entitlements=[].
- Request bodies are bounded and reject unknown fields. Database and session secrets are read only from server environment variables.

## Explicitly not included

No payment provider, billing, paid plans, paid entitlement grants, upgrade endpoint, admin panel, quota enforcement, project sync/storage, email verification, password reset, MFA, or rate limiting. The proposed Free/Creator/Professional/Studio slot numbers in the Master PRD remain illustrative and are not implemented or treated as approved policy. This slice does not make any paid capability available.

## Server configuration

Configure these values in the PHP-FPM/cPanel server environment only:

- FC_DB_DSN — a MySQL PDO DSN, for example mysql:host=localhost;dbname=framecraft;charset=utf8mb4
- FC_DB_USER — database user
- FC_DB_PASSWORD — database password
- FC_SESSION_SECRET — at least 32 random bytes; never commit it
- FC_APP_ORIGIN — exact HTTPS origin, with no path, such as https://studio.example.com

Apply server/v9/schema.sql manually after review. The API requires HTTPS and an exact same-origin Origin header for state-changing requests. The API does not enable CORS.

The server/v9 directory is denied by its .htaccess file as defense in depth. The committed relative include assumes server/v9 is a sibling of api/v9 under the project root. If relocating server/v9 outside the public document root, update the require_once path in api/v9/index.php to that private absolute path. If it remains under the project root, verify direct HTTP requests cannot read any server file. Only api/v9/index.php is intended as the public PHP entry point. GitHub Pages is static hosting and cannot execute this PHP API.

## Routes

- POST /api/v9/register — JSON {email, password}; creates a free account, but does not create a login session.
- POST /api/v9/login — JSON {email, password}; creates an HttpOnly session cookie and returns a CSRF token.
- GET /api/v9/me — returns the authenticated user and free membership.
- GET /api/v9/membership — returns the same server-authoritative free membership status.
- POST /api/v9/logout — requires X-CSRF-Token and revokes the session.

The browser must never receive FC_DB_PASSWORD or FC_SESSION_SECRET. Do not put database credentials, signing secrets, or session tokens in JavaScript, HTML, localStorage, or source maps.

## Release boundary

This PR is source and tests only. No hosting, deployment, database provisioning, secret configuration, payment, or external paid service is performed. Before production use, add and review email verification, abuse/rate controls, password recovery, operational logging without secrets, backup/restore, and a deployment-specific HTTPS/origin review.

NO NOSE remains REVIEW_REQUIRED; this backend slice does not change character visual approval.
