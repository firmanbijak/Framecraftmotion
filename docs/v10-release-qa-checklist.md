# V10 Release QA Checklist — draft / evidence only

**Baseline:** develop @ 4f6b3088e1c82110cce7d745a7775ea7150a4f33 (merge PR #110)

**Purpose:** bounded QA checklist and repeatable local/CI tests. This document is not a release approval, deployment instruction, backend activation request, or V10 feature-completion claim.

## 1. Release boundary and current facts

- PR #110 is merged to develop; this checklist is based on its exact merge commit.
- Production domain is **64.saiba.id**. Firman reports that the static Framecraft page is installed and opens there; this is owner-reported live availability, not proof of backend/API/database/TLS readiness.
- Firman has logged into cPanel himself. QA does not access cPanel or request/handle credentials.
- The currently reported live page title is still **Framecraft Studio — V5 RC.6.6 Device Audit**. PR #116 is a separate draft branding cleanup and is not merged; no redeploy is performed by QA.
- Independent live check attempted in this QA session: both https://64.saiba.id/ and http://64.saiba.id/ failed DNS resolution from the QA runner (curl: (6) Could not resolve host). The web fetcher also could not retrieve the URL. This is a runner-side BLOCKED result, not evidence that the owner-reported site is down. HTTPS/TLS and live browser/audio behavior are not independently verified.
- server/v9/provider-config.php keeps backend, paid API, and provider flags hard OFF. No payment/provider call or production DB connection is authorized.
- index.html and dist/index.html on develop still identify as V5 RC.6.6; there is no approved V10 production package manifest. The setup-native.py --qa-only archive is internal QA only and must never be deployed.
- The current `develop` `index.html` / `dist/index.html` still contain no login/register UI. PR #119 is OPEN / DRAFT at exact HEAD `40f5fc2e03e935a10597a981e74caaee5ca54573` and adds the account dialog to its source and distribution bundle, but it is not merged or deployed; the current live/develop entrypoints still do not expose it. Exact-HEAD CI is static/source-bundle coverage, not browser or account E2E. An isolated local Chromium DOM harness against the exact PR source verified dialog rendering, login/register tab state, backend-OFF `503 BACKEND_DISABLED` fail-closed behavior, disabled submit/no credential POST, and no logout POST without a session. Real account flows remain blocked while backend is OFF.
- PR #117 browser-native voice preview is OPEN / DRAFT at exact HEAD `db1db590b6592b882e3d25d529cb9495e056e93e` (base `develop` `4f6b3088e1c82110cce7d745a7775ea7150a4f33`). Exact-head V8-5 run [#49415195925](https://github.com/firmanbijak/Framecraftmotion/actions/runs/49415195925) checked out this SHA and passed **33/33 Node mock tests**. Coverage includes localService-only selection/rejection, Play text/start/end, Mute, dialogue edits, character changes, stale callbacks and missing browser API. Source now listens for document input/change/click and cancels for recognized dialogue/character targets. **Residual FAIL:** the actual app scene picker is rendered as `.scene` buttons without matching id/name/data markers; the handler does not recognize that class and the test suite does not click the actual scene picker. Scene A→B cancellation remains unverified/FAIL. All CI interactions use mock DOM/mock speechSynthesis; real acoustic output, real browser audio behavior and the browser matrix remain NOT TESTED/BLOCKED.
- Voice baseline: v8/voice-provider.js reports disabled / not_connected and returns audio: null; v8/voice-provider-status.js displays disabled/unavailable status. The current app entrypoints do not implement speechSynthesis or SpeechSynthesisUtterance. Owner/Scans report that the live page shows “Suara: status unavailable · not connected” and no audible preview. No sound is claimed as tested/heard by this QA runner because live DNS resolution failed. See Issue #40 checkpoint https://github.com/firmanbijak/Framecraftmotion/issues/40#issuecomment-7715876775.
- The Master PRD defines V10 as Character & Style Marketplace. The current tree has no marketplace listing, moderation, purchase, entitlement, transaction, refund, revenue-share, or payout implementation. V10 marketplace acceptance is therefore NOT IMPLEMENTED / NOT TESTED.

Status vocabulary: PASS means the named test ran and met its oracle on the recorded SHA; FAIL means a test ran and failed; BLOCKED means a prerequisite or implementation is unavailable; NOT TESTED means no execution evidence exists. No hosting-dependent check may be promoted from BLOCKED/NOT TESTED to PASS by a local fixture.

## 2. Test checklist

| ID | Flow | Local / CI test and PASS oracle | Current release status |
|---|---|---|---|
| PRJ-01 | Local project save/reload | tests/rc66_compact_qa.py: real browser storage on packaged dist/index.html; save, reload, import/export JSON, preserve project fields and character/style references, reject malformed imports without overwriting existing data. | CI PASS 62/62 on exact QA HEAD; does not prove account sync. |
| PRJ-02 | Server project persistence | qa/v9/persistence/persistence-store.test.php and qa/v9/persistence/http-integration.test.php: owner-scoped project create/read/update, exact Origin/CSRF/session, invalid input rejection, no quota consumption. | Isolated SQLite/MySQL CI PASS; live API BLOCKED while backend is OFF. |
| AUTH-API-01 | Register/login/session/logout API | qa/v9/auth-membership.test.php and qa/v9/persistence/http-integration.test.php: Free-only registration, login, server-derived principal, opaque __Host-fc_session, CSRF, /me, logout/revocation, invalid/expired/disabled session rejection. | Isolated API contract CI PASS; not live UI or production login. |
| AUTH-UI-01 | Register UI | PR #119 branch: visible account dialog and Register tab; required-field/email/password validation, labels/focus and safe disabled state. Positive registration creates only server-assigned Free membership. | PARTIAL — exact-HEAD source/bundle + local Chromium DOM render PASS; still draft/not deployed and submit remains disabled while backend OFF. Registration E2E BLOCKED. |
| AUTH-UI-02 | Login UI | HTTPS-only same-origin login; /me reflects server-derived account; no client-supplied owner/tier/quota authority; session cookie attributes verified on HTTPS staging. | PARTIAL — PR #119 source/static CI PASS and local Chromium `503 BACKEND_DISABLED` harness confirms fail-closed/no login POST. Real login/session E2E BLOCKED (backend OFF; draft not deployed). |
| AUTH-UI-03 | Logout UI | Logout revokes server session; reload and protected request no longer authenticated; stale tab/session cannot restore access. | BLOCKED — backend OFF means no authenticated session exists; logout section stays hidden and the local DOM harness observed no logout POST. Revocation/reload E2E not run. |
| AUTH-UI-04 | Login/register failure cases | Wrong password and unknown account produce safe non-enumerating error; duplicate email, malformed email, invalid password, CSRF/Origin mismatch, expired/revoked session, backend OFF/network/5xx all fail closed; no fake success or leaked secrets. | PARTIAL — local Chromium DOM harness verified `503 BACKEND_DISABLED`, network-failure and insecure-origin fail-closed states with no fake success. Credential, duplicate, CSRF/Origin and session failure E2E remain BLOCKED while backend OFF. |
| STYLE-01 | Save/list personal style | qa/v9/persistence/persistence-store.test.php verifies style writes remain rejected; js/storage.js requires an authoritative account service and has no localStorage fallback. | BLOCKED for positive save/list: production pattern registry is empty/unapproved; endpoint rejects style writes. |
| CHAR-01 | Save/read/update character | Persistence and quota integration: schema validation, owner scoping, immutable character ID on update, atomic slot reservation and rollback. | Isolated CI only. API-created characters remain REVIEW_REQUIRED; not visual/rig approval or live account UI save. |
| QUOTA-01 | Tier policy | backend/v9/tests/quota_policy_test.php: independent character/style buckets and Reguler 5, Creator 15, Pro 30 limits. | CI PASS 63 checks; no paid entitlement granted. |
| QUOTA-02 | Character reservation | SQLite and disposable MySQL integration: exact cap, over-cap rejection, update without double reservation, insert-failure rollback, concurrent final-slot race. | CI PASS; real-host DB locking/configuration BLOCKED. Style persistence remains blocked. |
| EXP-01 | Native WebCodecs export | Browser MP4/WebM: actual output, dimensions/FPS/frame count/PTS/duration, FFmpeg/FFprobe inspection, project/settings preservation, cancel/retry, no partial output. | CI PASS on both formats; physical devices and public HTTPS hosting NOT TESTED. |
| EXP-02 | Quick Export / MediaRecorder | Browser MP4/WebM: browser-reported MIME/container disclosure, observed timing, output inspection, cancellation/retry and project preservation. | CI PASS on both formats. MP4 disclosed browser codec mismatch warning; no claim of independent bitstream-profile verification. |
| EXP-03 | Project JSON backup | Browser download/import roundtrip; preserve project plus embedded character/style references. | CI PASS 62/62 local browser checks; not server backup/restore. |
| VOICE-BASE-01 | Current preview baseline | Inspect live status and source: provider disabled/not_connected, audio:null, no speechSynthesis/SpeechSynthesisUtterance integration. | BASELINE FAIL for audible preview / BLOCKED for independent live hearing: owner/Scans report unavailable/not_connected and no sound; QA runner could not resolve live domain. |
| VOICE-UI-01 | Browser-native preview play | PR #117 exact HEAD `db1db590b6592b882e3d25d529cb9495e056e93e`: mock Play reads current scene/story text and exercises onstart/onend with a `localService === true` voice. Human tester must confirm actual audible sound. | PARTIAL: 33/33 V8-5 mock tests PASS; real acoustic output NOT TESTED. |
| VOICE-UI-02 | Mute / unmute | PR #117 mock test verifies Mute cancels active speech and prevents Play until unmuted. Human test must confirm immediate silence/no queued speech. | PARTIAL: mock PASS; real acoustic/browser-device stop behavior NOT TESTED. |
| VOICE-UI-03 | Change dialogue / scene while speaking | Change `sceneNarration`, select another character, and click the actual `.scene` scene-picker button during speech; old utterance must cancel with no overlap. | FAIL (scene A→B): dialogue/character targets cancel in mock, but the real scene-picker button has class `.scene` and no recognized id/name/data marker; handler does not cancel on scene selection. Add an exact `.scene` A→B regression test. |
| VOICE-UI-04 | Browser compatibility / fallback | Test Chrome, Edge, Firefox, Safari desktop; Android Chrome and iOS Safari. Verify voice availability, language, async voiceschanged and truthful fallback. | NOT TESTED: no real browser matrix. Source calls getVoices() at Play time but has no voiceschanged listener. |
| VOICE-UI-05 | Live audible output | After Firman deploys/authorizes the reviewed static build, test Play/Mute/dialogue switch on 64.saiba.id and confirm sound by human hearing. | BLOCKED: runner DNS failure; owner reports unavailable/not_connected; no acoustic evidence. |
| HOST-01 | Live domain and TLS | Check DNS, HTTPS final response, certificate chain/expiry, HTTP→HTTPS redirect, HSTS if approved, exact FC_APP_ORIGIN, session cookie flags, rewrite/deny rules. | PARTIAL: domain assigned; static page reported accessible by Firman. Independent QA runner DNS failed for both HTTP and HTTPS; TLS and headers NOT VERIFIED. |
| HOST-02 | Real PHP/MySQL deployment | Verify PHP 8.1+, PDO MySQL, InnoDB schemas, server environment, secret storage, owner isolation, live auth/persistence, backup/restore and approved migration plan. | BLOCKED — cPanel access by owner is known; runtime/database/config facts not yet evidenced. |
| DEVICE-01 | Physical-device workflow/export/audio | Actual Android/iPhone/iPad and desktop browsers; record model, OS, browser, codec, duration, audio device and failures. | NOT TESTED — CI emulation is not hardware or audible-device evidence. |
| MKT-01..06 | V10 marketplace | Catalog, listing/moderation, purchase/entitlement, version/license, revenue ledger/refund/payout, admin moderation and audit. | NOT IMPLEMENTED / NOT TESTED. No payments or provider activity. |

## 3. Repeatable local commands

### PHP and SQLite contracts

Requires PHP 8.1+ with PDO SQLite:

    bash qa/v10/release-smoke.sh

The script runs syntax checks, auth/session tests, project/style/character persistence boundary tests, character quota integration, quota policy tests, and asserts that production backend/paid/provider gates remain OFF.

### Optional disposable MySQL + HTTP integration

Only use a disposable local MySQL 8 database named framecraft_test bound to loopback, with test-only credentials. Never point these variables at production.

    export FC_TEST_DB_DSN='mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4'
    export FC_TEST_DB_USER='root'
    export FC_TEST_DB_PASSWORD='root'
    export FC_TEST_DB_DISPOSABLE='1'
    bash qa/v10/release-smoke.sh

The HTTP integration harness uses a temporary copy of the server files. It does not change tracked production flags or a live server.

### Browser project and export smoke

Requires Python 3, Playwright 1.51.0, Chromium/Chrome, OpenSSL, and FFmpeg/FFprobe:

    python3 -m venv .qa-venv
    .qa-venv/bin/pip install playwright==1.51.0
    .qa-venv/bin/playwright install --with-deps chromium
    python tests/rc66_compact_qa.py

    sudo apt-get install --yes ffmpeg openssl
    .qa-venv/bin/playwright install chrome
    .qa-venv/bin/python tests/rc66_native_encoder_qa.py --engine webcodecs --format webm --browser chromium --root . --source-tree --out evidence/v10-webm

CI exact HEAD completed 6/6 jobs SUCCESS, including auth/persistence/quota/OFF gates, project localStorage/JSON, and WebCodecs + Quick Export MP4/WebM. This remains local/CI evidence, not live hosting or physical-device certification.

### Voice preview test readiness

See `qa/v10/live-site-voice-login-acceptance.md`. PR #117 is OPEN/DRAFT at exact HEAD `db1db590b6592b882e3d25d529cb9495e056e93e`; V8-5 exact-head CI passed 33/33 mocked tests (Play, local-only voice, Mute, dialogue edits, character changes, stale callbacks and API-missing fallback). Existing `qa/v8-5/voice-provider.test.js` still verifies the external provider shell remains disabled. Dialogue/character cancellation is covered, but actual `.scene` scene-picker A→B cancellation still FAILS because `.scene` is not a recognized target and no test clicks it. Browser matrix and acoustic output are not tested; mock callbacks are not proof that sound was audible.

## 4. Live domain and hosting acceptance

Target: https://64.saiba.id/. Firman reports static site installed and opening at the domain. Firman manages cPanel himself; QA does not access cPanel or handle credentials.

Independent QA runner attempted HTTP and HTTPS but could not resolve 64.saiba.id; therefore DNS/TLS, status code, certificate, redirects, live title/assets, browser console and audible playback are NOT independently verified by this session. Do not interpret the runner DNS error as a definitive site outage. Owner/Scans report the static page currently opens over HTTP and shows V5 RC.6.6 with voice status unavailable/not_connected.

When Firman authorizes a staging/live check and the QA runner can reach the host, record exact deployed commit/package digest, final URL/status, certificate, PHP version/extensions, database engine/schema version, cookie headers, Origin/CSRF behavior and server logs. Use synthetic accounts/data only. No cPanel credentials or secrets in QA artifacts.

Until then, live login, real project/character account persistence, style account save, HTTPS/TLS, hosting rewrite/deny, PHP/MySQL config, database backup/restore, production migration and physical-device validation remain BLOCKED/NOT TESTED.

## 5. Non-negotiable safety and disposition

- Backend, paid API, provider, payment and external AI calls remain OFF.
- Do not deploy, upload the QA ZIP, provision a database, apply migrations, create real user accounts, or store production secrets.
- No credentials, session tokens, user projects or private assets in CI artifacts.
- NO NOSE remains REVIEW_REQUIRED.
- CI PASS applies only to the exact tested PR SHA and named synthetic/local scope.
- Release disposition: HOLD / NOT RELEASE-READY until login UI, audible browser preview, style registry, marketplace, live TLS/runtime/database, device, security and Founder approval gates are resolved.
