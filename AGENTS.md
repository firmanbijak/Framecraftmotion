# Framecraft collaboration protocol v1.0

## Shared rules
- Read MASTER-PRD, ROADMAP, SETUP, DEVICE-CHECKLIST and RC66-test-report before changing source. Baseline RC.6.6, PRD v1.6.26.
- Use a separate branch per task. Do not push to main or develop directly, force-push, overwrite the other branch, or deploy without owner approval. Open PRs to develop and describe base commit, changed functions/files, tests actually run, limitations and rollback.
- Preserve client-side rendering, zero end-user installation, external AI copy/paste workflow, deterministic frames, style locks and legacy project compatibility. Do not silently reduce resolution/FPS or fall back to MediaRecorder. Do not commit secrets, user project data, or unreviewed third-party binary packages.
- RC.6.6 is not stable. Native bridge or Chromium emulation is not WASM or physical-device validation. Mark pending tests explicitly.

## GPT-1 / feature/v5-stable
Own PRD, roadmap, integration and stable candidate preparation. Work on release checklist, architecture inventory, documentation, compatibility test plans and non-export cleanup only; coordinate any index.html changes with GPT-2 before editing overlapping sections. No major V6 refactor in V5 stabilization.

## GPT-2 / feature/rc66-qa
Own export/encoder runtime and mobile QA. Validate actual FFmpeg.wasm and WebCodecs via HTTPS, physical Android/iPhone and long/high-resolution output where access permits. Fix bugs with regression tests; record unsupported cases. Check licensing, memory, thermal and security blockers. Do not edit master PRD or roadmap; propose changes in PR notes.

## Integration
GPT-1 reviews PRs and reruns regression tests; owner authorizes final merge/release. No stable label until all required gates are closed or owner explicitly revises the criteria. Both accounts read current branch/commit before beginning a task. GitHub is the shared source, not shared chat memory.

## Handover
Each PR includes baseline SHA, scope, summary, files/functions changed, test commands and results, untested scenarios, known issues, conflicts and rollback. Keep physical hardware evidence separate from emulation.
