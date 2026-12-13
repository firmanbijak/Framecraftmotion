# V7-7 — Isolated integration preflight

This branch implements a bounded V7-7 preflight slice under the per-version coding instruction. It does not claim the final V7-7 integration journey is complete.

## What the code checks

- M20–M25 module presence on the checked-out branch.
- For each module: matching IDENTITY.txt entry, assembler ORDER registration, and exactly one exported global in the generated distribution.
- Every assembler source-pack byte count against the actual source-file size.
- A fresh official assembler output compared byte-for-byte with the committed dist/index.html.
- The canonical M20 public API surface required for project-reference inspection.

The preflight uses only files present in its own checkout. It does not copy or import code from unmerged contributor branches.

## Fail-closed status semantics

- BLOCKED: one or more required modules or integration checks are absent/incomplete.
- READY_FOR_E2E_NOT_ACCEPTANCE: all static integration prerequisites are present; E2E and V6 regression still have not run.
- acceptanceStatus remains NOT_RUN in every case. This preflight can never report V7-7 acceptance PASS.

The current develop baseline contains M20 but not the merged M21–M25 handoffs. Therefore the expected result is BLOCKED, with the exact missing modules listed. A green preflight workflow means the gate correctly reported the current baseline and that source-pack/assembler checks passed; it does not mean the product journey passed.

## Safety and scope

- NO NOSE remains REVIEW_REQUIRED; this does not perform visual review.
- Paid/provider, backend and payment paths remain OFF.
- No asset, project, Library, pin, batch, storage or lifecycle writes are performed.
- No runtime/product module, src/index.html, root index.html, IDENTITY.txt, assembler or generated dist/index.html is changed by this slice.
- The workflow is pull-request-only and runs one preflight suite. It does not dispatch paid services or external providers.

## Remaining V7-7 work

After actual M21–M25 handoffs are available in the integration baseline, use their real public APIs and Scans' dependency/order map to implement the minimum classic-script integration. Then run the full E2E journey, V6 regression, native-origin persistence checks where supported, independent security review, and final source/assembler/distribution reconciliation. Missing capabilities must remain BLOCKED/NOT RUN; this file is not a substitute for those checks.
