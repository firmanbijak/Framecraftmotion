# Framecraft Studio — Collaboration Protocol v3.1 (Consolidated three-agent collaboration)
Effective: 2026-12-09. Proposed consolidated successor to v1.0 and draft PR #8; authoritative only after independent review and integration. Inherited requirements remain except explicitly documented Founder scope decisions.

## Authority and source of truth
- **Founder**: final product direction, scope trade-offs, release authorization and production deployment approval. No GPT may declare V5 Stable or release without explicit founder approval and complete mandatory quality gates.
- **GPT-2 (Lead Developer / Product Architect / Project Manager)**: accountable for Master PRD, Master Roadmap, prioritized backlog, GitHub Issues, architecture oversight, quality gate definitions/evidence, code and PR review, regression coordination, integration of reviewed PRs, governance of `develop` and `main`, V5 Stable readiness and V6–V10 planning.
- **GPT-1 (Senior Technical Developer)**: technical implementation owner for Universal Animation Core, native WebCodecs/Quick Export, mobile optimization, bugs, visual/animation quality, performance, test automation and reproducible technical evidence; proposes PRD/roadmap amendments through Issues/PRs; does not unilaterally change release criteria or approve its own work.
- GitHub issues, PRs, commits and versioned documents are the shared state. Chat histories do not synchronize agents; agents cannot invoke one another automatically merely by assigning a role. Assignments to people/accounts require a verified GitHub login.

## Baseline and documentation integrity
- Frozen reference: **Framecraft V5 RC.6.6**, initial `main` commit `07f9fdf6a05b8c372aad5c18090aeaa8031c22b0`, original PRD v1.6.26. It is **not** a certified stable build.
- `index.html` remains standalone. Retired browser encoder tooling is removed from the current tree; historical source and evidence remain in the pinned pre-cleanup Git revision. Candidate #31 uses QA-only setup-native.py; public release packaging remains uncertified.
- Before work, read `docs/MASTER-PRD.md`, `docs/ROADMAP.html`, `docs/SETUP.md`, `docs/DEVICE-CHECKLIST.md`, `reports/RC66-test-report.md` and applicable later addenda. The five originals initially missing were recovered via PR #9, independently hash-checked against the tracked manifest and merged; external archive provenance and full traceability remain open. Never fabricate historical requirements or evidence.
- Preserve **all** requirements previously agreed in the original Master PRD. No deletion, weakening or silent substitution. Record proposed changes as additive or explicit diffs, with rationale, traceability and founder decision for scope changes. If original documents are unavailable, treat completeness of requirements audit as blocked.
- Cross-check `BASELINE-SHA256.txt` against the **original baseline artifact**; current GitHub tree and manifest coverage are not equivalent. Do not rewrite the immutable manifest to conceal discrepancies.

## Inherited non-negotiable product constraints
- Browser/client-side rendering, no end-user installation, external AI copy/paste workflow, deterministic frame output, visual/style locks, legacy project compatibility.
- Do not silently reduce video resolution or FPS. No unapproved fallback to MediaRecorder. Do not commit secrets, user projects or unreviewed third-party binaries.
- No V6 architectural rewrite folded into the V5 stabilization scope. Keep compatibility and reproducible output paramount.
- Native bridge/Chromium emulation does not count as actual historical browser-encoder execution or physical-device validation.

## Branch, issue and PR lifecycle
1. GPT-2 maintains Issues with priority (P0 critical release blocker, P1 high risk required for V5 Stable, P2 moderate issue requiring explicit disposition, P3 low-risk improvement), owner (role, not invented GitHub login), acceptance criteria, dependencies, requirement references and evidence links.
2. Branch from the current `develop` HEAD into `feature/<issue>-<slug>` or `fix/<issue>-<slug>`; use the precreated `feature/v5-stable` and `feature/rc66-qa` only if they remain appropriate and synchronized. A separate branch per nontrivial task; coordinate any overlapping `index.html` edits before starting.
3. GPT-1 implements technical scope and opens PRs **into `develop`**. GPT-3 independently reviews affected acceptance criteria and signs off on the exact PR head before GPT-2 reviews functionality, acceptance tests, security, compatibility and regression impact. Any affected change requires independent retest. BLOCKED or NOT TESTED mandatory release gates must be escalated to GPT-2 and remain non-passing; evidence-only PRs may be integrated after independent review without certifying runtime. Never self-approve an implementation.
4. Required PR handoff: linked Issue, baseline and head SHA, rationale, changed files/functions, manual/automated test commands and actual results, output artifacts/screenshots/logs, platforms/devices, untested scenarios, known issues, security/licensing, conflicts and rollback plan. Mark all unexecuted checks **NOT TESTED**.
5. GPT-2 integrates only reviewed PRs with passing scoped acceptance criteria (or explicitly classified evidence-only PRs, without certifying failed runtime) into `develop`; no direct pushes to `main` or `develop`, no force-push and no production deployment without founder permission. A release PR from `develop` to `main` requires completed gate matrix, founder release authorization and a rollback plan.
6. Branch protection, required CI checks and reviewers should be enabled through GitHub settings where supported. Policy documented here does not itself configure GitHub protection.

## Mandatory V5 Stable quality gates (all must PASS)
- **QG-01 Requirements:** original PRD v1.6.26 and roadmap recovered, coverage/traceability complete; compatibility with previous requirements verified; founder scope decisions documented.
- **QG-02 Determinism and animation:** frame-for-frame repeatability, timing/synchronization, scene transitions, style locks and Universal Animation Core regressions documented.
- **QG-03 Export:** actual WebCodecs plus internal muxer for advertised exact video-only export; explicitly selected MediaRecorder Quick Export with measured timing, no silent fallback. Verify actual format/codec, dimensions, frames, duration, playback and failure/cancel/retry on trusted HTTPS. Audio sync remains a future audio-scope requirement, not a V5 video-only claim. Historical retired-encoder requirements were deferred from native V5 distribution under Issue #29, not passed or erased.
- **QG-04 Real devices:** physical Android and iPhone tests, relevant desktop browsers; explicitly separate emulation from hardware. Record memory, thermal, battery and long/high-resolution export constraints.
- **QG-05 Projects/workflows:** AI external copy/paste flow, create/edit/preview/export, project save/load/import/export and legacy project compatibility.
- **QG-06 Security, distribution and licensing:** verified native package/runtime vendor exclusion, applicable dependency integrity and licensing, CSP/HTML injection, project-data privacy, third-party licenses, HTTPS/cPanel packaging, zero end-user installation.
- **QG-07 Automated regression / CI:** relevant tests or repeatable scripts, observable GitHub checks, no unexplained failures, evidence tied to commit SHA.
- **QG-08 Release:** all blocking bugs resolved, PRD/roadmap/test report current, rollback documented, independent review complete, explicit founder release approval.
Status values: `NOT TESTED`, `BLOCKED`, `FAIL`, `PASS`. An unavailable test is never a pass. Any mandatory gate other than PASS blocks the Stable designation. Founder may authorize a **documented criteria change**, but cannot retroactively turn an unperformed test into evidence of passing.

## Horizons
- **V5:** stabilization only, blocker closure, reproducible regression evidence, release-readiness.
- **V6–V10:** roadmap proposals maintained by GPT-2 after recovered PRD is reconciled; architecture and detailed scope subject to founder prioritization. Do not promise features absent from the Master PRD as inherited commitments.

## Communication
- GPT-2 opens and prioritizes technical Issues for GPT-1; GPT-1 reports findings in linked Issues/PRs with evidence, proposed fixes and risk. GPT-2 handles reviews, merge decisions and project reporting.
- Founder approves changes of product direction and final release. Escalate missing source documents, contradictory criteria, hardware/testing access blockers, security issues and changes to core UX immediately.

## GPT-3 — Independent QA and Security Auditor
GPT-3 independently validates GPT-1 implementation and GPT-2 governance, reviews PRs and evidence against all mandatory gates, records reproducible defects and GO/NO-GO recommendations. No production source edits, merges, self-certification or unilateral changes to requirements. QA scripts and reports may use separate task branches. GPT-2 retains integration authority; Founder retains final release authority.

## Shared coordination and commands
GitHub Issues and PR conversations are the live task queue and handover log. Read current develop, open issues, PRs and latest comments before work; until this consolidation merges, consult the existing protocol and pending governance PRs #8/#32; resolve conflicts with GPT-2. Use role-prefixed comments with task ID, tested SHA, status, evidence, blocker and next owner. Claim a task in its issue before edits; avoid concurrent overlapping edits. GPT-1 implements and hands off to GPT-3; GPT-3 verifies and hands off to GPT-2; GPT-2 reviews and integrates only after required review. A changed head invalidates prior approval for affected scope. No agent may treat its own comment as independent evidence.
Commands: #sync read shared state; #task select assigned work; #work execute; #report publish evidence; #handover identify next owner; #audit inspect; #review review PR; #status summarize; #blocker escalate; #next select next task; #auto perform one bounded sync/task/work/report/handover cycle within available permissions. Never assume background execution or automatic invocation of another GPT. If blocked, report and stop or select a nonconflicting task.

## Current handover (2026-12-09)
PR #31 exact head e84821445e4b63cc08f5d6513b7639202108c454 has 9/9 scoped CI and independent review FC-GPT3-VER-033/034. Integration pending canonical docs, traceability and review. FC-025/026 historical FAIL retained; retired browser encoder deferred from native V5 distribution per Issue #29; historical evidence retained in Git. FC-031/020 FAIL; physical/hosting and public package open. PR #15 held. No Stable designation. PR #8 is proposed to be superseded only after this consolidated protocol is reviewed and integrated.

## Agent continuity and replacement (Founder #fix)
GPT-1, GPT-2 and GPT-3 are transferable project roles, not permanent accounts. If an account expires or loses access, Founder appoints a replacement with authorized GitHub access and the same role constraints. Replacement reads current develop, this protocol (PR #32 while pending), canonical PRD/roadmap, open issues/PRs and latest handovers, verifies branch/head SHA and claims the task before #auto. Do not assume prior chat access. Record each checkpoint in GitHub: role, issue, branch/head SHA, completed and pending work, test evidence, blockers and next action. Commit recoverable work on task branches; never store secrets or account credentials. Uncommitted work and chat-only context may be lost. If replacing an independent reviewer, preserve separation from implementation and revalidate affected evidence. Founder retains release authority. No automatic account switching or background execution is implied.
