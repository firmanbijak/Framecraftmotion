# V9 Server Security Foundation

**Status:** minimal server-side scaffold only; backend and paid services remain OFF.

## Security boundary

- `server/v9/provider-config.php` is an include-only PHP module, not an HTTP endpoint.
- If a direct request reaches PHP, the include guard returns 404. On Apache, `server/v9/.htaccess` denies the request at the web-server layer (normally 403) before PHP runs.
- Backend, paid API, and provider activation are hard-disabled in this version.
- A future provider key may only be read by trusted PHP from the server process environment variable `FRAMECRAFT_V9_PROVIDER_API_KEY`, and only after all three activation flags are deliberately changed in a separately approved change.
- The current key accessor returns `null` while any activation flag is OFF. No key is included in the repository, HTML, JavaScript, browser storage, or response payload.
- No endpoint, database connection, account, membership, quota, admin, payment, provider request, or deployment is introduced here.

## Deployment boundary

Nothing in this PR is deployed. Do not add a real API key or enable any flag. If a future approved deployment places this code below a web document root, keep the private PHP module outside the document root where possible; otherwise retain the Apache deny rule and configure an equivalent deny rule at the web-server layer for non-Apache hosts. Configure secrets only in the server process environment after explicit Founder approval, never in browser configuration or committed files.

## Validation

Run:

```sh
php -l server/v9/provider-config.php
php -l qa/v9/server-config.test.php
php qa/v9/server-config.test.php
```

NO NOSE remains `REVIEW_REQUIRED`. Paid API/backend/payment remain OFF.
