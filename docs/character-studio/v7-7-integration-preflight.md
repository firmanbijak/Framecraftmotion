# V7-7 — Static integration preflight and E2E readiness map

This branch is an isolated V7-7 coding candidate created under Firman's explicit per-version override. The current develop baseline is still missing merged V7-2 through V7-6 handoffs. This slice therefore builds the V7-7 preflight/readiness harness; it does not fabricate product integration or claim final acceptance.

## Checks implemented

- Parse the official Python assembler's actual \`ORDER = (\` declaration (not a JavaScript \`const ORDER\` declaration).
- Check each M20–M25 module file, IDENTITY entry, assembler ORDER registration, source export and exactly one generated-distribution global.
- Reconcile every assembler source-pack byte count against its complete source file.
- Rebuild through the official assembler into a temporary file and compare byte-for-byte with committed \`dist/index.html\`.
- Verify the canonical M20 public API surface.
- Produce a 14-step readiness map for create, validate, actual-rig preview, save, Library, multi-character project, compatibility, pin, revise, import/export, failure preservation, archive, restore and reopen/persistence.

## Previous preflight failure — root cause

The first parser required the assembler declaration to begin with \`const ORDER = (\`. The repository's official Python assembler uses \`ORDER = (\`. The mismatch caused \`parseAssemblerOrder\` to throw before the Node test cases could execute. The parser now accepts the real assignment syntax and is explicitly covered by a regression test.

The workflow also now checks out and verifies \`github.event.pull_request.head.sha\` rather than relying on GitHub's default PR merge ref. The final check is therefore pinned to the exact PR head.

## Status semantics

- \`BLOCKED\`: required module/integration prerequisites are absent or inconsistent.
- \`READY_FOR_E2E_NOT_ACCEPTANCE\`: static prerequisites are present; the real E2E and V6 regression have not yet run.
- Each journey row is either \`BLOCKED_MISSING_MODULES\` or \`NOT_RUN\`; no static test can turn an E2E acceptance case into PASS.
- \`acceptanceStatus\` always remains \`NOT_RUN\` in this harness.

The current \`develop\` baseline contains M20 but not merged M21–M25. Consequently the readiness map is expected to remain BLOCKED. A green CI result means the harness and baseline consistency checks work; it does not mean the full product journey passed.

## Safety and scope

- NO NOSE remains \`REVIEW_REQUIRED\`; no visual acceptance is performed.
- Paid/provider, backend and payment paths remain OFF.
- No project, asset, Library, pin, batch, storage or lifecycle writes occur.
- No code from unmerged V7-2 through V7-6 branches is copied into this branch.
- No runtime/product module, \`src/index.html\`, root \`index.html\`, \`IDENTITY.txt\`, assembler or generated \`dist/index.html\` is modified by this preflight slice.
- The workflow is pull-request-only, checks out the exact PR head and runs one suite.

## Remaining product integration

The V7-7 product integration must consume the real merged M20–M25 public APIs and Scans' dependency/order map. Once those contracts exist in the integration baseline, the implementation can add only the minimum classic-script registration changes justified by that map, regenerate distribution with the official assembler, and then run the full E2E journey, V6 regression, supported native-origin persistence checks, independent security review and source/assembler/distribution reconciliation. Until then, the corresponding journey rows stay BLOCKED/NOT RUN.
