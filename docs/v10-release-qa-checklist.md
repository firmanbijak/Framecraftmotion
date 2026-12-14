# V10 Release QA Checklist — draft / evidence only

**Baseline:** develop @ 4f6b3088e1c82110cce7d745a7775ea7150a4f33 (merge PR #110)

**Purpose:** bounded QA checklist and repeatable local/CI tests. This document is not a release approval, deployment instruction, backend activation request, or V10 feature-completion claim.

## 1. Release boundary and current facts

- PR #110 is merged to develop; this checklist is based on its exact merge commit.
- server/v9/provider-config.php keeps backend, paid API, and provider flags hard OFF. No payment/provider call or production DB connection is authorized.
- index.html and dist/index.html still identify as V5 RC.6.6; there is no approved V10 production package manifest. The setup-native.py --qa-only archive is explicitly internal QA only and must never be deployed.
- The existing installation guide is a separate draft in PR #112. This PR adds QA evidence only.
- The Master PRD defines V10 as Character & Style Marketplace. The current tree has no marketplace listing, moderation, purchase, entitlement, transaction, refund, revenue-share, or payout implementation. V10 marketplace acceptance is therefore NOT IMPLEMENTED / NOT TESTED.
- The inspected app page has no login UI integration. Auth API contracts exist, but they are not a user-facing login workflow in the current index.html.

Status vocabulary: PASS means the named test ran and met its oracle on the recorded SHA; FAIL means a test ran and failed; BLOCKED means a prerequisite or implementation is unavailable; NOT TESTED means no execution evidence exists. No hosting-dependent check may be promoted from BLOCKED/NOT TESTED to PASS by a local fixture.

## 2. Test checklist

| ID | Flow | Local / CI test and PASS oracle | Current release status |
|---|---|---|---|
| PRJ-01 | Local project save/reload | tests/rc66_compact_qa.py: real browser storage on packaged dist/index.html; save, reload, import/export JSON, preserve project fields and character/style references, reject malformed imports without overwriting existing data. PASS only if the script completes on the exact CI SHA. | CI execution required; does not prove account sync. |
| PRJ-02 | Server project persistence | qa/v9/persistence/persistence-store.test.php and qa/v9/persistence/http-integration.test.php: owner-scoped project create/read/update, exact Origin/CSRF/session, invalid input rejection, no quota consumption. | Isolated SQLite/MySQL CI only; live API BLOCKED while backend is OFF. |
| AUTH-01 | Register/login/session/logout | qa/v9/auth-membership.test.php and qa/v9/persistence/http-integration.test.php: Free-only registration, login, server-derived principal, opaque __Host-fc_session, CSRF, /me, logout/revocation, invalid/expired/disabled session rejection. | API contract test only; no login UI and no live hosting test. |
| STYLE-01 | Save/list personal style | qa/v9/persistence/persistence-store.test.php verifies style writes remain rejected; js/storage.js requires an authoritative account service and has no localStorage fallback. | BLOCKED for positive save/list: production pattern registry is empty/unapproved; endpoint rejects style writes. A policy test is not proof of a saved style. |
| CHAR-01 | Save/read/update character | qa/v9/persistence/persistence-store.test.php, qa/v9/persistence/persistence-auth-quota.integration.test.php, and MySQL integration: schema validation, owner scoping, immutable character ID on update, atomic character slot reservation and rollback. | Isolated CI only. API-created characters remain REVIEW_REQUIRED; not visual/rig approval and not a live account UI test. |
| QUOTA-01 | Tier policy | backend/v9/tests/quota_policy_test.php: independent character/style buckets and Reguler 5, Creator 15, Pro 30 limits. | Unit/policy test only; no paid entitlement is granted. |
| QUOTA-02 | Character reservation | qa/v9/persistence/persistence-auth-quota.integration.test.php and disposable MySQL integration: exact cap, over-cap rejection, update without double reservation, insert-failure rollback, and concurrent final-slot race. | Isolated CI only; real-host DB locking/configuration BLOCKED. Style persistence remains blocked. |
| EXP-01 | Native video export | tests/rc66_native_encoder_qa.py with webcodecs MP4/WebM: actual browser UI output, expected dimensions/FPS/frame count/PTS/duration, independent FFmpeg/FFprobe decode, project/settings preservation, cancel/retry, no partial output. | CI browser/desktop emulation only; physical devices and public HTTPS hosting NOT TESTED. |
| EXP-02 | Quick Export | Same test with realtime MP4/WebM: explicit MediaRecorder path, browser-reported MIME/container disclosure, measured timing, decode, cancellation/retry and project preservation. | CI browser/desktop emulation only; not frame-exact and not physical-device certification. |
| EXP-03 | Project JSON backup | Covered by tests/rc66_compact_qa.py: actual download/import roundtrip and preservation of project plus embedded character/style references. | Local browser CI only; not server backup/restore. |
| HOST-01 | Real domain and TLS | Verify real domain, trusted certificate, HTTPS redirect, __Host-fc_session Secure/HttpOnly/SameSite=Strict/Path=/, exact FC_APP_ORIGIN, rewrite and deny rules. | BLOCKED — Firman has not specified domain or hosting. |
| HOST-02 | Real PHP/MySQL deployment | Verify PHP 8.1+, PDO MySQL, InnoDB schemas, server environment, secret storage, owner isolation, live auth/persistence, backup/restore and approved migration plan. | BLOCKED — no hosting/database details; no provisioning or migration authorized. |
| DEVICE-01 | Physical-device workflow/export | Actual Android/iPhone/iPad and desktop browsers; record model, OS, browser, codec, duration, memory/thermal and failures. | NOT TESTED — CI emulation is not hardware evidence. |
| MKT-01..06 | V10 marketplace | Catalog, listing/moderation, purchase/entitlement, version/license, revenue ledger/refund/payout, admin moderation and audit. | NOT IMPLEMENTED / NOT TESTED in this baseline. No payments or provider activity. |

## 3. Repeatable local commands

### PHP and SQLite contracts

Requires PHP 8.1+ with PDO SQLite:

    bash qa/v10/release-smoke.sh

The script runs syntax checks, auth/session tests, project/style/character persistence boundary tests, character quota integration, quota policy tests, and asserts that production backend/paid/provider gates remain OFF.

### Optional disposable MySQL + HTTP integration

Only use a disposable local MySQL 8 database named framecraft_test bound to loopback, with test-only root credentials. The tests reject any other DSN/host/database. Never point these variables at production.

    export FC_TEST_DB_DSN='mysql:host=127.0.0.1;port=3306;dbname=framecraft_test;charset=utf8mb4'
    export FC_TEST_DB_USER='root'
    export FC_TEST_DB_PASSWORD='root'
    export FC_TEST_DB_DISPOSABLE='1'
    bash qa/v10/release-smoke.sh

The HTTP integration harness uses a temporary copy of the server files to exercise enabled-route behavior. It does not change the tracked provider-config.php, production flags, or a live server.

### Browser project and export smoke

Requires Python 3, Playwright 1.51.0, Chromium/Chrome, OpenSSL, and FFmpeg/FFprobe:

    python3 -m venv .qa-venv
    .qa-venv/bin/pip install playwright==1.51.0
    .qa-venv/bin/playwright install --with-deps chromium
    python tests/rc66_compact_qa.py

    sudo apt-get install --yes ffmpeg openssl
    .qa-venv/bin/playwright install chrome
    .qa-venv/bin/python tests/rc66_native_encoder_qa.py --engine webcodecs --format webm --browser chromium --root . --source-tree --out evidence/v10-webm

CI runs the export script against the full checked-out source tree across WebCodecs and explicit realtime modes for MP4 and WebM. Source-tree mode serves the referenced js/ and v8/ modules and fails if a required app script returns HTTP 404. The separate setup-native.py --qa-only ZIP remains internal QA only (distribution_approved=false), not a release artifact; it is not used as a substitute for the full app tree.

## 4. Hosting acceptance still required

When Firman supplies the domain and hosting and separately authorizes a staging test, repeat the API and browser flows against that exact trusted HTTPS origin. Record the exact deployed commit/package digest, PHP version/extensions, database engine/schema version, cookie headers, Origin/CSRF behavior, server-side logs, and rollback target. Use synthetic test accounts and synthetic data only.

Until then, these remain BLOCKED/NOT TESTED: live login, real project/character account persistence, style account save, actual domain TLS, hosting rewrite/deny behavior, PHP/MySQL configuration, database backup/restore, production migration, and physical-device validation.

## 5. Non-negotiable safety and disposition

- Backend, paid API, provider, payment, and external AI calls remain OFF.
- Do not deploy, upload the QA ZIP, provision a database, apply migrations, create real user accounts, or store production secrets.
- No credentials, session tokens, user projects, or private assets in CI artifacts.
- NO NOSE remains REVIEW_REQUIRED.
- CI PASS applies only to the exact tested PR SHA and only to the named synthetic/local test scope.
- Release disposition: HOLD / NOT RELEASE-READY until the missing hosting, UI, style registry, V10 marketplace, device, security, and Founder approval gates are resolved.
