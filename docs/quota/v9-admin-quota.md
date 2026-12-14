# V9 — Admin quota assignment and quota ledger

Status: Integrated in develop (quota service PR #101 and auth/session PR #106 are merged). Backend, paid API, and provider remain OFF. No deployment, migration, or activation.

## Scope

- Admin-only assignment of a quota tier to an existing user ID.
- Independent custom-character and custom-style quota buckets:

  | Tier | Character slots | Style slots |
  |---|---:|---:|
  | Reguler | 5 | 5 |
  | Creator | 15 | 15 |
  | Pro | 30 | 30 |

- V9QuotaPolicy owns the 5/15/30 limits.
- V9QuotaService owns admin assignment, default quota assignment, and transactional reserve/archive of custom-asset slots.
- These are capacity limits only, not payment or paid-entitlement grants.

## Ownership boundaries

- PR #101 owns quota policy, quota assignment, default quota assignment, and the custom-asset slot ledger only.
- PR #106 owns registration, login, authentication/session issuance, logout, and Free membership.
- PR #103 owns the shared server-security shell and the single backend kill switch.
- PR #108 owns the shared server-side PDO factory.
- PR #107 owns project/style/character persistence. It does not own quota policy or auth issuance.
- Integration PR #109 wires persistence to the already-merged #101 quota ledger, #106 auth/session, and #108 database factory without changing those owners' contracts.
- This PR does not create users, verify passwords, issue sessions, manage membership, expose membership status, or grant paid entitlements.

## Backend gate and database contract

- The canonical backend gate is FRAMECRAFT_V9_BACKEND_ENABLED, defined by PR #103 in server/v9/provider-config.php and hard-coded false.
- This endpoint loads that guarded config and requires the constant to be defined and strictly true before auth, environment, or database access. Missing config, missing constant, or any other value returns BACKEND_DISABLED.
- Paid API and provider flags remain hard OFF. No legacy environment-variable activation switch or fallback is supported.
- PR #108 owns V9Database::connect(). This endpoint delegates PDO creation to that factory; the factory reads only server environment variables FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.
- If the #108 factory or #106 auth class is not present on the integration base, this endpoint fails closed. It does not create a second PDO configuration path.
- PR #107 currently uses the same FC_V9_DB_* names but still constructs PDO locally and uses a different auth integration path; its owner must align it separately. This PR does not change #107 or claim that #107 already consumes #108.

## Auth/session consumption — no auth ownership

- PR #106 is the sole owner of auth/session issuance. Its canonical contract uses the opaque __Host-fc_session cookie (Secure, HttpOnly, SameSite=Strict, Path=/, no Domain); only an HMAC-SHA256 token hash is stored server-side.
- This endpoint reads the existing cookie and validates it through an AuthMembership instance's authenticate() method. The returned server-only principal contains a positive integer user_id and a database-derived role. This endpoint never trusts a role or caller identity from request JSON.
- State-changing requests require HTTPS, exact same-origin matching against FC_APP_ORIGIN, and a CSRF header accepted by AuthMembership::verifyCsrf(token, header).
- This endpoint does not call auth registration, login, logout, session rotation, or cookie-setting functions. It does not use native PHP sessions or create a parallel cookie.
- The admin mutation requires the authenticated principal's exact role to be admin. Normal Free users with role=user are denied. #101 never grants or changes roles; any admin role must already be provisioned by a trusted server-side operation. No client input or Free membership is treated as admin.
- PR #106 is merged into develop. The admin quota endpoint consumes its canonical opaque-cookie, server-only principal, shared backend-gate, and shared database-factory contract. Quota code does not issue sessions or modify auth state.

## Default Free quota assignment

- #101 provides V9QuotaService::ensureDefaultAssignment(PDO, userId) as a quota-only helper. It requires the caller's transaction, inserts the regular tier only when no assignment exists, validates an existing tier, and never overwrites an admin-assigned Creator/Pro tier.
- The merged #106 registration route invokes `V9QuotaService::ensureDefaultAssignment($transaction, $userId)` through an account-created callback, using the same PDO transaction and server-generated user ID. Before opening the database, the route checks that the quota service and policy files exist and that the helper is callable; missing dependencies fail closed with `BACKEND_DISABLED`.
- `AuthMembership::register()` runs the callback after inserting the new user and before commit. If quota assignment throws, the account-creation transaction rolls back, so an account cannot be committed without its default assignment.
- The auth-membership test exercises the real `V9QuotaService` helper through this callback. The quota policy test separately verifies transaction ownership, idempotency, and preservation of existing admin-assigned tiers.
- The default helper's tier is Reguler 5 characters + 5 styles. This is a capacity limit only, not a paid entitlement.

## Admin quota endpoint

backend/v9/admin-quota.php accepts only an HTTPS, exact-same-origin POST with JSON containing exactly user_id (positive integer) and plan_key (regular, creator, or pro). It requires:

- the shared #103 backend gate to be strictly true;
- the #106 __Host-fc_session cookie to authenticate successfully;
- a database-derived server-only principal with role=admin;
- a CSRF token accepted by #106's AuthMembership verifier;
- the #108 V9Database::connect() factory.

It creates or updates the quota assignment for an existing account. A missing account is rejected; an account with no quota row can receive its first admin-assigned tier. Invalid plan, missing/invalid auth context, non-admin role, CSRF/origin failure, disabled backend, missing dependencies, or unavailable database fails closed. No browser UI or JavaScript calls this endpoint.

## Quota ledger

- fc_v9_quota_assignments stores an admin-assigned quota tier for an existing user ID; it is not a user or membership table.
- fc_v9_asset_slots tracks active/archived custom character and style slots.
- Character and style are independent buckets: Reguler 5/5, Creator 15/15, Pro 30/30.
- Reservation locks the quota-assignment row with InnoDB SELECT ... FOR UPDATE, counts active slots for the requested category, and inserts only when below that category's cap.
- Reservation refuses to run without an active caller-owned database transaction. It never begins or commits a separate transaction. #107 must call it inside the same transaction as the related asset insert and roll back the whole transaction if reservation returns `ok=false` or throws.
- Archiving releases a quota slot without deleting the asset. Downgrades do not delete existing assets; new reservations are denied at or above the new cap.
- PR #109 wires new custom-character creates through reserveCustomAssetSlot() in the same transaction as the persistence INSERT. Updates retain the original validated character ID and require an active slot owned by the same authenticated principal; they do not reserve a second slot. Style writes remain blocked until the production pattern registry is approved.

## Schema and release boundary

backend/v9/schema.sql is manual-only and creates only:

- fc_v9_quota_assignments (with a foreign key to `fc_v9_users.id` from #106);
- fc_v9_asset_slots.

`backend/v9/persistence-schema.sql` separately adds an explicit `fc_v9_persistence_records.user_id` foreign key to `fc_v9_users.id` with `ON DELETE RESTRICT`. Existing installations require the manual orphan-preflight/ALTER script in `backend/v9/migrations/20261214-persistence-user-fk.sql`; it is not executed by this PR or CI.

Apply the #106 user/session schema first, then this quota schema. No migration is executed. No user, credential, session, membership, payment, checkout, webhook, billing, marketplace, or payout table is created by this PR. No database provisioning, live MySQL concurrency acceptance, deployment, payment, provider call, or paid API is claimed.

NO NOSE remains REVIEW_REQUIRED. PR #101 is merged into develop; PR #109 supplies the persistence integration candidate. Backend, paid API, and provider remain OFF. No deployment, migration, provisioning, or activation is authorized. PRs #85–#88 remain parked and untouched.
