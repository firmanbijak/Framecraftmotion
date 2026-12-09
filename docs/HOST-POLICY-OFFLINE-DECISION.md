# FC-031 host policy: local/offline launch decision (proposal)

No production header, renderer replacement, or change to file/offline behavior is authorized. FC-031 remains a P1 blocker. Experimental hosted response policy is a feasibility candidate, not a general guarantee.

- Hosted HTTPS: require an approved effective response policy, actual trusted hosting verification and supported-browser tests. The CI loopback certificate is self-signed and deliberately ignored in that isolated environment; secureContext is not a certificate trust audit.
- Direct file://: no HTTP response header exists. Do not assume meta CSP or an offline document inherits equivalent protection. Treat untrusted preview/capture as uncertified.
- Offline cached hosted pages: offline status alone does not establish which policy is effective; verify actual cached response and behavior on supported browsers. No implicit fallback to unrestricted rendering.
- Product decision needed: retain editing, backup and project bytes while withholding untrusted execution when a verified containment boundary is absent, or approve a restricted renderer with demonstrated compatibility. Do not silently disable existing local functionality or migrate legacy scenes without Founder approval.
- Before production: trusted HTTPS/cPanel header verification, effective policy during redirects/error responses/cache, preview pixel and capture controls, actual visual goldens and WebCodecs/FFmpeg outputs, expanded/compact legacy import/roundtrip/reload, other navigation/resource paths, physical/browser coverage, and independent GPT-3 review. Existing green workflows without the experimental header are not evidence of compatibility under that header.

This is a decision proposal, not implementation or certification. Actual encoder cancellation remains separate. FC-025/026 vendor blockers are unaffected.


## Native baseline follow-up — Cycle 43 (proposal)
Historical WASM evidence above is retained; current V5 distribution is native WebCodecs plus explicitly selected Quick Export, no WASM fallback. Prioritize native exact/Quick export compatibility under any future authorized policy. A blocked renderer must visibly fail closed, stop playback/export, retain project bytes, release controls and capture resources, and never silently rerun the scene. Recovery should be explicit user action with a known-safe replacement or corrected scene. The experiment observes post-attempt preview state and bounded capture latency; it does not implement production error handling. Trusted HTTPS/cPanel and offline/local policy decision remain separate. No architecture or product policy change authorized.
