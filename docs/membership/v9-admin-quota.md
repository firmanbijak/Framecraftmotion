# V9 — Admin and quota backend foundation

Status: scoped draft foundation only; not deployed, activated, or released.

## Current plan limits for this task

The current Founder-directed task values supersede the earlier illustrative V9 package table for this scoped candidate:

| Plan | Character slots | Style slots |
|---|---:|---:|
| Reguler | 5 | 5 |
| Creator | 15 | 15 |
| Pro | 30 | 30 |

Character and style quotas are separate buckets. A custom character consumes one character slot; a custom style consumes one style slot. The limit is not a combined total and is not a count of AI calls or retries.

## Enforcement

- V9QuotaPolicy owns the plan-to-limit mapping and fail-closed decisions.
- V9QuotaService reads membership and active custom-slot counts from MySQL.
- Each reservation locks the user's membership row with SELECT ... FOR UPDATE, counts active slots in the requested category, and inserts the slot only when below the plan limit. This serializes concurrent reservations for one account.
- Call reserveCustomAssetSlot inside the same database transaction as the corresponding asset-row creation. This PR does not implement the Character/Style asset CRUD endpoints.
- Archiving changes the slot ledger status; it does not delete the asset or project references. Archived slots are excluded from active usage.
- Plan downgrade does not delete or mutate existing slots. If active usage exceeds the new limit, remaining capacity is zero and new reservations are denied until enough assets are archived.
- Missing membership, unknown plan, invalid category, invalid asset ID, and unavailable database fail closed.

## Admin mutation boundary

backend/v9/admin-quota.php accepts only an HTTPS POST with JSON containing exactly user_id (integer) and plan_key (regular, creator, or pro). It is disabled by default: the server process must explicitly set `FC_V9_BACKEND_ENABLED=1`; a missing or different value returns `BACKEND_DISABLED` before session or database access. It also requires:

- a server-authenticated PHP session with integer user_id and role === admin;
- a non-empty session CSRF token matched with X-CSRF-Token;
- server-only environment variables FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.

The endpoint does not create accounts or memberships. It updates an existing membership row only. No CORS access is enabled. Authentication/session issuance is not implemented here; until a trusted login service supplies the required session fields, the endpoint denies requests.

## Database

Apply backend/v9/schema.sql manually only after the account/authentication service and database are reviewed. It creates only:

- fc_v9_memberships — user ID and current plan;
- fc_v9_asset_slots — per-user custom character/style slot ledger.

No user credential table, API key, payment, checkout, webhook, billing, marketplace, or payout table is added. DB credentials are read only by PHP on the server and must never be copied into browser code.

## Explicitly not enabled

- No browser UI or JavaScript calls this backend.
- No login, registration, session issuance, account provisioning, password reset, or admin dashboard.
- No payment provider, checkout, webhook, billing, paid API, or transaction.
- No cloud project sync, asset upload, marketplace, deployment, or live database migration.
- `FC_V9_BACKEND_ENABLED` remains unset, so the endpoint stays OFF by default. Do not set the flag or deploy this candidate without separate Founder approval. This is a server-side code candidate, not a production-ready V9 launch.

## Verification boundary

The included CLI suite checks plan limits, separate category accounting, over-limit behavior, invalid-plan rejection, admin-session gating, transaction/row-lock markers, HTTPS/CSRF/environment guards, and the InnoDB schema contract. PHP syntax and policy tests are suitable for CI. No MySQL service is configured in this candidate, so live transaction/concurrency behavior, authentication integration, cPanel configuration, and deployment remain NOT TESTED.
