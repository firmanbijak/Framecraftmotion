# V9 — Project, Style & Character Persistence (draft)

**Status:** code and focused QA only. Draft PR; not merged, not deployed, no live database operation.

## Scope

A small PHP/PDO persistence layer for three record kinds:

- **Project:** version 4 project JSON, stored as an inert DRAFT.
- **Style:** framecraft.style schema v1 is recognized, but writes remain BLOCKED until the approved production pattern registry exists. The current registry is empty/unverified; no guessed pattern is accepted.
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
- Project envelope is restricted to version 4 and 1–200 structurally valid scenes; duration/code fields and compact-storage references are checked, and unsupported project storage versions are rejected.
- Character DNA v1 nested shapes, source class, descriptors, NO NOSE structural fields, rig parameters and dependencies are checked against the existing v1 contract. Character status is always REVIEW_REQUIRED; owner/namespace claims inside character JSON are inert and do not authorize access. This is not visual/rig approval.
- Style writes fail closed because SS1/SS7 has no approved production pattern registry; style persistence must not be enabled until that registry is supplied and validated server-side.
- No trusted style pattern registry, character visual/rig approval, or NO NOSE pass is asserted. No renderer, library activation, quota slot, or entitlement is granted.
- Raw JSON is stored and returned as JSON data only; this API never evaluates project code, style code, or character data.
- Invalid updates fail before commit; the prior record remains intact. Cross-owner reads/updates return not found.
- No localStorage/IndexedDB fallback is added.

## Manual API contract (not activated)

- GET /api/v9/persistence.php?kind=project|style|character — list up to 100 records for the authenticated owner.
- GET /api/v9/persistence.php?kind=...&id=rec_... — read one owned record.
- POST /api/v9/persistence.php?kind=project|character with {"id":null,"raw":"<raw JSON string>"} — create a project or character draft.
- POST /api/v9/persistence.php?kind=project|character with {"id":"rec_...","raw":"<raw JSON string>"} — update an owned project or character draft.
- POST with kind=style is rejected (422 INVALID_RECORD) until an approved production pattern registry is supplied; no style record is created or overwritten.

There is intentionally no delete endpoint in this increment. The endpoint requires the existing session/CSRF contract and remains disabled until the shared backend security flag is explicitly approved.

## Out of scope

No user/account creation, membership or plan assignment, quota reservation, downgrade handling, admin panel, payment provider, checkout/webhook, marketplace, AI/TTS provider, cloud rendering, API key, deployment, DB provisioning or production activation. PR #101 owns the separate quota/admin slice; PR #103 owns the shared server-security shell. This persistence draft does not modify either PR.

## Verification

The focused PHP test uses an in-memory SQLite table to exercise owner scoping, project create/read/update, invalid-update atomicity, duplicate/prototype-key rejection, character v1 nested validation and NO NOSE structural rejection, style fail-closed behavior without an approved pattern registry, envelope limits and immutable review status. This is not evidence of live MySQL concurrency, cPanel configuration, authentication integration, or deployment.
