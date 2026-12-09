# Framecraftmotion

Baseline: V5 RC.6.6 (release candidate, NOT stable). Master PRD v1.6.26.

Start with [AGENTS.md](AGENTS.md), [setup](docs/SETUP.md), [roadmap](docs/ROADMAP.html), [device checklist](docs/DEVICE-CHECKLIST.md), and [audit report](reports/RC66-test-report.md).

`index.html` is the unchanged standalone release source. Keep it at the repository root for the existing installer. Vendor WASM is absent. External distribution is blocked pending FC-025/026. Internal isolated CI uses `python setup-ffmpeg.py --qa-only`; the default command refuses release packaging. Do not deploy QA ZIPs, older unapproved ZIPs, repository documentation or installer.

First commit: import baseline to main; main is a baseline, not a certified stable release. Create develop from main, then feature/v5-stable and feature/rc66-qa from develop. No direct feature commits to main. No production deployment before quality gates and owner approval.
