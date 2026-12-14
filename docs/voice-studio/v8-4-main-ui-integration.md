# V8-4 — Main UI timing/subtitle integration

Status: draft integration on the existing V8-3 main-UI PR; not merged or released.

## Wiring
- Reuses the V8-3 editor mounted at #fc-dialog-editor; no duplicate editor model or second editor surface is created.
- Loads js/voice-dialog-timing.js and js/dialog-timing-ui.js after the existing deferred js/dialog-editor.js script.
- The adapter reads current speaker labels and turn fields from the editor DOM only when the user selects "Hitung durasi & subtitle".
- Rate is bounded by the V8-4 model (60–300 words/minute); inter-turn gap is bounded (0–5,000 ms). Invalid/missing editor state or model results clear prior output and remain BLOCKED.
- Subtitle text defaults to the trimmed dialogue text. Each result shows estimated start/end and duration for one turn.

## Safety boundary
- Text-only estimation from whitespace token count and WPM; this is not measured audio timing.
- No audio generation/playback, speech synthesis, provider connection, network, backend, payment, paid API, credentials or browser API keys.
- Dialogue and results remain in page memory. They are not written to project/local storage or exported.
- M20 remains DENY_ALL; NO NOSE remains REVIEW_REQUIRED. No visual/rig review or approval is claimed.

## Focused verification
- node --check js/dialog-editor.js
- node --check js/voice-dialog-timing.js
- node --check js/dialog-timing-ui.js
- node --test qa/v8-3/dialog-editor/dialog-editor.test.js qa/v8-3/dialog-editor/main-ui-integration.test.js qa/v8-4/dialog-timing/voice-dialog-timing.test.js qa/v8-4/dialog-timing/main-ui-integration.test.js

The PR workflow checks the exact PR-head checkout. Draft only; no merge or deployment.
