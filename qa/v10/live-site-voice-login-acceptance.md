# V10 Live Site, Login UI & Browser Voice Preview — QA acceptance

**QA-only.** This is an execution checklist, not an implementation request, activation approval, deployment instruction or release certification.

## A. Exact current baseline

- Production domain: https://64.saiba.id/. Firman reports the static site is installed and opens there. Firman manages cPanel himself; QA does not access cPanel or handle credentials.
- Current reported page title: Framecraft Studio — V5 RC.6.6 Device Audit.
- PR #116 branding cleanup is separate and still draft; no redeploy was performed by QA.
- Owner/Scans reported http://64.saiba.id/ opens and shows “Suara: status unavailable · not connected”. This is owner-reported live evidence: https://github.com/firmanbijak/Framecraftmotion/issues/40#issuecomment-7715876775.
- Independent QA runner attempted both https://64.saiba.id/ and http://64.saiba.id/; both returned curl: (6) Could not resolve host: 64.saiba.id. The web fetcher also could not retrieve the URL. This is a runner-side access blocker, not proof the website is down.
- Source baseline on develop: v8/voice-provider.js is immutable disabled/not_connected; synthesize() returns {ok:false,status:"disabled",reason:"VOICE_PROVIDER_DISABLED",audio:null}. v8/voice-provider-status.js displays disabled/unavailable. index.html and dist/index.html have no speechSynthesis / SpeechSynthesisUtterance integration.
- Current `develop` / live app entrypoints still contain no login/register UI. PR #119 is OPEN/DRAFT at exact HEAD `40f5fc2e03e935a10597a981e74caaee5ca54573` and adds the dialog to its branch source + dist, but is not merged/deployed. CI auth UI coverage is static/source-bundle only; an isolated local Chromium DOM harness against the exact source rendered the dialog and verified backend-OFF fail-closed behavior. Real account transactions remain blocked while backend is OFF.
- Robert's PR #117 is OPEN / DRAFT: https://github.com/firmanbijak/Framecraftmotion/pull/117. Exact HEAD `db1db590b6592b882e3d25d529cb9495e056e93e`; base develop `4f6b3088e1c82110cce7d745a7775ea7150a4f33`; two changed files only.
- PR #117 V8-5 exact-head workflow [#49415195925](https://github.com/firmanbijak/Framecraftmotion/actions/runs/49415195925) checked out `db1db590...` and passed **33/33 Node tests**. The test file uses mocked DOM/speechSynthesis; it covers Play text selection, onstart/onend, localService-only selection, remote/unknown rejection, Mute, dialogue edits, character selection, stale callbacks, empty text and unsupported API. This is not a real browser audio session or audible-output proof.
- Source review of `v8/voice-provider-status.js`: Play reads current sceneNarration / autoStory / storyText and calls browser `speechSynthesis.speak()` only with a selected voice whose `localService === true`; no remote/unknown fallback. Mute cancels. Document input/change/click listeners cancel recognized dialogue/character targets. The provider stub remains disabled/not_connected and returns `audio: null`; no external provider/network call is introduced. The actual scene picker in `index.html` creates buttons with class `.scene` and no id/name/data marker, so scene A→B clicks are not recognized by the cancellation handler; this remains a QA FAIL.
- **QA GAP (narrowed):** dialogue edits and character changes now cancel active speech and have mock regression tests. However, the real scene-picker buttons use `.scene`; the handler only matches id/name/data markers and does not inspect the `.scene` class. A click on scene A→B therefore does not cancel the active utterance. The test suite has no actual `.scene` picker regression case.
- Additional browser compatibility gap: getVoices() is read at Play time; no voiceschanged listener is present. No cross-browser matrix or real-device sound test has been performed.
- Current status: 33/33 mock tests PASS; dialogue/character cancellation mock coverage PASS; actual scene A→B cancellation FAIL; acoustic output and real browser matrix NOT TESTED. Do not claim sound plays until a human tester hears it after an authorized deployment.

## B. Live static-site smoke (safe, no login, no state changes)

Run only when the QA runner can resolve/reach the domain.

| ID | Action | PASS evidence | Current status |
|---|---|---|---|
| LIVE-01 | Resolve DNS A/AAAA/CNAME for 64.saiba.id | Record returned records and time; no unexplained resolution failure. | BLOCKED in this runner: DNS could not resolve. |
| LIVE-02 | Open canonical HTTPS URL | Final response 200, valid trusted certificate/hostname, no redirect loop or browser warning. | NOT VERIFIED. |
| LIVE-03 | Open HTTP URL | Redirects to HTTPS without mixed-content downgrade. | NOT VERIFIED. |
| LIVE-04 | Inspect title/header/build identity | Record exact title, visible header, and deployed commit/package manifest. | Owner reports V5 RC.6.6; QA runner could not load. |
| LIVE-05 | Load application resources | Required JS/CSS/module requests succeed; no fatal console/page errors. | NOT VERIFIED live. |
| LIVE-06 | Check voice status baseline | Current UI truthfully says unavailable/not connected; no fake audio-success state. | Owner/Scans report unavailable/not_connected; not independently observed by QA runner. |
| LIVE-07 | Check login UI presence | Register/login controls exist after PR #119 is approved, merged and separately deployed by Firman. | BLOCKED — #119 UI exists only on its draft branch; current develop/live entrypoints remain without it. |

No form submission, account creation, DB write, cPanel action, migration, deployment or feature activation is part of this static smoke.

## C. Browser-native voice preview acceptance (PR #117 draft; exact-HEAD QA)

**Implementation target:** browser built-in Web Speech API (speechSynthesis / SpeechSynthesisUtterance) only. No paid provider, external TTS endpoint, API key, server secret, backend activation or network request is needed or allowed for this preview.

Current PR #117 exact HEAD: `db1db590b6592b882e3d25d529cb9495e056e93e`; V8-5 exact-head CI passed 33/33 mocked tests. Run live only after Firman independently deploys/authorizes the reviewed build. Actual audible sound requires a human tester and a real output device. A successful JS event or CI mock is not proof that sound was heard. The current `.scene` picker A→B cancellation gap remains FAIL until fixed.

| ID | Action | PASS oracle |
|---|---|---|
| VOICE-01 | Open preview and inspect browser support | speechSynthesis and SpeechSynthesisUtterance availability is detected; voices load (including async voiceschanged) or UI truthfully reports unavailable. |
| VOICE-02 | Press Play on one dialogue | User gesture starts one utterance; spoken text exactly matches the selected dialogue; language and selected character voice are correct; tester hears actual sound. |
| VOICE-03 | Press Mute during speech | Current utterance stops/silences immediately; no queued speech leaks after mute. UI state matches actual audio state. |
| VOICE-04 | Unmute and press Play again | A fresh user gesture starts one new utterance; no stale or duplicate queue. Tester hears sound. |
| VOICE-05 | Change dialogue while speaking | Old utterance is cancelled; only the new dialogue is spoken; no overlap or stale onend callback advances the wrong line. |
| VOICE-06 | Change character / voice | The next utterance uses the selected character voice and language; prior utterance is cancelled; no wrong-character voice is reused. |
| VOICE-07 | Next/sequence/stop/navigation | Sequence advances once per onend; stop, mute, scene change and navigation cancel queued/pending speech. No overlap or zombie audio. |
| VOICE-08 | Browser has no API or no available voices | Show unavailable state; disable play or explain fallback; never claim audio played; never call external provider. |
| VOICE-09 | Browser matrix | Repeat VOICE-01..08 on Chrome, Edge, Firefox, Safari desktop, Android Chrome and iOS Safari where available. Record exact browser/OS and voice availability. |
| VOICE-10 | Security/network boundary | Inspect Network panel/source: no provider/TTS request, API key, token, backend call or audio upload. Speech stays local in browser. |

**Voice evidence template:** exact PR SHA; deployed package SHA if live; date/time/timezone; OS/device; browser/version; voice name/locale; dialogue ID; Play result; audible yes/no; Mute result; dialogue-switch result; sequence/stop result; console errors; network requests. Do not record personal speech without consent.

The login/register UI is a release prerequisite. Current API tests do not satisfy this gate. Keep backend OFF until database/runtime/security checks are complete and Firman gives a separate explicit GO for the minimum staging auth/backend path. Use synthetic accounts only.

The login/register UI is a release prerequisite. Current API tests do not satisfy this gate. Keep backend OFF until database/runtime/security checks are complete and Firman gives a separate explicit GO for the minimum staging auth/backend path. Use synthetic accounts only.

| ID | Action | PASS oracle |
|---|---|---|
| AUTH-UI-01 | Open Register | Visible register page, labeled fields, keyboard/focus accessibility, validation and clear loading/error states. |
| AUTH-UI-02 | Register valid synthetic account | Server creates account; membership/tier/quota assigned server-side as Free; no client-supplied tier or quota accepted. |
| AUTH-UI-03 | Register invalid/duplicate data | Malformed email, missing fields, invalid password and duplicate email fail safely; no secrets or stack traces disclosed. |
| AUTH-UI-04 | Login valid synthetic account | Server validates credentials; /api/v9/me returns the same server-derived principal; UI never trusts user ID/tier from local input. |
| AUTH-UI-05 | Login wrong credentials | Generic safe error; no account enumeration; no session established. |
| AUTH-UI-06 | Session cookie | On HTTPS staging, verify __Host-fc_session is Secure, HttpOnly, SameSite=Strict, Path=/ and has no Domain attribute; token never appears in JS storage or logs. |
| AUTH-UI-07 | Reload / session continuity | Reload retains authenticated state only while server session is valid; expired/disabled/revoked session returns to logged-out state. |
| AUTH-UI-08 | Logout | Logout revokes server session; /me and protected route reject the old cookie; refresh cannot restore session. |
| AUTH-UI-09 | CSRF / Origin / HTTPS negative tests | Missing/invalid CSRF, mismatched Origin, HTTP/non-HTTPS and invalid session fail closed; no mutation occurs. |
| AUTH-UI-10 | Backend OFF / network failure | UI clearly says service unavailable; no fake login/register success; no local fallback that grants account access. |
| AUTH-UI-11 | Browser/device matrix | Repeat success/failure/session/logout flows on supported desktop and mobile browsers; record exact browser/OS. |

**Login evidence template:** Robert PR + exact SHA; staging URL; separate Firman GO reference; synthetic account ID only (never password); register result; login result; /me principal; cookie attribute checklist (do not copy cookie value); reload; logout/revocation; negative cases; browser/OS; logs with secrets redacted.

## E. STOP conditions

- Voice PR #117 exists but is DRAFT; 33/33 mock tests do not prove audible output, and actual scene A→B cancellation still FAILS. Do not claim voice acceptance until the scene-switch gap is fixed/verified and a human tester hears sound on an authorized live build.
- Login/register UI PR #119 exists but remains DRAFT/not deployed; backend OFF blocks real register/login/logout transactions. Do not claim end-to-end login acceptance.
- No independent live URL access → live TLS/title/asset/audio remains NOT VERIFIED.
- Backend OFF → do not submit live register/login or persistence requests.
- No explicit Firman GO → do not enable backend, create DB, migrate, or test paid/provider flows.
- Voice API unavailable/empty voice list → truthful unavailable state; no external provider fallback.
- Any wrong-owner access, CSRF/Origin bypass, leaked secret, false audio success, stale/overlapping speech, uncancelled speech after dialogue change, or test SHA drift → FAIL and stop.
- NO NOSE remains REVIEW_REQUIRED.

Current disposition: **HOLD / NOT RELEASE-READY**. Backend, paid API, provider and payment remain OFF. No deploy, merge, cPanel access, DB provisioning, migration or activation by QA.
