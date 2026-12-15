# V10 Google Login — server-side only

Status: implementation is draft-only. Backend, Paid API, Provider and payment remain hard OFF. No Google key, database migration, OAuth activation or live callback has been configured or tested.

## Google Cloud callback

Register this exact HTTPS redirect URI in the Google OAuth client:

\`https://64.saiba.id/api/v9/oauth/google/callback\`

After a successful server-side callback, the app returns to:

\`https://64.saiba.id/\`

## Server environment names

Firman creates and stores the values in the hosting provider's server environment only:

- \`FC_GOOGLE_CLIENT_ID\`
- \`FC_GOOGLE_CLIENT_SECRET\`

Do not paste these values into chat, source files, HTML, JavaScript, build artifacts, browser storage, or GitHub Actions. This repository contains names and placeholders only. The OAuth callback is pinned to \`https://64.saiba.id\`; other origins fail closed.

## Flow and security

- The browser checks \`GET /api/v9/oauth/google/status\`; if backend or server configuration is unavailable, it displays an inactive status and does not redirect.
- \`GET /api/v9/oauth/google/start\` creates random state, OIDC nonce and PKCE verifier server-side, stores them in short-lived \`__Host-\` cookies (Secure, HttpOnly, SameSite=Lax, Path=/), and redirects to Google's HTTPS authorization endpoint.
- \`GET /api/v9/oauth/google/callback\` validates state, nonce and PKCE; exchanges the authorization code server-to-server; checks audience, issuer, expiry and verified email; and never returns tokens to browser code.
- Successful authentication issues the existing \`__Host-fc_session\` cookie (Secure, HttpOnly, SameSite=Strict, Path=/) and redirects to the fixed app origin.
- A new verified Google identity creates a Free account only and receives the existing default quota assignment. An existing password account is **not** auto-linked by matching email; it returns \`GOOGLE_ACCOUNT_LINK_REQUIRED\` without creating a session. A separate explicit account-linking flow is not part of this slice.
- OAuth state cookies are one-use and cleared on callback. No bearer token, Google token, client secret or session token is exposed to JavaScript.

## Activation boundary

The shared V9 gate remains hard-coded OFF. While it is OFF, every V9 route (including Google status/start/callback) returns \`BACKEND_DISABLED\` before state creation, network calls, database access or session issuance. The migration \`server/v9/google-oauth-migration.sql\` is provided for a future reviewed installation only; it has not been applied. Do not enable the backend, run the migration, upload or deploy from this PR.
