# V9 shared database foundation

## Scope

This is the small shared server-side PDO connection entrypoint for V9. It does not add endpoints, tables, migrations, account logic, quota logic, persistence behavior, or provider/payment behavior.

## Connection contract

- Server-only include: define `FRAMECRAFT_V9_SERVER_BOOTSTRAP` before including the helper.
- Load the shared security shell from PR #103 first. The helper requires its `framecraftV9ServerStatus()` marker and `FRAMECRAFT_V9_BACKEND_ENABLED === true`; a missing shell or disabled flag returns `BACKEND_DISABLED` before reading database settings or constructing PDO.
- Database settings are read only from the server process environment: `FC_V9_DB_DSN`, `FC_V9_DB_USER`, and `FC_V9_DB_PASSWORD`.
- Only a MySQL DSN is accepted. Missing or invalid settings return `BACKEND_NOT_CONFIGURED`.
- PDO uses exception mode, associative default fetches, and native prepared statements.
- Connection failures throw only the generic `BACKEND_UNAVAILABLE` code. The raw PDO exception is not chained or returned; callers must never serialize exception traces into client responses.

## Boundaries

- No database provisioning, schema application, migration execution, deployment, or live database operation.
- No credentials, signing keys, or database settings in browser code.
- No auth/session issuance, membership, admin/quota, project/style/character persistence, or user-facing UI.
- No provider, paid API, checkout, billing, or payment. Paid/provider/backend activation remains OFF.
- NO NOSE remains `REVIEW_REQUIRED`.
- PR #103 owns the shared security shell and hard-OFF activation flags. This PR owns only `V9Database::connect()` and the server-only `FC_V9_DB_*` connection contract.
- PRs #101 and #106 consume this factory while retaining quota and auth/membership ownership. PR #107 remains the separate persistence owner and has not yet been changed to consume this factory. This PR does not modify those PRs.
- The factory is a shared foundation only; it does not add or change endpoint behavior.

## Verification boundary

The focused QA verifies the disabled gate, invalid DSN/credential rejection, and generic sanitized handling of a failed local-socket/driver connection. It does not claim a live MySQL connection, schema compatibility, concurrency, hosting, or deployment acceptance.
