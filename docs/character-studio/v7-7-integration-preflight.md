# V7-7 — Integration contract preflight and E2E readiness map

This is an isolated V7-7 coding increment on the existing PR branch. It advances the integration gate without importing or modifying another version's branch. It is not full product integration or E2E acceptance.

## Implemented in this increment

- Parse the official Python assembler's actual `ORDER = (` declaration.
- Check M20–M25 file presence, duplicate-free IDENTITY mapping and exactly one assembler ORDER registration.
- Validate the merged M20 source global. M21/M22 source and API surfaces are now present on `develop`, but their registration globals remain deliberately unmapped until Scans remaps the exact merged sources; M23–M25 remain unavailable or unspecified.
- The API probe is non-executing and token-aware: it checks direct top-level keys only on a frozen API object tied to a public UMD/CommonJS export binding. A nested helper return or unexported local object cannot satisfy the API gate; comments, strings, regex literals and nested object properties are ignored.
- M21/M22 API names are static observations of merged source, not registration, security or acceptance approval. M23/M25 API names remain candidate-only observations from separate unmerged sources.
- M24 has no reviewable source/API contract in the current repository baseline. Its method names and global registration are deliberately unspecified; no API is inferred from the V7-5 brief.
- The dependency/classic-script order map is `NOT_MAPPED` until Scans publishes it against the post-merge baseline. Numeric module order and candidate branch order are not substitutes.
- M20 boundary tests exercise canonical project references, exact version pin preservation, duplicate-ID rejection, mismatch rejection, denied asset authority, unavailable resolver/compatibility and mandatory NO NOSE review. The report calls the real M20 `noNoseStatus()` method on an in-memory fixture and checks that all guarded authority actions remain denied; status is not hardcoded.
- Reconcile every assembler source-pack byte count against its complete source file.
- Rebuild through the official assembler into a temporary file and compare byte-for-byte with committed `dist/index.html`.
- Produce a 14-step readiness map from create through reopen/persistence. Every acceptance step remains NOT RUN unless the real integration prerequisites exist.
- Inspect the PR workflow itself: exact approved full-SHA action pins, `contents: read` only, PR-only trigger, exact-head checkout, no persisted checkout credentials, bounded runtime/timeout and exact-base diff whitespace check. An unsafe workflow blocks the preflight report.

## Status semantics

- `BLOCKED`: required module, API, registration or integration prerequisites are absent or inconsistent.
- `READY_FOR_E2E_NOT_ACCEPTANCE`: static prerequisites are present, including Scans' post-merge dependency/order map; real E2E and V6 regression still have not run.
- Each journey row is `BLOCKED_MISSING_MODULES` or `NOT_RUN`; static tests cannot turn E2E acceptance into PASS.
- `acceptanceStatus` always remains `NOT_RUN`.
- M20 technical resource limits remain `PROPOSED_NOT_RATIFIED`; this harness does not promote them to product quotas.

## Workflow security gate

The preflight report includes a static inspection of its own GitHub Actions workflow. It fails closed unless there is exactly one top-level `permissions:` block containing only `contents: read` (per-job permission overrides are forbidden), exactly one top-level `on:` block with only the `pull_request` trigger against `develop`, the three reviewed full-SHA action references, exact event PR-head checkout, disabled checkout credential persistence, the pinned runtime versions, timeout and PR-scoped concurrency, and the exact base-to-head diff check. This is configuration validation only; it does not claim that a workflow run has passed.

## Current integration boundary

The current `develop` baseline is `1db119c469badd5da9d1272415889709bdded7c5` and contains merged M20, M21 and M22. M21/M22 source and API surfaces are visible to the static probe, but their globals and dependency order remain unregistered until Scans remaps the exact merged sources. M23 and M25 are not present on this baseline; M24 has no reviewable source/API handoff. Their candidate global/API observations do not authorize registration or acceptance. M23–M25 still require exact post-merge Scans remapping before this preflight can mark them registered. The product journey therefore remains BLOCKED and NOT RUN.

A green preflight run proves only that the exact-head harness, M20 contract checks, source-pack accounting and official assembler/distribution comparison pass. It does not prove actual-rig preview, save authority, Library selection, multi-character compatibility, persistence, import/export lifecycle, archive/restore or V6 regression.

## Safety and scope

- The actual M20 NO NOSE result must be exactly `REVIEW_REQUIRED`; an unexpected/missing/throwing result blocks the preflight. This is not visual/rig acceptance, which remains `REVIEW_REQUIRED`.
- Paid/provider, backend and payment paths remain OFF.
- No project, asset, Library, pin, batch, storage or lifecycle writes occur.
- No code from unmerged V7-4 through V7-6 candidate branches is copied into this branch.
- No runtime/product module, `src/index.html`, root `index.html`, `IDENTITY.txt`, assembler or generated `dist/index.html` is modified.
- The workflow is pull-request-only, uses reviewed full-SHA action pins, grants only `contents: read`, checks out the exact PR head without persisting credentials, and runs one suite.
- Duplicate IDENTITY entries and duplicate assembler registrations fail closed; no module is marked registered from a guessed global or numeric order.
- No merge or deployment is performed. Merge remains Firman's decision.

## Remaining product integration

Full V7-7 still requires the real M20–M25 public APIs and Scans' dependency/order map on the integration baseline, minimum justified classic-script integration, official distribution generation, the complete E2E journey, relevant V6 regression, supported native-origin persistence checks, independent security review, and source/assembler/IDENTITY/distribution reconciliation. Missing or unsupported capabilities remain BLOCKED/NOT RUN rather than being simulated.
