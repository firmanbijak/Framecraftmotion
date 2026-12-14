# V8-3 — Simple Dialog Editor

Status: V8-3 editor is integrated into the root main-UI candidate in a separate draft PR; not merged or released.

## Scope

- Two editable character labels and an ordered list of dialogue turns.
- Add and remove turns; each turn can select either character.
- Plain-text dialogue field per turn.
- Speaker labels are single-line, non-empty trimmed text with an 80 UTF-8 byte limit; Unicode control/format characters (Cc/Cf), line/paragraph separators, the combining grapheme joiner, markup, URI-like values, and URI schemes including scheme-only forms (for example, `http:`) are rejected. Ordinary descriptive labels such as "Voice: Warm" remain valid. Duplicate detection is case-insensitive after NFC normalization; the accepted display spelling is preserved.
- Starts with one turn per character; new turns alternate speakers.
- Resource bounds match V8-1: at most 500 turns and 2,000 characters per dialogue turn; at the turn limit the add action is visibly disabled with a clear notice, and over-limit updates are rejected without changing state.

The standalone page remains `v8/dialog-editor.html`; its model and UI are in `js/dialog-editor.js`. The root main UI reuses that same editor module in the Scene & batch page. V8-4 timing is layered on the existing editor DOM by `js/dialog-timing-ui.js` and the canonical `js/voice-dialog-timing.js` model.

## Safety boundary

- **M20: DENY_ALL.** Speaker IDs are temporary local labels, not Character DNA asset IDs. No asset lookup, authorization, import, or use occurs.
- **NO NOSE: REVIEW_REQUIRED.** No visual or rig inspection is performed; no approval is implied.
- Dialogue and names exist only in page memory and are cleared on destroy/reload. Re-render scrubs replaced turn controls before detaching them; `destroy()` scrubs the remaining retained DOM nodes. Mounting again on the same root destroys the previous instance and scrubs its retained values before replacement; an invalid remount attempt fails before teardown and leaves the current instance intact. No persistence, project write, upload, clipboard, network, provider, backend, payment, or paid API path exists.
- Input is rendered as inert text; no HTML parsing or dynamic code execution is used. The page CSP denies connections and external resources.
- Invalid IDs, invalid names, unavailable mount prerequisites, and post-destroy operations fail closed.

## Focused verification

```sh
node --check js/dialog-editor.js
node --test qa/v8-3/dialog-editor/dialog-editor.test.js
```

The scoped suite covers the two-character model, add/remove, per-turn speaker selection, dialogue text, UI wiring, keyboard focus after turn removal, invalid input, teardown including scrubbing retained DOM references, and static no-network/no-storage constraints. The turn list itself is not a live region; the dedicated polite status region announces discrete actions and validation errors, not every valid dialogue keystroke. Adding a turn through the UI moves keyboard focus to its new dialogue field. Removing a turn through either the UI or controller returns focus to the next available turn control, or to the add action when the list becomes empty. Programmatic controller updates preserve focus on the same turn control when it remains available. Deleting a turn restores focus to the next turn only when the deleted turn owned the active control (or the UI delete action was activated). If a controller removes a different turn, focus stays on the still-active control, including in another mounted editor. It is not independent acceptance, visual/rig review, full V8 integration, or release certification.

## Main UI integration (draft)

- The root application entry `index.html` mounts the existing editor in the **Scene & batch** workflow under `#fc-dialog-editor` and loads `js/dialog-editor.js` once with `defer`.
- The integration reuses the existing V8-3 module; it does not duplicate editor logic or change the standalone `v8/dialog-editor.html` test page.
- This is an isolated local editor/timing surface only. Dialogue and estimates remain in page memory and are not connected to scene/project state, localStorage, IndexedDB, upload, network, provider, backend, payment or paid APIs.
- V8-4 timing uses bounded word-count/WPM estimates and emits one subtitle cue per turn using the dialogue text. It does not measure or generate audio; changing dialogue/settings invalidates the previous result.
- `dist/index.html` and the V6 assembler are intentionally unchanged in this scoped root-UI integration. This PR is not a full V6 distribution rebuild, independent acceptance, NO NOSE visual/rig review, or release certification.
