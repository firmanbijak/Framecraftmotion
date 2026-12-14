# V9 — Admin quota assignment and quota ledger

Status: OPEN / DRAFT / NOT MERGED. Backend, paid API, and provider remain OFF. No deployment, migration, or activation.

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
- The admin mutation requires the authenticated principal's exact role to be admin. Normal Free users with role=user are denied. Admin role provisioning remains exclusively trusted server-side work in #106; no client input or Free membership is treated as admin.
- #106 current live HEAD at this checkpoint is 4ceff08bd2e3be0a10fb3788f7b66d6da343e38a. Its latest live exact HEAD is b0e63a8a638f70d3fa9b6a5b94438b167de56991. Exact-head auth and V7-2 checks are 2/2 SUCCESS (runs 49308399540 and 49308399617). It uses the same #103 backend gate and #108 database factory; no PHPSESSID/native PHP session adapter is expected. The latest auth change also fails registration and rolls back if the quota-assignment callback explicitly returns false.

## Default Free quota assignment

- #106 registration calls V9QuotaService::ensureDefaultAssignment(PDO, userId) inside the same PDO transaction as account creation.
- This PR provides that method. It requires the caller's transaction, inserts the regular tier only when no assignment exists, validates an existing tier, and never overwrites an admin-assigned Creator/Pro tier.
- If this method or its table is unavailable, #106 registration fails closed and rolls back user creation. This is intentional until the quota schema is present.
- Default Free quota is Reguler 5 characters + 5 styles. This is a quota capacity only, not a paid entitlement.

## Admin quota endpoint

backend/v9/admin-quota.php accepts only an HTTPS, exact-same-origin POST with JSON containing exactly user_id (positive integer) and plan_key (regular, creator, or pro). It requires:

- the shared #103 backend gate to be strictly true;
- the #106 __Host-fc_session cookie to authenticate successfully;
- a database-derived server-only principal with role=admin;
- a CSRF token accepted by #106's AuthMembership verifier;
- the #108 V9Database::connect() factory.

It updates an existing quota assignment only. Missing assignment, invalid plan, missing/invalid auth context, non-admin role, CSRF/origin failure, disabled backend, missing dependencies, or unavailable database fails closed. No browser UI or JavaScript calls this endpoint.

## Quota ledger

- fc_v9_quota_assignments stores an admin-assigned quota tier for an existing user ID; it is not a user or membership table.
- fc_v9_asset_slots tracks active/archived custom character and style slots.
- Character and style are independent buckets: Reguler 5/5, Creator 15/15, Pro 30/30.
- Reservation locks the quota-assignment row with InnoDB SELECT ... FOR UPDATE, counts active slots for the requested category, and inserts only when below that category's cap.
- Reservation must run in the same database transaction as the related asset insert. If reservation or the asset write fails, the caller must roll back both.
- Archiving releases a quota slot without deleting the asset. Downgrades do not delete existing assets; new reservations are denied at or above the new cap.
- #107 still needs its owner to call reserveCustomAssetSlot() in the same transaction as a new custom character/style insert. This PR does not edit #107 or claim end-to-end persistence quota enforcement.

## Schema and release boundary

backend/v9/schema.sql is manual-only and creates only:

- fc_v9_quota_assignments;
- fc_v9_asset_slots.

No migration is executed. No user, credential, session, membership, payment, checkout, webhook, billing, marketplace, or payout table is created by this PR. No database provisioning, live MySQL concurrency acceptance, deployment, payment, provider call, or paid API is claimed.

NO NOSE remains REVIEW_REQUIRED. Keep this PR OPEN / DRAFT / NOT MERGED; merge remains Firman's decision. PRs #85/#86/#87 remain parked and untouched.
