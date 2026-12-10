# Native V5 — physical device acceptance overlay (Issue #35)

**NOT TESTED on physical devices.** This native matrix supersedes the retired browser encoder matrix; its exact historical procedure and evidence are preserved in Git. Use approved trusted HTTPS staging only, no QA ZIP deployment, no vendor installation. Actual model/OS/browser/version, capability, requested and actual container/codec (unknown if browser does not report), independent QA decode, measured timing and outcome must be recorded without user project/account data. Unsupported is not PASS. No silent format/timing downgrade.

| Actual device/browser | Native MP4 | Native WebM | Explicit Quick MP4 | Explicit Quick WebM | Workflow/download |
|---|---|---|---|---|---|
| Android midrange / Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Android flagship / Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| iPhone / Safari | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| iPad / Safari | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| Windows / Chrome or Edge | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |
| macOS / Safari or Chrome | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED | NOT TESTED |

Native precise diagnostic: explicit WebCodecs MP4/WebM 480x854/24fps/1s, decode and seek .9s, JSON report; unsupported/cancel/retry and preserved project/controls. Quick Export separately via actual Video UI, supported MIME only, reported codec or unknown and measured timing; no exact realtime guarantee. FC-034 disclosure correction pending Issue #36 verification. Native exact frame count ceil(duration × FPS), dimensions and existing tolerance; independent probe on QA computer. VP9 untested. Preserve backup/import/refresh/storage, portrait/landscape, preset, visibility/abort/no-partial and retry checks. Physical long/high-resolution (3/9/30/60/120s as supported, 480p/720p/1080p/1440p/4K), memory/thermal, real AI Classic/Cinematic, privacy/security, trusted hosting, full creative acceptance and public packaging remain open. Prior desktop CI and stacked diagnostic evidence are scoped, not physical device certification. [Historical text and matrix](https://github.com/firmanbijak/Framecraftmotion/blob/7514675b384acadc04b6e4da68747ed011d161ea/docs/DEVICE-CHECKLIST.md) remain available as evidence, not current instructions.

