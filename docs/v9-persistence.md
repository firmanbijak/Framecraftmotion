# V9 — Project, Style & Character Persistence (integration draft)

**Status:** OPEN / DRAFT / NOT MERGED. The persistence/auth/quota wiring is a code-and-QA candidate only. Backend, paid API, and provider remain OFF; no migration, database provisioning, deployment, or activation is performed.

## Scope

A small PHP/PDO persistence layer for three record kinds:

- **Project:** version 4 project JSON, stored as an inert DRAFT.
- **Style:** writes remain BLOCKED until the approved production pattern registry exists; no guessed pattern is accepted.
- **Character:** framecraft.character schema v1 envelope, stored as an inert REVIEW_REQUIRED draft. NO NOSE remains REVIEW_REQUIRED; no approval path is added.

One owner-scoped table stores raw JSON and a server-generated record ID. The request body cannot choose or override ownership or status. Reads and updates remain scoped to the authenticated owner.

## Canonical auth and database integration

- The shared `server/v9/provider-config.php` kill switch is loaded first. Missing configuration or `FRAMECRAFT_V9_BACKEND_ENABLED !== true` returns 503 before auth, environment, or PDO work. The committed flag remains hard-coded OFF.
- Requests consume only the opaque `__Host-fc_session` cookie issued by #106. `AuthMembership::authenticate()` derives the positive integer `user_id` principal from the server-side session database; no `session_start()`, `PHPSESSID`, or `$_SESSION` fallback exists.
- POST requires HTTPS, the exact configured `FC_APP_ORIGIN`, and `AuthMembership::verifyCsrf()` for `X-CSRF-Token`. GET permits an absent Origin header or the same configured origin.
- PDO creation is delegated exclusively to #108 `V9Database::connect()`. The endpoint does not read `FC_V9_DB_*` directly or create a parallel PDO connection. Session secret and DB credentials remain server environment values only.
- Missing auth/database/quota dependencies, invalid session, invalid configuration, or disabled backend fails closed.

## Transactional quota integration

- Creating a new custom character calls #101 `V9QuotaService::reserveCustomAssetSlot()` with the authenticated principal's `user_id`, category `character`, and the server-generated record ID.
- Reservation runs after the save transaction begins and before the persistence insert, using the same PDO connection and transaction. A missing quota assignment, exhausted quota, or reservation error prevents the record from being created.
- If the record insert fails after reservation, the save transaction rolls back both the slot and record. Updates do not reserve another slot.
- Project saves do not consume custom-asset slots. Style saves remain blocked until a verified registry exists.
- The quota ledger's MySQL `SELECT ... FOR UPDATE` lock remains in place for production MySQL; the focused SQLite test exercises transaction and rollback behavior, not MySQL concurrency.

## Schema and data safety

- `backend/v9/persistence-schema.sql` adds a foreign key from `fc_v9_persistence_records.user_id` to `fc_v9_users(id)`. Apply manually only after the canonical user schema exists; no migration is run by this change.
- The server generates `rec_<32 hex>` record IDs. Client cannot submit user_id, owner_id, status, plan, or reviewStatus.
- JSON duplicate keys, prototype-sensitive names, size/depth/node/string/array/object bounds, record kind and envelope limits remain enforced.
- Character DNA v1 nested shapes, source class, descriptors, NO NOSE structural fields, rig parameters and dependencies remain validated. Character status is always `REVIEW_REQUIRED`; owner/namespace claims inside character JSON are inert metadata.
- Style writes fail closed because the production pattern registry is empty/unverified.
- Raw JSON is stored and returned as data only; project code, style code and character data are never evaluated.
- Invalid updates leave prior records intact. Cross-owner reads/updates return not found. No localStorage/IndexedDB fallback is added.

## Manual API contract (not activated)

- GET `/api/v9/persistence.php?kind=project|style|character` — list up to 100 records for the authenticated owner.
- GET `/api/v9/persistence.php?kind=...&id=rec_...` — read one owned record.
- POST `/api/v9/persistence.php?kind=project|character` — create a project or character draft with the exact `id`/`raw` request envelope.
- POST with `id="rec_..."` — update an owned project or character draft.
- POST with kind=style is rejected until an approved production pattern registry is supplied.

The API has no delete, publish, approve, membership, quota-admin, payment, marketplace, provider or admin operation. It remains inaccessible while the shared backend flag is OFF.

## Verification boundary

Focused PHP/SQLite QA covers owner scoping, project create/read/update, invalid-update atomicity, character validation, NO NOSE rejection, style fail-closed behavior, quota reservation on create, no duplicate reservation on update, quota exhaustion, missing assignment, and rollback when the persistence insert fails. Static checks pin the cookie/auth/CSRF/database-factory contract and schema FK. CI does not claim live MySQL concurrency, production schema application, active HTTP operation, deployment, or activation.
