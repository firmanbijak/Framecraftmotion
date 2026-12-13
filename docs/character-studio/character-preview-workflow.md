# V7-3 / M22 — Character Preview Orchestration

Status: implementation slice / integration blocked; not an acceptance sign-off.

## Scope delivered on this branch

js/character-preview.js adds a read-only M22 controller and a panel mounted inside .page-preview. It owns transient candidate/snapshot identity, per-request generation, cancellation, stale-result rejection, tile status, and cleanup of object URLs. It does not modify M20, M21, M11, M12, M02, project storage, style records, or saved character assets.

Candidate handoff contract:

    const result = window.FramecraftCharacterPreviewPanel.controller.setCandidate({
      candidateId: m21Candidate.candidateId,  // M21 session identity; not a persistent asset ID
      sessionId: m21Candidate.sessionId,      // M21 session identity
      assetJSON: M20.serialize(m21Candidate.asset)
    });

M22 reparses the JSON through M20, serializes and reparses the canonical snapshot, and checks M20.noNoseStatus() again. Candidate/session identity is kept separate from the DNA asset ID/version. The M22 controller never creates an asset ID.

Saved-version handoff calls M20.resolveProjectReference() and then requires M20.authorize(..., "read") === {allowed:true}. It never falls back to latest, a name match, a caller-provided asset object, or a project pin mutation.

## Runtime adapter contract

A host-owned adapter may be registered through controller.configureRuntime(adapter) only after an exact M11 rig adapter is reviewed AND M20.compatibility explicitly reports supported. M22 enforces this gate itself; a caller-supplied adapter or callback cannot override M20's current unavailable state. Required metadata:

- source: "M11"
- runtimeVersion, rigId, positive integer rigVersion, rigType, contractVersion
- compatibilityStatus: "SUPPORTED"
- supports(asset) and renderTile(request) functions

rigId, rigVersion, rigType, and contractVersion must match the exact M20 rig record. Each rendered tile must return a PNG/WebP Blob no larger than 2 MiB and exact echoed metadata: candidate/session identity (or null for stored assets), asset ID/version/schema, rig ID/version, runtime version, pose, expression, and request generation. Any mismatch fails that tile; no generic fallback image is accepted. UNSUPPORTED is a first-class tile result.

M22 does not evaluate DNA as code, create a script URL, load remote modules, call a provider, write storage, save thumbnails, alter approval, or mutate the M02 project. The adapter is trusted host code; it must use the actual M11 rig source and a sandboxed lifecycle. The M12 preview implementation has private helpers and does not export a character-preview API, so M22 does not reach into its closure or alter scene playback.

## Current baseline blockers (verified against branch base develop)

- M21 is not present on this branch's develop base. PR #77 remains separate and is not a dependency commit in this branch.
- M20 reports compatibility: "unavailable".
- M20 authorize() denies every action, including read and use.
- M20 resolveProjectReference() returns unavailable; exact saved-version preview is therefore blocked.
- M11 contains FC_CHARACTER_SOURCE / FCCharacter v1.5, but there is no ratified M20-to-M11 compatibility adapter or canonical mapping from all DNA descriptors/proportions to the renderer's bounded parameters. The branch deliberately does not invent that mapping or claim that default M11 proportions/clothes/face represent the DNA.
- No production adapter is registered by this branch. M20 explicitly says visual use is not enabled pending review/ratification and that no registry/callback can enable it; M22 rejects adapter registration while M20.compatibility is unavailable. The panel stays disabled and states the blocker. A test-only model fixture simulates a future ratified compatibility value solely to exercise lifecycle code; it is not production evidence.

This means the delivered code is the safe orchestration boundary, not a completed actual-rig renderer. The remaining implementation handoff is: M21 candidate contract integration; Firman/Scans-approved exact M20 rig compatibility and DNA-to-M11 mapping; trusted M11 adapter; exact-version resolver/read authority for stored assets; then independent browser visual and security QA.

## Technical bounds

These are M22 implementation safeguards, not account quotas or ratified M20 limits:

- Maximum 4 poses × 6 expressions (24 tiles); larger sheets are rejected, never silently truncated.
- Per-tile timeout: 4 seconds.
- Per-tile image: PNG/WebP, 1 byte–2 MiB.
- Requests are sequential; candidate/session changes invalidate all previous tile URLs.
- Cancel preserves candidate identity and already completed ephemeral tiles; close/change cleans transient resources.

## Acceptance and evidence status

| Area | Status |
|---|---|
| M20 strict candidate revalidation / snapshot identity | Unit tests added |
| No-Nose structural status | Always REVIEW_REQUIRED; visual review not performed |
| Saved exact-version resolution / read authority | BLOCKED by current M20 |
| M21 candidate integration | NOT RUN / M21 absent from develop |
| M11 exact rig adapter / DNA mapping | BLOCKED / not implemented |
| Actual browser render and pose/expression visual inspection | NOT RUN |
| Mobile/desktop responsive and physical-device checks | NOT RUN |
| Security review of integrated runtime adapter | NOT RUN |
| Project/storage non-mutation | Controller contains no storage/project write path; integrated browser diff test NOT RUN |

Run the unit suite with:

    node --test qa/v7-3/character-preview/character-preview.test.js

The tests exercise orchestration, M20 revalidation, default-deny stored resolution, unsupported/runtime mismatch, per-tile failures, stale/cancel behavior and static no-network/no-storage checks. They do not prove actual rig rendering, NO NOSE visual compliance, M11 compatibility, browser isolation, or product acceptance.
