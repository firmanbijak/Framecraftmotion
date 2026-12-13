# V7-3 / M22 — Character Preview Gate

Status: partial implementation; actual-rig rendering is BLOCKED. This document is not an acceptance sign-off.

## Implemented on the V7-3 branch

js/character-preview.js adds a read-only M22 controller and a status panel mounted in .page-preview.

- A candidate envelope is accepted only as plain data with candidateId, sessionId, and raw assetJSON. Accessors, unknown keys, and non-plain objects are rejected without invoking getters.
- The DNA snapshot is parsed, serialized, and parsed again through M20. Candidate/session identifiers are displayed as unverified claims; M22 does not mint a stable asset ID.
- setSavedVersion() calls M20's exact-version resolver and requires its read authority. It never falls back to latest, a name match, or a caller-supplied asset object.
- preview() can prepare a metadata-only pose × expression matrix, bounded to 4 poses × 6 expressions (24 tiles). Over-limit sheets are rejected without silent truncation.
- Because the trusted preview prerequisites are absent, every planned tile is BLOCKED, has no image URL, and is not represented as a rendered result. The actual-rig render button remains disabled.
- Cancel/close only clear transient M22 state. No project, character asset, style record, or storage state is written.

## Explicitly not implemented

- No public configureRuntime() or caller-supplied renderer adapter exists.
- M22 does not execute FC_CHARACTER_SOURCE, construct a new iframe, call the M12 scene renderer, create image/object URLs, or substitute a generic/fallback character.
- No M21 candidate/session bridge is wired on this branch.
- No actual pose/expression image is produced. A metadata matrix is not a rig preview.

## Current blockers against the branch base

- V7-2 PR #77 is separate and remains OPEN / DRAFT / NOT MERGED. M21 is absent from this branch's develop base and does not expose a trusted immutable candidate snapshot/session bridge for M22.
- M20 reports compatibility: unavailable.
- M20 authorize() denies read/use; candidate preview therefore remains blocked.
- M20 resolveProjectReference() returns unavailable; exact saved-version preview remains blocked with no latest-version fallback.
- M11 contains the trusted FC_CHARACTER_SOURCE / FCCharacter v1.5 source, but there is no ratified exact M20-to-M11 compatibility registry or canonical mapping from DNA descriptors/proportions to the rig's bounded numeric parameters.
- M12's private preview helper is scene-oriented; it does not expose a character-specific preview lifecycle API.
- M20 noNoseStatus() remains REVIEW_REQUIRED. No visual NO NOSE pass is claimed.
- M20 resource limits remain PROPOSED_NOT_RATIFIED; M22's 4×6 ceiling is a local technical safeguard, not an account quota or ratified product limit.

## Safety boundaries

M22 has no dynamic code execution, network, backend/provider, billing, upload, project mutation, storage write, or thumbnail-save path. Candidate/session values are claims until a trusted M21 bridge exists. No visual or ownership approval is inferred from structural validation.

## Technical matrix limits

- Maximum 4 poses × 6 expressions (24 tiles).
- Larger sheets are rejected; no silent truncation.
- Planned tiles remain BLOCKED until M20 authority/compatibility, M21 handoff, and a trusted M11 DNA adapter are available.

These are implementation safeguards only, not account quotas.

## QA and acceptance status

The single final GitHub Actions run on code HEAD c47fc5f642eaa982492f2f3375ce78ff13892682 completed successfully (run 49109960142):

- node --check for M22 source and tests — PASS.
- M22 unit tests — 7/7 PASS.
- Canonical assembler rebuild — PASS.
- Rebuilt output vs committed dist/index.html — exact match.
- git diff --check — PASS.

The subsequent branch update changes documentation only; no M22 source, tests, assembler, identity, or distribution bytes changed after that QA run.

Actual browser rendering, visual NO NOSE inspection, responsive/mobile/physical-device testing, M21 integration, exact saved-version authority, and independent security review remain NOT RUN / BLOCKED. Merge remains Firman's decision.
