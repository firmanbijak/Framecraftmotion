# V7-7 — Integration contract preflight and E2E readiness map

This is a bounded V7-7 integration-preflight maintenance follow-up on the merged V7-7 baseline. It is not full product integration or E2E acceptance.

## Current baseline

The current develop baseline is `a43d85394724caff13e02abba876bae240118fa8`, the merge commit for V7-7 PR #81 (merged by Firman). It includes the V7-3 / PR #78 merge commit `1db119c469badd5da9d1272415889709bdded7c5`, the V7-3 follow-up / PR #84 at `5d06ce86e3e003d61c6497e30b42446351b23138`, and the V7-2 / PR #83 M21 input-boundary follow-up at `aafc994b96e363dfe12133f9829e4f3c17df35e2`. The V7-2 follow-up advances M21 to v55, hardens panel publication with a captured native `Object.defineProperty` own data property, and clears only the exact active panel. M22 reads the panel through own data descriptors and rechecks panel identity and lifecycle revision during handoff; actual-rig rendering remains disabled. The current merged character modules are:

- M20 — `js/character-model.js`.
- M21 — `js/character-studio.js`, originally merged through V7-2 / PR #77 at `45f371d4a3adc4852cc426466df43966b1613604`, with v55 hardening merged through PR #83.
- M22 — `js/character-preview.js`, introduced by V7-3 / PR #78 at `1db119c469badd5da9d1272415889709bdded7c5`; its latest merged follow-up is PR #84 at `5d06ce86e3e003d61c6497e30b42446351b23138`.

M23 (V7-4), M24 (V7-5), and M25 (V7-6) are not present on this develop baseline. Their separate, unmerged branches/PRs are not imported into this follow-up.

## Implemented preflight checks

- Parse the official Python assembler's actual `ORDER = (` declaration.
- Check M20–M25 file presence, duplicate-free IDENTITY mapping and exactly one assembler ORDER registration.
- Validate the merged M20 source global and its single distribution symbol. M21/M22 are accounted as merged files, but their registration remains `SCANS_REMAP_REQUIRED` until Scans publishes the authoritative post-merge dependency/classic-script map.
- Inspect the merged M20–M22 API surfaces without executing source. M21 is a frozen CommonJS API whose v55 `freezeValue` helper is accepted only when static inspection confirms that native `Object.freeze` is captured through own data descriptors and checked by the native-function provenance helper. M22 publishes the `FramecraftCharacterPreview` UMD global using its separately captured `Object.freeze`/`Reflect.apply` `freezeValue` helper. Same-named identity/lookalike helpers are rejected.
- Count only statically declared data, method and shorthand properties in the frozen API object. Accessors, duplicate keys, computed keys and spread entries fail closed; they cannot be used to make a missing or overridden public API appear present.
- Treat regular-expression literals after control-flow closing parentheses, `else`/`do` branches and known control-block closing braces as opaque, so regex source text cannot manufacture a public binding or frozen API declaration.
- Check the M21-to-M22 candidate handoff structurally: `src/index.html` provides `#characterStudioMount`; M21 v55 publishes `FramecraftCharacterStudioPanel` as a non-enumerable own data property through its captured native `Object.defineProperty` helper (not assignment through a potentially inherited setter), exposes `getPreviewCandidate()`, and clears only the exact panel instance on teardown. M22 reads the panel with own-data-descriptor access and rechecks panel identity plus lifecycle revision around candidate validation. This is static source evidence, not proof that candidate intake, authority, or rendering succeeds.
- M23/M25 method names remain observed candidate surfaces only, not approved API contracts. M24 has no reviewable source/API contract on the current baseline; its method names remain unspecified. If a V7-4/V7-6 PR head contains candidate files before merge, the preflight may inspect their observed shape but keeps them unregistered as `SCANS_REMAP_REQUIRED`; candidate presence never grants merged status or registration authority.
- Record the observed M20/M21/M22 assembler sequence as informational only. The dependency/classic-script map remains `NOT_MAPPED`; observed source order or numeric module order cannot authorize registration.
- Exercise M20 canonical project-reference, exact-version, duplicate-ID, mismatch, deny-only authority and NO NOSE boundaries. The report calls the real `noNoseStatus()` method on an in-memory fixture and requires `REVIEW_REQUIRED` with a reason.
- Reconcile every assembler source-pack byte count against its complete source file; rebuild with the official assembler and compare byte-for-byte with committed `dist/index.html`.
- Produce a 14-step readiness map from create through reopen/persistence. Static checks cannot turn product E2E acceptance into PASS.
- Inspect the workflow itself: reviewed full-SHA action pins, one top-level `contents: read` permission block, no per-job permission overrides, one top-level `pull_request` trigger, exact PR-head checkout, no persisted checkout credentials, pinned runtimes, timeout/concurrency controls and exact-base whitespace check. Its path filters cover every assembler source pack (`src/**`, `css/**`, `js/**`), M20–M25 module paths, `IDENTITY.txt`, `dist/index.html`, the canonical assembler, the V7-7 QA tree and the workflow itself, so changes to any input inspected by preflight cannot silently skip the workflow.
- Enforce a strict workflow structure allowlist: exactly one reviewed job, exactly four named steps in order, exact per-job/per-step property keys, exact action-to-step mapping, exact setup inputs and the reviewed shell command list. Extra jobs, unnamed steps, injected environment keys or additional shell commands fail closed.
- Reject YAML anchors, aliases, merge keys, explicit tags and document directives in the configuration view. These YAML composition features can inject unreviewed properties without appearing as ordinary key lines in the strict allowlist; block-scalar payload remains opaque.
- Also reject quoted block/flow mapping keys and explicit `?` mapping-key syntax. The line-oriented allowlist does not decode those key forms, so they must fail closed; comment markers are stripped only outside quoted scalars so comment decoys remain inert.
- Treat inline YAML job/event mappings as declarations rather than ignoring them; require the complete reviewed path-filter set, the Ubuntu runner, five-minute timeout, exact checkout inputs and PR-scoped concurrency group.
- Keep shell block scalars opaque to action/permission/trigger scanning, then validate the final step's command list from the original workflow text rather than the stripped structural view.
- Remove YAML block-scalar payloads (including shell `run: |` bodies) from the configuration view before checking action, permission, trigger and checkout declarations; check the exact diff command against the raw workflow text.

## Status semantics

- `BLOCKED`: required module, API, registration or integration prerequisites are absent or inconsistent.
- `READY_FOR_E2E_NOT_ACCEPTANCE`: static prerequisites are present, including Scans' post-merge dependency/order map; real E2E and V6 regression still have not run.
- Each journey row is `BLOCKED_MISSING_MODULES` or `NOT_RUN`; `acceptanceStatus` always remains `NOT_RUN`.
- M20 technical resource limits remain `PROPOSED_NOT_RATIFIED`; this harness does not promote them to product quotas.

## Remaining integration blockers

The M21 panel-to-M22 candidate handoff is present in the merged source, but M22 actual-rig rendering remains disabled. M20 read/use authority remains denied; compatibility and exact-version resolution remain unavailable; no ratified DNA-to-M11 rig mapping or approved M12 character-preview lifecycle is available; and NO NOSE remains `REVIEW_REQUIRED`. A source-level handoff is not a render/acceptance result.

The M22 workflow document now includes a later M21→M22 immutable in-memory handoff section and subsequent lifecycle addenda. Earlier historical blocker wording remains in that long-form document, so its chronology should be read with those later sections; no runtime acceptance is inferred from documentation or the static bridge check.

M23–M25 are still upstream blockers, and no Scans-published post-merge dependency/classic-script map is available. All 14 product journeys remain BLOCKED/NOT RUN. Actual-rig preview, save authority, Library selection, multi-character compatibility, exact pin/revision, import/export, archive/restore, native-origin persistence, and V6/Style Studio regression are not claimed PASS.

A green preflight run proves only that the exact-head harness, merged M20–M22 API/source accounting, M20 contract checks, workflow policy and official assembler/distribution comparison pass. It does not prove full V7-7 product integration or acceptance.

## Safety and scope

- NO NOSE remains exactly `REVIEW_REQUIRED`; no visual/rig acceptance is inferred.
- Paid/provider, backend and payment paths remain OFF.
- No project, asset, Library, pin, batch, storage or lifecycle writes occur.
- No code from unmerged V7-4 through V7-6 branches is copied into this branch.
- No runtime/product module, shell, root `index.html`, `IDENTITY.txt`, assembler or generated `dist/index.html` is modified by this preflight-only slice.
- Duplicate IDENTITY entries and duplicate assembler registrations fail closed; no module is marked registered from a guessed global or numeric order.
- No merge or deployment is performed. Merge remains Firman's decision.

## Remaining product work

Full V7-7 requires the actual M20–M25 merged handoffs, Scans' dependency/classic-script order map, minimum justified integration on the merged baseline, official distribution reconciliation, the complete E2E journey, relevant V6/Style Studio regression, supported native-origin persistence checks, independent security review, and source/assembler/IDENTITY/distribution reconciliation. Missing or unsupported capabilities remain BLOCKED/NOT RUN.

## M20 probe response hardening

The live in-memory M20 probe now reads the module API only through own enumerable data descriptors. Accessor-backed methods are reported as incomplete without invoking their getters; Proxy exports are rejected using Node's non-trapping Proxy predicate before reflection. The probe candidate must be plain data, and NO NOSE / authorization results must be exact plain-data records with the expected own keys, data descriptors, bounded UTF-8 reasons (512 bytes), and deny-only values. Accessor-backed or Proxy result records remain unavailable / unverified and cannot promote the preflight to ready.

This is a fail-closed API-boundary check for the checked-in M20 baseline, not a sandbox for arbitrary module initialization. It does not change M20, grant authority, execute rendering, or change the NO NOSE state.


## M20 probe candidate-tree boundary

Before calling the checked-in M20 NO NOSE or authorization methods, the preflight now validates the complete in-memory candidate as an acyclic plain-data tree. It rejects accessor properties, symbol keys, Proxy values (including nested values), non-plain prototypes, sparse or extended arrays, non-finite numbers, cycles, and excessive depth/property counts without invoking candidate getters or Proxy traps. Unsafe candidate output stops the probe as `PROBE_FAILED`; it cannot be treated as an authority or NO NOSE result.

This is a bounded descriptor-only guard around the M20 probe input. It does not sandbox module initialization, grant read/use authority, or change the `REVIEW_REQUIRED` NO NOSE state.


## M20 candidate-tree regression matrix

The focused adversarial suite exercises root and nested accessors, nested Proxies, symbol keys and values, custom prototypes and Date instances, non-enumerable properties, sparse/extended/oversized arrays, non-finite numbers, functions, BigInts, cycles, repeated references, and depth/property-budget exhaustion. A positive regression confirms null-prototype plain-data records remain accepted while NO NOSE stays REVIEW_REQUIRED and every guarded authority decision remains denied.

These are harness-boundary regressions only. They do not sandbox module initialization or change product authority.