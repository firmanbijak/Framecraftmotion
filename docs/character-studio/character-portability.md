# V7-6 M25 Character Portability — bounded implementation slice

Status: **MERGED TO DEVELOP / INSPECTION-ONLY; FULL PRODUCT ACCEPTANCE BLOCKED** (PR #80 merged at `c1dec055e7fbb7878a3dea69e0cc2de6d034090f`; this post-merge increment adds M25 v78 native Object.defineProperty admission and array-setter hardening; lifecycle writes remain disabled).

## Baseline and implementation

- Repository: \`firmanbijak/Framecraftmotion\`
- Base \`develop\`: \`c1dec055e7fbb7878a3dea69e0cc2de6d034090f\`
- Branch: \`feature/40-v7-6-post-merge-hardening\`
- New module: \`js/character-portability.js\` (M25)
- Scope: canonical package inspection and integrity verification, with fail-closed import/export/lifecycle gates.
- Synchronized develop baseline: `c1dec055e7fbb7878a3dea69e0cc2de6d034090f` (2026-12-14); latest M21 Character Studio v55 and M22 Character Preview v45 source packs are retained.
- Canonical assembler v123 places M25 v77 after the latest M22 preview source pack; the distribution is rebuilt from the synchronized develop inputs plus the exact M25 source.
- No stale M21/M22 source from the previous V7-6 branch snapshot is carried forward.

M25 defines the versioned envelope \`framecraft.character-package\` v1. The envelope contains canonical M20 DNA JSON, a dependency manifest that must exactly match the canonical M20 dependency list, and SHA-256 integrity metadata over the canonical package payload. The inspector rejects unknown fields, non-canonical envelopes, unsupported package versions, malformed DNA, mismatched dependency manifests, and corrupt digests.

A valid checksum proves only that the inspected payload matches its digest. It does **not** prove publisher identity, owner, namespace, license, entitlement, or redistribution rights.

## Deliberate fail-closed boundary

The current develop baseline contains M20, M21, M22, M02, M03, M09 and M10. M23 and M24 are not merged into this base. M21 provides a draft-only Character Studio candidate handoff and M22 provides a read-only preview workflow; neither establishes owner, license, entitlement, compatibility or Character Library transaction authority. Current M20 \`authorize()\` denies all asset actions and \`compatibility\` is unavailable. M03 does not expose a verified Character Library transaction/rollback contract.

Therefore this slice:
- permits read-only package inspection and integrity verification;
- permits import preflight only as a validation report, always returning \`BLOCKED\`;
- does not create an export package;
- does not commit imports, revise, duplicate, archive or restore assets;
- does not write to M03, M02, M10, localStorage, IndexedDB, project pins or batch snapshots;
- does not invent M23/M24 APIs or duplicate their future authority/resolver responsibilities.

M21/M22 are present in the current develop baseline. M25 is assembled after M22, but does not treat Studio candidates or preview state as ownership, licensing, compatibility or transaction authority. The project, batch and clipboard modules remain unchanged and are not used as substitute Character Library authorities.

## Limits and acceptance

The package parser uses a fixed local 256 KiB defensive parser ceiling. M20 rawBytes metadata may tighten this ceiling but cannot raise it. M20 labels its numeric limits \`PROPOSED_NOT_RATIFIED\`; this implementation does not convert them into approved product quotas.

NO NOSE remains \`REVIEW_REQUIRED\`. Dependency resolution, owner verification, license verification, actual import/export, immutable revision, duplication rights, archive/restore continuity, browser UI, visual/rig acceptance, physical-device behavior and storage transaction atomicity are **NOT RUN / BLOCKED**.

No backend, provider, payment, upload, remote fetch, executable payload, dynamic code execution, deployment or merge is included. Paid/provider remain OFF. Merge remains Firman's decision.

## Final check

The dedicated workflow performs one exact-head pass: Node syntax, focused M25 tests, canonical assembler rebuild versus committed \`dist/index.html\`, and \`git diff --check\`. A green run covers only this inspection-only slice; it does not clear the upstream authority or lifecycle blockers.


## M25 v2 correction

- The module factory now receives the same global object used by the browser/Node wrapper, so UTF-8 encoding and Web Crypto are read from the correct runtime scope.
- The synthetic DNA fixture follows the canonical M20 contract: `face.expressionNotes` is a string; the empty string is valid. No M20 schema or authority behavior is changed.
- This correction does not enable export creation, import commit, revision, duplication, archive or restore. All remain blocked until the actual upstream authority, compatibility and transaction contracts are available.


## M25 v4 negative-path coverage

- Adds assertions for unsupported package versions and payloads exceeding the current defensive M20 raw-byte ceiling.
- The ceiling remains `PROPOSED_NOT_RATIFIED`; the test enforces fail-closed parsing and does not approve a product quota.


- The runtime contract guard now requires M20's canonical `noNoseStatus()` API before producing an asset summary; a missing method is reported as `M20_UNAVAILABLE` instead of surfacing as an unclassified runtime error.
- Added negative-path tests proving that missing `TextEncoder` or Web Crypto SHA-256 returns a rejected, no-write preflight result.
- These checks do not relax the `PROPOSED_NOT_RATIFIED` parser ceiling or change the `REVIEW_REQUIRED` NO NOSE disposition.


## M25 v5 immutable reports and canonical-validator negative paths

- Public blocker arrays returned by status, import preflight, export denial, import-commit denial and lifecycle denial are now frozen, as are their individual blocker records.
- Regression coverage verifies unsupported package formats, malformed integrity algorithms, non-canonical envelope whitespace, unsafe embedded JSON keys and self-referential dependencies.
- Embedded DNA rejection continues to come from the canonical M20 parser; M25 does not add a parallel DNA validator or resolve external dependencies.

## M25 v6 Web Crypto operation failure boundary

- A present Web Crypto `subtle.digest()` implementation that throws or rejects now produces the explicit `INTEGRITY_UNAVAILABLE` result; a missing UTF-8 encoder remains a separate `UTF8_ENCODER_UNAVAILABLE` condition.
- Added a local negative-path fixture that makes SHA-256 reject and confirms import preflight returns `REJECTED` with `writesPerformed: false`.
- This is local fail-closed error classification only. It adds no external provider, network access, export authority, import commit, or lifecycle capability.

## M25 v7 exact NO NOSE review contract

- Asset summaries accept only M20's exact plain-object response with data properties `status` and `reason`; extra/symbol/accessor/proxy fields are rejected.
- The only accepted status is exactly `REVIEW_REQUIRED`, with a non-empty reason no longer than 512 UTF-8 bytes. `PASS`, lowercase variants, malformed responses, oversized reasons, and thrown verifiers fail closed.
- The reported visual status is fixed to `REVIEW_REQUIRED`; M25 cannot promote or infer visual/rig acceptance from a verifier response.
- Added isolated negative-path regressions for invalid statuses, accessors, proxy traps, oversized reasons, and verifier exceptions. No M20 source or authority behavior is changed.


## M25 v8 UTF-8 package byte-ceiling regression

- Added a negative-path fixture with multibyte UTF-8 input whose JavaScript string length remains within the defensive M20 raw-byte ceiling while its encoded UTF-8 byte length exceeds it.
- The parser must reject the payload as `PACKAGE_TOO_LARGE` before JSON parsing and report `writesPerformed: false`.
- The ceiling remains defensive only and `PROPOSED_NOT_RATIFIED`; this test does not approve a product quota or enable any lifecycle write operation.

## M25 v9 authorization-report boundary

- M20 authorization results are read through own data-property descriptors; accessors are never invoked.
- Reports with missing/extra/symbol fields, proxy failures, invalid types, empty status/reason, or reasons over 512 UTF-8 bytes are treated as unavailable.
- Thrown non-Error values are handled as denials rather than escaping the fail-closed preflight/export path.
- Import/export remain blocked by missing trusted authority and Library/compatibility/transaction contracts. No authorization is inferred from a malformed report, and no writes are performed.


## M25 v10 isolated-realm test fixture correction

- The isolated VM regressions now provide null-prototype M20 response records, matching the runtime's accepted plain-data boundary without relying on the host realm's `Object.prototype` identity.
- Accessor and proxy cases therefore reach the authorization descriptor checks being tested; no production validation is relaxed.

## M25 v11 bounded parser and authorization reports

- M20 authorization status tokens are capped at 64 UTF-8 bytes and denial reasons at 512 UTF-8 bytes; malformed or oversized reports remain unavailable and fail closed.
- M20 parse/serialize failures are normalized before preflight output. Public rejection reports read only own data properties, sanitize control characters, and cap returned messages at 512 UTF-8 bytes without invoking getters.
- This hardening changes no authority, export, import-commit, dependency-resolution, persistence or lifecycle-write capability.


## M25 v12 runtime primitive failure boundary

- TextEncoder construction, encoding, and invalid output buffers now fail as `UTF8_ENCODER_UNAVAILABLE`; there is no fallback byte counter.
- Web Crypto property-access failures, digest-call failures, and non-32-byte or non-ArrayBuffer digest outputs fail as `INTEGRITY_UNAVAILABLE`.
- SHA-256 is accepted only when the platform returns a genuine 32-byte ArrayBuffer. A malformed digest cannot be reinterpreted as a package-integrity mismatch or successful verification.
- These checks are inspection/preflight error handling only. They do not add an alternate crypto provider, export, import commit, lifecycle write, or authority grant.

## M25 v13 deny-only authorization and runtime fixture hardening

- M25 accepts only the current canonical M20 denial tuple: `allowed: false` and `status: authority-unavailable`. An optimistic allow or status drift is treated as malformed/unavailable; no authority is inferred.
- The isolated test runtime now supplies matching `TextEncoder`, `Uint8Array`, and `ArrayBuffer` intrinsics so valid cross-context fixtures are not rejected by realm-specific `instanceof` checks.
- Default M20 authorization and NO NOSE reports are adapted as null-prototype data records, allowing tests to exercise the actual canonical deny result as well as malformed-report paths.
- No export, import commit, dependency resolution, persistence or lifecycle-write capability is added.


## M25 v14 cross-realm byte-buffer validation

- UTF-8 encoder output is validated using typed-array internal-slot branding instead of realm-local `instanceof`.
- Genuine `Uint8Array` output and Web Crypto `ArrayBuffer` digests from another JavaScript realm are accepted; DataView, other typed-array kinds, and non-buffer values remain rejected.
- Added an isolated cross-realm regression proving the canonical package can still be inspected and integrity-verified without weakening the no-write boundary.


## M25 v15 blocked import-commit input boundary

- The disabled `commitImport()` operation no longer reads caller-supplied preflight objects or branches on their reported status.
- Accessor-backed and Proxy-backed preflight values cannot execute getters/traps through the blocked commit API.
- The operation always returns the same explicit `BLOCKED` result with `writesPerformed: false`; caller approval or a forged `READY` report cannot enable import.
- This is a defensive API-boundary correction only. M20 owner/license authority, M23 Library policy, M24 compatibility and M03 atomic transaction contracts remain unavailable; import commit remains disabled.


## M25 v16 UTF-8 length and allocation boundary

- Package size is counted from Unicode code points before invoking `TextEncoder`; oversized input is rejected before encoder allocation.
- Encoded output must be a genuine `Uint8Array` whose intrinsic byte length matches the expected UTF-8 length. Detached, truncated, empty-for-nonempty-input, or otherwise inconsistent buffers fail as `UTF8_ENCODER_UNAVAILABLE`.
- Cross-realm typed-array support remains intact. This does not alter the defensive, `PROPOSED_NOT_RATIFIED` M20 byte ceiling or enable any lifecycle writes.

## M25 v17 supplementary Unicode byte accounting

- UTF-8 preflight byte counting now assigns four bytes to supplementary-plane Unicode code points, matching the platform encoder; unpaired surrogates continue to match TextEncoder replacement behavior.
- Added a regression that inspects and verifies a canonical package containing a four-byte character without weakening the defensive byte ceiling or no-write lifecycle boundary.


## M25 v18 bounded UTF-8 preflight and report-allocation hardening

- The defensive package-byte counter stops at the first byte beyond the configured ceiling instead of scanning the remainder of an oversized input.
- M20 NO NOSE and authorization denial reasons are checked with the bounded code-point counter before any encoder allocation; oversized reports remain rejected/unavailable.
- Added a regression using 1 MiB M20 report reasons: NO NOSE rejection occurs before digesting and allocates only the bounded package buffer; the authorization-denial path allocates only the package and SHA-256 payload buffers.
- The defensive M20 byte ceiling remains `PROPOSED_NOT_RATIFIED`; all export, import-commit, dependency-resolution, persistence and lifecycle-write capabilities remain disabled.


## M25 v20 thrown-error accessor hardening

- NO NOSE verifier failures are classified through an own data-property descriptor instead of reading `error.code` directly.
- A hostile object thrown from a verifier-result Proxy cannot execute an accessor while M25 normalizes the failure; malformed reports remain `REJECTED` and no-write.
- This preserves the exact `REVIEW_REQUIRED` requirement and does not promote visual/rig acceptance or enable lifecycle operations.


## M25 v21 bounded diagnostics and export-input guard

- Rejection-message normalization now streams through the input and retains only a 512-byte UTF-8 result; it collapses whitespace/control characters without creating full-size normalized copies or splitting supplementary Unicode code points.
- The disabled export path now rejects non-string and oversized canonical DNA JSON before invoking M20 parsing. The byte ceiling remains defensive and `PROPOSED_NOT_RATIFIED`; export still returns BLOCKED for valid input while M20 denies read authority and M23 export policy is unavailable.
- Added regressions for multibyte export-size enforcement before parser invocation and bounded Unicode-safe parser-error output. No export package, authority, dependency resolution or lifecycle write capability is enabled.


## M25 v22 parser-error regression correction

- The bounded diagnostic regression now exercises the direct export parser-rejection path, where sanitized source error text is returned through the bounded rejection normalizer.
- Import preflight continues to normalize canonical M20 parser exceptions to the fixed `PACKAGE_ASSET_INVALID` message; raw parser diagnostics are not exposed through that path.
- This is a test and documentation correction only. M20 authority remains deny-only and no export, import-commit, dependency-resolution or lifecycle-write capability is enabled.


## M25 v23 bounded diagnostic input scans and M20 report checks

- Rejection-message normalization now caps both retained output and raw input scanning at the same defensive UTF-8 byte limit. A whitespace-only or trailing-whitespace error message cannot force an unbounded scan while producing little or no output.
- M20 NO NOSE and authorization reason byte ceilings are checked before `trim()`; oversized attacker-controlled reasons remain rejected/unavailable without a full-string trim scan.
- Added isolated-runtime regressions that instrument oversized string iteration and trimming across NO NOSE reports, authorization reports, and parser-error diagnostics. Each path stops after at most 513 code-point iterations for a 512-byte ceiling.
- No authority, export, import, dependency resolution, persistence, or lifecycle-write capability is enabled. The M20 numeric byte ceiling remains defensive and `PROPOSED_NOT_RATIFIED`; NO NOSE remains `REVIEW_REQUIRED`.


## M25 v24 fail-closed export error normalization

- The disabled export path now places contract validation, input admission, canonical parsing, authorization reporting, and summary construction inside one fail-closed result boundary.
- If M20 is unavailable or its NO NOSE report fails/malforms during summary construction, export returns a bounded `REJECTED` result with `writesPerformed:false` instead of leaking an exception to the caller.
- Valid export requests remain `BLOCKED`; no package generation, owner/license authority, dependency resolution, or lifecycle write capability is enabled.


## M25 v25 M20 metadata descriptor boundary

- The defensive package-byte ceiling reads `M20.limits.rawBytes` only through own data-property descriptors. Accessor getters are not invoked; exceptions from Proxy descriptor traps are contained. Malformed/missing metadata uses the existing defensive 262,144-byte fallback.
- `status()` reads `M20.limitsStatus` through the same data-only boundary and reports `UNKNOWN` when metadata is missing or hostile, instead of invoking an accessor or leaking a proxy exception.
- Regression coverage proves accessor getters are not invoked, descriptor traps are contained, the fallback ceiling still rejects oversized input, and the canonical `PROPOSED_NOT_RATIFIED` status is preserved.
- This is metadata-read hardening only. It does not ratify M20 limits, grant authority, enable package export/import, or change any lifecycle-write capability.


## M25 v26 M20 contract-member descriptor boundary

- The portability module snapshots `format`, `parse`, `serialize`, `authorize` and `noNoseStatus` only from own data-property descriptors. Accessor getters are never invoked; exceptions from Proxy descriptor traps are contained and make the M20 contract unavailable.
- All later M20 method calls use the captured function references rather than dynamically reading `dna.*` properties. A missing or malformed contract returns a bounded `M20_UNAVAILABLE` rejection for import/export and performs no writes.
- `status().integrations.M20` now reports `unavailable` when the required contract is incomplete; `limitsStatus` becomes `UNKNOWN` and the parser uses its defensive fallback ceiling.
- This is dependency-boundary hardening only. M20 authority remains deny-only; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v27 global dependency-injection boundary

- The optional global `FramecraftCharacterDNA` contract is resolved only from an own data-property descriptor. A host accessor is never invoked; descriptor-trap failures make M20 unavailable and preserve the existing fail-closed fallback.
- The optional `FramecraftCharacterPortability` browser global is published with `Object.defineProperty` rather than assignment, so an existing host setter is not executed. A non-configurable slot that cannot be safely replaced is left untouched; CommonJS export remains available.
- Added an isolated-runtime regression proving that neither the M20 global getter nor a pre-existing publication setter executes, and that import remains `REJECTED` with `M20_UNAVAILABLE` and `writesPerformed:false`.
- This hardens only module bootstrap/publication. It does not grant authority, generate packages, enable import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v28 truthful capability reporting for unavailable M20

- `status()` now reports `inspectPackage:false` and `preflightImport:false` when the required M20 contract is absent or malformed; callable fail-closed methods are not advertised as operational inspection capabilities.
- The M20 blocker now distinguishes an unavailable/malformed contract from the canonical deny-only authorization contract, avoiding a false claim that `authorize()` was available and denied the action.
- Added a regression asserting unavailable capability flags and the truthful blocker reason for an accessor-backed M20 global.
- This is status/reporting accuracy only. M20 remains deny-only when present; export creation, import commit, dependency resolution, persistence and lifecycle writes remain disabled. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v29 truthful preflight authorization disposition

- Import preflight now reports `authorization: DENIED` only when M20 returns the exact canonical deny-only response.
- Thrown, accessor-backed, proxy-backed, malformed, or allow-shaped M20 reports remain fail-closed and are reported as `authorization: UNAVAILABLE`, rather than being mislabeled as a confirmed denial.
- The authorization decision is evaluated once and shared by the preflight summary and blocker list, preventing contradictory status fields.
- Import preflight remains `BLOCKED` with `writesPerformed:false`; this reporting correction grants no owner/license authority and enables no import commit, dependency resolution, persistence or lifecycle write. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v30 shared truthful M20 authority diagnostics

- `status()` and disabled `commitImport()` now use the same M20 authority diagnostic.
- When the canonical M20 contract is present, the blocker describes its current deny-only authority state. When M20 is missing or malformed, both reports identify the contract as unavailable instead of claiming that M20 denied an action.
- Regression coverage compares both reports for present and unavailable M20 states, including a no-write assertion for the blocked commit API.
- Import commit remains unconditionally `BLOCKED`; this reporting correction grants no owner/license authority and enables no export, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v31 contract-presence versus per-asset authorization boundary

- A structurally present M20 contract is not, by itself, evidence that a particular asset/action was denied or authorized.
- `status()` and disabled `commitImport()` have no trusted per-asset authorization context; their shared diagnostic now states that authorization is not evaluated on those paths and that owner/license authority remains unestablished.
- Only import preflight evaluates the canonical M20 authorization tuple for the parsed asset. Allow-shaped, malformed, accessor-backed, proxy-backed or thrown reports remain `UNAVAILABLE` and fail closed.
- `commitImport()` remains unconditionally `BLOCKED` with `writesPerformed:false`. No authority, export, persistence or lifecycle write capability is added; NO NOSE remains `REVIEW_REQUIRED`.


## M25 v32 sanitized M20 authorization diagnostics

- Canonical M20 denial reasons are normalized through the existing bounded diagnostic sanitizer before being exposed in import-preflight blockers.
- Control-only, empty-after-normalization and oversized reason reports are treated as `UNAVAILABLE`; they cannot inject control characters into user-facing diagnostics or be mislabeled as a confirmed denial.
- Regression coverage checks whitespace/control normalization, control-only rejection and the unchanged `writesPerformed:false` boundary.
- This is diagnostic hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v33 canonical parser-output snapshot boundary

- Package dependency-manifest comparison and public asset summaries now use a native JSON snapshot of M20's canonical serialized asset, rather than reading fields directly from the M20 parser-returned object.
- The snapshot must parse as a plain object, round-trip to the exact canonical JSON text, and contain a dependency array; malformed serializer output fails closed.
- Disabled export uses the same canonical snapshot before returning its existing blocked/no-write result.
- Added regression coverage with a parser-returned Proxy whose property-read trap throws. Inspection preflight and disabled export produce truthful summaries without invoking those property reads.
- This is an inspection-boundary hardening only. It grants no owner/license authority and enables no export package generation, import commit, dependency resolution, persistence, or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v34 Unicode diagnostic direction-control sanitization

- The bounded M20 authorization diagnostic sanitizer now neutralizes selected invisible formatting characters that can reorder or obscure user-visible text, including bidi overrides/isolates, direction marks, word joiners and zero-width spaces.
- These characters are treated as whitespace separators, not rendered as hidden control instructions; the existing 512-byte input-scan and output bounds remain in force.
- Added a regression proving that a deny-only M20 reason containing bidi and invisible formatting controls is normalized to a readable diagnostic without changing its DENIED disposition or no-write result.
- This is display-diagnostic hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.


## M25 v35 fixed defensive package ceiling

- The local package parser ceiling is capped at 256 KiB even if M20 exposes a larger rawBytes value. M20 numeric limits remain PROPOSED_NOT_RATIFIED and cannot expand a local security boundary.
- A smaller positive M20 rawBytes value may tighten the defensive ceiling; missing, malformed, or non-positive metadata retains the 256 KiB fallback.
- Regression coverage verifies oversized import preflight and disabled export are rejected before M20 parsing when metadata advertises Number.MAX_SAFE_INTEGER, while a smaller limit is still enforced.
- No product quota is ratified and no export, import commit, authority, dependency resolution, persistence, or lifecycle-write capability is enabled. NO NOSE remains REVIEW_REQUIRED.

## M25 v36 C1 diagnostic control sanitization

- Bounded M20 authorization diagnostics now normalize the complete C1 control range (U+0080–U+009F), in addition to C0/DEL, Unicode direction controls and whitespace.
- The complete range is treated as a separator before display because ECMAScript whitespace matching does not cover every C1 control.
- Added a regression using C1 control values in an authority-denial reason; the visible diagnostic remains readable, authorization remains DENIED, and writes remain false.
- This is diagnostic hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.
## M25 v37 visible NO NOSE reason validation

- NO NOSE reports still require the exact REVIEW_REQUIRED status and a reason within the existing 512-byte defensive ceiling.
- The reason must now contain visible content after the same bounded diagnostic normalization used for authorization messages. Whitespace-only, C0/C1, bidi and selected zero-width-only reasons fail closed instead of satisfying the non-empty check.
- Regression coverage rejects a reason made only of normalized-away controls and confirms a readable reason with embedded controls still leaves visual status REVIEW_REQUIRED.
- This does not approve NO NOSE, grant authority, or enable export/import/lifecycle writes. NO NOSE remains REVIEW_REQUIRED; writes remain false.


## M25 v38 extended invisible Unicode diagnostic sanitization

- Bounded M20 authorization and NO NOSE diagnostics now also normalize soft hyphen, combining grapheme joiner, Mongolian vowel separator, zero-width joiners/non-joiners, invisible mathematical operators, interlinear annotation controls and Unicode tag characters.
- These code points become separators so they cannot silently join, split or visually disguise words in a denial or review reason. Variation selectors are deliberately preserved to avoid changing visible emoji/text presentation.
- Regression coverage verifies readable authorization text remains DENIED, controls-only NO NOSE reasons fail closed, and readable NO NOSE reasons remain REVIEW_REQUIRED with no writes.
- This is display-diagnostic hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.


## M25 v39 invisible filler and historic format-control sanitization

- Bounded M20 authorization and NO NOSE diagnostics now neutralize additional invisible fillers and historical format controls: Hangul fillers, Khmer invisible vowels, Mongolian free variation selectors, shorthand-format controls, musical-format controls and the remaining Unicode tag-block range.
- These characters become separators before diagnostic display; standardized variation selectors used for visible emoji/text presentation remain preserved.
- Regression coverage verifies authorization remains DENIED, controls-only NO NOSE reasons are rejected, readable NO NOSE reasons remain REVIEW_REQUIRED, and no writes occur.
- This is diagnostic hardening only. It does not establish owner/license authority or enable package export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.


## M25 v40 Unicode format-category coverage

- Bounded M20 authorization and NO NOSE diagnostics now normalize every Unicode General_Category=Cf format control, including assigned code points outside the previously enumerated ranges.
- Non-Cf invisible fillers and historic controls remain covered by the explicit ranges; variation selectors remain preserved because they are marks used for visible emoji/text presentation.
- Regression coverage includes Arabic format marks and Egyptian hieroglyph format controls, verifying readable authorization remains DENIED, controls-only NO NOSE reasons are rejected, readable NO NOSE reasons remain REVIEW_REQUIRED, and no writes occur.
- This is diagnostic hardening only. It does not establish owner/license authority or enable package export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.


## M25 v41 default-ignorable filtering and variation-selector preservation

- Bounded M20 authorization and NO NOSE diagnostics now filter Unicode Default_Ignorable_Code_Point values in addition to General_Category=Cf controls and the explicit historic invisible ranges.
- Variation_Selector code points are explicitly preserved, including supplementary selectors in U+E0100–U+E01EF, even though that range sits inside the broader Unicode tag-block defensive range.
- Preserved variation selectors do not count as visible diagnostic content on their own. A NO NOSE reason containing only default-ignorables or variation selectors is rejected; readable reasons containing variation selectors remain REVIEW_REQUIRED.
- Regression coverage includes U+FFF0–U+FFF8 default-ignorables, supplementary variation selectors, readable authorization remaining DENIED, and no writes.
- This remains diagnostic hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED.


## M25 v42 mark-only diagnostic rejection

- M20 NO NOSE and authorization reasons must contain at least one non-Mark base character after bounded normalization.
- Combining marks and variation selectors remain preserved when attached to readable text, but cannot alone satisfy the visible-diagnostic requirement.
- Regression coverage rejects mark-only NO NOSE reasons, treats mark-only authorization reasons as UNAVAILABLE rather than DENIED, and preserves decomposed readable text as REVIEW_REQUIRED.
- Corrected the supplementary-selector regression fixture to use actual Unicode code-point escapes and added assertions to prevent accidental double escaping.
- This is diagnostic validation only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED; writes remain false.


## M25 v43 strict M20 limits-status projection

- The inspection status now exposes only the exact M20 token `PROPOSED_NOT_RATIFIED`.
- Missing, malformed, oversized, control-bearing, or otherwise unknown host-provided status values are projected as the fixed `UNKNOWN` value instead of being copied into the public status report.
- Added regression coverage for the accepted canonical token and untrusted string/object values.
- This is diagnostic metadata hardening only. It does not ratify limits, establish owner/license authority, enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v44 UTF-8 encoder byte-content verification

- UTF-8 handling no longer trusts a host-provided `TextEncoder` merely because its output has the expected typed-array shape and byte length. Every emitted byte is compared with the deterministic UTF-8 representation of the input code points before parsing or SHA-256 hashing.
- Regression coverage forges a same-length zero-filled encoder output and supplies a digest matching those forged bytes. Import preflight now rejects the encoder output as unavailable instead of reporting package integrity as verified.
- This is integrity-boundary hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v45 bounded canonical serializer output

- Canonical M20 serializer output is checked against the same bounded defensive UTF-8 package ceiling before JSON parsing and summary construction. A small export input can no longer expand into an oversized serializer result that is parsed before rejection.
- Regression coverage uses a multibyte serializer result whose JavaScript string length remains within the ceiling while its UTF-8 byte length exceeds it; export returns `PACKAGE_TOO_LARGE` with `writesPerformed: false`.
- This is a bounded inspection/export-denial hardening change only. It grants no owner/license authority and enables no package export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`.


## M25 v46 descriptor-safe Web Crypto digest resolution

- SHA-256 lookup now rejects own-property digest overrides and accessor-backed digest properties without invoking them. Only an inherited data-property method is eligible for invocation.
- Prototype traversal is bounded to eight levels and contains hostile Proxy descriptor/prototype traps; an unavailable or malformed digest provider returns the existing fail-closed integrity result.
- Regression coverage verifies that accessor getters, custom own digest functions and descriptor-trapping proxies are not invoked, while the genuine inherited Web Crypto path remains covered by canonical integrity tests.
- This is integrity-boundary hardening only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v47 module-initialized Web Crypto provider pinning

- The Web Crypto `subtle` object and its inherited data-property `digest` method are captured once when M25 initializes. Later replacement of the global `crypto` object cannot substitute a caller-controlled digest implementation.
- If provider lookup or bounded descriptor inspection fails during initialization, SHA-256 inspection remains unavailable and fails closed. The method is not re-read from mutable global state for each package.
- Regression coverage replaces the global provider after module initialization with an inherited fake digest that returns a forged all-zero digest; M25 continues using its captured provider and rejects the forged package.
- This hardens the integrity trust boundary only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v48 module-initialized JSON intrinsic pinning

- M25 snapshots `JSON.parse` and `JSON.stringify` as own data-property functions when the module initializes, then uses those pinned references for package parsing, canonical-envelope checks, dependency comparison and payload serialization.
- Later host replacement of either JSON method with an accessor or a different function cannot silently substitute the package parser or serializer. Missing or malformed primitives remain fail-closed.
- Regression coverage replaces both methods with throwing getters after module initialization; package preflight still verifies integrity, remains BLOCKED by authority policy and performs no writes.
- This is parser/serializer integrity hardening only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v49 pinned Web Crypto invocation and digest decoding

- SHA-256 now snapshots the platform `Reflect.apply` function, `Uint8Array` constructor and native `ArrayBuffer.prototype.byteLength` getter at module initialization.
- Digest invocation and byte-length validation use the captured invocation/getter; digest decoding uses the captured typed-array constructor and a bounded fixed 32-byte hexadecimal loop. It no longer trusts mutable `Array.from`, number-to-string or string-padding helpers for the integrity result.
- Regression coverage replaces `Reflect.apply` with a forged digest path and separately replaces the global `Uint8Array`, `Array.from` and ArrayBuffer byte-length getter after initialization. Forged all-zero digest metadata remains rejected as an integrity mismatch.
- This is integrity-boundary hardening only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.


## M25 v50 pinned exact-key schema enumeration

- M25 snapshots the native `Object.keys` function at module initialization and uses that captured function for exact package-envelope and integrity-object field validation.
- A later host replacement of `Object.keys` can no longer hide unknown fields from the strict package schema check. Missing key-enumeration support fails closed.
- Regression coverage appends an unexpected top-level package field, then replaces `Object.keys` with a same-shape filter that hides it. Inspection still returns `REJECTED / PACKAGE_ENVELOPE_INVALID` with `writesPerformed: false`.
- This is parser/schema integrity hardening only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.



## M25 v51 pinned Reflect invocation and own-key enumeration

- M25 snapshots native `Reflect.apply` and `Reflect.ownKeys` as own data-property functions at module initialization.
- Every runtime invocation path now uses the captured apply function, including UTF-8 byte-buffer validation, canonical JSON parsing/serialization, M20 parse/serialize/authorization/NO NOSE calls and SHA-256 invocation. M20 report key validation uses the captured own-key enumerator.
- Replacing global `Reflect.apply` or `Reflect.ownKeys` after initialization can no longer intercept M25 calls or conceal unexpected fields in M20 reports.
- Regression coverage replaces both global methods with throwing functions during inspection; the valid package remains integrity-verified and correctly BLOCKED by unavailable authority, with no writes.
- This is invocation-boundary hardening only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; writes remain false.

## M25 v52 platform-branded Web Crypto provider

- Global crypto resolution no longer invokes an own accessor. Browser/Node inherited global accessors are resolved through their descriptor and the returned object must pass the captured Crypto.prototype.subtle brand check.
- M25 invokes the captured Crypto.prototype.subtle getter and SubtleCrypto.prototype.digest method directly with the platform receivers. It no longer reads a caller-controlled crypto.subtle getter or accepts an arbitrary inherited JavaScript digest implementation.
- Regression coverage verifies own global-crypto and subtle accessors are not invoked, and a pre-initialization fake inherited digest provider cannot produce an integrity-verified zero digest.
- This hardens only the package-inspection integrity provider boundary. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains REVIEW_REQUIRED; writes remain false.


## M25 v53 pinned object reflection and collection handling

- M25 snapshots native `Object.getOwnPropertyDescriptor`, `Object.getPrototypeOf`, `Object.hasOwn` and `Object.freeze`, together with `Array.isArray`, `Number.isSafeInteger`, `ArrayBuffer.isView`, and `Symbol.toStringTag` at module initialization.
- Runtime M25 checks, including inherited platform-crypto global resolution and the captured `Crypto.prototype.subtle` descriptor, use those pinned references rather than mutable global objects. Descriptor/prototype failures remain unavailable and fail closed.
- Exact-key comparison, NO NOSE/authorization report shape checks, bounded diagnostic assembly, blocker copying, and prototype-cycle detection now use bounded indexed loops/string accumulation instead of mutable `Array.prototype` or `Set` methods.
- Regression coverage poisons the captured global objects after initialization and replaces `Array.prototype.some/includes/slice/map/push/join`. A same-count package envelope with a missing required key is still rejected; a valid package remains integrity-verified, authority-blocked and no-write.
- This remains an inspection/integrity hardening slice only. It does not establish trusted owner/license authority, M25-to-M21/M22 lifecycle integration, M23/M24 authority and compatibility, M03 atomic staging/rollback, M03 atomic staging/rollback, export/import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M25 v54 pinned String and RegExp primitives

- M25 snapshots `String.prototype.charCodeAt` and `RegExp.prototype.test` at initialization and invokes them through the already-pinned `Reflect.apply`.
- UTF-8 length calculation, byte-content verification, and bounded diagnostic scans now walk UTF-16 code units by index and combine valid surrogate pairs explicitly. They no longer depend on mutable `String.prototype[Symbol.iterator]` or `codePointAt`.
- Unicode control filtering, visible-reason validation, digest syntax checks and rejection-code validation use the captured RegExp test method.
- Regression coverage replaces `String.prototype.charCodeAt/codePointAt/Symbol.iterator` and `RegExp.prototype.test` after initialization; integrity verification and bidi-control sanitization remain correct without invoking replacements.
- This is an input/diagnostic integrity hardening slice only. It does not grant owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## QA v61 — trusted Node Web Crypto fixture and schema-token alignment

- Node 20 exposes `globalThis.crypto` as an own accessor. M25 intentionally rejects own accessor-backed providers without invoking them. The Node QA bootstrap now installs the imported, trusted `node:crypto.webcrypto` object as an explicit own data property before loading M25; the runtime rejection policy is unchanged.
- The negative accessor regression remains in place and continues to prove arbitrary own crypto/subtle accessors are not invoked. Platform-branded `Crypto.prototype.subtle` and `SubtleCrypto.prototype.digest` checks remain mandatory.
- The package exact-key regression now expects the established `PACKAGE_FIELDS_INVALID` contract token used by the existing envelope validation path.
- This changes only the Node test fixture and its expected error token. No package format, runtime authority, NO NOSE status, export/import capability, or lifecycle write policy is relaxed. M20 remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; writes remain disabled.


## M25 v55 wrapper-scope-safe M20 contract resolution

- The outer UMD wrapper now captures its own `Object.getOwnPropertyDescriptor`, `Object.hasOwn`, and `Object.defineProperty` references before resolving or publishing globals.
- The wrapper no longer references `ownDescriptor()` or `hasOwn()` helpers that exist only inside the factory scope. A valid own data-property M20 contract is therefore read correctly; accessor-backed M20 contracts remain uninvoked and unavailable.
- Regression coverage retains the accessor rejection/publication-setter checks and adds a positive own-data contract check that requires M20 to report as present.
- No authorization or lifecycle capability is granted. M20 owner/license/entitlement authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export/import commits and project writes remain disabled.

## QA v62 — wrapper M20 data-contract regression

- The Node test harness uses the trusted `node:crypto.webcrypto` data-property fixture from QA v61, and the package schema regression expects the existing `PACKAGE_FIELDS_INVALID` token.
- Adds a positive regression for wrapper-local descriptor capture while preserving the negative accessor and setter non-invocation coverage.


## M25 v56 captured UTF-8 encoder

- M25 captures the global `TextEncoder` only as an own data-property function at module initialization; a host accessor is never invoked.
- Later replacement of the global `TextEncoder` slot cannot substitute an encoder during package inspection. Missing or accessor-backed initial encoders remain unavailable and reject before package parsing.
- Regression coverage replaces the global slot with a throwing getter after initialization and supplies an accessor-backed initial slot; neither getter runs. Separate fixtures cover missing, throwing, malformed and same-length forged encoder output.
- This prevents mutable host-global resolution from entering the UTF-8 integrity boundary. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## QA v64 — Node Web Crypto constructor fixture and rejection semantics

- The Node 20 QA bootstrap derives `Crypto` and `SubtleCrypto` constructors from the trusted `node:crypto.webcrypto` object's platform prototypes, then installs the provider and matching constructors as own data properties. This avoids optional Node global constructor exposure and does not weaken M25's rejection of arbitrary accessor-backed providers.
- The exact-key and mutable-array regressions now capture the rejected `inspectPackage()` promise and assert `PACKAGE_FIELDS_INVALID`; invalid package inspection is a rejection contract, not a `REJECTED` result object.
- Valid-package inspection and preflight remain integrity-verified but authority-blocked, with no writes. M20 remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; paid/provider/payment/backend remain OFF.


## M25 v57 pinned TextEncoder method and typed-array validation

- M25 captures the own data-property `TextEncoder.prototype.encode` function at module initialization and invokes it through the pinned `Reflect.apply`. An accessor-backed or missing encode method is unavailable and fails closed without invoking a getter.
- The intrinsic `%TypedArray%.prototype[Symbol.toStringTag]` and `byteLength` getters are also captured once. UTF-8 validation no longer re-reads mutable prototype methods or getters during package inspection.
- Regression coverage replaces the native encode method and both typed-array getters after module initialization, and separately supplies an accessor-backed encode method before initialization. The replacements/getters are never invoked; valid inspection remains integrity-verified and blocked by existing authority policy.
- This is inspection-integrity hardening only. It does not establish owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## QA v66 — trusted Node TextEncoder data property

- Node 20's global `TextEncoder` slot may be accessor-backed, while M25 v56/v57 intentionally accepts only an own data-property encoder at initialization. The QA harness now sources `TextEncoder` from the trusted `node:util` module and installs it as a data property before loading M25.
- This preserves the runtime rule that arbitrary host accessors are not invoked. Existing tests continue to cover missing, accessor-backed, throwing, malformed and same-length forged encoders, as well as pinned `TextEncoder.prototype.encode` and typed-array brand getters.
- Together with the existing trusted Node Web Crypto fixture, the focused QA exercises the real UTF-8/SHA-256 path while retaining no-write and authority-blocked behavior.


## M25 v58 captured error construction and Math-independent package ceiling

- M25 captures the global `Error` constructor as an own data property and uses it for bounded validation failures; later replacement of the global constructor cannot redirect rejection handling.
- The defensive package ceiling uses a direct numeric comparison rather than mutable `Math.min`. Unratified M20 raw-byte metadata can tighten, but cannot expand, the fixed 262,144-byte ceiling.
- Regression poisons `Math.min` before module initialization and replaces `Error` after initialization. Oversized input remains rejected, valid package integrity remains verified but authority-blocked, malformed JSON returns the expected bounded rejection, and writes remain false.
- No owner/license authority or lifecycle capability is granted. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M25 v59 own-data rejection codes

- M25 captures native `Object.defineProperty` at module initialization and defines validation error `code` values as own data properties.
- Runtime rejection handling no longer assigns `error.code`, so a hostile inherited `Error.prototype.code` setter cannot intercept the failure path. The captured `Error` constructor from v58 remains the only Error constructor used after initialization.
- If the captured Error constructor or property-definition primitive is unavailable, M25 throws a small own-data rejection record rather than falling back to mutable globals or inherited assignment.
- Regression coverage replaces the global Error slot with a throwing accessor, installs a throwing inherited Error code setter, and replaces `Object.defineProperty` after initialization. None are invoked; malformed package JSON retains the exact `PACKAGE_JSON_INVALID` code/reason and no-write result.
- The v58 Math-independent 262,144-byte defensive ceiling remains intact. No owner/license authority or lifecycle capability is granted. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M25 v60 native digest-byte decoder admission

- M25 now captures `Function.prototype.toString` and admits the captured `Uint8Array` constructor only when its own name/arity and native-function source match the expected platform intrinsic. The native `toString` primitive is itself required; missing or replaced admission primitives fail closed.
- SHA-256 digest decoding is blocked with `INTEGRITY_UNAVAILABLE` before constructing a byte view when the captured decoder is not native. A same-name/same-arity JavaScript replacement can no longer return attacker-chosen digest bytes and make a forged package hash appear verified.
- Regression supplies a pre-initialization fake `Uint8Array` that returns a 32-byte zero array and a package claiming an all-zero digest. M25 rejects before calling the fake decoder; `writesPerformed` remains false. Existing genuine cross-realm typed-array coverage remains in place.
- This hardens integrity inspection only. It does not grant owner/license authority or enable export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## QA v70 — isolated typed-array getter regression

- The previous fixture modified the same typed-array prototype used by Node's native TextEncoder; the encoder implementation could consult the replaced getter while producing its result, so the test did not isolate M25's own captured-getter path.
- The regression now precomputes a genuine UTF-8 byte view before poisoning and supplies it through a test encoder in an isolated M25 instance. After initialization it replaces the captured encoder method and the typed-array brand/byte-length getters; M25 must continue using the captured functions and the replacement callbacks must remain uninvoked.
- The fixture still requires integrity VERIFIED, authority-blocked preflight, and writesPerformed false. This is QA-only: no runtime capability, authorization policy, or write path changes.


## M25 v61 prototype-derived digest decoder

- M25 no longer invokes the captured global `Uint8Array` binding for SHA-256 digest decoding. It reads the own data-property `constructor` from the captured typed-array prototype and requires the constructor's own `prototype` to point back to that exact object.
- The prototype-derived constructor must pass the captured native-function admission checks for the expected `Uint8Array` name, arity and native source. Missing, accessor-backed, custom or non-native constructor paths fail closed as `INTEGRITY_UNAVAILABLE`.
- A forged global `Uint8Array` alias that points at the genuine native prototype is ignored: the genuine constructor stored on that prototype is used, so attacker-controlled alias code is never invoked and a forged all-zero digest is rejected as an integrity mismatch.
- Regression coverage also supplies a custom typed-array prototype constructor and an accessor-backed constructor; neither is invoked and the accessor is never read.
- This changes only digest-byte decoder admission. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M25 v62 constructor-realm native decoder admission

- M25 now obtains the native `Function.prototype.toString` verifier from the function realm of the own data-property constructor captured on the typed-array prototype. It no longer assumes the module root's global `Function` belongs to the same realm as a host-provided native `Uint8Array`.
- This preserves genuine cross-realm decoder admission while retaining fail-closed rejection for missing, accessor-backed, custom or non-native prototype constructors. The root `Function` binding is not read or invoked.
- QA v71 adds a regression with a genuine host `Uint8Array` and an accessor-backed root `Function`; the accessor must remain untouched while canonical integrity verification succeeds and import preflight remains `BLOCKED` with no writes.
- This corrects the v61 cross-realm false rejection only. It grants no owner/license authority and enables no export, import commit, dependency resolution, persistence or lifecycle writes. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## M25 v63 full typed-array constructor chain

- The v62 verifier now walks the full constructor inheritance chain: the native `Uint8Array` constructor first inherits from the abstract `%TypedArray%` constructor, then from its realm's `Function.prototype`. Reading `toString` from the intermediate constructor was insufficient because it is inherited rather than an own data property there.
- M25 captures the own data-property `toString` from the actual constructor-realm `Function.prototype`. The root `Function` global remains unused, so cross-realm host constructors are admitted without touching root accessors.
- QA v71 covers genuine cross-realm typed-array operation, a hostile root `Function` accessor, a forged global alias, and custom/accessor-backed prototype constructors. Non-native decoder paths remain `INTEGRITY_UNAVAILABLE`.
- No authority or lifecycle capability changes. Inspection-only, no-write preflight, NO NOSE `REVIEW_REQUIRED`, and paid/provider/backend/payment OFF are preserved.


## M25 v64 — reject Proxy-wrapped native digest decoders

- Native-function admission now requires the captured native source text to begin with the exact expected intrinsic function name, as well as matching the own name, arity and native-code body.
- A Proxy around the genuine Uint8Array constructor can forward its name, length and non-configurable prototype descriptors. Function.prototype.toString nevertheless reports an anonymous native wrapper, which the earlier generic native-code check accepted.
- M25 now rejects that wrapper before digest decoding. SHA-256 inspection fails closed with INTEGRITY_UNAVAILABLE, so a forged all-zero digest cannot be reported as verified.
- QA v72 installs a Proxy-wrapped native constructor on the captured typed-array prototype, supplies an all-zero digest, and asserts that the constructor trap is never called, the result is REJECTED, and writesPerformed remains false.
- This changes inspection-integrity admission only. M20 owner/license/entitlement authority remains deny-only; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. NO NOSE remains REVIEW_REQUIRED; paid/provider/backend/payment remain OFF.


## M25 v65 truthful integrity-capability reporting

- `status().capabilities.inspectPackage` and `preflightImport` now require both the canonical M20 contract and the captured UTF-8/Web Crypto SHA-256/digest-decoding primitives used by the actual inspection path.
- If a required integrity primitive is missing, status explicitly reports `INTEGRITY_UNAVAILABLE` under M25 and both inspection capability flags are false. M20 being present alone no longer advertises inspection when package integrity cannot be checked.
- QA v73 covers missing Web Crypto and missing TextEncoder fixtures; both must preserve the inspection-only status while accurately reporting unavailable capabilities and no authority promotion.
- This is truthful capability/blocker reporting only. No authority, export, import commit, dependency resolution, persistence or lifecycle writes are enabled. NO NOSE remains `REVIEW_REQUIRED`; paid/provider/backend/payment remain OFF.


## QA v74 — isolated raw-envelope and digest-payload UTF-8 fixtures

- The typed-array getter-poisoning regression now precomputes two separate genuine byte views before poisoning: one for the raw package envelope and one for the canonical payload hashed by SHA-256.
- The cached encoder fixture returns the matching bytes for each input. This preserves the test's intended isolation of M25's captured encoder and brand getters without returning raw-envelope bytes for the distinct digest payload.
- No production integrity check is weakened or bypassed. The test still requires integrity verification, authority-blocked preflight, and zero writes.


## QA v75 — isolate typed-array poisoning from host Web Crypto

- The v74 fixture correctly caches separate UTF-8 views for the raw envelope and canonical digest payload, but poisoning the host typed-array prototype still affected Node's own Web Crypto implementation, which legitimately reads the host view's `byteLength`.
- QA v75 runs M25 in a separate VM realm and poisons only that realm's typed-array brand/byte-length getters. It passes precomputed host UTF-8 views into M25 while leaving the host Web Crypto realm untouched.
- The assertions still require captured M25 encoder/getter functions to remain unused after initialization, successful SHA-256 integrity verification, authority-blocked preflight and zero writes. This is fixture isolation, not a relaxation of production checks.


## M25 v66 — reject shared UTF-8 backing stores

- M25 captures the intrinsic typed-array `buffer` and `byteOffset` getters alongside the existing brand and byte-length getters.
- Every UTF-8 view is checked through those captured internal-slot getters and the captured `ArrayBuffer.prototype.byteLength` getter. SharedArrayBuffer-backed views fail closed because the ArrayBuffer brand getter rejects them; shadowing own accessors are never invoked.
- This prevents another agent from mutating shared UTF-8 bytes after deterministic byte validation but before SHA-256 consumes the view. The view bounds are also checked against the actual backing ArrayBuffer length.
- QA v76 covers SharedArrayBuffer rejection and own `buffer`/`byteOffset` accessor shadowing. A valid fixed ArrayBuffer view still verifies integrity and leaves import preflight BLOCKED with zero writes.
- This is inspection-integrity hardening only. M20 authority remains deny-only; NO NOSE remains REVIEW_REQUIRED; export, import commit, persistence and lifecycle writes remain disabled. Paid/payment/provider/backend remain OFF.


## M25 v67 — bind Web Crypto to the actual platform prototype chain

- Before accepting the SHA-256 provider, M25 now requires the global `crypto` object to inherit directly from the captured `Crypto.prototype` and the returned `subtle` object to inherit directly from the captured `SubtleCrypto.prototype`.
- Replacing either global constructor with a lookalike can no longer nominate a custom getter or digest method for an otherwise genuine crypto object. A mismatch makes the provider unavailable; inspection/preflight capabilities are reported false and package checks reject with `INTEGRITY_UNAVAILABLE`.
- QA v77 covers substituted Crypto and SubtleCrypto constructors, verifies neither forged getter nor digest method is invoked, and asserts both capability flags remain false.
- This remains a read-only integrity-provider trust check. No alternate crypto provider, authority, export, import commit, dependency resolution, persistence or lifecycle write is enabled.


## M25 v68 — revalidate the pinned Web Crypto provider at use time

- M25 now retains the exact Crypto instance, SubtleCrypto instance, their prototypes, the captured `subtle` getter and the captured `digest` method.
- Before each SHA-256 operation, it rechecks both instance prototype links and confirms the original prototype descriptors still point to the captured getter/method. Replacing either descriptor or reparenting either instance after module initialization makes integrity unavailable.
- `status()` now reflects a compromised provider immediately: inspection and preflight capabilities become false and the M25 integrity blocker is returned. Package inspection/preflight rejects with `INTEGRITY_UNAVAILABLE`; no write occurs.
- QA v78 mutates the captured Crypto getter and SubtleCrypto digest descriptor after module initialization in isolated cases. It verifies the replacement getter/method is never invoked, status capability flags close, and package preflight rejects.
- This is read-only integrity-provider hardening. M20 authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/payment/provider/backend remain OFF.


## M25 v69 — reject pre-initialization Web Crypto prototype poisoning

- Provider admission now verifies the captured `Crypto` and `SubtleCrypto` constructors, `Crypto.prototype.subtle` getter, and `SubtleCrypto.prototype.digest` method against the captured native function source, intrinsic name and arity before invoking the getter or accepting SHA-256.
- A host that replaces a prototype getter/method before M25 initializes can no longer establish that replacement as the integrity trust root. Lookalike constructors that borrow the genuine platform prototypes are also rejected.
- Any mismatch leaves inspection/preflight capabilities unavailable and package preflight rejects with `INTEGRITY_UNAVAILABLE`; forged getter/digest functions are not invoked and no write occurs.
- QA v79 covers pre-initialization getter poisoning, digest poisoning, and both borrowed-prototype constructor variants.
- This remains read-only integrity-provider hardening. M20 authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/payment/provider/backend remain OFF.


## M25 v70 — portable admission for browser and Node Web Crypto implementations

- Browser Web Crypto continues to require native-code constructor/getter/digest source, captured names and arities.
- Node's genuine Web Crypto implementation exposes platform-owned JavaScript source rather than `[native code]`. M25 now accepts only the pinned Node Crypto/SubtleCrypto class signatures when each constructor's prototype is the exact prototype inherited by the captured platform instance.
- The Node `get subtle` getter and `digest(algorithm, data)` method must match their platform implementation signatures and required brand-check/algorithm/buffer/digest call structure. Arbitrary lookalike functions and constructors borrowing the genuine prototypes remain rejected.
- QA v81 explicitly proves the genuine Node provider can inspect and preflight a package with verified SHA-256, while the existing v79 poisoning/borrowed-prototype cases remain fail-closed.
- This changes provider admission only. M20 authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/payment/provider/backend remain OFF.


## M25 v71 — recognize native accessor source grammar

- Browser-native accessor functions stringify using the accessor grammar (`get subtle() { [native code] }`), not the ordinary function grammar (`function get subtle() ...`).
- Native Web Crypto getter admission now validates the correct accessor source form. Node's pinned JavaScript implementation path remains unchanged.
- No provider is accepted based on name/arity alone; prototype identity, descriptor pinning, source checks and runtime revalidation remain in force.


## M25 v72 — recognize native browser getter function source

- Browser-native built-in accessors may stringify as `function get subtle() { [native code] }`; some engines expose accessor-method grammar as `get subtle() { [native code] }`.
- M25 now accepts either exact native source shape for the captured `get subtle` intrinsic, while still requiring the captured Function#toString, exact own function name, zero arity, prototype identity and descriptor pinning.
- Proxy-wrapped or userland lookalikes do not satisfy the native source check. The pinned Node implementation admission path remains unchanged.
- QA v83 pins the narrow browser getter source grammar; the genuine Node Web Crypto positive test and the poisoning/borrowed-prototype negative tests remain present.
- This is inspection-provider compatibility only. M20 authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/payment/provider/backend remain OFF.


## QA v84 — execute the production native getter source matcher

- Replaced the v83 over-escaped string-presence assertion with a test that extracts the actual getter regex from `nativeFunction` in the production source and executes it.
- Confirms both supported native source spellings are accepted and a userland forged getter source is rejected.
- This closes a test false-positive/false-negative gap without changing provider admission behavior or weakening fail-closed checks.


## QA v85 — make production-regex extraction escape-independent

- The getter regression now locates the production `get subtle` branch and extracts its regex literal using fixed source markers, avoiding a second regex with fragile nested escaping.
- The extracted production regex is evaluated in the QA VM and exercised against both supported native source spellings plus a forged userland source.
- Production code and fail-closed admission behavior are unchanged.


## M25 v73 — reject Proxy-wrapped native integrity primitives

- Native function admission now requires the Function#toString source's declared function name to match the captured own name and length. This prevents a Proxy around a genuine native function from forwarding the target's own descriptors while presenting the anonymous native wrapper source.
- The getter remains on its separate exact native accessor grammar; Node's pinned platform implementation path remains unchanged.
- QA v86 strengthens the existing Proxy-wrapped Uint8Array decoder regression: inspection and preflight capabilities must be unavailable immediately at module initialization, and the Proxy construct trap must never execute.
- This is integrity-provider hardening only. M20 authority remains deny-only; NO NOSE remains REVIEW_REQUIRED; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/add-on/payment/provider/backend remain OFF.


## QA v87 — Proxy-wrapped Web Crypto provider entry points

- Adds isolated negative fixtures for Proxy-wrapped Crypto and SubtleCrypto constructors, the captured Crypto.subtle getter, and SubtleCrypto.digest.
- Each fixture must close inspection and preflight capabilities at initialization, reject preflight as INTEGRITY_UNAVAILABLE, and perform no writes.
- Construct/apply traps are counted and must remain at zero, proving the rejected wrappers are not invoked.
- No production provider behavior or authority boundary is changed by this QA-only increment.


## M25 v74 — pin complete Node Web Crypto source signatures

- Replaced Node provider substring checks with exact Function#toString source equality for the Node 20 `Crypto` and `SubtleCrypto` constructors, `Crypto.prototype.subtle` getter and `SubtleCrypto.prototype.digest` method. The constructor prototype must still be the exact prototype of the captured platform instance.
- This rejects poisoned methods that append attacker-controlled code while preserving the required brand-check, WebIDL and digest-call fragments. Any Node runtime source drift is unavailable until an explicitly reviewed signature is added; no permissive fallback is used.
- QA v88 creates getter and digest lookalikes that satisfy every previous substring check, return the genuine platform subtle/digest result, and add a side effect. M25 must now disable inspection/preflight and leave both invocation counters at zero.
- Browser-native source checks and per-use descriptor/prototype revalidation remain unchanged. M20 authority remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/add-on/provider/backend remain OFF.


## M25 v75 — current develop baseline alignment

- Rebased the V7-6 implementation slice onto the current `develop` baseline after V7-2/M21 and V7-3/M22 landed. The canonical assembler now appends M25 after the existing M22 preview module.
- `status().integrations` reports M21 as `present-draft-only-candidate-handoff` and M22 as `present-read-only-preview`. The stale `M21_NOT_IN_BASE` and `M22_NOT_IN_BASE` blockers are removed.
- This is baseline accuracy only. M21 candidates and M22 preview state do not establish trusted owner/license/entitlement authority, M23 Library policy, M24 compatibility, or M03 atomic staging/rollback. Import commit, export, persistence and lifecycle writes remain disabled.
- QA v89 asserts the updated M21/M22 integration report and verifies that export/import commit remain disabled. Paid/add-on/payment/provider/backend remain OFF.


## M25 v76 — initialize Node Web Crypto signatures before provider admission

- M25 v74 introduced exact Node 20 Web Crypto constructor/getter/digest source pins. The first placement declared those constants below the `WEB_CRYPTO_PROVIDER` initializer, so Node's provider admission accessed a still-uninitialized lexical binding and correctly failed closed.
- M25 v76 moves all four pinned source constants above provider initialization. The admission path now compares the exact platform source after the constants are initialized; it retains the same strict source equality, constructor-prototype identity, provider descriptor identity and per-use revalidation.
- QA v90 extends the genuine Node Web Crypto admission regression to assert the source constants appear before the provider initializer and that package SHA-256 inspection remains available on the pinned Node 20.19.0 runtime.
- No trust relaxation: forged constructors/getters/digest methods remain rejected before invocation. M20 authorization remains deny-only; NO NOSE remains `REVIEW_REQUIRED`; export, import commit, dependency resolution, persistence and lifecycle writes remain disabled. Paid/add-on/payment/provider/backend remain OFF.

## QA v91 — trigger coverage for upstream M20-M22 inputs

- The M25 regression workflow now watches the M20 runtime source and the M20, M21 and M22 QA suites for both pull-request and branch-push events.
- A regression test inspects both workflow path filters and fails if any upstream runtime or QA input is omitted.
- This prevents an upstream-only change from silently bypassing the M25 compatibility/regression matrix. The test remains a CI-trigger guard; it does not grant authority or enable product writes.


## M25 v77 — inherited numeric array-setter hardening

- Internal blocker lists and the bounded global-prototype walk previously appended entries with indexed assignment. A host that installed an inherited numeric setter on `Array.prototype` could intercept those writes during status, import-preflight, export-denial or lifecycle-blocker construction.
- M25 now creates each internal array slot through the captured `Object.defineProperty` intrinsic, defining an own data property without dispatching inherited numeric setters. Failure to define the property remains fail-closed.
- QA v93 extends the adversarial fixture to exercise the full eight-hop inherited-crypto lookup on the isolated realm's `Array.prototype` before module initialization, then exercises status, import preflight, export denial and lifecycle denials. Every result remains blocked/no-write and the setter invocation count must remain zero.
- This is an internal report-construction hardening only. It grants no owner/license authority and does not enable export, import commit, dependency resolution, persistence or lifecycle writes. Paid/provider/backend/payment remain OFF.


## QA v93 — full bounded inherited-crypto lookup

- The numeric-setter regression now removes the own `crypto` property and exposes the genuine platform object through the deepest of eight prototype hops, exercising M25's bounded `visited` array rather than bypassing it through an own global.
- Throwing setters cover indices 0–8. The test requires SHA-256 inspection and import-preflight integrity verification to remain available, while export and lifecycle actions remain blocked/no-write and setter calls remain zero.
- QA-only coverage change; M25 runtime, authority and persistence boundaries are unchanged.


## M25 v78 — native own-property primitive admission

- M25 now admits the captured `Object.defineProperty` only when its captured native source, name and arity match the built-in. A pre-initialization replacement disables inspection and import preflight; the replacement is never invoked for internal error or array construction.
- `status()` retains a safe inspection-only diagnostic using array-literal own elements when integrity primitives are unavailable. Other internal array writes fail closed if the definition primitive is not trusted.
- QA v95 rejects a pre-initialization `Object.defineProperty` replacement without invoking it, verifies the safe diagnostic fallback and confirms lifecycle denial fails closed.
- The push workflow includes `feature/40-v7-6-post-merge-hardening`, so direct pushes to this follow-up branch also run the exact M25 QA workflow.
- No owner/license/entitlement authority, export/import commit, dependency resolution, persistence, upload, backend, provider or payment capability is enabled. NO NOSE remains `REVIEW_REQUIRED`; paid/add-on/provider/backend/payment remain OFF.


## QA v95 — workflow branch assertion syntax

- Replaced the escaped regular-expression branch check with a literal string inclusion assertion. The test still requires the V7-6 push trigger to include `feature/40-v7-6-post-merge-hardening`.
- This is a test-harness syntax correction only; M25 v78 runtime and the fail-closed policy are unchanged.
