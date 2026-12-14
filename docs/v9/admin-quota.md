# V9 — Admin & Membership Quota (draft backend)

Status: draft implementation only. No production deployment, billing, or live account provisioning.

## Limits and slot semantics

| Plan | Maximum active slots |
|---|---:|
| Reguler | 5 |
| Creator | 15 |
| Pro | 30 |

A slot pool is shared per account across personal `style` and `character` assets. The service stores a resource type for traceability, but counts both types together. Built-in/Founder templates are not personal assets and must not reserve a slot.

## Server-side authority

- `server/v9/quota-service.php` owns the plan limits and transactional reservation/release/assignment rules.
- MySQL locks the account membership row with `SELECT ... FOR UPDATE` before counting or changing slots.
- The unique `(user_id, asset_id)` key and per-account row lock prevent duplicate reservations and concurrent over-allocation.
- Duplicate reservation of the same asset/type is idempotent; a type conflict is rejected.
- Rename and overwrite do not call reserve. A successful delete path may call release; release removes only the quota reference, not the asset.
- Downgrade preserves existing slot rows. If usage exceeds the new limit, the account is marked `over_limit`, remaining is zero, and new reservations are denied. No asset is deleted.
- Membership assignment is a manual admin operation only. It does not create invoices, renew subscriptions, call a payment provider, or charge money.

## Fail-closed API boundary

`server/v9/api.php` is disabled by default. It returns `503 V9_DISABLED` before opening a session or database unless `FC_V9_ENABLED=1` is explicitly set on the server.

Even when enabled, the host must supply all of the following before it can operate:

1. HTTPS.
2. A trusted login handler that sets `$_SESSION['fc_authenticated_user_id']` and `$_SESSION['fc_authenticated_role']` server-side. Client-supplied user IDs/roles are never trusted for self-service actions.
3. A server-side CSRF token in `$_SESSION['fc_csrf_token']`; state-changing requests also require a same-host Origin and matching `X-CSRF-Token`.
4. MySQL PDO credentials in `FC_V9_DB_DSN`, `FC_V9_DB_USER`, and `FC_V9_DB_PASSWORD`. Credentials are never placed in browser code.
5. The schema in `server/v9/schema.mysql.sql`, applied by an authorized operator.

No trusted authentication/session integration exists in the current browser app, so V9 remains OFF and the endpoint is not production-ready. Do not enable it until those prerequisites and independent security review are complete.

## API actions

- `GET ?action=summary`: authenticated account quota.
- `GET ?action=admin_summary&user_id=...`: admin-only account summary.
- `POST action=reserve`: authenticated account reserves one `style` or `character` slot.
- `POST action=release`: authenticated account releases its own slot reference.
- `POST action=admin_assign`: admin-only manual plan assignment (`Reguler`, `Creator`, `Pro`).

No user ID is accepted from the client for reserve/release. Admin assignment requires the trusted server-side admin role and CSRF checks.

## Verification

Run:

```sh
php -l server/v9/quota-service.php
php -l server/v9/api.php
php qa/v9/admin-quota.test.php
FC_V9_ENABLED=0 php server/v9/api.php
```

The focused SQLite test suite checks exact limits, full-quota denial, duplicate idempotency, release, downgrade preservation, inactive membership, invalid identifiers/types, and missing membership. SQLite validates the service logic; it does not replace a production MySQL concurrency/security acceptance test.

NO NOSE remains `REVIEW_REQUIRED`; V9 does not inspect or approve visual output.
