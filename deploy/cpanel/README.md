# Framecraft — cPanel / shared-hosting package (DRAFT)

**Status:** packaging preparation only. This PR does not authorize merge, deployment, backend activation, paid features, provider use, database migration, or public release.

## Source pin

- Repository: firmanbijak/Framecraftmotion
- Source branch: develop
- Source commit: 4f6b3088e1c82110cce7d745a7775ea7150a4f33
- Source tree: 40b1aebbbdc9fd644fb5544dfed62e08dcac2107

The selected static entrypoint is dist/index.html. Inspection found two local script dependencies and no external stylesheet dependency:
- ../v8/voice-provider.js
- ../v8/voice-provider-status.js

When dist/index.html is installed as the document-root index.html, those relative references resolve to /v8/voice-provider.js and /v8/voice-provider-status.js.

## Exact upload allowlist

Upload only these four files, preserving the destination paths:

| Repository source | cPanel destination | Purpose |
|---|---|---|
| dist/index.html | public_html/index.html | Static application entrypoint |
| v8/voice-provider.js | public_html/v8/voice-provider.js | Disabled voice-provider stub |
| v8/voice-provider-status.js | public_html/v8/voice-provider-status.js | Disabled-provider status display |
| deploy/cpanel/public_html/.htaccess | public_html/.htaccess | Static-only access restrictions and security headers |

Do **not** upload this README or config.env.example.

Do **not** upload the rest of the repository. In particular, exclude api/, backend/, server/, SQL schemas/migrations, qa/, tests/, docs/, src/, .github/, .git/, and all development/build files. The static package contains no PHP endpoint and no database migration.

## Safe configuration template

config.env.example is a reference for a possible future, separately approved server-side deployment only. It contains placeholders, not credentials, and is not read by this static package. Do not upload it, rename it to .env, or place it in the document root.

The current server/v9/provider-config.php hard-codes:
- FRAMECRAFT_V9_BACKEND_ENABLED = false
- FRAMECRAFT_V9_PAID_API_ENABLED = false
- FRAMECRAFT_V9_PROVIDER_ENABLED = false

Do not change those flags or set real DB/session/provider values as part of this package. If a future backend deployment is separately approved, secrets must be supplied through a hosting-supported server-side environment facility, outside the web root and never in browser code, Git, or .htaccess. If the hosting plan cannot provide protected server-side environment variables, stop and ask the host; do not fall back to public config files.

## Short cPanel install procedure

These are preparation instructions only; do not execute until a separate release/deployment approval is given.

1. Create/confirm the domain or subdomain document root and take a backup of its existing contents.
2. Enable AutoSSL and verify that HTTPS works before enabling the optional redirect block at the bottom of .htaccess.
3. Upload exactly the four allowlisted files above. Create public_html/v8/ and preserve the two filenames.
4. Place the supplied .htaccess at public_html/.htaccess. If the host rejects an unsupported directive or returns HTTP 500, remove the new file and ask the host to confirm allowed Apache directives; do not weaken the restrictions silently.
5. After a separately authorized install, smoke-check the home page, both /v8/ scripts, and confirm dotfiles, PHP endpoints, and repository-only paths are denied (HTTP 403/404). Confirm the voice status remains disabled / not_connected.

## Release and safety gates — not waived by this draft

- The built page title still reads **“Framecraft Studio — V5 RC.6.6 Device Audit”**; V10 branding/release acceptance is not established by this package.
- Repository docs/SETUP.md says public release packaging is not approved. This draft does not supersede that restriction.
- Post-merge CI on 4f6b3088e1c82110cce7d745a7775ea7150a4f33 is **NOT VERIFIED**; do not inherit the pre-merge PR #110 CI results as a merge-SHA PASS (Issue #40 comments #7715088926 and #7715178696).
- V8 remains **BLOCKED / NOT TEST-READY**; G0/G1 and later gates are not satisfied (Issue #40 comments #7714970650 and #7714974388).
- Backend, paid API, provider, payment and database migration remain OFF / NOT AUTHORIZED.
- NO NOSE remains REVIEW_REQUIRED; no visual acceptance is claimed.
- No deployment, cPanel upload, production DB access, migration, provisioning, payment, provider call, or activation was performed.

**Review intent:** review the minimal static upload manifest, Apache restrictions, placeholder-only config reference, and install notes. Keep this PR in draft until the separate release gates are explicitly resolved by Firman.
