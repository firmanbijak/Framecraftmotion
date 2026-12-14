# V9 — Server-only authentication session, membership and quota foundation

Status: scoped draft foundation only; not deployed, activated, or released.

## Current plan limits for this task

| Plan | Character slots | Style slots |
|---|---:|---:|
| Reguler | 5 | 5 |
| Creator | 15 | 15 |
| Pro | 30 | 30 |

Character and style quotas are independent buckets. They do not count AI calls, retries, official assets, or marketplace entitlements. The Reguler row is the non-paid baseline membership; no payment or paid entitlement is implemented.

## Authenticated membership status

`backend/v9/membership-status.php` provides a read-only HTTPS GET status endpoint. It:

- requires the server process activation flag `FC_V9_BACKEND_ENABLED=1`; missing or any other value returns `BACKEND_DISABLED` before session or database access;
- consumes only a positive integer `user_id` from an existing trusted server-side PHP session via `V9QuotaService::requireAuthenticatedUser`;
- never accepts an identity from query parameters, request bodies, or headers;
- reads the existing membership and separate character/style usage snapshot from MySQL;
- returns `status=active`, plan, limits, usage, remaining slots and `can_create` only when a membership row exists;
- returns `AUTH_REQUIRED` for a missing/invalid session and `MEMBERSHIP_NOT_FOUND` when the authenticated user has no membership row;
- uses secure, HTTP-only, SameSite=Strict session cookies, `Cache-Control: no-store`, and no CORS.

This endpoint is read-only. It does not create accounts or membership rows, change plans, reserve slots, or mutate assets.

## Authentication boundary

The endpoint consumes an existing server-authenticated PHP session; it does not issue sessions or authenticate passwords. A trusted upstream login service must establish `$_SESSION['user_id']` after authentication and regenerate the session ID at login. No login/registration/session issuer currently exists in this repository, so authentication integration remains NOT TESTED and the endpoint stays unusable while the backend activation flag is unset.

No client-provided user ID is accepted. A missing or invalid session fails closed.

## Quota enforcement

- `V9QuotaPolicy` owns the plan-to-limit mapping and fail-closed decisions.
- `V9QuotaService` reads membership and active custom-slot counts from MySQL.
- Each reservation locks the user's membership row with `SELECT ... FOR UPDATE`, counts active slots in the requested category, and inserts the slot only when below the plan limit. This serializes concurrent reservations for one account.
- Call `reserveCustomAssetSlot` inside the same database transaction as the corresponding asset-row creation. This PR does not implement Character/Style asset CRUD endpoints.
- Archiving changes the slot ledger status; it does not delete the asset or project references. Archived slots are excluded from active usage.
- Plan downgrade does not delete or mutate existing slots. If active usage exceeds the new limit, remaining capacity is zero and new reservations are denied until enough assets are archived.
- Missing membership, unknown plan, invalid category, invalid asset ID, and unavailable database fail closed.

## Admin mutation boundary

`backend/v9/admin-quota.php` accepts only an HTTPS POST with JSON containing exactly `user_id` (integer) and `plan_key` (`regular`, `creator`, or `pro`). It is disabled by default and requires:

- server process activation flag `FC_V9_BACKEND_ENABLED=1`;
- a server-authenticated PHP session with integer `user_id` and `role === admin`;
- a non-empty session CSRF token matched with `X-CSRF-Token`;
- server-only environment variables `FC_V9_DB_DSN`, `FC_V9_DB_USER`, and `FC_V9_DB_PASSWORD`.

The endpoint updates an existing membership row only. It does not create accounts or memberships. No CORS access is enabled.

## Database

Apply `backend/v9/schema.sql` manually only after the account/authentication service and database are reviewed. It creates only:

- `fc_v9_memberships` — user ID and current plan;
- `fc_v9_asset_slots` — per-user custom character/style slot ledger.

No user credential table, API key, payment, checkout, webhook, billing, marketplace, or payout table is added. DB credentials are read only by PHP from server environment variables and must never be copied into browser code.

## Explicitly not enabled

- No login, registration, password verification, session issuance, account provisioning, password reset, or admin dashboard.
- No browser UI or JavaScript calls these endpoints.
- No payment provider, checkout, webhook, billing, paid API, provider request, or paid service.
- No cloud project sync, asset upload, marketplace, deployment, or live database migration.
- `FC_V9_BACKEND_ENABLED` remains unset, so both endpoints stay OFF by default. Do not set the flag or deploy this candidate without separate Founder approval.
- NO NOSE remains `REVIEW_REQUIRED`.

## Verification boundary

The CLI suite checks plan limits, separate category accounting, over-limit behavior, invalid-plan rejection, trusted-session identity and admin gates, default-OFF activation, read-only membership endpoint boundaries, transaction/row-lock markers, HTTPS/CSRF/environment guards, and the InnoDB schema contract. PHP syntax and policy tests are suitable for CI. No MySQL service is configured in this candidate, so live transaction/concurrency, trusted login/session integration, hosting configuration, and deployment remain NOT TESTED.
