# V8-4 — Dialog timing and subtitle model

**Module:** M26 — `js/voice-dialog-timing.js` v1.0.4
**Status:** deterministic estimate integrated into the root main-UI candidate; review required.
**Baseline:** `develop` at `97fa654c539343e0f4e5d3080360b30935c5408d`.

## Scope

This slice accepts ordered text turns and calculates an estimated duration, start/end time, and one subtitle cue for each turn. It is a pure model/calculation module. It does not generate, decode, play, upload, store, or synchronize audio; it does not change the project schema, narration, renderer, or export pipeline.

The latest Founder instruction identifies this work as V8-4. An earlier V8 preparation note numbered timing/subtitles V8-06; that older planning label is superseded for this task. The separate V8-5 provider-shell branch is not part of this change.

## Input contract

```js
{
  rateWpm: 120, // optional; default 150, integer 60..300
  gapMs: 100,  // optional; default 0, integer 0..5000
  turns: [
    { id: 'line-1', speaker: 'speaker-a', text: 'Halo dunia semua', subtitleText: 'Halo, dunia!' },
    { id: 'line-2', speaker: 'speaker-b', text: 'Apa kabar?', rateWpm: 120 }
  ]
}
```

- `turns` must contain 1–100 dense entries in the authored array order.
- Every turn requires a unique `id` of 1–64 ASCII letters/digits (starting with a letter/digit; later characters may also be `.`, `_`, `:`, or `-`), a `speaker` identifier of 1–48 ASCII letters/digits (starting with a letter/digit; later characters may also be `.`, `_`, or `-`), and non-empty plain-text `text`.
- Blank dialogue text is rejected with `EMPTY_DIALOGUE`; a blank supplied `subtitleText` is rejected with `EMPTY_SUBTITLE`.
- Optional `subtitleText` overrides only the displayed cue copy; timing and word count continue to use `text`. If omitted, the trimmed `text` is used for the cue.
- Optional per-turn `rateWpm` overrides the top-level rate.
- Unknown fields, accessors, symbol properties, sparse arrays, non-plain turn records, invalid bounds, duplicate IDs, and unreadable input fail closed. Enumerable own data values are snapshotted once before calculation; no partial schedule is returned.
- Text is trimmed at the edges for the subtitle; internal whitespace is retained. Tabs, LF and CR are allowed inside dialogue text. Other C0 controls, DEL/C1 controls and malformed UTF-16 surrogate sequences are rejected; valid supplementary Unicode characters are retained.

## Calculation

Word count is the number of whitespace-delimited tokens in trimmed dialogue `text`. The cue uses trimmed `subtitleText` when supplied, otherwise trimmed `text`. This is a deterministic planning estimate, not language-aware phoneme analysis. Languages/scripts that do not separate words with whitespace need a later locale-aware contract and must not treat this estimate as measured speech duration.

For each turn:

`durationMs = ceil(wordCount × 60,000 / rateWpm)`

`startMs = previousEndMs + gapMs` (the first turn starts at 0)
`endMs = startMs + durationMs`

`subtitle = { text, startMs, endMs }`

`order` is the 1-based position in the input array. `totalDurationMs` is the last turn's end time; inter-turn gaps are included in subsequent start times. There is no trailing gap.

## Fail-closed limits

- 60–300 words/minute; default 150.
- 0–5,000 ms inter-turn gap; default 0.
- 1–100 turns; dialogue text and any supplied `subtitleText` each allow 1–4,000 UTF-16 code units per turn.
- At most 1,000 whitespace tokens per turn.
- Timeline including gaps cannot exceed 3,600,000 ms.
- Invalid/unreadable input returns `{ ok: false, status: 'BLOCKED', code }` with no `turns` property.

A successful calculation returns `status: 'ESTIMATED'`, identifies its method, and explicitly sets `audioMeasured`, `audioGenerated`, and `providerConnected` to `false`. A successful estimate is not evidence of actual audio duration or synchronization quality.

## Acceptance boundary

The focused Node suite covers arithmetic, sequence/gap behavior, independent subtitle copy, validation, atomic rejection, accessor avoidance, symbol and non-enumerable property rejection, sparse/decorated arrays, limits, immutability, and absence of provider/network/audio/browser/persistence hooks. CI is scoped to these new V8-4 paths.

NO NOSE remains `REVIEW_REQUIRED`. Independent review is still required. Paid/provider/API/key/backend, audio generation/playback, persistence, project migration, renderer integration, and export integration remain OFF / NOT IMPLEMENTED. No merge is authorized by this document.


## Main UI integration (draft)

- The root application `index.html` loads the existing timing model once and mounts a compact timing/subtitle panel in the **Scene & batch** page.
- The timing panel reads ordered turns from the existing V8-3 two-character editor mounted at `#fc-dialog-editor` by PR #98. It does not create a second dialogue textarea or duplicate the editor.
- The panel exposes only WPM and inter-turn gap controls, then displays the estimated timeline and subtitle cues from the existing M26 engine.
- If the V8-3 editor is absent, a turn is blank, the editor structure is invalid, or the turn count exceeds 100, timing is BLOCKED and no partial schedule is displayed.
- The UI is page-memory-only. It does not modify scene narration, project JSON, localStorage, IndexedDB or any server store. Recalculate after editing the existing editor.
- The result remains `ESTIMATED`, not measured speech. No audio is generated, decoded, played, uploaded or synchronized; no provider is connected.
- PR #102 is timing-only and relies on the separate V8-3 editor in PR #98 for its dialogue input. `dist/index.html` and the V6 assembler remain unchanged.

The main-UI integration suite checks script order, single-load wiring, reuse of ordered editor turns, estimate arithmetic, subtitle output, missing-editor/blank/limit rejection, absence of a second dialogue field, and absence of network/audio/provider/storage/payment paths.
