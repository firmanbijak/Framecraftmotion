# V9 — Project, Style & Character Persistence

**Status:** integration candidate in draft PR #109. Not merged, not deployed, and no live database operation or migration has been performed.

## Scope

A small PHP/PDO persistence layer for three record kinds:

- **Project:** version 4 project JSON, stored as an inert DRAFT.
- **Style:** framecraft.style schema v1 is recognized, but writes remain BLOCKED until the approved production pattern registry exists. No guessed pattern is accepted.
- **Character:** framecraft.character schema v1 envelope, stored as an inert REVIEW_REQUIRED draft. NO NOSE remains REVIEW_REQUIRED.

The authenticated principal's positive integer user_id is the owner. Request JSON, owner metadata, and character namespace claims never select authority. Reads and updates are owner-scoped.

## Shared auth and database contract

The API first checks the shared hard-OFF gate in server/v9/provider-config.php. Missing config or FRAMECRAFT_V9_BACKEND_ENABLED !== true returns 503 before loading auth, reading secrets, or opening PDO.

If separately approved in a future change, the endpoint:

- Reads only the opaque __Host-fc_session cookie issued by the V9 auth API.
- Calls AuthMembership::authenticate(), which validates the server-side token hash, expiry, account status, and Free membership, then derives the principal from database state.
- Uses AuthMembership::verifyCsrf() for POST requests.
- Requires HTTPS and exact same-origin matching against FC_APP_ORIGIN for writes; GET requests with an Origin header must match too.
- Opens PDO only through V9Database::connect(). It never reads FC_V9_DB_* credentials or constructs PDO itself.

The endpoint does not create sessions, call login/register/logout, or use session_start(), PHPSESSID, or $_SESSION. It does not return the opaque token or any server secret.

## Atomic character quota integration

- A new kind=character record must reserve a slot through V9QuotaService::reserveCustomAssetSlot().
- The asset ID is taken only from the validated character envelope's id. The user ID is taken only from the authenticated principal.
- Reservation and persistence INSERT run inside the same PersistenceStore transaction. QUOTA_EXCEEDED or any reservation/INSERT failure rolls back the complete transaction.
- Updates never reserve another slot. The character ID is immutable after the first reservation, and an update requires the existing active slot to belong to the same principal.
- The regular tier's 5-character cap is enforced by the existing quota service; Creator/Pro caps remain owned by #101.
- Style persistence remains blocked while the production pattern registry is empty/unverified; no style quota slot is reserved by this endpoint.

## Persistence schema and FK

backend/v9/persistence-schema.sql creates fc_v9_persistence_records with a foreign key from user_id to fc_v9_users(id), using ON DELETE RESTRICT / ON UPDATE RESTRICT. The #106 user/session schema must exist first.

For an existing table created before this FK was added, the manual-only script backend/v9/migrations/20261214-persistence-user-fk.sql first provides an orphan-row preflight and then the ALTER TABLE statement. An operator must confirm the preflight is empty and the constraint absent before applying it. The script is not run by CI, this PR, or application code.

Session expiry is enforced by AuthMembership::authenticate() against fc_v9_sessions.expires_at; the API does not create a parallel session store. The cookie expiry is set by the V9 login route from the same server-side expiry.

## Data and safety rules

- The server generates rec_<32 hex> record IDs. Client cannot submit user_id, owner_id, status, plan, or reviewStatus.
- JSON object keys are checked for duplicates and prototype-sensitive names. Input size, depth, node, string, array, object-member, kind and envelope limits are checked before storage.
- Project envelope is restricted to version 4 and 1–200 structurally valid scenes; unsupported project storage versions are rejected.
- Character DNA v1 nested shapes, source class, descriptors, NO NOSE structural fields, rig parameters and dependencies are checked against the existing v1 contract. Character status is always REVIEW_REQUIRED; this is not visual/rig approval.
- Style writes fail closed because SS1/SS7 has no approved production pattern registry.
- Raw JSON is stored and returned as data only; this API never evaluates project code, style code, or character data.
- Invalid updates fail before commit; cross-owner reads/updates return not found.
- No localStorage/IndexedDB fallback is added.

## Manual API contract (not activated)

- GET /api/v9/persistence.php?kind=project|style|character — list up to 100 records for the authenticated owner.
- GET /api/v9/persistence.php?kind=...&id=rec_... — read one owned record.
- POST /api/v9/persistence.php?kind=project|character with {"id":null,"raw":"<raw JSON string>"} — create a project or character draft.
- POST with kind=character and {"id":"rec_...","raw":"<raw JSON string>"} — update an owned character draft.
- POST with kind=style is rejected until an approved production pattern registry is supplied.

There is no delete, publish, approve, membership, quota-admin, payment, marketplace, provider, or activation operation in this API.

## Verification boundary

The PR QA uses SQLite for fast boundary tests and a disposable MySQL 8/InnoDB service for the real auth/quota/persistence transaction, quota limit, FK, rollback, and expiry checks. The MySQL service is an isolated CI test database only; it does not change the product backend flag or provision a production database.

No deployment, migration execution, provisioning, payment, provider call, or backend activation is authorized. Paid API and provider remain OFF. NO NOSE remains REVIEW_REQUIRED. PRs #85–#88 remain parked.
