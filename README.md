# Framecraftmotion

Baseline: V5 RC.6.6 (release candidate, NOT stable). Master PRD v1.6.26.

Start with [AGENTS.md](AGENTS.md), [setup](docs/SETUP.md), [roadmap](docs/ROADMAP.html), [device checklist](docs/DEVICE-CHECKLIST.md), and [audit report](reports/RC66-test-report.md).

`index.html` is the standalone native-export candidate (Issue #29). Build only an internal native QA ZIP using `python setup-native.py --qa-only`; no vendor runtime is included. See [transition evidence and traceability](docs/WEBCODECS-FIRST-TRANSITION.md). The retired browser encoder installer, lock and obsolete QA have been removed from the current tree. Historical FC-025/026 FAIL remain unchanged; see the [pinned pre-cleanup record](https://github.com/firmanbijak/Framecraftmotion/blob/7514675b384acadc04b6e4da68747ed011d161ea/docs/WEBCODECS-FIRST-TRANSITION.md). System media tools are QA-only, never application dependencies. External distribution remains blocked until scope exclusion and all required gates are reviewed. Do not deploy QA ZIPs, older unapproved ZIPs, repository documentation or installers.

First commit: import baseline to main; main is a baseline, not a certified stable release. Create develop from main, then feature/v5-stable and feature/rc66-qa from develop. No direct feature commits to main. No production deployment before quality gates and owner approval.
