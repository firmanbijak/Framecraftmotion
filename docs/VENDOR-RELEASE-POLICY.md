# FC-025 / FC-026 — Vendor distribution release policy (proposal, not approval)

Status: BLOCKED for external distribution. Baseline develop b145a4267b133319941629b9d8e75b9ac0bacecd. Source: GPT-3 audit FC-GPT3-SEC-014, Issue #6 comment 7548702463, GPT-2 triage 7548764412.

## Exact-version inventory and notices

| Component | Version | License lead (verify exact archive) | Required evidence |
|---|---|---|---|
| @ffmpeg/ffmpeg | 0.12.15 | MIT | Exact upstream copyright and complete license text |
| @ffmpeg/core | 0.12.10 | GPL-2.0-or-later | Exact upstream notices, corresponding source, build recipe and license obligations |

Upstream leads (not authenticated source pins):
- https://registry.npmjs.org/@ffmpeg%2fffmpeg/0.12.15
- https://registry.npmjs.org/@ffmpeg%2fcore/0.12.10
- https://github.com/ffmpegwasm/ffmpeg.wasm
- https://www.ffmpeg.org/legal.html

Do not substitute a generic MIT/GPL text for exact copyright notices. Exact-version license bytes, source commit/tag, patches, transitive libraries and build scripts remain NOT VERIFIED. Six audited CI inventories contain four runtime files, two maps and two package metadata files; no standalone license notice. This is an observed packaging deficiency, not a conclusion that public distribution has occurred.

## Dependency and codec inventory

Application uses WebCodecs and FFmpeg.wasm for MP4/WebM. Exact compiled codec/library inventory is UNKNOWN pending captured core version/build configuration and encoder listings from the exact audited binary. Record FFmpeg version, configure flags, enabled encoders/decoders/muxers, external libraries and their versions/license notices, Emscripten/toolchain versions, upstream source commit and patches. Do not infer the complete compiled set from successful MP4/WebM tests. Review GPL obligations, corresponding source and codec/patent obligations with qualified counsel before external distribution.

## Independent digest-lock proposal

Record package name/version, exact approved tarball URL, SHA-512 of tarball, approved source tag/commit and build provenance, expected extracted path/size/SHA-256 for each distributed file, notice and corresponding-source evidence. Obtain and compare independent authoritative evidence, then require GPT-3 review and GPT-2/Founder approval before setting lock status APPROVED. Registry metadata from the same download origin is not independent authentication.

Observed CI SHA-256 values (NOT APPROVED PINS):
- 814.ffmpeg.js: 976f4174ae7da80c0d4f9523ee6dde3ecbce7dc2ee392b2a5322049abb9b8627
- ffmpeg-core.js: b266ab5b952555881dd6310663986994a182acb2b7ff25cf10a25f7a37ac2b21
- ffmpeg-core.wasm: 9f57947a5bd530d8f00c5b3f2cb2a3492faa7e5d823315342d6a8656d0a6b7b7
- ffmpeg.js: ad4cfe957589995dea03fc8de1fd5e9f5cb4558a7282913172203082a65bbfaa

Proposed release packager must fail closed before output if lock absent/unapproved, redirects leave approved URL policy, package name/version or tarball digest differs, archive has duplicate destinations or exceeds approved size/file-count limits, expected file missing/extra/hash mismatch, required notices/source evidence absent, or license approval absent. Keep isolated QA packaging distinct from distributable release output; no silent fallback to unpinned download. No new limits selected or production installer changed in this proposal.

## Release checklist

- [ ] Retrieve exact-version archives and independently verify provenance.
- [ ] Extract and review exact notices and dependency/codec inventory.
- [ ] Verify corresponding source/build recipe and applicable distribution obligations.
- [ ] Approve complete immutable lock and implement fail-closed release packaging.
- [ ] Negative tests for missing approval, digest mismatch, missing notice, duplicate paths and bounds.
- [ ] Fresh exact candidate QA; GPT-3 independent review; GPT-2 integration; Founder authorization.
- [ ] Authorized staging HTTPS/MIME/security-header/hosting evidence.

FC-025/026 remain FAIL; FC-022 hosting BLOCKED. This document is not a license notice bundle, legal opinion, authenticated lock, or permission to distribute.

## Approval record and complete inventory requirements

The future machine-readable approved lock must identify schema version, review owner, UTC approval date, independent reviewer, source evidence references and hashes, exact package tarball digests, and the complete distributed file manifest (including notices and source maps, not merely four runtime files). The six historic CI inventories contain eight files; only four runtime digests are documented here, so the full eight-file manifest remains pending retrieval and independent verification. An UNAPPROVED lock cannot authorize release. A self-declared APPROVED flag is insufficient without a verified approval record and evidence. Require atomic publication on the destination filesystem, verification before rename, no reuse of stale output after failure, and explicit Linux/Windows negative tests. Quarantine old release archives only with owner authorization; preserve hash and audit trail. Internal QA artifacts require private storage and an in-archive non-distribution label; neither label nor filename enforces access control. Actual access controls require independent review.
