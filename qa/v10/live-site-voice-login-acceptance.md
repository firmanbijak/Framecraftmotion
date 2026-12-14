# V10 Live Site, Login UI & Browser Voice Preview — QA acceptance

**QA-only.** This is an execution checklist, not an implementation request, activation approval, deployment instruction or release certification.

## A. Exact current baseline

- Production domain: https://64.saiba.id/. Firman reports the static site is installed and opens there. Firman manages cPanel himself; QA does not access cPanel or handle credentials.
- Current reported page title: Framecraft Studio — V5 RC.6.6 Device Audit.
- PR #116 branding cleanup is separate and still draft; no redeploy was performed by QA.
- Owner/Scans reported http://64.saiba.id/ opens and shows “Suara: status unavailable · not connected”. This is owner-reported live evidence: https://github.com/firmanbijak/Framecraftmotion/issues/40#issuecomment-7715876775.
- Independent QA runner attempted both https://64.saiba.id/ and http://64.saiba.id/; both returned curl: (6) Could not resolve host: 64.saiba.id. The web fetcher also could not retrieve the URL. This is a runner-side access blocker, not proof the website is down.
- Source baseline on develop: v8/voice-provider.js is immutable disabled/not_connected; synthesize() returns {ok:false,status:"disabled",reason:"VOICE_PROVIDER_DISABLED",audio:null}. v8/voice-provider-status.js displays disabled/unavailable. index.html and dist/index.html have no speechSynthesis / SpeechSynthesisUtterance integration.
- Current app entrypoints contain no login/register form or login UI. Auth API/service contracts are not a substitute for the missing UI.
- Robert's PR #117 is OPEN / DRAFT: https://github.com/firmanbijak/Framecraftmotion/pull/117. Exact HEAD 2d2b03a20f23b7d3f7a19324d0c178d758023281; base develop 4f6b3088e1c82110cce7d745a7775ea7150a4f33; two changed files only.
- PR #117 V8-5 workflow 49409509738 completed SUCCESS; Node test suite reports 28 tests, 28 pass, 0 fail. The new browser-speech-preview.test.js uses mocked DOM/speechSynthesis; it tests Play text selection, onstart/onend, mute/unmute, empty text and unsupported API. This is not a real browser or audible-output test. The latest PR commit only changes the test phrase to “Framecraft preview audio test” and asserts rate/pitch/volume; the voice implementation is unchanged.
- Source review of v8/voice-provider-status.js: Play reads current sceneNarration / autoStory / storyText and calls speechSynthesis.cancel() before a new utterance; Mute toggles and cancels. The provider stub remains disabled/not_connected and still returns audio:null. The new UI does not call an external provider or network API.
- **QA GAP:** there is no listener for scene/dialogue selection or sceneNarration input changes. synthesis.cancel() is only called by Play and Mute. If the user changes dialogue while speech is active, the previous utterance may continue. The new test file has no dialogue-switch-while-speaking regression case.
- Additional browser compatibility gap: getVoices() is read at Play time; no voiceschanged listener is present. No cross-browser matrix or real-device sound test has been performed.
- Current status: mock control tests PASS; dialogue-switch acceptance GAP; actual audible preview remains NOT TESTED. Do not claim sound plays until a human tester hears it after an authorized deployment.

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
| LIVE-07 | Check login UI presence | Register/login controls exist only after Robert's reviewed UI PR is deployed by Firman. | BLOCKED — UI not present in current develop entrypoints. |

No form submission, account creation, DB write, cPanel action, migration, deployment or feature activation is part of this static smoke.

## C. Browser-native voice preview acceptance (after Robert's PR)

**Implementation target:** browser built-in Web Speech API (speechSynthesis / SpeechSynthesisUtterance) only. No paid provider, external TTS endpoint, API key, server secret, backend activation or network request is needed or allowed for this preview.

Run on the exact Robert PR HEAD first in local/CI; run live only after Firman independently deploys/authorizes that reviewed build. Actual audible sound requires a human tester and a real output device. A successful JS event or a CI mock is not proof that sound was heard.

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

## D. Login/register UI acceptance (after Robert's PR and separate backend GO)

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

- Voice PR #117 exists but is DRAFT; its mock tests do not prove audible output. Do not claim voice PASS until dialogue-switch gap is fixed/verified and a human tester hears sound on an authorized live build.
- Login/register UI PR remains absent; do not claim login UI PASS.
- No independent live URL access → live TLS/title/asset/audio remains NOT VERIFIED.
- Backend OFF → do not submit live register/login or persistence requests.
- No explicit Firman GO → do not enable backend, create DB, migrate, or test paid/provider flows.
- Voice API unavailable/empty voice list → truthful unavailable state; no external provider fallback.
- Any wrong-owner access, CSRF/Origin bypass, leaked secret, false audio success, stale/overlapping speech, uncancelled speech after dialogue change, or test SHA drift → FAIL and stop.
- NO NOSE remains REVIEW_REQUIRED.

Current disposition: **HOLD / NOT RELEASE-READY**. Backend, paid API, provider and payment remain OFF. No deploy, merge, cPanel access, DB provisioning, migration or activation by QA.
