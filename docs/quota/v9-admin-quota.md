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
- V9QuotaService owns admin assignment and transactional reserve/archive of custom-asset slots.
- These are capacity limits only, not payment or paid-entitlement grants.

## Ownership boundaries

- PR #101 owns quota policy, quota assignment, and the custom-asset slot ledger only.
- PR #106 owns registration, login, authentication/session issuance, logout, and free membership.
- PR #103 owns the shared server-security shell and the single backend kill switch.
- PR #108 owns the shared server-side PDO factory.
- PR #107 owns project/style/character persistence. It does not own quota policy or auth issuance.
- This PR does not create users, verify passwords, issue/rotate/destroy sessions, manage membership, expose membership status, or grant paid entitlements.

## Backend gate and database contract

- The canonical backend gate is FRAMECRAFT_V9_BACKEND_ENABLED, defined by PR #103 in server/v9/provider-config.php and hard-coded false.
- This endpoint loads that guarded config and requires the constant to be defined and strictly true before session, environment, or database access. Missing config, missing constant, or any other value returns BACKEND_DISABLED.
- Paid API and provider flags remain hard OFF. No legacy environment-variable activation switch or fallback is supported.
- PR #108 owns V9Database::connect(). This endpoint delegates PDO creation to that factory; the factory reads only server environment variables FC_V9_DB_DSN, FC_V9_DB_USER, and FC_V9_DB_PASSWORD.
- If the #108 factory or #106 auth class is not present on the integration base, this endpoint fails closed. It does not create a second PDO configuration path.
- PR #107 currently uses the same FC_V9_DB_* names but still constructs PDO locally; this PR does not change #107 or claim that #107 already consumes #108.

## Auth/session consumption — no auth ownership

- PR #106 is the sole owner of auth/session issuance. Its current source uses native PHPSESSID with Secure, HttpOnly, SameSite=Strict cookie settings and server-side session fields user_id, role, csrf_token, and auth_expires_at.
- This endpoint only reads the existing PHPSESSID session. It validates the session ID with AuthMembership::authenticate() and validates the request CSRF token with AuthMembership::verifyCsrf(). It also requires HTTPS and an exact match with the configured FC_APP_ORIGIN.
- This endpoint does not call auth registration, login, logout, session rotation, or cookie-setting functions. No client-supplied role or caller identity is accepted.
- The admin mutation requires a positive integer session user_id and the exact server-side session role admin. The target user_id in the JSON body is only the account being assigned; it is not the caller's identity.
- Current integration blocker: the live #106 branch at this checkpoint is 60e7732378077869da54f26a77583142e4516dc0 (the c15e7f4 session-test fix is an earlier commit). The current #106 source sets new sessions to role=user; it has no trusted admin-role field/provisioning contract. Therefore normal Free sessions are denied with ADMIN_REQUIRED; this PR does not infer admin from Free membership or client input.
- Current database integration blocker: #106 still reads legacy FC_DB_DSN, FC_DB_USER, and FC_DB_PASSWORD and constructs PDO directly; it has not adopted #108's V9Database::connect() / FC_V9_DB_* contract. The shared auth session store and this quota endpoint must not be assumed to use the same database until Robert aligns #106.
- #106's latest auth workflow at the observed live HEAD failed because its test calls AuthMembership::login() with two arguments while the method requires three. This is owned by Robert; #101 does not edit #106. Keep the backend disabled until #106's owner fixes the exact-head failure and the shared DB/admin-role contract is reviewed.

## Admin quota endpoint

backend/v9/admin-quota.php accepts only an HTTPS, exact-same-origin POST with JSON containing exactly user_id (positive integer) and plan_key (regular, creator, or pro). It requires:

- the shared #103 backend gate to be strictly true;
- the #106 PHPSESSID session to be present and valid through AuthMembership::authenticate();
- a trusted session role of admin;
- a session-bound CSRF token accepted by AuthMembership::verifyCsrf();
- the #108 V9Database::connect() factory.

It updates an existing quota assignment only. Missing assignment, invalid plan, missing/invalid auth context, non-admin role, CSRF/origin failure, disabled backend, missing dependencies, or unavailable database fails closed. No browser UI or JavaScript calls this endpoint.

## Quota ledger

- fc_v9_quota_assignments stores an admin-assigned quota tier for an existing user ID; it is not a user or membership table.
- fc_v9_asset_slots tracks active/archived custom character and style slots.
- Character and style are independent buckets: Reguler 5/5, Creator 15/15, Pro 30/30.
- Reservation locks the quota-assignment row with InnoDB SELECT ... FOR UPDATE, counts active slots for the requested category, and inserts only when below that category's cap.
- Reservation must run in the same database transaction as the related asset insert. If reservation or the asset write fails, the caller must roll back both.
- Archiving releases a quota slot without deleting the asset. Downgrades do not delete existing assets; new reservations are denied at or above the new cap.
- This PR does not implement asset CRUD, account creation, membership, or default quota assignment during registration. New-account default assignment and atomic consumption by #107 remain explicit integration work; missing quota assignment is denied with QUOTA_ASSIGNMENT_NOT_FOUND.

## Schema and release boundary

backend/v9/schema.sql is manual-only and creates only:

- fc_v9_quota_assignments;
- fc_v9_asset_slots.

No migration is executed. No user, credential, session, membership, payment, checkout, webhook, billing, marketplace, or payout table is created by this PR. No database provisioning, live MySQL concurrency acceptance, deployment, payment, provider call, or paid API is claimed.

NO NOSE remains REVIEW_REQUIRED. Keep this PR OPEN / DRAFT / NOT MERGED; merge remains Firman's decision. PRs #85/#86/#87 remain parked and untouched.
