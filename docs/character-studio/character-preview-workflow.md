# V7-3 / M22 — Character Preview Gate

Status: partial implementation; actual-rig rendering is BLOCKED. This document is not an acceptance sign-off.

## Implemented on the V7-3 branch

js/character-preview.js adds a read-only M22 controller and a status panel mounted in .page-preview.

- A candidate envelope is accepted only as plain data with candidateId, sessionId, and raw assetJSON. Accessors, unknown keys, and non-plain objects are rejected without invoking getters.
- The DNA snapshot is parsed, serialized, and parsed again through M20. Candidate/session identifiers are displayed as unverified claims; M22 does not mint a stable asset ID.
- setSavedVersion() calls M20's exact-version resolver and requires its read authority. It never falls back to latest, a name match, or a caller-supplied asset object.
- preview() can prepare a metadata-only pose × expression matrix, bounded to 4 poses × 6 expressions (24 tiles). Over-limit sheets are rejected without silent truncation.
- Because the trusted preview prerequisites are absent, every planned tile is BLOCKED, has no image URL, and is not represented as a rendered result. The actual-rig render button remains disabled.
- Cancel/close only clear transient M22 state. No project, character asset, style record, or storage state is written.

## Explicitly not implemented

- No public configureRuntime() or caller-supplied renderer adapter exists.
- M22 does not execute FC_CHARACTER_SOURCE, construct a new iframe, call the M12 scene renderer, create image/object URLs, or substitute a generic/fallback character.
- M21 Character Studio v7 provides an immutable raw-DNA candidate/session handoff to M22; the handoff is session-scoped and identity remains unverified.
- No actual pose/expression image is produced. A metadata matrix is not a rig preview.

## Current blockers against the branch base

- V7-2 PR #77 is merged to develop at `45f371d4a3adc4852cc426466df43966b1613604`. However, M21 v7 `createSession().getState()` exposes `candidateSummary`, not an immutable raw-DNA snapshot/session handoff; M22 does not infer or construct a bridge from that summary.
- M20 reports compatibility: unavailable.
- M20 authorize() denies read/use; candidate preview therefore remains blocked.
- M20 resolveProjectReference() returns unavailable; exact saved-version preview remains blocked with no latest-version fallback.
- M11 contains the trusted FC_CHARACTER_SOURCE / FCCharacter v1.5 source, but there is no ratified exact M20-to-M11 compatibility registry or canonical mapping from DNA descriptors/proportions to the rig's bounded numeric parameters.
- M12's private preview helper is scene-oriented; it does not expose a character-specific preview lifecycle API.
- M20 noNoseStatus() remains REVIEW_REQUIRED. No visual NO NOSE pass is claimed.
- M20 resource limits remain PROPOSED_NOT_RATIFIED; M22's 4×6 ceiling is a local technical safeguard, not an account quota or ratified product limit.

## Safety boundaries

M22 has no dynamic code execution, network, backend/provider, billing, upload, project mutation, storage write, or thumbnail-save path. Candidate/session values are claims until a trusted M21 bridge exists. No visual or ownership approval is inferred from structural validation.

## Technical matrix limits

- Maximum 4 poses × 6 expressions (24 tiles).
- Larger sheets are rejected; no silent truncation.
- Planned tiles remain BLOCKED until M20 authority/compatibility, an approved M21 immutable handoff, and a trusted M11 DNA adapter are available.

These are implementation safeguards only, not account quotas.


## M22 metadata inspection coverage and source binding (v1.2.0)

The controller now exposes six DNA inspection categories: silhouette, proportions, face, clothing/accessories, hands/fingers/wrists, and palette. Each category reports descriptor presence separately from rendering: `descriptorStatus` is metadata availability, `renderStatus` remains `NOT_RENDERED`, and `visualReviewStatus` remains `REVIEW_REQUIRED`. The panel labels this section as metadata-only.

The top-level `renderStatus` distinguishes `NOT_STARTED`, `BLOCKED_DEPENDENCY`, `BLOCKED_INPUT`, `UNSUPPORTED`, `CANCELLED`, and `CLOSED` from the independent artistic-review state. Every planned tile carries a frozen source identity and generation: candidate/session claims remain `UNVERIFIED`; saved versions are labelled only when M20 returns an exact version. Replacing an input clears the prior matrix before the new one is shown.

This increment does **not** activate a renderer or satisfy actual-rig acceptance. M20 compatibility/authority, the M21 immutable handoff, the canonical DNA-to-M11 mapping, and an approved M12 character-preview lifecycle remain blockers. NO NOSE remains `REVIEW_REQUIRED`.

## Previous QA baseline (v1.2.0; not this revision)

The earlier GitHub Actions run on code HEAD c47fc5f642eaa982492f2f3375ce78ff13892682 completed successfully (run 49109960142). It verifies only the earlier seven-test baseline, not the v1.2.0 metadata/provenance increment:

- node --check for M22 source and tests — PASS.
- M22 unit tests — 7/7 PASS.
- Canonical assembler rebuild — PASS.
- Rebuilt output vs committed dist/index.html — exact match.
- git diff --check — PASS.

The v1.2.0 run above is historical evidence only. The v1.3.0 lifecycle changes require the single final verification on the new exact PR HEAD; this older run must not be reused as current acceptance evidence.

Actual browser rendering, visual NO NOSE inspection, responsive/mobile/physical-device testing, M21 immutable-handoff integration, exact saved-version authority, and independent security review remain NOT RUN / BLOCKED. Merge remains Firman's decision.


## M22 lifecycle hardening (v1.3.0)

- Replacing an input clears the prior exact-version resolver diagnostic as well as candidate, saved-version, tile and inspection state; a failed lookup cannot leave a stale blocker label on a new candidate.
- Closing the controller releases all candidate-derived inspection descriptors and palette metadata, clears transient tiles and resolver state, and emits the cleared terminal state to current subscribers.
- A closed controller remains terminal: later candidate or saved-version input attempts return `CLOSED` and cannot reopen or repopulate the session.
- The dedicated workflow now runs once for the PR-head synchronization event; the duplicate branch-push trigger is removed so the requested final verification is one exact-HEAD pass.

This lifecycle increment does not activate rendering or change any M20/M21/M11/M12 contract. Actual-rig rendering remains BLOCKED; NO NOSE remains `REVIEW_REQUIRED`.


## M22 interaction and stale-matrix correction (v1.4.0)

- The panel exposes **Batalkan matriks** only while a metadata-only pose/expression matrix exists. Cancellation marks those tiles CANCELLED; it does not invoke or imply an actual rig render.
- Refreshing prerequisites advances the generation and clears the previous matrix so stale tiles cannot remain displayed as current.
- A valid DNA candidate with an empty pose list is reported as unsupported sheet input, not as an unavailable external dependency.
- The actual-rig render control remains disabled. M20/M21/M11/M12 contracts, authority, and compatibility policy are unchanged; NO NOSE remains `REVIEW_REQUIRED`.


## M22 cancellation state guard (v1.5.0)

- Calling `controller.cancel()` without an active metadata matrix is a no-op. Empty, unsupported, or refreshed states do not become falsely `CANCELLED`, and the generation is not advanced.
- Cancelling an existing metadata matrix marks its tiles `CANCELLED`; repeating the same cancellation is idempotent and does not advance the generation again.
- This guard changes only transient matrix lifecycle semantics. It does not enable rendering, alter M20/M21/M11/M12 contracts, or change visual review. Actual-rig remains BLOCKED and NO NOSE remains `REVIEW_REQUIRED`.


## M22 strict NO NOSE evidence boundary (v1.6.0)

M22 validates the complete M20 NO NOSE response at candidate intake, exact-version intake, and immediately before metadata-matrix planning. Only a plain data record with exactly two own enumerable data fields is accepted: `status: REVIEW_REQUIRED` and a non-empty `reason` no larger than 512 UTF-8 bytes. Accessors, extra/symbol keys, malformed records, proxy-inspection failures, oversized reasons, thrown verifiers, and any other status are rejected fail-closed without reading accessor values.

A later verifier result that drifts from `REVIEW_REQUIRED` blocks planning and produces no tiles. This does not constitute visual approval: NO NOSE remains `REVIEW_REQUIRED`, actual-rig rendering remains HOLD, and the renderer remains disabled pending a ratified rig contract.


## M22 M20 authorization response boundary (v1.7.0)

M22 now reads M20 `authorize(snapshot, action)` results through a strict plain-data boundary for both `read` and `use`. The response must contain an own enumerable data property `allowed` whose value is boolean. Only the optional `status` and `reason` data fields are accepted; symbols, unknown keys, custom prototypes, accessors, malformed descriptors, and throwing proxy traps are denied without invoking property getters. Native plain objects from another JavaScript realm and null-prototype records remain supported.

Status text is bounded before it enters diagnostics. A missing, blank, or oversized reason is replaced with a neutral bounded message; a malformed decision never grants access. The saved-version path uses the same reader as candidate readiness, so a getter or proxy cannot turn a denied read into an accepted saved version.

This is defensive response validation only. It does not change M20 policy, grant read/use authority, add a candidate bridge, enable a renderer, or alter the actual-rig HOLD. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M22 M20 exact-version resolver response boundary (v1.8.0)

The exact-version resolver result is treated as untrusted data before any field is read. It must be a plain same-realm or null-prototype record with an own enumerable data `status` field. Only `status`, optional bounded text `reason`, and one payload field (`assetJSON`, `assetJson`, or an M20-issued `asset`) are accepted. Accessors, symbols, unknown fields, custom prototypes, proxy inspection failures, malformed status/reason values, missing payloads, and multiple payload aliases are rejected fail-closed without invoking property getters.

An unavailable status remains unavailable and never falls back to a latest asset. This validates only the resolver response shape; it does not grant M20 read/use authority, establish exact-version ownership, enable a renderer, or alter the actual-rig HOLD. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.

## M22 M20 resolver and authorization field bounds (v1.9.0)

M22 now rejects present-but-blank or oversized authorization status text instead of silently substituting a default status while preserving a positive `allowed` value. A present status must be non-empty and no larger than 128 UTF-8 bytes; malformed status responses remain `MALFORMED` and cannot grant read/use access.

Exact-version resolver status is bounded to 1–32 UTF-8 bytes, and an optional reason must be non-empty and no larger than 512 UTF-8 bytes. A resolved response must carry exactly one snapshot; an unavailable/unknown status must carry none. `assetJSON`/`assetJson` must be JSON strings, while `asset` may be a string or object DNA accepted by M20 serialization. Wrong payload types, inconsistent status/payload pairs, and malformed reason/status values fail closed before authority or NO NOSE checks.

This increment only tightens the existing M20 read boundary. It does not change M20 policy, grant authority, enable rendering, or alter NO NOSE `REVIEW_REQUIRED` / actual-rig HOLD. Paid/provider/backend/payment remain OFF.


## M22 M20 authorization reason type guard (v1.10.0)

If M20 supplies an optional authorization `reason`, its value must be a string data property. A present non-string value (including null, number, object, or array) is malformed and cannot accompany a positive `allowed` decision. Accessor-backed reason fields remain rejected without invoking the getter. A missing reason remains optional and uses the existing neutral bounded diagnostic; blank or oversized string reasons retain the documented neutral fallback.

This is response-shape hardening only. It does not alter M20 authority policy, grant read/use access, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Paid/provider/backend/payment remain OFF.

## M22 exact-version reference binding (v1.11.0)

Before accepting a saved snapshot, M22 now normalizes the requested M20 character reference and independently derives a canonical reference from the resolved DNA snapshot. The two canonical references must match exactly across character ID, asset version, source class, owner, namespace, rig contract/parameters, and dependencies. Any mismatch returns `EXACT_VERSION_MISMATCH` before read authorization or metadata planning. A resolver response that supplies a different/latest asset can no longer satisfy a request for a pinned version.

This is a read-boundary consistency check only. It does not create a resolver, grant authority, add a latest-version fallback, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED` / actual-rig HOLD. Paid/provider/backend/payment remain OFF.


## M22 fail-closed exception normalization (v1.12.0)

M22 no longer reads `.code` or `.message` through ordinary property access on arbitrary thrown values from M20 or other injected model methods. Error codes and messages are accepted only from own data properties of the expected primitive type; accessor-backed fields are not invoked. Descriptor/proxy inspection failures and unsupported thrown values use bounded generic diagnostics, while M22's own typed errors retain their existing codes. Candidate intake, exact-version lookup, and metadata planning continue to fail closed without leaving a stale candidate or matrix.

This is error-boundary hardening only. It does not grant M20 authority, add a resolver or latest-version fallback, activate actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Paid/provider/backend/payment remain OFF.


## M22 bounded diagnostic control-character sanitization (v1.13.0)

Bounded error diagnostics now remove C0 control characters and DEL using the literal Unicode control-code range before the 220-character cap. The M22 regression suite covers thrown resolver errors carrying control characters and confirms that typed error codes are preserved while unsafe control characters do not reach user-visible state.

This is diagnostic-output hardening only. It does not alter M20 authority, exact-version resolution, candidate/session trust, renderer availability, or actual-rig HOLD. NO NOSE remains \`REVIEW_REQUIRED\`; paid/provider/backend/payment remain OFF.

## M22 bounded DNA descriptor inspection (v1.14.0)

Character inspection summaries now read only own enumerable data properties; accessor-backed fields are omitted without invoking getters. Nested arrays and plain objects are traversed with a maximum depth of 4, 12 entries per collection, 64 inspected object/array nodes, and a 220-character summary. Cycles, hostile proxy inspection, and unsupported object prototypes produce bounded unavailable/depth diagnostics instead of escaping the inspection path. Unreadable top-level descriptors are reported as `UNAVAILABLE`, not as available visual evidence.

This changes only read-only descriptor presentation. It does not grant M20 authority, establish a trusted M21 handoff, create a rig adapter, enable rendering, or promote visual review. NO NOSE remains `REVIEW_REQUIRED`; actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.


## M22 authorization diagnostic sanitization guard (v1.15.0)

M20 authorization status is sanitized before it is exposed in readiness diagnostics. If a present, otherwise bounded status consists only of C0/DEL control characters and becomes empty after sanitization, the complete decision is treated as malformed; a positive `allowed` value cannot pass with an empty diagnostic status. A control-only optional reason falls back to the existing neutral bounded diagnostic rather than exposing an empty reason.

This hardens only the M20 response boundary. It does not grant read/use authority, change M20 policy, enable actual-rig rendering, or alter NO NOSE `REVIEW_REQUIRED`. Paid/provider/backend/payment remain OFF.


## M22 bounded UTF-8 admission and text normalization (v1.16.0)

Untrusted M20 authorization, exact-version resolver, and NO NOSE text fields are now measured with an early-exit UTF-8 counter. The counter stops on the first byte beyond each field ceiling (authorization status 128 bytes; authorization reason, resolver reason, and NO NOSE reason 512 bytes; exact-version resolver status 32 bytes). Oversized authorization status and resolver/NO NOSE fields remain fail-closed; an oversized optional authorization reason uses only the existing neutral diagnostic fallback.

DNA descriptor summaries and thrown-error diagnostics now take their 220-code-unit prefix before control-character sanitization, so an oversized tail is not copied or scanned during presentation. UTF-8 accounting retains supplementary-code-point and replacement-equivalent surrogate handling.

This is bounded-input hardening only. It does not grant M20 authority, add a candidate/session bridge or rig adapter, enable actual-rig rendering, or promote NO NOSE beyond `REVIEW_REQUIRED`. Paid/provider/backend/payment remain OFF.


## M22 use-authority gate before metadata planning (v1.17.0)

M22 now rechecks M20 `use` authorization immediately before constructing a pose × expression metadata plan. A denied, unavailable, or malformed response clears any previous tiles, returns `USE_AUTHORITY_DENIED`, and emits no metadata tile. The validated authorization result is reused for that operation's readiness snapshot so one planning attempt does not observe inconsistent repeated authorization reads.

An explicit allow still does not authorize rendering: every prepared tile remains `BLOCKED`, has a null URL, and reports `renderInvoked: false` while M20 compatibility, the immutable M21 handoff, the DNA→M11 adapter, the M12 character-rig lifecycle, and NO NOSE visual review remain unresolved. NO NOSE stays `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M22 bounded object descriptor key selection (v1.18.0)

For nested plain-object DNA descriptors, M22 now selects at most the first 12 own string keys before sorting and reading property descriptors. The remaining keys are represented by an ellipsis; accessors beyond the selected window are not inspected or invoked. This avoids sorting the entire attacker-controlled key list before applying the existing per-collection display cap.

This is read-only diagnostic hardening. It does not change M20 authority, candidate/session trust, pose/expression planning, renderer availability, or NO NOSE `REVIEW_REQUIRED`. Actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.


## M22 metadata-planning control follows current use authority (v1.19.0)

The panel disables **Susun matriks pose / expression** when there is no selected identity or the current M20 read/use authority diagnostic is blocking. A refresh or controller state update re-evaluates the control against the latest authority result. The controller still independently rechecks M20 `use` authority immediately before preparing metadata tiles; the disabled control is a usability safeguard, not an authorization boundary.

An authorized metadata plan remains metadata-only: every tile is BLOCKED, has a null URL, and reports no renderer invocation. The actual-rig render control remains disabled. M20/M21/M11/M12 acceptance blockers and NO NOSE `REVIEW_REQUIRED` are unchanged. Paid/provider/backend/payment remain OFF.


## M22 bounded own-key iteration (v1.20.0)

Nested plain-object DNA inspection now examines at most 64 own keys in enumeration order, including symbol keys, before stopping with a truncation marker. Within that scan window it still selects at most 12 own string keys, sorts only that bounded selection, and reads only own enumerable data descriptors. A symbol-heavy or adversarial key list therefore cannot force an unbounded post-enumeration loop or descriptor scan; unselected string-key descriptors and accessors are not read.

The cap applies after ECMAScript `Reflect.ownKeys` has returned its key array; it does not bound work performed inside a hostile Proxy `ownKeys` trap or the engine's creation of that array. This remains read-only diagnostic hardening only. NO NOSE remains `REVIEW_REQUIRED`; actual-rig rendering remains disabled and acceptance remains HOLD; paid/provider/backend/payment remain OFF.

## M22 v1.20.0 QA fixture isolation

The 12-key and 64-own-key descriptor regressions serialize a separate canonical DNA fixture while returning the hostile nested descriptor only from the controlled test parser. This keeps JSON serialization and M20 schema/NO NOSE validation from traversing the synthetic accessor or proxy before M22's own read-only inspector runs. The assertions therefore isolate M22's bounded descriptor walk; production M20 validation and runtime behavior are unchanged.


## M22 cross-realm authorization prototype validation (v1.21.0)

M20 authorization envelopes may be ordinary objects from another JavaScript realm, so their prototype is accepted only when its own constructor is the genuine native `Object` constructor for that exact prototype. A custom null-rooted prototype cannot authorize merely by supplying a function named `Object`; constructor identity, prototype identity, and native-function source are checked without invoking getters. Same-realm plain objects and genuine cross-realm plain objects remain supported; malformed/custom-prototype envelopes fail closed.

This is response-shape validation only. It does not grant M20 authority, create a trusted candidate handoff, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.

## M22 bounded M20 response-envelope key cardinality (v1.22.0)

M22 now rejects authorization envelopes with more than three own keys before inspecting any property descriptor. The generic M20 candidate/resolver record parser similarly rejects an envelope whose own-key count exceeds the number of keys allowed by that record schema (candidate: 3; exact-version resolver: 5). This prevents iteration over attacker-supplied extra keys and avoids invoking their descriptor traps after Reflect.ownKeys has returned.

This cap is post-enumeration: a hostile Proxy ownKeys trap and allocation of the returned key array are not bounded by it. Proxy failures continue to fail closed. No M20 authority is granted, no resolver fallback is added, no actual-rig rendering is enabled, and NO NOSE remains REVIEW_REQUIRED. Paid/provider/backend/payment remain OFF.

## M22 bounded M20 diagnostic contract fields (v1.23.0)

M22 now reads M20 `compatibility` and `limitsStatus` only from own data-property descriptors. Accessor-backed, inherited, non-string, or malformed values fall back to `unavailable` / `UNKNOWN`; diagnostic rendering never invokes an arbitrary getter or coerces an object through `String()`. This keeps status reporting fail-closed even when optional diagnostic metadata is malformed or hostile.

This is diagnostic-boundary hardening only. It does not grant M20 authority, ratify compatibility or resource limits, create a candidate/session bridge or rig adapter, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.


## M22 own-data M20 method contract snapshot (v1.24.0)

M22 resolves an injected `options.model` and the global `FramecraftCharacterDNA` only through own data-property descriptors. At controller creation it snapshots the M20 `parse`, `serialize`, `noNoseStatus`, `authorize`, `resolveProjectReference`, `normalizeCharacterReference`, and `createProjectReference` function references. Missing, inherited, accessor-backed, or malformed members are treated as unavailable; no dependency getter is invoked. Later property replacement cannot silently swap the validator or authority implementation during a controller session.

All captured methods are invoked with the original model as `this`, preserving the existing API contract. Proxy descriptor traps remain an inspection boundary and failures are caught; ordinary property `get` traps and accessors are not used for method resolution.

This is dependency-boundary hardening only. It does not grant M20 authority, add a trusted candidate/session handoff, ratify compatibility/resource limits or DNA→M11 mapping, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.


## M22 startup dependency diagnostics and stable contract snapshot (v1.25.0)

At controller creation, M22 snapshots the M20 `compatibility` and `limitsStatus` diagnostics through own data-property descriptors alongside the callable method references. Later mutation or accessor replacement cannot make an existing preview session report a newly changed compatibility/limit value; a new controller is required to observe a new M20 contract snapshot. No getter is invoked.

Readiness now reports a missing M20 read/use authority method or incomplete exact-version resolver/reference API as `UNAVAILABLE` and blocking before a candidate is selected. When the API surface exists but has not yet been exercised, its status remains `NOT_CHECKED`; an unavailable resolver never falls back to a latest version.

This improves early blocker visibility and keeps dependency diagnostics stable. It does not grant read/use authority, ratify compatibility or resource limits, provide the M21 immutable raw-DNA handoff, create the DNA→M11 adapter, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`. Actual-rig acceptance remains HOLD; paid/provider/backend/payment remain OFF.


## M22 bounded compatibility-token diagnostics (v1.26.0)

M22 accepts a bounded ASCII compatibility token with at most one slash-delimited suffix (for example, `candidate-rig/1`) for diagnostic display. A valid token is still reported as `UNVERIFIED` and remains blocking; path-like, malformed, or over-limit values remain `UNAVAILABLE`. This is a metadata-format correction only: it does not ratify a compatibility registry, grant M20 authority, add a DNA→M11 adapter, or enable actual-rig rendering. M20's canonical compatibility value remains unavailable pending ratification. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M21 → M22 immutable in-memory candidate handoff (M21 v8 / M22 v1.27.0)

M21 now exposes `getPreviewCandidate()` on its session and mounted panel. It returns a frozen envelope containing only opaque candidate/session claims and canonical JSON text produced by M20. The handoff is available only while the candidate revision is current and M21 remains active. Input edits, retries, cancellation, or disposal invalidate the handoff; no raw object reference is shared.

M22 reads the mounted M21 panel through an own data-property, imports the current envelope, and revalidates it through M20. Missing, stale, or unreadable handoffs clear the prior M22 candidate instead of retaining an old snapshot. The M21 diagnostic becomes `AVAILABLE_UNVERIFIED` only after M22 accepts a current envelope; candidate/session IDs remain claims and do not prove ownership, license, or use authority.

This closes the local candidate transport gap only. M20 read/use authority, ratified compatibility, exact-version saved-asset resolution, the DNA→M11 adapter, a character-specific M12 rig lifecycle, and visual NO NOSE review remain independent blockers. Actual-rig rendering remains disabled; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M21 session-change subscription and immediate M22 stale-snapshot invalidation (M21 v9 / M22 v1.28.0)

M21 exposes a read-only `subscribe(listener)` session API and the mounted panel forwards that API. Subscribers receive an immutable state snapshot immediately and after each meaningful session transition, including candidate validation, input/prompt/response changes, retry, cancellation, invalid input, and disposal. Listener exceptions are isolated; unsubscribe is idempotent; disposal emits one final `DISPOSED` snapshot before clearing listeners.

M22 observes the mounted M21 panel through own data-property descriptors. Any M21 state transition immediately clears M22's previously imported candidate and candidate-derived metadata. The user must explicitly import the current candidate again. Replacing/destroying the observed M21 panel detaches the previous subscription, and destroying M22 unsubscribes from M21. If subscription setup fails, M22 clears its candidate fail-closed.

This closes the stale-display/session-transition gap only; it does not establish ownership, licensing, use authority, or rig compatibility. Candidate/session IDs remain unverified claims. Actual-rig rendering remains disabled; metadata tiles remain BLOCKED; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 ignores delayed notifications from replaced M21 panels (M22 v1.29.0)

The M22 session-change callback captures the M21 panel instance it subscribed to and checks that it is still the currently observed panel before invalidating candidate state. If a panel is replaced, M22 unsubscribes from the previous panel and ignores any delayed callback that was already queued by that old panel. The current panel's candidate remains intact.

This protects the panel handoff lifecycle from stale notifications; it does not grant identity, ownership, licensing, or use authority. Actual-rig rendering remains disabled, metadata tiles remain BLOCKED, NO NOSE remains `REVIEW_REQUIRED`, and paid/provider/backend/payment remain OFF.


## M22 requires an active M21 lifecycle subscription before candidate import (M22 v1.30.0)

M22 now accepts a candidate envelope only when the current M21 panel exposes a `subscribe(listener)` lifecycle API and returns a callable unsubscribe function. A missing subscription API, missing unsubscribe function, or subscription error clears any prior M22 candidate and prevents import. This keeps compatibility with older/partial M21 panels fail-closed rather than accepting a snapshot that cannot be invalidated when its source session changes.

A successful subscription remains bound to the exact observed M21 panel; delayed notifications from replaced panels are ignored. Actual-rig rendering remains disabled, metadata tiles remain BLOCKED, NO NOSE remains `REVIEW_REQUIRED`, and paid/provider/backend/payment remain OFF.


## M22 verifies active M21 panel identity after candidate handoff (M22 v1.31.0)

M22 now re-reads the active `FramecraftCharacterStudioPanel` after invoking the subscribed panel's `getPreviewCandidate()` method. If the method synchronously replaces the global panel during handoff, M22 rejects the returned envelope, detaches the old subscription, clears candidate-derived state, and requires a fresh import from the currently mounted panel. This closes a time-of-check/time-of-use gap at the panel boundary.

The candidate remains unverified and memory-only. Actual-rig rendering remains disabled; metadata tiles remain BLOCKED; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 revalidates M21 panel identity and lifecycle revision after M20 validation (M22 v1.32.0)

M22 now captures the subscribed M21 lifecycle-notification revision before reading a candidate envelope. It checks both the active panel identity and the notification revision after the envelope read and again after M20 parse/serialize validation completes. A synchronous M21 edit/retry/cancel/dispose notification during validation, or replacement of the mounted M21 panel during validation, invalidates and clears the result instead of allowing a stale envelope to be committed after the callback. A replaced panel is unsubscribed; a same-panel lifecycle change remains subscribed and requires a fresh import.

Candidate/session identity remains unverified and memory-only. Actual-rig rendering remains disabled; metadata tiles remain BLOCKED; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 aborts stale reentrant controller operations (M22 v1.33.0)

Candidate intake, exact-version resolution, and metadata planning now capture a controller generation and verify it after each external M20 call and before committing derived state. If a dependency callback re-enters M22 and clears/replaces the selected input, closes the controller, or starts a newer operation, the older operation returns `STALE_OPERATION` without clearing or overwriting the newer state. Metadata planning also increments the generation at start and aborts if M20 parsing, NO NOSE verification, or use authorization re-enters and invalidates the selected source.

This is an in-memory state-integrity guard only. It does not expand M20 authority, approve exact-version compatibility, enable rendering, or alter project/storage state. Actual-rig rendering remains disabled; metadata tiles remain BLOCKED; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 returns current state after reentrant subscriber notifications (M22 v1.34.0)

The controller's state emitter now snapshots its generation before notifying subscribers. If a subscriber synchronously re-enters M22 and changes the selected candidate or lifecycle state, the initiating operation returns a fresh state snapshot rather than the stale snapshot captured before notification. Without re-entry, the original immutable snapshot is returned unchanged. This keeps method return values aligned with the controller's actual post-callback state and avoids callers treating an obsolete `EMPTY`, `CANCELLED`, or candidate snapshot as current.

A focused regression makes a subscriber install a newer candidate while `clearCandidate()` is notifying listeners and verifies that the outer call returns the newer candidate state and generation. This is an in-memory notification consistency fix only; it grants no authority and does not change render gates. Actual-rig rendering remains disabled; metadata tiles remain BLOCKED; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 reentrant M20 authority diagnostics and stale-notification suppression (v1.35.0)

M22 state snapshots now detect when an M20 read/use authority callback synchronously re-enters the controller and changes its generation while diagnostics are being built. The outer snapshot is rebuilt from the current state with a temporary `STALE_SNAPSHOT` deny result; a nested diagnostic read during the same authority callback reports `CHECK_IN_PROGRESS` and remains blocking. M22 does not recursively invoke M20 authority while a prior authority check is still on the stack.

The state emitter now suppresses an outer stale notification when a nested controller operation has already emitted the current state. If a subscriber itself re-enters M22, the returned snapshot is rebuilt without another M20 call and the authority diagnostic stays blocked until a later explicit refresh/check. This is a state-integrity and diagnostic reentrancy guard only: it grants no authority, does not activate rendering, and leaves NO NOSE `REVIEW_REQUIRED`, actual-rig HOLD, and paid/provider/backend/payment OFF unchanged.

## M22 stops stale subscriber fan-out after reentrant state changes (v1.36.0)

The M22 emitter now checks its generation immediately after each subscriber callback. If a callback synchronously changes or closes the controller, the nested operation's newer snapshot is allowed to complete its notification, and the stale outer fan-out stops before later subscribers can receive the older snapshot. Regression coverage exercises both candidate invalidation and terminal controller close during notification.

This is an in-memory notification-ordering correction only. It grants no authority, does not activate rendering, and does not change the fail-closed actual-rig boundary. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 snapshots collection and invocation primitives (v1.37.0)

M22 now captures the native WeakSet constructor and its membership/update methods, together with Reflect.apply, during module initialization. Bounded descriptor traversal uses those captured references rather than mutable global constructors or prototype dispatch. The generic M20 response allow-list uses a short indexed comparison instead of a mutable Set.

The controller subscriber registry is now a private indexed list. Notification fan-out takes a manual snapshot and iterates it by index, so later replacement of Set methods or Array.from cannot redirect listener registration, removal, cleanup, or ordering. Captured invocation also keeps M20 and M21 callbacks on the original call path if the global Reflect.apply slot is replaced after initialization.

This is runtime-integrity hardening only. It does not grant M20 authority, ratify compatibility/resource limits, provide an approved DNA-to-M11 rig adapter, enable actual-rig rendering, or change NO NOSE REVIEW_REQUIRED. Actual-rig acceptance remains HOLD; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 pins UTF-8 admission to a verified native code-unit reader (v1.38.0)

M22 now captures `String.prototype.charCodeAt` through an own data descriptor and admits it only when its native source, name, and arity match the expected intrinsic. UTF-8 byte counting uses bounded UTF-16 code-unit traversal through the captured method; it no longer depends on the mutable string iterator, `String.prototype.codePointAt`, or mutable `Number.isSafeInteger`. Valid surrogate pairs count as four bytes. If the captured reader is missing, accessor-backed, or non-native at initialization, bounded text validation fails closed.

Regression coverage replaces the string iterator and `codePointAt` after initialization, verifies the exact 512-byte NO NOSE reason boundary, rejects a 516-byte reason, and checks fail-closed behavior when `charCodeAt` is replaced before M22 initialization.

This protects the existing bounded NO NOSE evidence contract only. It grants no M20 authority, does not ratify compatibility or DNA→M11 mapping, does not enable actual-rig rendering, and leaves NO NOSE `REVIEW_REQUIRED`, actual-rig acceptance HOLD, and paid/provider/backend/payment OFF.


## M22 bounds descriptor inspection without mutable numeric/string/sort dispatch (v1.39.1)

The bounded DNA descriptor inspector no longer calls mutable `Number.isInteger`, `Number.isFinite`, `Number.isSafeInteger`, `Math.min`, the global `String` constructor for array indexes, or `Array.prototype.sort`. Array length admission now uses direct finite-integer/range checks, the twelve permitted index property names are fixed literals, and the at-most-twelve object keys are ordered with a bounded local insertion sort. Summary assembly uses indexed writes and a character ceiling rather than array push/join dispatch.

A regression replaces those helpers after M22 initialization and confirms that candidate inspection still succeeds, the first twelve object keys remain ordered, later keys remain excluded, array summaries remain correct, and none of the replacement callbacks run. This is bounded metadata-inspection hardening only; it does not grant M20 authority, ratify compatibility or DNA-to-M11 mapping, enable actual-rig rendering, or change NO NOSE `REVIEW_REQUIRED`, actual-rig HOLD, or paid/provider/backend/payment OFF.


### M22 v1.39.1 correction

The follow-up keeps the control-character sanitization expression byte-for-byte equivalent to the existing C0/DEL filter and isolates the new intrinsic-poisoning fixture with an explicit M20 `REVIEW_REQUIRED` result. The correction does not change the metadata-only or fail-closed acceptance boundary.


## M22 pins host validation and state intrinsics (v1.40.0)

M22 now snapshots Object descriptor/prototype inspection, own-key enumeration, object creation/assignment/freezing, Array type checks and collection operations, JSON serialization, bounded String operations, RegExp matching, Function source inspection, and the invocation primitive during module initialization. The verified native charCodeAt admission gate is retained. Runtime operations use captured references; array traversal is indexed rather than dispatched through mutable iterator hooks.

An isolated-realm regression replaces these methods after initialization, then exercises exact-version intake, descriptor inspection, state snapshots, metadata-only planning, cancellation, and close. The replacements must remain unused; state snapshots remain frozen, planned tiles remain BLOCKED with null URLs, and the renderer is not invoked.

This protects against post-initialization replacement of the covered slots only. It does not attest to pristine intrinsics before M22 initializes, grant M20 authority, ratify compatibility/resource limits or DNA-to-M11 mapping, enable actual-rig rendering, or change NO NOSE REVIEW_REQUIRED and actual-rig HOLD. Paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 rejects pre-initialization Array helper substitution (v1.41.0)

M22 no longer delegates allow-list membership and any-of checks to captured `Array.prototype.includes` or `Array.prototype.some`. Those checks use bounded indexed loops, so a helper replaced before M22 initialization cannot silently admit an unknown M20 authorization field or suppress a blocking predicate.

The Array type guard is admitted only when both the captured Array constructor and its own-data `isArray` function match the expected native source, name, and arity. If the type guard is missing, accessor-backed, or substituted before initialization, M22 fails closed at candidate/resolver record intake rather than trusting a false-negative array check.

A pre-initialization isolated-realm regression replaces Array membership helpers and the array iterator with hostile implementations. An M20 authorization envelope containing an unknown field remains `MALFORMED` and blocking, and none of the replacements run. A separate pre-initialization fake `Array.isArray` is rejected without invocation. This closes only the specified Array bootstrap gap; it does not attest every captured host intrinsic before initialization.

M20 authority, exact-version resolver, compatibility registry, DNA→M11 mapping, character-rig lifecycle, and independent visual acceptance remain external blockers. Actual-rig rendering remains disabled; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


## M22 accepts implementation-defined native parameter lists (v1.42.0)

The native-source admission checks for the captured `Array` constructor, `Array.isArray`,
`String.prototype.charCodeAt`, and cross-realm `Object` constructor no longer assume that
the engine prints an empty formal-parameter list. ECMAScript permits an implementation-defined
native-function source representation. M22 now parses a bounded native-function shape, requires
the expected intrinsic name and `[native code]` body, and continues to enforce the captured
function's expected arity. Userland replacements, accessor-backed members, and pre-initialization
spoofed Array type guards remain rejected; an untrusted Array type guard still fails closed.

QA v52 aligns four older regression fixtures with the already-captured runtime primitives:
String iterator/replacement, Array sort, and Reflect own-key/array-iterator replacements must not
be invoked after M22 initialization. Their semantic assertions remain in place: field ceilings,
220-character text bounds, first-12-key ordering, symbol-heavy scan ceiling, and no accessor reads.
The existing cross-realm authority, exact-version resolver, NO NOSE, and post-initialization
intrinsic-poisoning tests remain unchanged.

This is portability and regression-fixture correction only. M20 authority, exact-version resolver,
compatibility registry, DNA→M11 mapping, character-rig lifecycle, and independent visual acceptance
remain external blockers. Actual-rig rendering remains disabled; NO NOSE remains
`REVIEW_REQUIRED`; paid/provider/backend/payment, upload, and persistent writes remain OFF.


### M22 native-intrinsic runtime diagnostic regression (QA v53)

The QA harness now instruments a private copy of the M22 source inside an isolated VM realm
to inspect the native Array constructor, Array.isArray, String.charCodeAt, and the bounded
native-source matcher. This keeps diagnostics out of the shipped API while making runtime
admission failures actionable. The regression also checks canonical and parameterized native
source forms and rejects a userland function body masquerading as native code.

This test is diagnostic only: it does not weaken the fail-closed guard, change any authority
decision, enable rendering, or change the NO NOSE REVIEW_REQUIRED and actual-rig HOLD boundary.
Paid/provider/backend/payment, upload, and persistent writes remain OFF.


### QA v54 diagnostic expansion

The isolated-VM diagnostic now exercises the actual M22 authorization decision with both
same-realm and foreign-realm plain-data records, checks the exact foreign Object constructor
source/name/arity, and probes the record, array, UTF-8, and strict NO NOSE helpers independently.
This separates native-source recognition from later authorization, resolver, and evidence gates.
No diagnostic state is exported by the production module.


## M22 v1.43.0 — exact-version and tile-state corrections

- Pin the native `JSON.stringify` function at module initialization and use it for canonical exact-version reference comparison. A later replacement of the global `JSON.stringify` cannot break or alter M22 comparison.
- Preserve every source argument passed to the captured native `Object.assign`. Cancellation now copies each planned tile with the explicit `CANCELLED` status, reason, and null URL; metadata planning also retains the computed blocker reason.
- Cross-realm plain-data authorization remains accepted only when its prototype is backed by the genuine native `Object` constructor. Accessor-backed, proxy-trapped, malformed, or ambiguous responses remain fail-closed.
- Exact saved-version intake still requires a canonical reference match, read authority, and strict `NO NOSE: REVIEW_REQUIRED` evidence. Metadata tiles remain blocked; actual rig rendering remains disabled.
- Paid/provider/backend/payment remain OFF. No persistence, upload, or project mutation is added.


<!-- Temporary CI trigger only: verify V7-3 M22 suite against develop source tree at a43d85394724caff13e02abba876bae240118fa8. Documentation-only; do not merge. -->
