# Framecraft RC.6.6 — Cross-Device Quality Audit

Status: audit candidate, NOT V5 Stable.

## Implemented
- Integrated isolated device encoding test: one synthetic scene, 480×854, 24 FPS, 24 frames, 1 second. Explicit WebCodecs/WASM and MP4/WebM; no MediaRecorder fallback. Encoder frame/timestamp checks plus browser loadeddata, dimensions, duration tolerance and seek to 0.9 s.
- Local JSON diagnostics (capability flags, profile, viewport, selected path, expected target, outcome, elapsed time, size, error); no project content, no automatic upload. Cancellation and hidden-tab abort. Uses export busy lock. No project or export settings changes. Touch controls 44px.

## Executed tests (Chromium desktop, set_content/insecure context)
| Test | Result |
|---|---|
| Node syntax | Pass |
| Desktop 1366×768 | No horizontal document overflow; default 720p/30 |
| Pixel 7 emulation 412×839 | No overflow; default 480p/24 |
| iPhone 13 emulation 390×664 | No overflow; default 480p/24 |
| iPad Mini emulation 768×1024 | No overflow; default 480p/24 |
| Audit controls | 44 px across four profiles |
| MP4 short audit via native bridge | 24 frames validated by FFprobe, 480×854, 1.000 s, decoded and sought to 0.9 s |
| WebM short audit via native bridge | 24 frames validated by FFprobe, 480×854, 0.999 s, decoded and sought to 0.9 s |
| Project and export settings | Identical before/after MP4 audit; no video download created |
| JSON report download | Pass |
| Cancellation with simulated pending worker | Pass; project identical |
| Unsupported WebCodecs | Explicit failure, no fallback |
| Page errors | None during viewport fixtures |
| Package integrity | Root index.html matches release |

The bridge uses native FFmpeg/FFprobe in place of the WASM API; it is not a WASM/browser encoding test. Actual browser decoding was exercised. Test JSON has an added external test provenance field so it cannot be mistaken for a real WASM run. All four viewport profiles are Chromium, not physical hardware or Safari/Android browser verification. HTTPS navigation blocked by administrator policy (ERR_BLOCKED_BY_ADMINISTRATOR), npm DNS unavailable. No real vendor, WebCodecs, HTTPS/cPanel, physical mobile RAM/thermal/battery, long/high-res exports, checkpoint recovery, static caching, actual Gemini or production security/licensing verification. RC.6.6 delivers the diagnostic and test plan, not certification.
