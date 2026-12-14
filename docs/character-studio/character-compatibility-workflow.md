# V7-5 / M24 Character Compatibility — bounded implementation slice

## Status

**M24 v49 bounded read-only assessment scope: COMPLETE / PASS SCOPED (dedicated technical checks only). Full V7-5 integration remains HOLD / PARTIAL** pending the trusted upstream contracts listed below. PR #82 remains OPEN / DRAFT / NOT MERGED. Its current base is `feature/40-v7-4-character-library-chatgpt-draft` at `3af93f0310643eae36dc680a4706b13fb1f32359`, including `develop` `a43d85394724caff13e02abba876bae240118fa8`. Merge remains Firman's decision.

## Base synchronization

- PR #82 base branch: `feature/40-v7-4-character-library-chatgpt-draft` @ `3af93f0310643eae36dc680a4706b13fb1f32359`.
- The V7-4 base includes current `develop` @ `a43d85394724caff13e02abba876bae240118fa8`; this V7-5 head is synchronized to that base by a two-parent branch-sync commit (prior V7-5 HEAD first, current V7-4 base second).
- V7-4 source, registry and distribution remain inherited from the base; the V7-5 diff stays limited to its seven registered paths, with M24 appended after M23 by the canonical assembler.
- PR #82 remains OPEN / DRAFT / NOT MERGED. No merge was performed.

## Implemented

- Adds `js/character-compatibility.js` as the M24 assessment boundary.
- Validates a supplied character reference only through M20 `normalizeCharacterReference()`.
- Validates versioned style IDs through M20 `normalizeStyleReference()` and confirms exact membership in M17 `STYLE_PROFILES`; syntax alone is not catalog membership.
- Preserves the exact character ID, immutable asset version, source class, owner and namespace in assessment output.
- Preserves the complete canonical M20 project-reference identity in each assessment: reference format/schema version, stable ID and pinned asset version, source class, owner/namespace, rig contract, and exact dependency references. These fields are forwarded from M20 rather than reconstructed from labels.
- Reports compatibility as `unknown` unless the actual M20 compatibility registry, exact-version resolver, M17 rig/style mapping and M11 engine capability contract are available.
- Assesses existing project-level `characterRefs` through M20 `normalizeProjectContract()`; legacy projects without Character DNA remain `not_checked` and unchanged.
- Reads each canonical M20 `characterStylePairs` entry by exact character ID + asset version and returns a separate assessment for every pinned style pair. An explicitly supplied active style is assessed alongside those pins; it does not overwrite them.
- Keeps every result `UNKNOWN / NOT CHECKED` while M20 compatibility/exact-version resolution and M17/M11 capability mappings are unavailable; a valid ID is not treated as proof of compatibility. Only the current M20 compatibility token `unavailable` is surfaced; unknown status strings fail closed.
- Reads M20 exact-version resolver status only from an own enumerable data property. Accessors, inherited values, arrays and uninspectable proxies degrade to `unavailable`; valid `missing` and `restricted` results are preserved without changing the original pin. Even a `resolved` pin does not imply compatibility without the remaining M20/M17/M11 evidence.
- The mounted panel reads active M02 project pins only through own data descriptors, displays exact ID/version/source/owner scope and validated pinned/active M17 profile IDs alongside the selected scene engine, and refreshes after project edits, replacement/import, and scene selection. This is observational only; it does not mutate project, scene, batch, or asset state.
- The status panel summarizes pinned/active style assessments per character (up to three characters and three styles per character), instead of showing only the first character's styles; all results remain UNKNOWN / NOT CHECKED.
- The panel also reports M20 exact-version resolution per pinned character (resolved, missing, restricted, or unavailable) without promoting any result to compatibility PASS.
- Panel detail is capped at 1,200 characters while reserving the fixed fail-closed NO NOSE notice, so oversized dependency diagnostics cannot truncate the review status.
- Current M02 project pins are copied through a bounded own-data-only JSON snapshot before M20 validation. Accessors, sparse/oversized arrays, unsupported objects, uninspectable proxies, and M20 depth/node/string/raw-byte limit breaches fail closed without invoking property getters.
- The selected scene engine is read through own data descriptors for both the active scene array index and its engine field; accessor-backed scene entries are ignored without invoking getters.
- Reads the global M02 project and selected-scene bindings only when no own or inherited accessor can intercept them; accessor-backed or uninspectable bindings fail closed without invoking getters, and an unavailable selected index does not silently inspect scene zero.
- Captures global M20/M23 dependencies and their callable API members only through own data-property descriptors; accessor-backed dependencies fail closed without invoking getters. Publishes the M24 global API without invoking a pre-existing host setter.
- Own-data reads of M20 resolver and M23 catalog result records also fail closed for revoked proxies; `Array.isArray()` is kept inside the exception boundary because it can throw on a revoked proxy.
- Captures the global `Reflect` object only from its own data descriptor, then snapshots native `Reflect.apply` from that object's own data descriptor during M24 initialization; all captured M20/M23 dependency calls use that immutable dispatch function, preserving the dependency receiver without consulting a mutable global `Reflect.apply` slot or method-owned `.call` accessors.
- Admits captured `Object.keys` and `Reflect.ownKeys` only when native function source, own name and arity match. Pre-load same-name replacements are never invoked; if `Object.keys` is untrusted but `Reflect.ownKeys` is native, enumerable string keys are derived from one own-key snapshot plus own descriptors. If `Reflect.ownKeys` is untrusted, project snapshots and action-consent inspection fail closed.
- Captures the own-data descriptor, prototype, object-shape, array, number, JSON serialization, function-source and object-freezing intrinsics used by M24 validation; later host replacement cannot redirect those checks.
- Captures Array, String, RegExp, Map, Set and WeakSet intrinsics after initialization. Array map/filter/slice/append helpers use own-data indexed loops and captured Object.defineProperty, avoiding mutable Array species/constructor hooks and inherited numeric setters. Regex checks call captured RegExp.prototype.exec directly, avoiding the mutable RegExpExec lookup performed by native RegExp.prototype.test. UTF-16 validation and collection traversal use indexed loops rather than mutable iterators. Array includes/join/some/every/sort use bounded local loops, so mutable Array.prototype replacements cannot intercept M24.
- Admits captured Map/Set/WeakSet constructors and the methods M24 uses only when native function source, name and arity match. Pre-load non-native replacements are not invoked; unavailable Map/Set blocks project assessment, while unavailable WeakSet switches output freezing to a local identity-list tracker. M24 v35 extends native source/name/arity admission to the captured Object, Array, Number, JSON, String and RegExp helpers used after bootstrap; missing or rejected helpers are not used for assessment.
- Resolves M17 `STYLE_PROFILES` through an own data descriptor or the production classic-script lexical binding only after rejecting own/inherited accessor interception; accessor-backed global catalog bindings fail closed without invoking getters.
- Treats M17's top-level lexical `STYLE_PROFILES` binding as the only catalog authority; any same-named `globalThis`/`window` own property is rejected, so a host-supplied global data property cannot shadow or forge style membership.
- Invokes captured M02 project lifecycle hooks through the captured native dispatcher, preserving receiver/arguments without consulting a mutable global `Reflect.apply` slot or reading host-function `.apply` accessors; regression covers save, replacement, and scene-selection hooks.
- If strict-mode assignment cannot replace a configurable own data-property project hook, the fallback updates it with M24's captured native `Object.defineProperty`; it never re-enters the outer mutable global publication helper. A regression replaces global `Object.getOwnPropertyDescriptor` and `Object.defineProperty` after initialization and confirms the hook is wrapped without invoking either replacement. Hook discovery uses guarded global-binding reads, preserving lexical declarations while rejecting own/inherited accessors and prototype interceptors; replacement occurs only after the binding passes the same descriptor checks.
- Snapshots M20-normalized character-reference, style-reference, and project-contract outputs through bounded own-data inspection before reading their fields. The original M20-issued character reference is retained for resolver handoff; proxy/accessor/malformed normalized outputs fail closed without invoking property getters.
- Revalidates the complete normalized M20 character-reference envelope through M20 itself, including its exact format/schema, stable identity, owner/namespace, source class, rig and dependency contract; canonical JSON must round-trip unchanged. It also requires the exact M20 character/style-pair and StyleRef envelopes, revalidates each style ID through M20 and M17's own-data profile catalog, rejects extra/missing fields, duplicate references/pairs and any pair that does not point to the exact pinned character version. Malformed nested entries fail closed with no partial assessment.
- Requires the normalized M20 project-contract envelope to contain exactly `characterRefs` and `characterStylePairs`; extra top-level fields fail closed.
- The standalone assessment path applies the same complete canonical-reference checks before exact-version resolver handoff, and validates the complete versioned StyleRef envelope plus exact M17 catalog membership before accepting a style ID. Project JSON is rejected against M20's UTF-8 raw-byte budget before invoking the M20 normalizer.
- Bounds M23 catalog diagnostics to 512 characters before exposing them and formats panel detail incrementally under the 1,200-character cap without joining potentially oversized strings. Rejects C0/C1 controls, every Unicode General_Category=Cf format control (including Egyptian Hieroglyph and tag-block controls), and malformed Unicode before exposing catalog diagnostics or engine labels.
- Uses DOM `textContent` only for a small status panel; no metadata is executed or inserted as markup.
- Requires action-specific consent as exactly two enumerable own data properties on an ordinary plain record, a cross-realm plain record whose prototype is tied to the native Object intrinsic, or a null-prototype record. Accessors, inherited/custom-prototype, forged Object-like prototypes, symbol-extended and uninspectable consent values fail closed. No adaptation runs because no approved adapter/derived-asset/storage contract exists.
- Consent inspection keeps trap-capable operations inside the fail-closed boundary; revoked proxies and throwing proxy traps return `consent_required` without propagating inspection exceptions.

## Live dependency boundaries observed on the V7-4 candidate base

- M20 reports `compatibility: unavailable`; `authorize()` denies read/use/modify/revise/delete; `resolveProjectReference()` returns `unavailable`.
- M20 `noNoseStatus()` returns `REVIEW_REQUIRED`. M24 never promotes this to PASS.
- M23 `catalog(null)` reports no trusted read-only catalog source. M23 selection is blocked by M20 authorization and NO NOSE review; M24 does not accept caller-supplied references as proof of Library issuance.
- M02 preserves project-level `characterRefs` and `characterStylePairs`, but its current scene normalizer does not define a scene-level character assignment field. M24 does not add one.
- M10 batch parsing/import has no canonical per-scene character-reference snapshot contract. M24 does not create a parallel batch snapshot format.
- M17 exposes versioned style profiles and character-type labels, not a ratified M20 rig × style compatibility mapping. M24 verifies exact profile-catalog membership but does not infer a rig/style compatibility result.
- M11 exposes runtime source code, not a trusted engine-capability registry for M24.

## Explicitly blocked / not claimed

- No new character can be selected from M23 on this base.
- No project, scene, batch, storage or asset write is performed.
- No save/reopen or scene continuity claim is made.
- No style/engine combination is marked Compatible, Conditional or Incompatible; the result is UNKNOWN / NOT CHECKED.
- No auto-upgrade, auto-substitution, default character, renderer, provider, remote fetch, payment, entitlement or backend is added.
- No visual/rig NO NOSE PASS is claimed.
- V7-2/M21 and V7-3/M22 code is not copied into this branch.

## Upload boundary — explicitly out of M24 scope

- M24 is a read-only character-compatibility assessment. It does not upload characters/assets or call an upload backend.
- `ScansUploadTransport`, `ScansUploadBatchRunner`, and an approved backend upload API are not part of the M24 upstream contract. No local stand-ins, guessed request/response shapes, or fallback upload paths are added.
- Upload remains OFF: M24 initiates no network request, file transfer, persistence, provider, payment, or backend operation.
- This closes the scope classification for M24 only; it does not promote full V7-5 to PASS. Full V7-5 remains HOLD / PARTIAL until the M20/M23/M02/M05/M10/M17/M11 and separately approved adaptation/persistence contracts below are available and independently verified.

## Resume requirements for full V7-5

1. M20 must publish an approved compatibility and exact-version resolution contract plus trusted owner/license/entitlement authority.
2. M23 must expose an authorized selection/reference capability that M24 can verify without trusting caller-supplied objects.
3. M02/M05 must define and preserve scene assignment references without breaking legacy scenes.
4. M10 must define the canonical per-scene batch snapshot boundary.
5. M17/M11 must expose versioned style and engine capability metadata sufficient for a real compatibility decision.
6. Any adaptation needs a separately approved operation, derived-asset identity and persistence contract.

## Verification boundary

The dedicated workflow checks M24 syntax/tests, canonical assembler rebuild and byte-for-byte distribution parity on one exact branch HEAD. It is a technical slice check, not independent Jessica QA, Beaked security acceptance, Scans integration reconciliation, visual review, native persistence acceptance or merge approval.

NO NOSE = `REVIEW_REQUIRED` · fail-closed · paid/provider OFF · no merge.
## QA correction — M24 v32

- The exact-HEAD workflow on `5b53982586280e2157da86034101c3d2439e547e` (run `49165662220`) passed M24 syntax but failed the focused suite at 47/49 because three QA expectations still asserted API/state version `31` after the M24 v32 increment. Two test cases reported failures; the state test stopped at its first stale assertion.
- Updated all three version assertions to `32` without weakening or removing the checks. No M24 runtime behavior changed.
- The follow-up exact-HEAD workflow is the authority for syntax, focused tests, canonical distribution rebuild/parity and whitespace. Until that run completes successfully, CI PASS is not claimed.


## Native own-key admission — M24 v34

- `Object.keys` and `Reflect.ownKeys` are checked for native function source, own name and arity before use; pre-load non-native replacements are rejected without invocation.
- When only `Object.keys` is untrusted, the enumerable string-key fallback uses one admitted `Reflect.ownKeys` snapshot and captured own-property descriptors, preserving exact canonical-envelope checks without trusting the replacement.
- When `Reflect.ownKeys` is untrusted, normalized project snapshots and action-specific consent inspection fail closed; no replacement is invoked.
- Added a regression for pre-load replacement of both own-key functions. QA now contains 52 test declarations; the dedicated workflow remains the single exact-HEAD authority for syntax, focused tests, canonical distribution parity and whitespace.


## Native validation-helper admission — M24 v35

- Captured Object descriptor/prototype/define/freeze helpers, Array.isArray, Number predicates, JSON.stringify, String prototype methods and RegExp.prototype.exec are admitted only after native source, own name and arity checks. Rejected helpers are not called; dependent inspection degrades to UNKNOWN / BLOCKED.
- Regression coverage installs pre-load non-native replacements for Object.hasOwn, JSON.stringify, Array.isArray, Number.isFinite, String.prototype.charCodeAt and RegExp.prototype.exec and verifies zero replacement calls.
- Array includes/join/some/every/sort now use bounded local loops. The regression poisons all five methods before load and exercises project-panel refresh and consent inspection without invoking them.
- The remaining bootstrap trust boundary is the initial own-descriptor/publication helpers, Function.prototype.toString, and Function.prototype.call; M24 does not claim to self-authenticate a realm where those primitives are already replaced. Reflect.apply is admitted independently and is not used to authenticate itself.
- Source version: M24 v35. QA v50: 56 test declarations. Assembler v91. Dist v78; exact M24 source is embedded once.


## Remaining pre-load helper admission — QA v50

- Added isolated pre-load replacement cases for `Object.getPrototypeOf`, `Object.getOwnPropertyNames`, `Object.getOwnPropertySymbols`, `Object.create`, `Number.isInteger`, `Number.isSafeInteger`, the global `String` and `RegExp` constructors, `String.prototype.slice` / `trim` / `trimEnd`, `Map.prototype.get` / `set`, `Set.prototype.has`, and `WeakSet.prototype.has` / `add`.
- Each replacement throws and increments a counter; the regression requires zero replacement invocations and an UNKNOWN result where assessment remains available. Missing `WeakSet` methods exercise the bounded local identity-list freeze tracker.
- `Object.freeze` is a required publication primitive: if replaced before M24 loads, native admission rejects it and module initialization aborts before publishing the API; the replacement must not run.
- The remaining bootstrap trust boundary is the initial own-descriptor/publication helpers, `Function.prototype.toString`, and `Function.prototype.call`. `Reflect.apply` is admitted independently and is not used to authenticate itself; M24 does not claim to self-authenticate a realm where the remaining bootstrap primitives have already been replaced.
- Source M24 v35, QA v50 (56 test declarations), docs v37, assembler v91, dist v78. This increment expands regression coverage only; unavailable M20/M23 authority, scene/batch, rig/style, engine-capability, and adaptation/persistence contracts remain unimplemented and fail-closed.

## Same-name and Proxy validator spoofing — QA v51

- Added same-name, same-arity pre-load JavaScript replacements for Object.hasOwn, JSON.stringify, Array.isArray, Number.isFinite, String.prototype.charCodeAt, and RegExp.prototype.exec. Each fixture exercises project assessment and requires UNKNOWN / zero characters / zero replacement calls.
- Added Proxy wrappers around those six native validators. Their name/length descriptors forward from the native targets, but the generic Proxy source form must be rejected before any apply trap executes.
- This increment updates the bootstrap boundary: initial own-descriptor/publication helpers, Function.prototype.toString and Function.prototype.call remain trusted; Reflect.apply is admitted independently and is no longer used to authenticate itself. No authorization or write capability is enabled.
- QA registry v51 contains 58 test declarations. Docs v38 and IDENTITY are synchronized; assembler v91 and dist v78 remain unchanged because production source is unchanged.

## VM counter isolation — QA v52

- Corrected the pre-load native-helper replacement regression to read its invocation counter directly from the host-held VM context object. The test now asserts zero calls immediately after module load and again after assessment, avoiding a second VM evaluation merely to read the counter.
- The trimEnd regression uses the same host-side counter observation. Runtime M24 remains v35; the test count remains 58. No production source, assembler, distribution or acceptance boundary changed.



## Bounded cross-realm prototype validation — M24 v36

- Consolidates cross-realm ordinary-object prototype checks into one shared predicate used by M20 snapshot inspection and action-specific consent validation.
- Caps both the current and foreign `Object.prototype` own-property name lists at 64 before insertion sorting. Oversized or polluted prototype shapes fail closed; small canonical cross-realm records and null-prototype records remain supported.
- Adds QA v53 coverage using matching cross-realm prototype shapes with 96 extra own names. The record is rejected before the quadratic sort path; the existing valid small cross-realm consent regression remains.
- Source v36; QA v53 (59 test declarations); assembler v92; dist v79. The exact M24 source remains embedded once.


## Bootstrap dispatcher isolation — M24 v37

- Native-source admission no longer invokes the candidate `Reflect.apply` to call `Function.prototype.toString` while authenticating that same candidate. Bootstrap inspection uses the captured `Function.prototype.call` path instead; a pre-load same-name, same-arity JavaScript replacement for `Reflect.apply` is rejected before it is invoked.
- Runtime M20/M23 calls still require the independently admitted native `Reflect.apply`. If it is unavailable, M24 returns UNKNOWN / BLOCKED without calling the replacement. Result freezing falls back to a bounded local identity list, and admitted static `Object.keys` / `Reflect.ownKeys` plus the native `String` constructor are invoked directly so the fail-closed result itself remains safely frozen.
- String display helpers return bounded safe defaults when runtime dispatch is unavailable; regex-backed diagnostic and engine validation is disabled in that state, and adaptation requests are rejected. No compatibility, selection, scene, batch, persistence or adaptation authority is inferred.
- Added an isolated-VM regression with a same-name, same-arity pre-load `Reflect.apply` replacement. It verifies zero replacement calls, UNKNOWN assessment, frozen result/state objects, `REVIEW_REQUIRED`, and blocked adaptation. QA v54 contains 60 test declarations.


## Descriptor-level cross-realm prototype validation — M24 v38

- Extends the bounded Object.prototype check from property-name shape to every own property descriptor.
- Data properties must retain native descriptor flags; built-in methods and accessor getter/setter functions must pass native source/name/arity admission. No accessor is invoked during inspection.
- The same checks run against the captured local Object.prototype and foreign-realm prototypes, so post-load local poisoning, same-name userland method replacements, altered descriptor flags and replaced native accessors fail closed.
- QA v55 adds current-realm and foreign-realm method-replacement cases, plus data-descriptor and accessor-descriptor tampering. The existing unmodified cross-realm consent case remains the positive control.
- Source M24 v38; QA v55 (61 test declarations); assembler v94; dist v81. The seven-path PR envelope is unchanged.


## Runtime prototype revalidation dispatch — M24 v39

- Cross-realm native method/accessor comparisons use M24's independently admitted captured native Reflect.apply dispatcher after initialization, not the bootstrap Function.prototype.call path.
- This prevents a post-load replacement of Function.prototype.call from intercepting repeated prototype/descriptor validation. If native Reflect.apply is unavailable, the comparison fails closed.
- QA v56 adds a post-load Function.prototype.call poisoning regression and requires zero replacement invocations while valid consent inspection still reaches the existing blocked/no-adapter result.
- Source M24 v39; QA v56 (62 test declarations); assembler v95; dist v82.

## QA v57 fixture correction

- Corrected the isolated accessor-poisoning fixture to use a valid anonymous getter function expression. The regression still replaces the foreign Object.prototype.__proto__ getter and requires M24 to reject the altered descriptor without invoking the getter.
- Production M24 remains v39; no runtime or assembler/distribution change.
- QA v57 retains 62 test declarations.

## Runtime native-function admission hardening — M24 v40

- Runtime cross-realm prototype checks no longer call the initialization-only native admission helper, whose bootstrap inspection intentionally relies on Function.prototype.call.
- After initialization, descriptor comparison reads own name/length descriptors and uses the captured native Function.prototype.toString through the admitted Reflect.apply dispatcher. The exact native source string and native-code suffix must match; if dispatch is unavailable, validation fails closed.
- This keeps post-load Function.prototype.call replacement outside the runtime validation path. The QA v56 regression exercises the valid foreign-realm consent path while the VM's Function.prototype.call is poisoned.
- Production M24 v40; QA v58 (62 declarations); assembler v96; dist v83.

## M23 diagnostic catalog dependency guard — M24 v41

- M24 no longer calls the M23 diagnostic catalog when the current realm's WeakSet.prototype.add failed native admission. M23's catalog(null) path creates an issued snapshot and invokes that mutable method; calling it would cross M24's boundary and execute a rejected replacement.
- The catalog is diagnostic-only on this candidate and selection remains blocked, so skipping the call preserves the fail-closed result without removing an authorized path. With native WeakSet.add, the existing guarded-catalog diagnostics remain available.
- QA v59 adds a direct regression and the prior pre-load WeakSet.add replacement case now stays at zero calls. Production M24 v41; 63 QA declarations.

## Live M23 diagnostic dependency checks — M24 v42

- Before invoking the diagnostic-only M23 catalog, M24 now rechecks the live global Object binding, Object.freeze descriptor, and WeakSet.prototype.add descriptor against the native references admitted at initialization.
- This closes the post-load replacement gap: M23 resolves Object.freeze and WeakSet.add dynamically inside catalog(null), so a captured M24 intrinsic alone does not make that dependency safe to call.
- If either live descriptor is replaced or accessor-backed, M24 skips the catalog call and retains the explicit blocked-selection reason. No selection authority is lost because M23 catalog/selection remains unavailable on this candidate.
- QA v60 covers post-load WeakSet.add and Object.freeze replacement; the pre-load WeakSet.add counter regression remains. Production M24 v42; 64 test declarations.


## Canonical native Object.prototype method identity — M24 v43

- Runtime descriptor matching now binds each native Object.prototype method/accessor to the canonical function name derived from its property key. The constructor is checked as `Object`; accessors are checked as `get __proto__` / `set __proto__`.
- Matching native source/name/arity across two realms is insufficient if both prototypes have been changed to the same different native method and its configurable own `name` is forged (for example, `toString` replaced with `hasOwnProperty`). The intrinsic source prefix must also match the canonical property-derived name.
- QA v61 adds a paired current/foreign-realm regression for this symmetric native-method swap and forged-name case; consent remains rejected and adaptation remains unavailable.
- Production M24 v43; QA v61 (65 test declarations); assembler v99; dist v86.


## Accessor-backed M23 diagnostic dependency regressions — QA v62

- Added an isolated-VM regression that replaces the live global `Object` binding, `Object.freeze`, and `WeakSet.prototype.add` with throwing accessors one at a time.
- Each accessor must remain uninvoked; M24 keeps selection `blocked` with the explicit no-trusted-catalog reason. This verifies descriptor-only preflight, not merely data-property identity checks.
- No runtime behavior changed: production M24 v43; assembler v99; dist v86. Docs v49; QA v62 (66 declarations).


## M24 v43 QA synchronization — QA v63

- Updated all four explicit runtime-version assertions from M24 v42 to v43 after canonical native Object.prototype method-name admission was added.
- The accessor-backed M23 diagnostic dependency regression remains included; QA contains 66 test declarations.
- No runtime source or distribution change in this synchronization commit. M24 v43; assembler v99; dist v86; docs v50; QA v63.


## Accessor-safe M24 status panel — M24 v44

- M24 resolves the host document only through an own data property or an inherited native `get document` accessor whose name, arity and native source are checked. Own/custom document accessors fail closed without invocation.
- `querySelector`, `getElementById`, `createElement`, `addEventListener`, `setAttribute`, `append`, `createTextNode` and `replaceChildren` are resolved through own/inherited data descriptors and invoked with the captured native dispatcher. Accessor-backed host methods are never evaluated.
- Panel text uses writable own data slots in simple adapters or native text nodes plus `replaceChildren`; M24 no longer reads or assigns DOM `textContent` accessors. A blocked/partial mount only suppresses this observational panel and cannot interrupt project actions.
- QA v64 adds global-document, DOM-method and inherited-textContent accessor regressions; the suite contains 68 declarations. M24 remains read-only and fail-closed.

## Inherited JSON conversion isolation — M24 v45

- Canonical snapshot serialization now uses a bounded descriptor-only traversal for sanitized M20 records and arrays. Captured native `JSON.stringify` is used only to escape primitive strings and encode finite numeric tokens.
- This prevents host-added `Array.prototype.toJSON` and `Object.prototype.toJSON` accessors/functions from being looked up or invoked while M24 revalidates canonical references, styles, and project snapshots.
- The serializer preserves JSON property ordering and primitive escaping, rejects sparse/extended arrays, non-data descriptors, non-null object prototypes, symbols, and values outside the existing depth/node bounds.
- QA v65 adds isolated-VM regressions for accessor-backed inherited `toJSON` on both prototypes and asserts zero getter/function calls while a valid reference remains structurally inspectable.
- Production M24 v45; QA v65 (**69 test declarations**); assembler v101; dist v88.


## M24 v46 — inherited toJSON accessor isolation

- The bounded own-data snapshot serializer permits only a configurable, non-enumerable, getter-only inherited `Object.prototype.toJSON` accessor. It does not read or invoke that getter or any function it returns.
- All other `Object.prototype` names and descriptors remain subject to strict local/cross-realm validation. Data-valued `toJSON`, setters, enumerable or non-configurable accessors, symbols, and other prototype drift remain rejected.
- QA v66 retains the paired `Array.prototype` / `Object.prototype` accessor regression and requires zero getter/function calls while the canonical pinned identity remains inspectable.
- Production M24 v46; QA v66 (**69 test declarations**); assembler v102; distribution v89.


## QA v67 — inherited JSON conversion descriptor boundary

- Added a negative descriptor matrix for `Object.prototype.toJSON`: data-valued function, enumerable getter, non-configurable getter, getter/setter pair, and setter-only accessor. Each case must fail closed before invoking a getter, setter, or returned conversion function.
- Added a positive `Array.prototype.toJSON` data-function regression. M24's array snapshot path must continue reading own descriptors only and must not dispatch inherited conversion hooks.
- Production remains M24 v46; QA v67 (**71 test declarations**); documentation v54. Assembler v102 and distribution v89 remain unchanged because no production source changed.


## QA v68 — foreign-realm inherited JSON conversion isolation

- Added two isolated-VM regressions that return canonical M20-shaped reference snapshots from a separate JavaScript realm, matching the cross-realm object boundary M24 must inspect.
- A getter-only inherited `Object.prototype.toJSON` accessor and an inherited `Array.prototype.toJSON` accessor must both remain completely uninvoked. The exact pinned identity and M20 resolution evidence must remain inspectable.
- Production remains M24 v46; QA v68 (**73 test declarations**); documentation v55. Assembler v102 and distribution v89 remain unchanged because no production source changed.


## Native DOM method admission — M24 v47

- Production panel mounting now admits only the exact allowlisted Web IDL methods used by the status panel (`querySelector`, `getElementById`, `createElement`, `addEventListener`, `setAttribute`, `append`, `createTextNode`, and `replaceChildren`) when own `name` and `length` descriptors plus captured native `Function.prototype.toString` match the expected native function signature.
- Same-name/same-arity JavaScript replacements and Proxy-wrapped methods are rejected before invocation. Accessor-backed methods remain rejected by descriptor-only lookup. If a host method is not admitted, the observational panel is skipped; project behavior is unaffected.
- The automatic/global-document and DOMContentLoaded paths never use the explicit document override. The override remains available only as an isolated QA adapter so deterministic DOM behavior can be tested without treating mock functions as browser intrinsics.
- QA v69 adds a production-path regression for same-name and Proxy-wrapped method replacements; existing panel behavior tests use the explicit adapter path.
- Production M24 v47; QA v69 (**75 test declarations**); assembler v103; distribution v90.


## M24 v48 — isolated QA-only document override

- `mount(documentOverride)` now fails closed unless the own `module.exports` data descriptor is the exact M24 API instance created by this isolated CommonJS test module.
- Missing module context or replaced `module.exports` rejects the override before any caller-supplied DOM method is invoked. Automatic production mounting continues to resolve the global document and require native Web IDL methods.
- QA v70 adds missing-module, replaced-exports, and positive isolated-module adapter regressions; the suite contains 75 test declarations. M24 source: 82502 UTF-8 bytes.
- M24 remains read-only / fail-closed; no selection, scene/batch mutation, adaptation, persistence, provider, backend, payment or paid capability is enabled.


## QA v71 — M24 v48 runtime assertion alignment

- Updated the six retained API/state/publication version assertions to expect M24 v48 after the adapter-gate increment.
- The production implementation remains unchanged in this QA-only correction; the suite remains at 75 test declarations.
- QA registry is v71; documentation is v58. Assembler v104 and distribution v91 remain unchanged because M24 production source did not change.


## M24 v49 — M17 lexical catalog identity

- M24 now accepts style-profile membership only through the M17 top-level lexical `STYLE_PROFILES` binding. A same-named own property on `globalThis` / `window` is rejected rather than treated as the catalog, including attacker-supplied data properties; accessor properties remain uninvoked.
- The QA harness now creates the catalog as a lexical binding, matching the production classic-script/private-scope arrangement. A new regression installs a forged global-object catalog and verifies that neither forged nor shadowed style IDs are accepted.
- Production M24 v49; QA v72 (**76 test declarations**). The synchronized assembler and distribution are v105 and v95 respectively; documentation is v59.


## M24 v49 scoped acceptance and upload exclusion — docs v60 / QA v73

- M24's defined deliverable is the read-only, fail-closed compatibility assessment slice. Its local technical scope is recorded as PASS SCOPED; this is not a claim that upstream compatibility, authorization, selection, scene/batch assignment, adaptation, persistence, or full product journeys passed.
- QA v73 extends the existing no-network/no-storage regression to reject any M24 dependency on `ScansUploadTransport` or `ScansUploadBatchRunner`. The existing network/persistence deny checks remain intact; the suite remains at 76 test declarations.
- The upload transport, batch runner and backend API are explicitly outside M24. They are not stubbed or invoked, and their absence is not represented as an M24 runtime failure.
- M24 source remains v49; assembler v105 and distribution v95 remain unchanged because production source did not change. Full V7-5 integration remains HOLD / PARTIAL on the upstream contracts listed above.


## QA v74 — source-policy guard regex regression

- Corrected the read-only source-policy expressions to use real regular-expression word boundaries and a literal dot for document.write. The prior doubled escaping matched literal backslash sequences instead of the intended token boundaries, allowing exact upload/network/persistence identifiers to evade the static scan.
- Added positive and near-match negative self-tests for both upload identifiers and forbidden network/persistence APIs; the source scan now reuses those exact tested expressions.
- M24 production remains v49; QA v74 (**77 test declarations**); documentation v61. Assembler v105 and distribution v95 remain unchanged because this is a QA-only correction. No upload, backend, network, or persistence behavior is enabled.

## QA v75 — upload dependency family guard

- Expanded the static upload deny pattern from exact identifier matching to family matching. `ScansUploadTransportAdapter`, versioned batch-runner variants and prefixed wrappers can no longer bypass the M24 source-policy guard.
- Added positive regressions for adapter, versioned and prefixed variants, plus a benign near-match that remains allowed. The M24 runtime is unchanged.
- M24 production remains v49; QA v75 (**77 test declarations**); documentation v62. Assembler v105 and distribution v95 remain unchanged. Upload, backend, network and persistence capabilities remain excluded from M24.


## QA v76 — browser transport and durable-storage denylist

- Expanded the M24 source-policy denylist to cover EventSource, WebTransport, WebRTC peer connections, CacheStorage, cookieStore, document.cookie, WebSQL openDatabase, navigator storage/service-worker access, and dynamic import.
- Added positive denylist and benign near-match regressions. These checks remain static source guards; they do not create runtime transport or storage adapters.
- M24 production remains v49; QA v76 (**78 test declarations**); documentation v63. Assembler v105 and distribution v95 remain unchanged because production source did not change. Upload, backend, network, cross-context communication, persistence, provider and paid capabilities remain OFF.


## QA v77 — WebSocketStream transport guard

- Added `WebSocketStream` to M24's static browser-transport denylist alongside WebSocket, WebTransport, EventSource and WebRTC.
- Added a positive regression for `new WebSocketStream(...)` and a benign `safeWebSocketStreamMetadata` near-match. This remains a static QA guard; no transport or runtime capability is added.
- Corrected the QA source header to match its registered version. M24 production remains v49; QA v77 (**78 test declarations**); documentation v64. Assembler v105 and distribution v95 remain unchanged. Upload, backend, network, cross-context communication, persistence, provider and paid capabilities remain OFF.


## QA v78 — cross-context messaging and worker API guard

- Extended M24's static read-only source denylist to reject browser cross-context and worker APIs: `BroadcastChannel`, `Worker`, `SharedWorker`, `MessageChannel`, `MessagePort`, `postMessage`, `onmessage`, `SharedArrayBuffer`, `Atomics`, worker `importScripts`, and `navigator.locks`.
- Added positive forbidden-expression cases and benign near-match controls in the existing source-policy test. The suite remains at **78 test declarations**; this is static QA only and adds no runtime messaging, worker, network, storage, or persistence capability.
- M24 production remains v49; QA v78; documentation v65. Assembler v105 and distribution v95 remain unchanged. Full V7-5 remains HOLD / PARTIAL on the trusted upstream contracts already listed above. Paid/provider/backend/payment/upload remain OFF.


## QA v79 — dynamic-code execution guard

- Extended the static M24 source-policy guard to reject direct and global-object `Function` constructor calls, including bracket-form `window["Function"]`, plus string-valued `setTimeout` / `setInterval` callbacks.
- Added positive forbidden-expression cases and benign controls for `Function.prototype.toString` and callback-based timers. The read-only production source is checked against the new guard.
- M24 production remains v49; QA advances to v79 (**79 test declarations**); documentation advances to v66. Assembler v105 and distribution v95 remain unchanged because production source did not change.
- This is static QA only. No runtime code-generation, timer, network, storage, upload, persistence, provider, backend, payment or paid capability is added.


## QA v80 — unsafe HTML insertion and dynamic script-loading guard

- Extended the static M24 source-policy denylist to reject active HTML insertion/parsing APIs (`insertAdjacentHTML`, `srcdoc`, `setHTMLUnsafe`, `parseHTMLUnsafe`, and `createContextualFragment`).
- Added a focused guard against creating script elements and assigning remote script sources, with benign near-match controls and the existing safe status-panel element creation retained.
- The source policy remains static QA; production M24 stays v49 and read-only. QA v80 retains **79 test declarations**; documentation advances to v67. Assembler v105 and distribution v95 are unchanged.
- No script loading, HTML injection, runtime transport, upload, persistence, provider, backend, payment, or paid capability is added.
