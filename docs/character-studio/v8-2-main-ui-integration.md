# V8-2 — Main UI integration

## Scope

The main Framecraft UI receives a compact **Profil suara per karakter** panel in the assembled `dist/index.html`. It reuses the existing V8-2 validator in `js/character-voice-profile.js`; it does not fork or weaken the profile schema.

## Behavior

- The user may paste a single V8-2 profile JSON and run a local structural validation.
- Missing or malformed profiles remain `NONAKTIF`.
- A structurally valid profile also remains `NONAKTIF` because the current Character DNA model has no trusted active-character resolver: `authorize()` denies access and `resolveProjectReference()` returns unavailable.
- The UI never derives an expected character reference from the untrusted profile. Exact per-character matching can only occur when a trusted Character DNA reference is supplied by a future authorized host.
- Even a matching profile remains disabled while voice provider, backend, and payment are OFF. There is no TTS, audio playback, network request, upload, persistence, or provider call.
- Profile text stays in the current tab's memory and can be cleared; it is not saved to project data or browser storage.

## Safety

- M20 authority: `DENY_ALL`.
- NO NOSE: `REVIEW_REQUIRED`.
- Paid/provider/backend/payment: `OFF`.
- No API key, token, credential, or secret is added to browser code or committed.
- This is a UI/validation integration, not activation of voice generation or proof of visual/rig approval.

## Build and tests

`tools/assemble-v6-s1.py` appends the existing V8-2 profile model and the new UI adapter to the main assembled application. The focused workflow checks the existing V8-2 profile suite, UI fail-closed cases, V7-7 integration preflight, and byte-for-byte assembler parity with `dist/index.html`.
