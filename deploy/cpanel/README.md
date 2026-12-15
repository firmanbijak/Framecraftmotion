# Framecraft — cPanel static package for 64.saiba.id (DRAFT)

**Status:** package preparation only. This PR does not authorize merge, upload, deployment, backend activation, paid features, provider use, database migration, provisioning, or public release.

## Scope and source pin

- Target domain: `https://64.saiba.id`
- Repository: `firmanbijak/Framecraftmotion`
- Baseline: `develop@5e3d0b8849febcf3c4665511aab9644e51a338c8`
- Package PR: #114 (draft only)
- Package type: **static-only**. No PHP, API, login/register UI, backend, database, payment, or provider integration is uploaded.

The canonical static entrypoint is `dist/index.html` from the pinned baseline. The previous PR-only login markup injected into `dist/index.html` has been removed; the page is restored to the baseline file and must remain byte-identical to the official assembler output. Login/register belongs to PR #119 and is not part of this package. The new local voice-preview work belongs to PR #117 and is not part of this package. The V8 provider stub remains hard-disabled (`disabled` / `not_connected`). The current V8 status adapter also exposes the browser-native speech preview already present on current develop after #117; it uses the local Web Speech API after a direct user click, without network/provider calls. This is a static runtime dependency in the four-file package, not a new implementation in #114. The package has no external provider integration.

Use the exact cPanel document root assigned to `64.saiba.id`; do not assume it is `public_html`. In this README, `<DOCROOT>` means that confirmed domain document root.

## Exact upload manifest — four files only

Upload exactly these four files, preserving the destination paths:

| # | Repository source | cPanel destination | Purpose / source pin |
|---:|---|---|---|
| 1 | `dist/index.html` | `<DOCROOT>/index.html` | Static app entrypoint; exact baseline file from `develop@5e3d0b8849febcf3c4665511aab9644e51a338c8`; no #119 login UI |
| 2 | `v8/voice-provider.js` | `<DOCROOT>/v8/voice-provider.js` | Disabled provider stub from `develop@5e3d0b8849febcf3c4665511aab9644e51a338c8` |
| 3 | `v8/voice-provider-status.js` | `<DOCROOT>/v8/voice-provider-status.js` | Disabled status adapter from `develop@5e3d0b8849febcf3c4665511aab9644e51a338c8` |
| 4 | `deploy/cpanel/public_html/.htaccess` | `<DOCROOT>/.htaccess` | Static-only access restrictions from this PR |

Create only the `v8/` subdirectory if it does not already exist.

### Explicitly not uploaded

- `deploy/cpanel/README.md` and `deploy/cpanel/config.env.example` (documentation/reference only).
- Any PHP or API file, including `api/`, `server/`, `backend/`, `*.php`, database/schema/migration files, admin/quota endpoints.
- Any credentials, secrets, `.env`, server environment file, provider key, or database value.
- Source/build/QA/development folders such as `src/`, `css/`, `js/`, `tools/`, `qa/`, `tests/`, `.github/`, `docs/`.
- Login/register UI or API behavior from PR #119.
- Any provider-backed voice service, paid speech API, or voice credential. The browser-native preview already present on current develop remains local-only and provider-disabled.

The configuration template is placeholder-only future reference. It is not read by this static package and is **not an upload item**. It cannot turn on backend, paid API, or provider flags.

## Apache rules and HTTPS/TLS condition

The root `.htaccess`:
- disables directory listings;
- allows the ACME `/.well-known/` challenge path and denies other dotfiles;
- denies repository-only folders and all PHP scripts (there is no PHP/API exception);
- blocks sensitive config, secret, backup, source-document and key/certificate file extensions;
- leaves normal static files such as `index.html` and the two required `/v8/*.js` assets reachable;
- adds basic response headers when `mod_headers` is available.

**TLS status is not verified by this PR. This package does not claim that the domain is HTTPS-ready and does not force an HTTP-to-HTTPS redirect by default.** The redirect block remains commented intentionally until AutoSSL has issued a valid certificate and a real browser check confirms `https://64.saiba.id` loads without certificate warnings. Before that condition is met, do not enable the redirect and do not describe HTTP as protected by HTTPS.

Only after TLS is verified, an authorized operator may uncomment the clearly marked redirect block in `.htaccess`, then test:
1. HTTP redirects to HTTPS with a 301 response;
2. the HTTPS home page and both `/v8/` scripts load;
3. `/.well-known/acme-challenge/` remains reachable for certificate renewal.

The CI test verifies that the redirect is disabled by default and that the README explicitly requires TLS verification before enabling it. CI cannot verify the live certificate or cPanel host configuration.

## Short cPanel install procedure — instructions only, not authorization

1. Confirm the domain's exact document root in cPanel and back up its current contents.
2. Confirm AutoSSL/TLS status. If a valid certificate is not verified, leave the redirect block commented; no HTTPS-readiness claim is permitted.
3. Only after separate deployment approval, upload exactly the four manifest files to their listed destinations. Do not upload the README, config template, PHP/API, source files, or any other repository files.
4. Check that `/index.html`, `/v8/voice-provider.js`, and `/v8/voice-provider-status.js` load. The provider status must remain disabled/not connected. Confirm dotfiles, `/api/`, `/server/`, repository-only paths and PHP endpoints are denied; confirm `/.well-known/` remains available.
5. If the host rejects an Apache directive or returns HTTP 500, remove the new `.htaccess` and stop for host review; do not silently weaken its restrictions.
6. Enable the HTTPS redirect only after the TLS condition above is satisfied and the redirect checks pass.

## Safety and release gates

- Backend, Paid API and Provider remain **OFF**. This static-only package contains no server/API code and performs no activation.
- No database, migration, payment, provider call, secret, or cPanel credential is included.
- No upload, deployment, merge, activation, or live-host test has been performed by this PR.
- Existing V10 release/branding and NO NOSE acceptance are separate gates. **NO NOSE remains REVIEW_REQUIRED.**
- Current Framecraft branding is inherited from the pinned develop artifact; this package does not imply release approval.

**Review intent:** verify the four-file static manifest, baseline source/dist parity, disabled provider dependencies, Apache restrictions, TLS precondition, and short install instructions. Keep PR #114 draft; this document does not authorize deployment.
