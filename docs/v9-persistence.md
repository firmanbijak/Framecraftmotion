# V9 — Project, Style & Character Persistence

**Status:** persistence/auth/quota integration merged by PR #110 to develop at 4f6b3088e1c82110cce7d745a7775ea7150a4f33; not deployed or activated. Backend, paid API, provider and payment remain OFF.

## Scope

A small PHP/PDO persistence layer for three record kinds:

- **Project:** version 4 project JSON, stored as an inert DRAFT.
- **Style:** framecraft.style schema v1 is recognized, but writes remain BLOCKED until the approved production pattern registry exists. The current registry is empty/unverified; no guessed pattern is accepted.
- **Character:** framecraft.character schema v1 envelope, stored as an inert REVIEW_REQUIRED draft.

The persistence owner is the integer `user_id` from the server-derived principal returned by `AuthMembership::authenticate()`. The request body, character `owner`/`namespace` metadata, and client-supplied user IDs are never authority. Reads and updates are scoped to that principal.

## Shared authentication and database contract

`api/v9/persistence.php` consumes the V9 auth contract owned by #106:

- HTTPS is mandatory.
- The opaque `__Host-fc_session` cookie is authenticated through `AuthMembership::authenticate()`; that call checks token hash, expiry, account status and membership state.
- The authenticated result's database-derived `principal.user_id` is the only persistence owner.
- State-changing POST requests require exact equality with server-configured `FC_APP_ORIGIN` and an `X-CSRF-Token` accepted by `AuthMembership::verifyCsrf()`.
- There is no native PHP session, `$_SESSION` identity, parallel cookie, or client-selected owner.

The endpoint uses only `V9Database::connect()` from #108. It does not read `FC_V9_DB_DSN`, `FC_V9_DB_USER`, or `FC_V9_DB_PASSWORD` itself and does not create a second PDO configuration path. Authentication, quota and persistence share the same PDO connection for each request.

The shared backend kill switch remains `FRAMECRAFT_V9_BACKEND_ENABLED = false`. The endpoint returns 503 before database access while the gate is OFF. This PR does not enable the backend or change paid/provider/payment flags.

## Character quota and transaction behavior

A new `kind=character` record must reserve a character slot through `V9QuotaService::reserveCustomAssetSlot()`:

1. The character envelope is validated first; its validated `id` is the slot `asset_id`.
2. The user ID comes only from the AuthMembership principal.
3. `PersistenceStore::saveRecord()` opens the PDO transaction.
4. Quota reservation and the persistence INSERT use that exact PDO transaction.
5. If the quota helper rejects the reservation, returns `QUOTA_EXCEEDED`, or throws, the persistence write is not committed. If the persistence INSERT fails after a successful reservation, the transaction rolls back the slot too.

A character update does not reserve another slot. It locks and verifies the owner-scoped persistence record, requires the character asset ID to remain unchanged, and checks that the matching active quota slot belongs to the same principal through `V9QuotaService::requireCustomAssetSlot()`. Missing or cross-owner slots fail closed. Existing character rows created before quota integration may need operator-reviewed reconciliation before updates can succeed; no backfill is performed here.

Project writes do not consume character quota. Style writes remain rejected (422 INVALID_RECORD) until an approved production pattern registry exists; no style slot is reserved by this change.

## Schema and manual migration boundary

The clean-install `backend/v9/persistence-schema.sql` now declares:

- `fc_v9_persistence_records.user_id BIGINT UNSIGNED NOT NULL`
- A foreign key to `fc_v9_users(id)`
- Explicit `ON DELETE RESTRICT ON UPDATE RESTRICT` behavior, matching the quota assignment ownership policy.

For an existing installation, `CREATE TABLE IF NOT EXISTS` will not add a constraint to an already-created table. The manual-only migration is `backend/v9/migrations/20261215-persistence-user-fk.sql`. It:

1. Preflights and lists legacy rows whose `user_id` has no matching `fc_v9_users.id`. The result must be empty; stop and reconcile orphan ownership without deleting data if it is not.
2. Confirms the supporting index and checks whether the FK already exists.
3. Adds `fk_fc_v9_persistence_user` with `ON DELETE RESTRICT ON UPDATE RESTRICT` only after an operator separately approves the migration window.

The clean-install schema already has the supporting index `ix_fc_v9_user_kind_updated(user_id, kind, updated_at)`; its leading `user_id` column satisfies the FK index requirement. The migration is not run by CI, application startup, this PR, or any automated deployment. No legacy data is backfilled, deleted, or rewritten.

No migration, provisioning, schema application, DB connection, or live data change is performed by this PR.

## API contract (not activated)

- GET `/api/v9/persistence.php?kind=project|style|character` — list up to 100 records for the authenticated owner.
- GET `/api/v9/persistence.php?kind=...&id=rec_...` — read one owned record.
- POST `/api/v9/persistence.php?kind=project` with `{"id":null,"raw":"<raw JSON string>"}` — create a project draft.
- POST `/api/v9/persistence.php?kind=character` with `{"id":null,"raw":"<raw JSON string>"}` — create a character draft and reserve quota atomically.
- POST with an existing persistence record ID — update an owned record; character updates must retain the same character asset ID and prove the corresponding active quota slot is owned by the authenticated principal.
- POST with `kind=style` is rejected until an approved production pattern registry is supplied.

There is intentionally no delete, publish, approve, membership, admin, payment, marketplace, provider, checkout, webhook or entitlement endpoint in this increment.

## Data and safety rules

- The server generates `rec_<32 hex>` persistence record IDs.
- JSON object keys are checked for duplicates and prototype-sensitive names. Input size, depth, node, string, array, object-member, kind and envelope limits are checked before storage.
- Project envelope is restricted to version 4 and 1–200 structurally valid scenes; duration/code fields and compact-storage references are checked.
- Character DNA v1 nested shapes, source class, descriptors, NO NOSE structural fields, rig parameters and dependencies are checked against the existing v1 contract. Character status remains REVIEW_REQUIRED; this is not visual/rig approval.
- Style writes fail closed because no approved production pattern registry exists.
- Raw JSON is stored and returned as data only; project, style and character content is never evaluated.
- Invalid updates fail before commit; the prior record remains intact. Cross-owner reads/updates return not found.
- No localStorage/IndexedDB fallback is added.

## Verification

The PR CI runs the following checks on the exact PR head:

- PHP syntax checks for the persistence endpoint, store, quota service, and test files.
- SQLite boundary and integration tests for owner scoping, registration plus the real default-quota callback, invalid/expired opaque sessions, principal derivation, CSRF, Origin/factory wiring, character create/update, regular/creator/pro 5/15/30 limits, quota rejection before persistence, injected INSERT-failure rollback, owner spoofing, cross-owner denial, and FK orphan/delete/update restrictions.
- A disposable MySQL 8/InnoDB service integration test that applies the actual user, quota, and persistence schemas; exercises the real quota helper and persistence transaction; verifies quota denial and INSERT-failure rollback; checks the actual MySQL FK target, supporting index, ON DELETE/ON UPDATE RESTRICT rules, and orphan rejection; and rejects invalid/expired sessions.
- The existing auth-membership regression suite and exact-base `git diff --check`.

The MySQL service exists only inside the GitHub Actions test job. It is not a production database and does not enable the backend, provision customer data, or run the manual legacy migration. The tests exercise the MySQL `FOR UPDATE` path but do not constitute a simultaneous multi-client contention/stress certification, populated production-database migration rehearsal, cPanel configuration test, deployment, or live DB operation. NO NOSE remains REVIEW_REQUIRED.
