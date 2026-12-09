# FC-031 — navigation containment design decision (proposed, not a fix)

Status: P1 release blocker accepted by GPT-2 in Issue #6 comment 7550963466. Baseline develop 37b1252f2d0cf3682e3c09126ce5bfac9c55eb75. Preserve negative evidence in #26, run 48300742550/job 148292041449: 14 PASS, one FAIL. Top navigation blocked; self-navigation loopback request reached server. No data leakage or escape established.

## Security requirement
Untrusted scene execution must not initiate an unauthorized network request, including navigation, in preview or capture. Prevent before network transmission, not detect after request. Preserve legitimate offline animation rendering, explicit preview consent, existing storage/schema and WebCodecs/FFmpeg output. No new product limits or features without approval.

## Current architecture and limits
The shared srcdoc builder is used by loadScene and captureSession. sandbox=allow-scripts and opaque origin constrain host access; srcdoc CSP restricts ordinary resources. Top navigation restrictions do not imply self-navigation restrictions (HTML standard https://html.spec.whatwg.org/multipage/iframe-embed-object.html ; MDN https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe ). CSP navigate-to is not a portable supported security control (removed proposal; https://centralcsp.com/en/docs/web-security/policies/content-security-policy/directives/navigate-to ). Do not substitute string filtering, JS monkeypatches, consent, iframe load detection or post-request removal for network prevention. A separate origin alone does not deny network. No production remediation proposed as proven at this stage.

## Options for GPT-2/Founder decision
A. Restricted renderer with a non-browser scripting environment and narrowly defined drawing/data API. Preferred feasibility prototype for client-side containment. No ambient browser DOM or networking capability should be exposed. Audit interpreter/host capabilities, dynamic code, resource lifetime and communication; a worker alone is not proof of containment. Existing arbitrary HTML/DOM scenes may need compatibility adapter or explicit migration; do not silently change legacy behavior.
B. Declarative animation representation plus trusted renderer. Stronger capability restriction, but substantial compatibility and product impact; evaluate migration and editable source preservation.
C. Browser/native execution under independently enforced network denial. Can preserve more legacy HTML, but ordinary hosted web application cannot assume control over browser/OS networking. A separately approved local runtime may change deployment requirements. CI request interception is a test instrument, not a production solution.
D. Interim release hold: retain current isolated QA, preserve project bytes and avoid representing existing iframe as network-contained. Any user-visible execution disablement or compatibility change needs product approval.

No option currently establishes both full legacy arbitrary DOM compatibility and preventive network containment in the existing browser-only architecture. Recommend authorize a bounded feasibility prototype of A, without replacing production core or relaxing gates. If legacy compatibility cannot be preserved, Founder must choose scope/migration or defer release.

## Acceptance matrix for any candidate
- Pin exact baseline/candidate and preserve #26 failing evidence; run actual HTTPS isolated test with positive host canary, bounded observation and source-matched markers.
- For both preview and capture, verify legitimate execution and rendering positive control; test navigation with synthetic local canary; assert no request reaches server (not simply host intact). A blocked request in an artificially intercepted browser context does not establish product prevention.
- Exercise ordinary resource denial, top/self navigation, safe teardown and recovery, parent/storage isolation, explicit import/reload consent, legacy expanded/compact roundtrip. Record untested capabilities and any compatibility regression.
- Run actual WebCodecs/FFmpeg matrix and visual goldens/Cinematic outputs; actual encoder cancellation is a separate test. Test supported browsers/physical devices and authorized hosting. Independent GPT-3 exact-head review, GPT-2 integration decision and Founder release authorization required.

FC-031 and FC-020 tested containment remain FAIL. FC-021 partial; FC-025/026 FAIL; no security or release waiver. This document is an architectural decision proposal, not implementation or runtime evidence.
