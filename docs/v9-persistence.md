# V9 — Project, Style & Character Persistence (draft)

**Status:** code and focused QA only. Draft PR; not merged, not deployed, no live database operation.

## Scope

A small PHP/PDO persistence layer for three record kinds:

- **Project:** version 4 project JSON, stored as an inert DRAFT.
- **Style:** framecraft.style schema v1 envelope, stored as an inert REVIEW_REQUIRED draft.
- **Character:** framecraft.character schema v1 envelope, stored as an inert REVIEW_REQUIRED draft.

One owner-scoped table stores the raw JSON and a server-generated record ID. The authenticated session's integer user_id is the owner; the request body cannot choose or override ownership or status. Reads and updates are scoped by that owner. Writes use prepared statements and a transaction; MySQL updates lock the matching row with SELECT ... FOR UPDATE.

The API exposes only list/read/save. It has no delete, publish, approve, membership, quota, payment, marketplace, provider or admin operation.

## Fail-closed activation

api/v9/persistence.php first requires the shared server/v9/provider-config.php security shell and then requires FRAMECRAFT_V9_BACKEND_ENABLED === true. If the security shell is absent or its backend flag is false, the API returns 503 BACKEND_DISABLED before opening a database connection. The current security shell in PR #103 sets the flag to false; this PR does not change it.

If separately approved in a future change, the API then requires:

- HTTPS and an authenticated PHP session containing a positive integer user_id.
- A session csrf_token matching X-CSRF-Token for writes.
- FC_V9_DB_DSN (MySQL DSN), FC_V9_DB_USER, and FC_V9_DB_PASSWORD from server environment variables only.
- The SQL migration in backend/v9/persistence-schema.sql, applied manually by an authorized operator.

The DB credentials are never returned to the browser. No API key is used or embedded in client code. No login/account provisioning is added here; the endpoint consumes an existing trusted session contract.

## Data and safety rules

- The server generates rec_<32 hex> record IDs. Client cannot submit user_id, owner_id, status, plan, or reviewStatus.
- JSON object keys are checked for duplicates and prototype-sensitive names. Input size, depth, node, string, array, object-member, kind and envelope limits are checked before storage.
- Project envelope is restricted to version 4 and 1–200 scenes; unsupported project storage versions are rejected.
- Project scenes and compact references receive bounded structural checks. Style v1 and Character DNA v1 root/nested shapes, enums and size limits are checked; the empty/unapproved style-pattern registry is not treated as authority. This is not full trusted asset approval. Their server status is always REVIEW_REQUIRED; owner/namespace claims inside character JSON are inert and do not authorize access.
- No trusted style pattern registry, character visual/rig approval, or NO NOSE pass is asserted. No renderer, library activation, quota slot, or entitlement is granted.
- Raw JSON is stored and returned as JSON data only; this API never evaluates project code, style code, or character data.
- Invalid updates fail before commit; the prior record remains intact. Cross-owner reads/updates return not found.
- No localStorage/IndexedDB fallback is added.

## Manual API contract (not activated)

- GET /api/v9/persistence.php?kind=project|style|character — list up to 100 records for the authenticated owner.
- GET /api/v9/persistence.php?kind=...&id=rec_... — read one owned record.
- POST /api/v9/persistence.php?kind=... with {"id":null,"raw":"<raw JSON string>"} — create a record.
- POST /api/v9/persistence.php?kind=... with {"id":"rec_...","raw":"<raw JSON string>"} — update an owned record.

There is intentionally no delete endpoint in this increment. The endpoint requires the existing session/CSRF contract and remains disabled until the shared backend security flag is explicitly approved.

## Out of scope

No user/account creation, membership or plan assignment, quota reservation, downgrade handling, admin panel, payment provider, checkout/webhook, marketplace, AI/TTS provider, cloud rendering, API key, deployment, DB provisioning or production activation. PR #101 owns the separate quota/admin slice; PR #103 owns the shared server-security shell. This persistence draft does not modify either PR.

## Verification

The focused PHP test uses an in-memory SQLite table to exercise owner scoping, create/read/update, invalid project/style/character update atomicity, duplicate/prototype-key rejection, nested schema and version checks, envelope limits and immutable review status. This is not evidence of live MySQL concurrency, cPanel configuration, authentication integration, or deployment.
