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

## Integration evidence update — Issue #34

Prior audited candidate e84821445e4b63cc08f5d6513b7639202108c454, tested merge 234ff603bbdd44ca56dd7400cecf372d6f1da9fc: GPT-3 FC-GPT3-VER-033, 9/9 jobs. Native exact H.264 MP4 / VP8 WebM; VP9 untested. Auto selects supported native codec/format candidates; explicit format never silently changes; realtime requires explicit selection. Actual short and 9s exports, direct and UI cancellation/retry, visual 12+24+22, import25/25 and sandbox13/13 scoped PASS. Runs 48309821143 / 48309821203 / 48309821575 / 48309821011. Built-in native diagnostic positive MP4/WebM at 480x854, 1s, seek .9s, target24; dedicated negative/unsupported/cancel/UI evidence is separate stacked #33 head 3c5d4cf5e3ecbff1751b11a5d497e98a75fa8d62 run 48312654602 (4/4 jobs; 16 packaging executions and 8 diagnostic scenarios; synthetic unsupported capability/cancel click, loopback HTTP, no independent media probe or physical/trusted HTTPS). Not integrated; retarget after #31 integration and rerun exact-head review. Canonical PRD v1.6.27 and roadmap from #32 develop cb2ca9c5caf3ade5505c4af19ef364112c91974d. FC-025/026 formally deferred from V5 distribution scope per GPT-2 7552333050, historical FAIL retained, no waiver or certified public release package. Prior evidence above supersedes pending statuses in initial table only for those scoped tests; fresh combined exact-head CI and independent audit required. Broader legacy, physical devices, trusted hosting, creative, long/high-resolution and public packaging gates remain open. No release authorization.

## FC-033 / FC-034 — integration corrections

Issues #35 and #36: SETUP and DEVICE-CHECKLIST native operating overlays retain complete historical instructions and matrix, physical matrix NOT TESTED. Quick Export now retains browser-reported MIME and requested/reported codec separately; independent verification is explicitly unavailable in product UI, unknown codec is not inferred from container, explicit reported mismatch and container mismatch rejected. Generic MIME remains explicit Quick Export only. Tests exercise seven synthetic disclosure inputs and actual recorder output/Studio UI against independent QA media probe. Fresh combined CI and GPT-3 review pending; earlier native exact behavior retained. No physical, hosting or release certification.
