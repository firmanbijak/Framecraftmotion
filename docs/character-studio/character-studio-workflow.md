# M21 — Character Studio / External Prompt Workflow

Status: implementation candidate, draft-only. This document describes only the V7-2 M21 boundary.

## User flow

1. The user enters a working name and character description.
2. Framecraft builds a readable prompt locally. Copy is available only after an explicit user click.
3. The user independently opens an external AI service and runs the prompt there. Framecraft does not select, call, or integrate a provider.
4. The user manually pastes one raw JSON response.
5. M21 passes the original raw string directly to the M20 Character DNA parser. It does not pre-parse with JSON.parse or repair malformed output.
6. M20 returns a normalized, frozen candidate. M21 displays a text-only summary.
7. The user may edit the description, retry, or cancel. Any changed input/response makes a prior candidate stale.
8. The workflow stops at an in-memory draft candidate for human review.

## Contract boundaries

- Prompt-builder input is restricted to a plain object or null-prototype record. The `name` and `description` fields are read only from own enumerable data properties; inherited fields, accessors, arrays, non-text values, and descriptor-inspection failures are rejected without invoking field getters.

- M20 is the only schema, parser, validator, normalizer, identity and authority contract.
- V72-03 reads exact M20 source declarations for root/DNA/face/anatomy/proportions/rig fields, compares them with M21 prompt guidance and M20-normalized output, requires the prompt enum set to equal M20 `visualValues` exactly, validates every choice through M20, and requires the exact M20 and M21 source segments once in assembled dist. Missing or divergent declarations fail the QA gate; this does not create a parallel schema.
- M21 does not alter M20 schema, policy, limits, authority, server API, or project integration.
- Candidate data exists only in the current tab's memory. There is no localStorage, IndexedDB, account persistence, backend, cloud fallback, or save/revision path.
- Save, commit, revise-existing and use are disabled/blocked because M20 has no trusted owner/catalog/entitlement authority or Character DNA backend.
- Owner, namespace, sourceClass, ID, version and license values supplied by external AI are untrusted metadata claims. They do not grant ownership or permission.
- References remain empty/text-only. There is no file picker, media upload, resolver, or remote fetch.
- The prompt is copied only after an explicit user action. There is no auto-send or provider integration.
- Candidate fields are rendered as text, never as HTML or executable content.
- M21 pre-admits typing and paste through `beforeinput`/`paste` guards using ceiling-aware UTF-8 byte accounting that stops at the first byte beyond the applicable existing M20 technical budget, including selection replacement and the combined name+description ceiling. Oversized tails are not scanned after rejection. Over-bound insertion is prevented before the value enters the control; drop and uninspectable insertion paths are blocked. A non-cancelable or unexpected input fallback immediately restores the last admitted value before session handlers run. The UI deliberately does not set HTML `maxLength` because it counts UTF-16 code units and can silently truncate before M21's UTF-8 checks. M20 `limitsStatus` remains PROPOSED_NOT_RATIFIED: these are fail-closed technical guards sourced from M20, not ratified product quotas or membership limits. V7-2-S03 remains HOLD pending Firman’s explicit policy disposition.
- Visual/rig compliance is not proven by prompt text or schema. M20 reports REVIEW_REQUIRED; no visual PASS is claimed.
- Character Library, gallery, catalog, search and collection UI remain V7-4. Rig editor/renderer remains V7-3. No Style Studio or project mutation is included.

## Failure and lifecycle behavior

M21 pre-admits supported text insertions before DOM mutation; non-cancelable/unexpected over-bound input is immediately restored to the last admitted value. If prompt regeneration fails because the M20 resource contract is missing or has drifted, M21 clears the old prompt and raw response, invalidates the candidate revision, and removes the stale prompt from the copy surface. A failed mount initialization does not leave a mounted marker, so a later retry can succeed after the M20 contract is available. Oversized values are not retained for repeated scans on later edits. The shared UTF-8 counter stops immediately after crossing the active M20 byte ceiling for prompt construction, response admission/validation, UI rendering, selection replacement, and fallback restoration. M20 rejects malformed, unsupported, stale, over-bound, or otherwise invalid pasted candidate JSON. Errors are bounded before display. Thrown M20 error text is read only from an own data `message` descriptor; accessor or proxy-inspection failures use the generic fallback without invoking getters. Every failed validation invalidates the current revision of any previously accepted candidate; it may remain visible only as stale, never current. A last valid candidate may remain visible as stale after a newer invalid response, but cannot be treated as current. Cancel clears the transient candidate; retry clears the response and leaves any prior candidate stale. Before candidate validation, M21 rechecks the current M20 resource-status contract, working-input limits, and raw-response byte budget; non-string raw responses are rejected rather than coerced to empty text. The NO NOSE response must be a plain data record with exactly two own enumerable data properties, `status` and `reason`, exact status `REVIEW_REQUIRED`, and a non-empty reason. Missing, malformed, accessor, extra-field, custom-prototype, array, inspection-failure, or throwing responses fail closed. On unmount/destroy, M21 disposes the session, increments its revision, clears candidate/raw response/prompt/name/description/error state, and returns only an empty DISPOSED snapshot to later readers; later mutations reject. The UI clears all input values and candidate summary, detaches listeners, and ignores late clipboard completion/failure callbacks. Destroy is idempotent. Reload starts a new empty session; no recovery or persistence is claimed.

## QA disposition mapping

The V72-01..48 operational matrix remains authoritative. V72-02b verifies that the prompt builder reads only own data fields and rejects inherited, accessor, array, non-text, and uninspectable input records without invoking getters; V72-02c verifies non-enumerable own fields plus hostile or revoked proxy prototype inspection fail closed. The new Node suite covers the model/controller, static security boundaries, accessibility markup, registry order and assembler parity. V72-03 now checks exact M20 visual-vocabulary parity; V72-14c verifies immediate fallback restoration; V72-14d verifies pre-insertion typing/paste admission, aggregate and multibyte limits, blocked drop, and non-cancelable fallback restoration; V72-14f verifies that a missing or inconsistent M20 limits-status contract fails closed and invalidates any previously current candidate; V72-14g/14h verify failed prompt regeneration clears stale prompt/response and disables copy; V72-14i verifies validation rechecks live M20 resource metadata and raw-byte budgets; V72-14j/14k verify non-string responses and empty validation fail closed; V72-14l verifies ceiling-bounded UTF-8 scans across the prompt builder, raw-response API and UI admission/fallback paths; V72-18d verifies a throwing NO NOSE verifier invalidates a previously accepted candidate to stale/invalid; V72-18e verifies malformed NO NOSE records fail closed without invoking accessors. V72-43c verifies failed M20 initialization does not poison a later mount retry. V72-37..41 are expected BLOCKED by the missing M20 commit/authority/persistence contract, not simulated as production PASS. V72-44..45 remain BLOCKED pending a supported full browser regression runner. Independent Jessica QA, Beaked security review, Scans registry/build/CI review and Jarit reconciliation must assess the same exact PR HEAD. Any required BLOCKED/FAIL/NOT RUN, missing evidence, pending check or SHA drift keeps the candidate on HOLD.

## Explicit non-goals

No AI/provider API, auto-send, upload, media resolver, account/auth/entitlement, backend, marketplace, payment, 3D, rig engine, renderer, Character Library, gallery, new persistence, telemetry, or change to M20/Style Studio.
