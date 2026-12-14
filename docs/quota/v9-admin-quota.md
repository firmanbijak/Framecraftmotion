# V9 — Admin quota assignment and quota ledger

Status: scoped draft only; backend OFF; not deployed, activated, or released.

## Scope

- Admin-only assignment of a quota tier to an existing user ID.
- Independent custom-character and custom-style quota buckets:

  | Tier | Character slots | Style slots |
  |---|---:|---:|
  | Reguler | 5 | 5 |
  | Creator | 15 | 15 |
  | Pro | 30 | 30 |

- Quota policy, admin assignment, and transactional slot reserve/archive only.
- These tier limits are quota policy, not payment or paid-entitlement grants. Paid features remain OFF.

## Explicit boundary — auth and membership are elsewhere

- This PR does not create users, register/login accounts, verify passwords, issue sessions, manage account membership, or expose a membership-status endpoint.
- PR #106 owns authentication/session issuance and the free-account membership slice.
- The admin endpoint only consumes an already-active, trusted server-side PHP session supplied by an upstream auth layer. It checks a positive integer `user_id`, `role=admin`, and a session-bound CSRF token.
- This PR does not start or configure PHP sessions, set auth cookies, issue or rotate session tokens, authenticate users, or implement membership. If no trusted PHP session is active, the endpoint fails closed with `AUTH_CONTEXT_REQUIRED`.
- PR #106 currently uses opaque `__Host-fc_session` tokens and has no reviewed adapter into PHP `$_SESSION`; integration remains NOT TESTED. Keep this endpoint disabled until an adapter is separately reviewed.
- No user ID supplied by the quota request is treated as the caller's identity. It is only the target account for an admin assignment.

## Admin quota endpoint

`backend/v9/admin-quota.php` accepts only an HTTPS POST with JSON containing exactly `user_id` (positive integer) and `plan_key` (`regular`, `creator`, or `pro`). It requires:

- shared server bootstrap `server/v9/provider-config.php` must be present and must define `FRAMECRAFT_V9_BACKEND_ENABLED === true`; a missing config or false/undefined flag denies the request before session or database access;
- a pre-existing trusted server-side admin session (`user_id`, `role=admin`);
- a non-empty session CSRF token matching `X-CSRF-Token`;
- server-only `FC_V9_DB_DSN`, `FC_V9_DB_USER`, and `FC_V9_DB_PASSWORD`.

The endpoint updates an existing quota assignment only. A missing assignment, invalid plan, missing admin context, missing CSRF token, disabled backend, or unavailable database fails closed. No browser UI or JavaScript calls this endpoint.

## Quota ledger

- `V9QuotaPolicy` owns the 5/15/30 mapping and denies unknown plans, categories, or invalid usage.
- `fc_v9_quota_assignments` stores the admin-assigned quota tier for an existing user ID; it is not an account or membership table.
- `fc_v9_asset_slots` tracks active/archived custom character and style slots.
- Reservation locks the quota-assignment row with InnoDB `SELECT ... FOR UPDATE`, counts active slots for the requested category, and inserts only when below that category's cap.
- Reservation must run in the same database transaction as the related asset insert; callers must not commit the asset when reservation returns `ok=false`.
- Archiving releases a quota slot without deleting the asset. Downgrades do not delete existing assets; new reservations are denied at or above the new cap.
- This PR does not implement Character/Style asset CRUD or quota-assignment provisioning.

## Database and activation

Apply `backend/v9/schema.sql` manually only after the account-ID and admin-session contracts are reviewed. It creates only:

- `fc_v9_quota_assignments` — existing user ID and admin-assigned quota tier;
- `fc_v9_asset_slots` — custom character/style slot ledger.

It does not create users, credentials, sessions, membership status, payment, checkout, webhook, billing, marketplace, or payout tables. DB credentials are read only by PHP from server environment variables and must never be copied into browser code.

`FRAMECRAFT_V9_BACKEND_ENABLED` remains `false` in the shared server config owned by PR #103. If that config is missing or the constant is not exactly `true`, the endpoint returns `BACKEND_DISABLED` before session or database access. No deployment, migration, payment, provider call, or paid API is performed.

## Verification boundary

The CLI suite covers tier mapping, separate category accounting, over-limit and invalid-input denial, admin-session/CSRF boundary checks, backend default-OFF, transactional row locking, and the quota schema. CI runs PHP syntax and the focused suite on the exact PR head. No live MySQL concurrency, account-ID provisioning, #106 session adapter, hosting configuration, or deployment acceptance is claimed.

NO NOSE remains `REVIEW_REQUIRED`. Keep this PR OPEN/DRAFT/NOT MERGED; merge remains Firman's decision.
