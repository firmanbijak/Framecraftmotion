# Framecraft — cPanel package for 64.saiba.id (DRAFT)

**Status:** preparation only. This PR does not authorize merge, deployment, upload, backend activation, paid features, provider use, database migration, or public release.

## Target domain and source pin

- Release domain: https://64.saiba.id
- In cPanel, use the exact document root assigned to **64.saiba.id**. Do not assume it is \`public_html\`; this package uses \`<DOCROOT>\` below.
- Repository: firmanbijak/Framecraftmotion
- Source branch: develop
- Source commit: 4f6b3088e1c82110cce7d745a7775ea7150a4f33
- Package PR: #114 (draft only)

The static entrypoint is \`dist/index.html\`. Its Account button opens a compact Masuk/Daftar panel wired to the existing \`/api/v9\` routes. The studio remains usable as a local-only app; the account panel does not claim a session or grant access when the API is disabled.

## Exact upload allowlist

Upload only these seven files, preserving the paths under the domain document root:

| Repository source | cPanel destination | Purpose |
|---|---|---|
| \`dist/index.html\` | \`<DOCROOT>/index.html\` | Static studio and login/register UI |
| \`v8/voice-provider.js\` | \`<DOCROOT>/v8/voice-provider.js\` | Disabled voice-provider stub |
| \`v8/voice-provider-status.js\` | \`<DOCROOT>/v8/voice-provider-status.js\` | Disabled-provider status display |
| \`api/v9/index.php\` | \`<DOCROOT>/api/v9/index.php\` | Existing V9 auth API router; hard-OFF response |
| \`api/v9/.htaccess\` | \`<DOCROOT>/api/v9/.htaccess\` | Routes register/login/me/logout to the API router |
| \`server/v9/provider-config.php\` | \`<DOCROOT>/server/v9/provider-config.php\` | Include-only config; backend, paid API and provider flags remain false |
| \`deploy/cpanel/public_html/.htaccess\` | \`<DOCROOT>/.htaccess\` | Static access restrictions; permits only the V9 API router |

Create the \`v8/\`, \`api/v9/\`, and \`server/v9/\` folders if they do not already exist. Do **not** upload this README or \`config.env.example\`.

## Login/register behavior and API boundary

- UI routes: \`POST /api/v9/register\`, \`POST /api/v9/login\`, \`GET /api/v9/me\`, and \`POST /api/v9/logout\`.
- Requests are same-origin. The session cookie is issued by PHP as Secure + HttpOnly + SameSite=Strict; the browser keeps only the CSRF token in page memory and never writes session tokens to localStorage/sessionStorage.
- Registration creates Free membership only. No paid plans, payment, email verification, password reset, or provider features are added.
- The uploaded \`server/v9/provider-config.php\` hard-codes all three V9 flags to false. The API router therefore returns \`503 BACKEND_DISABLED\` before database/auth classes are loaded. This is the expected state while the backend remains OFF.
- Do **not** upload \`server/v9/Database.php\`, \`server/v9/AuthMembership.php\`, \`backend/\`, database schemas/migrations, admin/quota endpoints, or any other PHP files. No DB or secrets are part of this package.
- The UI reports \`BACKEND_DISABLED\`; it must not show a successful login/register until a separately approved and verified server-side activation exists.

## Safe configuration template

\`config.env.example\` is reference-only, contains placeholders, is not loaded by this static package, and must not be uploaded, renamed to \`.env\`, or placed in the document root.

The template sets the non-secret origin to \`https://64.saiba.id\`. Database credentials, session secret and provider key remain placeholders/blank. Never put real secrets in Git, browser code, HTML, JavaScript, or \`.htaccess\`. If a future approved backend deployment cannot use protected server-side environment variables outside the document root, stop and ask the host; do not fall back to public config files.

## Short cPanel install procedure — not authorized yet

1. In cPanel, confirm the document root mapped specifically to \`64.saiba.id\`; back up its current contents.
2. Confirm AutoSSL has issued a valid certificate and \`https://64.saiba.id\` works. The API requires HTTPS. Keep the optional redirect block in \`.htaccess\` commented until HTTPS is verified.
3. Confirm the domain's PHP handler is PHP 8.1 or newer. If not, stop; do not upload PHP files or weaken the rules.
4. After separate deployment approval, upload exactly the seven allowlisted files to \`<DOCROOT>\`, creating the listed subdirectories. Do not upload any other repository files.
5. Place the supplied root \`.htaccess\` at \`<DOCROOT>/.htaccess\`. If the host rejects a directive or returns HTTP 500, remove the new file and ask the host to confirm supported Apache directives; do not silently weaken restrictions.
6. After a separately authorized install, smoke-check the home page and both \`/v8/\` scripts. Until backend activation is separately approved, \`GET /api/v9/me\` and login/register should report \`BACKEND_DISABLED\`; that is not a live-auth PASS. Confirm other PHP paths, \`/server/\`, dotfiles, and repository-only paths are denied.

## Release and safety gates — not waived by this draft

- The built page title still reads **“Framecraft Studio — V5 RC.6.6 Device Audit”**; V10 branding/release acceptance is not established by this package.
- Repository \`docs/SETUP.md\` says public release packaging is not approved. This draft does not supersede that restriction.
- Post-merge CI on \`4f6b3088e1c82110cce7d745a7775ea7150a4f33\` is **NOT VERIFIED**; do not inherit pre-merge PR #110 CI as a merge-SHA PASS (Issue #40 comments #7715088926 and #7715178696).
- V8 remains **BLOCKED / NOT TEST-READY**; G0/G1 and later gates are not satisfied (Issue #40 comments #7714970650 and #7714974388).
- Backend, paid API, provider, payment, database provisioning and migration remain OFF / NOT AUTHORIZED.
- NO NOSE remains REVIEW_REQUIRED; no visual acceptance is claimed.
- No cPanel login, password collection, upload, deployment, production DB access, migration, provisioning, payment, provider call, or activation was performed.

**Review intent:** review the domain-specific upload manifest, minimal V9 login/register UI, API hard-OFF boundary, Apache restrictions, placeholder-only config reference, and short install notes. Keep this PR in draft until Firman separately resolves the release gates.