# Issue #29 — V5 WebCodecs-first transition (candidate, not release)

Founder decision recorded in Issue #6 comment 7551556103; GPT-2 formal acceptance 7551757749 and Issue #29. Base develop 37b1252f2d0cf3682e3c09126ce5bfac9c55eb75. GPT-2 remains owner of authoritative Master PRD/Roadmap; this is a technical traceability addendum for reconciliation, not a unilateral PRD version change.

Primary: existing native WebCodecs and internal MP4 muxer (H.264 when supported; explicit native WebM remains). Quick Export: existing MediaRecorder, explicitly selected, browser MIME support required, actual MIME/container must match requested output. No silent timing or format downgrade. Auto remains precise-only. No new muxer dependency. Universal Animation Core, scene schema, import, consent, local/offline execution behavior unchanged by this patch. TTS and structured animation specification are separate future product design work, not scope #29.

| Requirement | Candidate implementation / evidence target | Status |
| --- | --- | --- |
| Native exact export | Existing encodeExact/muxMP4/muxWebM; native QA verifies frame count, PTS, FPS, duration, codec, independent decode | CI pending |
| Quick Export | Existing encodeRealtime, supported MIME selection, explicit warning; actual MIME/container, decoded frames and timing measurement | CI pending |
| Unsupported format | Explicit failure, no automatic realtime or vendor fallback | Runtime negative test pending |
| Vendor exclusion | Removed runtime/UI/loader/encoder fallback, allowlisted internal QA-only ZIP with no dependencies and exact index digest, server log negative checks | CI pending |
| Cancellation/retry | Abort after real submission, then two decoded outputs | CI pending; no full UI/active flush/stop audit yet |
| Visual/legacy | Keep fixed visual oracles; native MP4/WebM Cinematic jobs replace deferred vendor export job | CI pending; full legacy fixtures, mobile and hosting pending |
| Audio sync | Current video-only export; TTS/audio pipeline remains future scope, no sync claim | Not applicable to current output |
| Independent review | GPT-3 exact-head and post-merge develop verification | Pending |

Build only an internal candidate using `python setup-native.py --qa-only`. Archive name `framecraft-v5-native-qa-only.zip`; exactly index.html, QA warning, manifest. No installer, WASM, external vendor or dependency. Default invocation fails. The prior FFmpeg QA scripts, lock, findings and artifacts are retained; use the historical pinned checkout for old runtime tests, not this native candidate. System FFmpeg/FFprobe in CI is an independent QA decoder only, never packaged or invoked by the app. No public release packaging or deployment authorized.

FC-025/026 historical FAIL remain unresolved; only GPT-2 can approve V5 scope exclusion after verified package/runtime evidence. FC-031/020 FAIL and hosting/device gates remain open. No production policy rollout, offline mode change, deletion, merge or release. Rollback candidate by reverting this PR as a unit; never publish an old vendor ZIP.
