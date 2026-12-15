# V9 shared database foundation

## Scope

This is the small shared server-side PDO connection entrypoint for V9. It does not add endpoints, tables, migrations, account logic, quota logic, persistence behavior, or provider/payment behavior.

## Connection contract

- Server-only include: define `FRAMECRAFT_V9_SERVER_BOOTSTRAP` before including the helper.
- Load the shared security shell from PR #103 first. The helper requires its `framecraftV9ServerStatus()` marker and `FRAMECRAFT_V9_BACKEND_ENABLED === true`; a missing shell or disabled flag returns `BACKEND_DISABLED` before reading database settings or constructing PDO.
- Database settings are read only from the server process environment: `FC_V9_DB_DSN`, `FC_V9_DB_USER`, and `FC_V9_DB_PASSWORD`.
- Only a MySQL DSN is accepted. Missing or invalid settings return `BACKEND_NOT_CONFIGURED`.
- PDO uses exception mode, associative default fetches, and native prepared statements.
- Connection failures are surfaced as the generic `BACKEND_UNAVAILABLE` code; callers must not return exception details to clients.

## Boundaries

- No database provisioning, schema application, migration execution, deployment, or live database operation.
- No credentials, signing keys, or database settings in browser code.
- The factory itself does not own auth/session issuance, membership, admin/quota policy, project/style/character persistence, or user-facing UI.
- No provider, paid API, checkout, billing, or payment. Paid/provider/backend activation remains OFF.
- NO NOSE remains `REVIEW_REQUIRED`.
- PRs #101, #103, #106 and #107 have since been merged as shared V9 foundations. The persistence integration follow-up explicitly consumes this factory; it does not copy the PDO configuration or change the factory's ownership.
- `api/v9/persistence.php` uses `V9Database::connect()` and passes that same PDO connection to AuthMembership, quota reservation and PersistenceStore. Backend activation remains OFF.

## Verification boundary

The focused QA verifies that the disabled gate blocks before PDO construction and that invalid DSN/credential configuration is rejected before a connection attempt. It does not claim a live MySQL connection, schema compatibility, concurrency, hosting, or deployment acceptance.
