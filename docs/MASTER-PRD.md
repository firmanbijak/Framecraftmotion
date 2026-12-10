# Addendum v1.6.27 — Native V5 export scope (2026-12-09)

Decision: Issue #29, GPT-2 formal disposition comment 7552333050. Candidate PR #31, head e84821445e4b63cc08f5d6513b7639202108c454; not yet integrated or released. This addendum supersedes only conflicting V5 encoder selection, diagnostic and vendor-distribution requirements in earlier versions. All other requirements and historical evidence remain intact.

- FR-export-native: exact export uses WebCodecs and existing internal muxer, MP4 H.264 or WebM VP8 where supported. Auto must not silently change format, FPS, resolution or switch to realtime. Unsupported configuration must fail visibly. Preserve deterministic timeline, project data, style locks and legacy schema.
- FR-export-quick: explicitly selected MediaRecorder Quick Export where supported; disclose actual container/codec and measured timing. Do not promise frame-exact realtime output. No implicit fallback.
- FR-export-diagnostic: local capability/outcome diagnostic must reflect supported native exact mode, preserve project, avoid telemetry and share cancellation/busy guards. Verify actual output rather than capability probe alone. Diagnostic-specific regression remains to be traced and tested.
- FR-export-cancel: cancel/retry, no partial download, restored controls and project preservation; retain visibility and resource guards. Test mid-export and flush/stop, long/high-resolution and physical-device cases.
- FR-distribution-native: no retired browser encoder runtime, vendor assets or vendor network dependency in native V5 distribution. Cycle71 cleanup proposal removes obsolete installer/QA from the active tree; their exact historical requirements and evidence remain at [the pre-cleanup revision](https://github.com/firmanbijak/Framecraftmotion/blob/7514675b384acadc04b6e4da68747ed011d161ea/docs/MASTER-PRD.md); FC-025/026 historical FAIL retained, deferred from native V5 scope, not a license waiver. QA-only archive is not a public release package. Require actual production allowlist, provenance/licensing of included dependencies, trusted HTTPS and distribution approval.
- V5 remains video-only; audio synchronization remains applicable to future audio scope (V8). No change to external AI workflow, zero end-user installation, creative acceptance, security, physical-device, hosting or V6–V10 requirements.

## Candidate traceability snapshot

| Requirement | Evidence | Disposition |
|---|---|---|
| FR-export-native / quick | CI 48309821143, 8 short outputs + 4 UI retry outputs; native exact timing, realtime measured | Scoped PASS; broader devices/long-high pending |
| FR-export-cancel | same run, 4 direct + 4 UI cancellation | Scoped PASS; mid/flush/stop pending |
| FR-export-diagnostic | original RC66 requirement retained with native scope | NOT TESTED as dedicated current diagnostic |
| FR-distribution-native | CI 48309821143/48309821203, exact 3-file QA archive, dependencies=[], distribution_approved=false; FC-GPT3-VER-034 offline synthetic 6/6 | QA scope PASS; production package BLOCKED |
| Determinism/visual | CI 48309821203, 12 historical +24 analytic +22 decoded comparisons | Scoped PASS; artistic/AI acceptance pending |
| Import/legacy | CI 48309821575, 25/25 | Scoped PASS; broader legacy pending |
| Sandbox | CI 48309821011, 13/13 | Scoped PASS only; FC-031/020 FAIL |
| Physical/hosting | no new physical/trusted production evidence | BLOCKED |

Independent exact-head review FC-GPT3-VER-033/034; no independent browser rerun or actual production ZIP certification. All mandatory release gates remain non-passing until complete evidence and Founder approval. No Stable promotion.

---

# Addendum v1.6.26 — RC.6.6 Cross-Device Quality Audit

Current baseline RC.6.6, audit candidate; V5 Stable remains blocked. Retain previous product requirements, including mobile-first/zero user installation, style/character generators, lifecycle and marketplace.

- Add local device diagnostic in Video: historically explicit native or retired browser encoder and MP4/WebM (superseded by the native addendum), deterministic synthetic 480×854/24 FPS/1s fixture. Reuse production encoding pipeline and gate; verify browser loadeddata, dimensions, duration within 1/24s + 5ms and seek to 0.9s. No realtime fallback. Cancel on request or hidden tab; share busy lock with regular export. Do not modify project, quality settings or saved animation code. No automatic telemetry. User may export local JSON capability/outcome report; no project content.
- Audit controls min 44px. Chromium desktop and Pixel 7/iPhone 13/iPad Mini viewport emulations passed no horizontal overflow. Native bridge MP4 1.000s and WebM 0.999s each 24 frames, decoded successfully; JSON download, project preservation, cancel and unsupported WebCodecs tests passed. No claim of physical-device support from emulation.
- Require staging HTTPS plus official vendor setup, real Android Chrome, iPhone/iPad Safari and desktop browser testing. For advertised format/device support, require working exact encoder, correct frame count, dimensions, duration and usable download; record unsupported combinations. Validate clipboard, autosave, restore, visibility, retry, 3/9/30/60s and supported high-res/long cases, RAM/thermal/battery where measurable. No silent downgrade. Physical tests pending; HTTPS blocked and npm unavailable in build environment.
- Keep V5 Stable blocked until real-device, historical encoder (now retired), WebCodecs, hosting, actual AI output, creative quality, production security and vendor license gates complete. Static caching and checkpoint recovery remain pending. See RC.6.6 device checklist.

---

# Addendum v1.6.25 — RC.6.5 Performance & Mobile Adaptive Engine

Current baseline RC.6.5; experimental, not Stable. Mobile-first, desktop-powerful, zero user installation. Existing Style DNA, character visuals, custom asset lifecycle and marketplace requirements continue.

- Mobile detection uses available touch/user agent signals; deviceMemory where exposed, not a benchmark or exact RAM. Mobile startup preset 480p/24; optional 720p/30 and 1080p/30; desktop existing default 720p/30 retained. No silent change of explicit resolution, frame rate, format or timeline. Touch export controls min 44px, select 16px on small viewport. Explicit capability probe for requested encoder configuration, no promise of actual codec execution. Historical Smart Auto included the retired encoder; superseded by native-only selection above, never silently realtime.
- Historical retired-encoder adaptive segmentation (not current runtime): mobile/estimated <=4 GiB memory profile uses 16 MiB compressed PNG input, target 0.5-second segments, 48 MiB encoded segment cap; desktop profile uses 64 MiB, 1-second segments, 96 MiB output. Flush before next PNG would exceed input cap; reject oversized single PNG; specify concat durations from frame count, validate output as RC.6.4. WebCodecs compressed sample cap 96 MiB on constrained profile, otherwise existing 512 MiB. Guard limits do not equal peak memory. Existing 1800-frame and 1080p pixel historical encoder limits retained.
- Request Screen Wake Lock on export when available; release on completion/abort. If tab becomes hidden abort export, no partial file; autosave existing project before export, failure remains visible. Do not claim background processing, crash recovery or resume checkpoints. Local storage may fail, retain JSON backup.
- New Cinematic batches reuse one isolated actor canvas per destination canvas (WeakMap), reset drawing context and clear each call. API/style metadata unchanged; old embedded source remains unchanged. Static cache, full renderer optimization and checkpoint recovery deferred.
- Actual Chromium iPhone 13 viewport emulation (not iOS Safari or physical HP): preset selection, 390 CSS px no document overflow, missing vendor message, visibility cancel with simulated pending worker. Native FFmpeg/FFprobe test bridge MP4 480x854 24 FPS 72 frames/3.000s six 12-frame segments; WebM 30 FPS 90 frames/3.000s with artificially reduced 400,000-byte input cap (90 one-frame segments). New/old Cinematic helpers 12 matching PNG frame hashes, 24 actor draws, Canvas allocations 24 vs 1, including resize. No actual retired browser encoder, hardware WebCodecs, mobile RAM/temperature/speed or production hosting tests.
- RC.6.6 next: actual Android Chrome, iPhone Safari, tablet and desktop, HTTPS vendor deployment, actual encoding, RAM/thermal/battery, longer duration/high resolution; finish static cache/checkpoint work and remaining creative/security gates before Stable.

---

# Addendum v1.6.24 — RC.6.4 Historical Hybrid Export (experimental)

Current baseline: RC.6.4 integration candidate; V5 Stable remains gated. All prior creative workflow, Style DNA, custom style/character lifecycle, visual identity, membership and marketplace requirements remain in force.

- Exact-first export selection: Historically Auto used supported WebCodecs then the retired browser encoder, never silently to realtime (superseded by native-only scope). MediaRecorder remains explicitly selectable with timing warning. MP4 H.264 and WebM VP8 supported by the historical encoder design. Auto may use supported WebM via WebCodecs. No AI API or server rendering.
- Historical same-origin lazy loading of pinned single-thread vendor packages; exact names/versions archived in the linked pre-cleanup revision. Vendor files not bundled due to blocked network; setup script for administrator fetches pinned official artifacts and verifies registry integrity. HTTPS deployment recommended; file:// not supported for the retired encoder. No CDN at runtime. Actual vendor download, worker loading and historical browser execution remain unverified. Review redistribution licenses before commercial release.
- Render CFR frame sequence into one-second segments, encode then delete segment input PNGs, concat stream copy, validate with FFprobe count/resolution/duration before saving. CFR target ceil(duration × FPS)/FPS, fractional difference under one frame. Caps: 1800 frames, 1920×1080 pixels, 64 MiB input PNG per segment, 96 MiB total encoded segments. Explicit errors and cancellation; no partial export. These bounds do not guarantee memory availability on all browsers. Preserve project schema and existing style/renderer sources.
- Actual browser orchestration test with native FFmpeg/FFprobe test bridge (not the browser encoder): Classic 480p 72 frames / 3.000 s MP4; Cinematic 1080p 216 frames / 8.999 s WebM. Initial unsegmented path exceeded 128 MiB and was replaced by segmented export. Prior realtime Cinematic 29.817 s; new bridge output validates fixed-frame algorithm, not production browser-encoder speed or memory. Native bridge tests, guard tests, cancellation with simulated worker, Node syntax and ZIP integrity passed. HTTPS/WebCodecs, historical browser runtime and actual external AI not yet tested.
- RC.6.5: renderer pooling, static layer cache and performance/memory benchmark, long/high-res export; actual vendor integration acceptance on HTTPS. V5 Stable gate remains open. V6 onward roadmap unchanged.

---

# Addendum v1.6.23 — RC.6.3 Final Quality Audit (release candidate)

Current application baseline: RC.6.3. V5 Stable remains gated. Previous requirements and addenda remain in force; this addendum supersedes only release status and audit results.

- Runtime-only shared adapter zero-viewport guard: skip implicit render until nonzero viewport, preserve explicit sized capture and existing stored source/stamps. Applies to known host adapter only.
- Corrected manual Classic/Cinematic demonstration backups are available. Earlier fixture stamps were stale because demo code was replaced; preserve the global stale-code guard and never automatically mark arbitrary stale imports valid.
- Internal MediaRecorder 24 FPS exports: Classic 720p MP4 216 frames / 9.255 s; Cinematic 480p WebM 216 / 9.308 s; Cinematic 1080p WebM 216 / 29.817 s (target 9 s; failed timing). All three decode. Localhost navigation blocked, WebCodecs unavailable in about:blank, no HTTPS/cPanel verification. A narrow parent DOM/localStorage sandbox test and source roundtrip passed.
- Release gate: next proposed RC.6.4 Export Performance & Timing, optimize layer allocations and expensive FX without silently changing visual style, then exact WebCodecs and real Gemini acceptance, reference comparison, imported photo composition, long/high-resolution and security/browser testing. Exact-mode target is all scheduled frames and target duration; suggested fallback tolerance <=5% on agreed hardware, otherwise warn. Do not promote Stable based on successful decode alone.
- Keep Style-first, versioned Style DNA, character profiles and previews, create/fix/enhance/polish/delete/rollback, custom asset quotas, marketplace, modular architecture and no AI API/server rendering requirements unchanged.

---

# Addendum v1.6.22 — RC.6.2 Official LivingToon Cinematic (release candidate)

Current application baseline: RC.6.2. Previous addenda remain historical; their requirements continue except for updated release status. No AI API or server rendering is introduced.

- New versioned catalog profile `livingtoon-cinematic@2` with `FCCinematic 1.0`. `livingtoon-cinematic@1` remains recognized for pinned projects, hidden from new choices unless selected/locked. Classic @2 and Motion Graphics remain. Style DNA locks creative rules, not artistic outcomes. Same explicit no-character and compatible character rules apply.
- `FCCinematic.actor(g,x,y,scale,options)` uses FCCharacter with directional lighting and an isolated alpha layer for ambient/key tint; options `lightX/lightY` in world coordinates, `ambient/key` colors and `tint` 0–0.5. `ground(g,x,y,options)` draws contact and directional cast-shadow approximations. `alley(g)` is a reusable 360×640 procedural example, not a required setting. `finish(g,w,h,t,{rain,fog,grade,vignette})` adds optional atmosphere. Shared batch parser injects FCCharacter and FCEnvironment dependencies and the new library. Existing embedded libraries are not migrated. Lighting is stylized 2.5D, not physically based 3D.
- Imported local backgrounds retain RC.5 workflow: call FCEnvironment.background directly, use fallback until decoded; one background per batch, supplied by user. Match source light direction, floor, scale, and layers. No photo generation capability claimed; realistic images need external AI or user-supplied licensed imagery. Procedural benchmark is an illustrated night alley, not a photographic background. No automatic depth estimation, relighting or occlusion mask generation.
- Gallery includes cover from actual Cinematic render and 9-second embedded WebM, plays on demand. Classic preview remains. Media kept out of Style DNA/prompt. Manual benchmark uses the previous RC.5.2 night alley choreography with new environment details and actor tint/shadows; 216 frames, 480×854, 24 FPS, three repeated midpoint samples and three end samples. FFmpeg encodes MP4, not an internal export test. Imported synthetic image pixel test and renderAt passed; full image upload/preflight/export not revalidated.
- Next: V5 Stable gate audit, not automatic stable promotion. Verify real Gemini, visual consistency and acting quality, actual app encoder, imported realistic imagery, HTTPS/high-resolution, security, collision and long projects. Keep user-visible profile/preview distinction. All V6 custom style prompt generator and lifecycle requirements (create, fix, enhance, polishing, archive/delete, versioning, rollback), V7 character prompt generator/visual library, V9 membership slots and V10 marketplace remain planned.

---

# Addendum v1.6.21 — RC.6.1 Official LivingToon Classic (release candidate)

Current application baseline: RC.6.1. The latest addendum supersedes only earlier baseline/status statements; all Custom Style/Character lifecycle, membership, marketplace and no AI API requirements remain.

- New immutable profile `livingtoon-classic@2` (official Classic v2); old `livingtoon-classic@1` remains recognized for pinned projects and is omitted from new catalog choices unless selected/locked. Do not silently migrate old projects. Auto chooses concrete compatible IDs from active catalog. Style DNA includes silhouette, natural anatomy, face, motion, environment, lighting, effects, palette and constraints. Artistically verified consistency remains a separate gate.
- New `FCLivingToon 1.0` renderer helper: `actor(g,x,y,scale,options)` wraps FCCharacter, `face(g,options)` wraps its 2.5D face with Classic defaults, `palette`, `room(g,t)` example 360×640 room and `parcel(g)` example local centered prop. Optional room/parcel, not a fixed background mandate. Custom compatible designs still allowed. Shared HTML batch parser injects helper and FCCharacter dependency locally; no external library. Existing embedded sources remain unchanged. Prompt carries exact contract for @2.
- Gallery cover generated from actual rendered frame; explicit on-demand 9s preview (embedded small WebM) is decoded locally, no autoplay/network, separate from selection. Other profiles remain schematic. Two sample portrait renders supplied as separate benchmark assets; full Character Library/profile generation remains V7. Full model sheet and independent custom rig compatibility not delivered.
- Demo: manually choreographed three-scene package story from RC.5.3 with Classic room/face/prop helper and added environment detail. 216 frames sampled at 24 FPS, 480×854; 3 repeated midpoint renders matched byte-for-byte; 3 additional end samples. MP4 encoded from browser-rendered PNGs with FFmpeg (not an app encoder regression). No assertion of Gemini fidelity or final artistic acceptance.
- Next RC.6.2 LivingToon Cinematic; V5 Stable remains gated on actual external AI, artistic benchmark, export, HTTPS/performance and security. V6 Custom Style Studio includes create/fix/enhance/polish, versioning, preview, archive/delete and rollback as specified in v1.6.20. V7 custom character visual library, V9 membership, V10 marketplace remain planned.

---

# Addendum v1.6.20 — Style Lifecycle & Non-destructive Polishing (planned)

Current application baseline remains RC.6. This addendum clarifies future V6 Custom Style Studio requirements; no application implementation or release status change. RC.6.1 LivingToon Classic and RC.6.2 LivingToon Cinematic remain next implementation milestones. Existing Style-First, character preview, membership, marketplace and browser-only rendering requirements remain intact.

## Template lifecycle (V6)
- FR-style-manage: My Style Library offers preview, edit metadata, repair, enhance, polish, version history, restore/rollback, duplicate, archive/delete and portable import/export. Keep the gallery compact with a contextual menu. Owner-editable custom styles only; official styles can be hidden from personal view, not deleted globally by ordinary users; marketplace assets may be removed from personal view or forked only when license permits. Official catalog updates are managed by authorized maintainers.
- FR-style-revision-prompt: Style Prompt Generator supports Create, Repair, Enhance and Polish modes. User supplies change brief and optional references (sent to external AI by user). Include existing versioned Style DNA, compatible rig/helper contract, current constraints, requested edits and preserve-list. Repair addresses concrete failures; Enhance adds capabilities; Polish refines visual/acting quality without silently redesigning the style. Manual metadata edit need not invoke AI. Return a complete structured candidate package, not an unvalidated patch; preserve asset identity and immutable prior versions. No AI API or server rendering.
- FR-style-review: validate candidate schema, dependencies, compatibility, security and deterministic preview before commit. Show before/after cover and animation from actual render, summarize changes, and highlight incompatible character/engine changes. User can reject, retry or approve; failed validation or cancellation leaves current version untouched. Cover required, preview video 5–10s recommended. No guarantee of artistic quality from technical validation alone.
- FR-style-versioning: approve creates a new immutable version of the same style ID; no additional active custom slot for revisions. Keep previous versions available subject to a defined retention/storage policy and preserve all project/purchase dependencies. Rollback selects a prior immutable version as current; new projects use selected current version. Existing projects remain pinned to their saved version unless user explicitly migrates; migration checks compatibility and marks affected storyboard/animation stale without destroying old work.
- FR-style-delete: archive/remove from active library with confirmation, dependency summary and recoverable trash as the default; release one active custom slot only when asset becomes inactive. Restore requires available quota when membership enforcement is introduced. Permanent deletion permitted only if no retained project, entitlement, marketplace listing or other dependency requires the version, and subject to retention/license rules. Preserve version snapshots and required assets for old projects; never silently replace missing style with Auto. Exact retention and storage limits are open product decisions. Local V6 library precedes server-side V9 entitlement enforcement.
- FR-style-marketplace: in V10 seller can submit updated version for review or unpublish listing; never overwrite sold versions or revoke existing buyer rights merely because the seller deletes/archives a personal asset. Notify or offer compatible updates according to license; explicit buyer/project migration. Admin moderation, access control and audit log required. Duplication consumes a new slot for independently saved custom assets; retries, edits, revisions, previews and rollback do not.
- Reuse the same non-destructive lifecycle patterns for Character Library in V7, with actual rig profile image mandatory and optional short motion preview; never silently change character identity.

## Acceptance targets (planned, not yet tested)
1. Create style v1; revise to v2; reject invalid v3; v2 remains active and v1 projects still render with v1.
2. Compare actual previews before approving; rollback selects v1 without erasing v2; edit/retry/revision uses no extra custom slot.
3. Archive a custom style, free its active slot, restore if quota permits; old projects retain exact pinned dependencies; hard delete blocked when referenced.
4. Ordinary users cannot delete global official templates, edit other creators' assets, or fork restricted assets. Marketplace unpublish does not remove prior buyers' licensed versions.
5. Explicit migration checks compatible character rigs and helper versions; previous rendered code preserved until replacement passes validation.

---

# Addendum v1.6.19 — RC.6 Style-First Architecture

Current baseline: RC.6 (release candidate, not V5 Stable). This addendum takes precedence for creative setup and style selection. All previous natural anatomy, no-robotic motion, dense anchored tremor, visual identity, membership, ownership, marketplace, local rendering and security requirements remain in force.

## Implemented in RC.6
- FR-style-first: new project starts with a visual style gallery before the brief. Four cards: Otomatis, LivingToon Classic, LivingToon Cinematic, Motion Graphics. Three concrete profiles are initial versioned creative specifications, NOT finished official templates or validated artist-quality renderers. Covers are original schematic SVG illustrations, not actual animation captures. The original global visual-style dropdown is hidden while Style-First is active; template video (AIDA, PAS, etc.) remains the narrative structure, independent from visual style.
- FR-style-DNA: immutable-by-version catalog keys `livingtoon-classic@1`, `livingtoon-cinematic@1`, `motion-graphics@1`. Each profile includes character type compatibility, character design/anatomy, acting/motion, environment, lighting, camera, emotion/impact FX, typography, palette, transitions and prohibitions. Existing universal core remains unchanged (FCCharacter 1.5, FCActing 1.1, FCEmotion 1.2, FCMotion, FCEnvironment). Profiles do not introduce style-specific renderer code yet.
- FR-style-auto: Auto AI selects an exact concrete catalog ID in `creativeSettings.styleProfile` per narrative idea; selection of an idea locks its profile before storyboard. Manual/off mode resolves Auto in the storyboard response. Manual style selection is fixed before ideation and cannot be silently overridden. Global visual style derived from the chosen profile. Explicit nonconflicting options such as brand colors, language, narrative structure, timing and CTA remain intact. Dynamic shot, mood and expression still adapt to the story.
- FR-style-compatibility: initial LivingToon profiles allow human, stickman, brand mascot or no-character; text custom characters may be requested but rig compatibility is unverified. Motion Graphics is character-free. Unknown IDs or contradictory character type combinations rejected atomically during import. Animal/robot options are not covered by these initial profiles; expansion and actual character asset/rig compatibility are planned, not implemented. Show resolved profile on idea cards and lock status in gallery.
- FR-style-lock: idea/storyboard/animation/background prompts carry matching catalog specification; storyboard response must preserve the exact locked ID. All batches reuse same profile version. Changing profile with existing storyboard/code requires confirmation and marks previous work stale; old code preserved until new storyboard accepted. Batch import/generation and existing export guards prevent accidentally using stale setup. Stored profile ID and effective settings survive backup/compact normalization; no key/schema-version change. Keep version keys immutable in future and retain old versions; no in-place reinterpretation of prior profile IDs. Current catalog versions are bundled in app, not embedded full style package in each backup.
- FR-legacy: prior project JSON without styleProfile continues on legacy mode, without changing code, signatures or style. Explicit opt-in to Style-First requires rebuilding storyboard. Existing renderer, encoding, sandbox, copy/paste and one HTML per batch retained.

## Planned official templates and style/character creation
- RC.6.1: official LivingToon Classic, actual rig/model sheet and artistic rules, natural anatomy and wrist, object-aware grip, natural face perspective, local emotion FX, no robotic movement; actual cover/preview from renderer; benchmark real AI results against reference. RC.6.2: LivingToon Cinematic with believable perspective, imported/local background option, light/shadow matching, atmosphere and coherent cartoon identity. Neither official template is complete in RC.6.
- V5 Stable gate: validate external AI end-to-end on representative styles, visual consistency and quality, high-resolution/long export, WebCodecs HTTPS, browser clipboard/storage and production security. No stable claim based only on fixture results.
- V6: modular CSS/JS/engine and **Custom Style Studio / Style Prompt Generator**. User provides name, text, image/video reference or both; references are supplied to external AI by user. Generate one copyable prompt, AI returns one versioned structured response (proposed `framecraft-style-1.0` schema: ID/name, Style DNA, constraints, allowed variations, compatible rig/engine capabilities, optional style renderer, preview spec). Validate schema/size, reject unknown or incompatible capabilities, isolate executable code, preview actual rig/renderer in sandbox, then save into My Style Library. No auto-save until validation and user approval; retry without consuming another slot. Style cover required from actual output; 5–10s video preview recommended. UI gallery filters compatibility; choose style before creating animation. User can edit/duplicate versioned style, use it again or publish after moderation. Custom renderer is optional, not mandatory; no external AI API, network execution or server rendering.
- V7: **Custom Character Studio / Character Prompt Generator**. Name, text/reference, compatible style, description of silhouette/proportions/face/hand/equipment/outfit/palette/personality/acting; prompt → external AI → versioned Character DNA + reusable rig → validate → preview → save. Proposed separate schema `framecraft-character-1.0`; exact schema/API to be defined in V7. Mandatory actual-rig profile image, optional 3–6s video, full-body/pose/expression previews recommended. Selected character IDs and immutable versions remain consistent across batches; compatibility checks, explicit consent to significant style adaptation, no silent redesign. Distinct characters and styles are separate assets. No character image/video regeneration by Framecraft AI API.
- V8: composer/timeline, audio/narration/music. V9: PHP/MySQL or chosen cPanel-compatible backend, admin, membership, secure server-side quota enforcement; IndexedDB/local cache as appropriate. V10: Character & Style Marketplace, licensing, moderation, asset versions, creator ownership, revenue sharing and purchases. Active slot quotas (proposal Free 1+1, Creator 5+5, Professional 10+10, Studio 50+50); retry not an extra slot, purchased assets separate, downgrade prevents new creation not deletion, cover/preview not extra slots. Fees and packages not final. Marketplace not implemented in RC.6.

## Acceptance and evidence
- Chromium synthetic AI fixtures: default Auto plus 3 selectable profiles; AI idea import, concrete style IDs, manual preservation, invalid ID/character rejection atomically; locked storyboard mismatch rejected; 4 scenes / 12 s split 3+1 with identical versioned DNA; manual/off modes pass and no-narration empty; compact roundtrip; confirmed style change preserves code and blocks stale batch. RC.5.3 legacy backup imports with existing code identical. No pageerror in tested flow.
- Source syntax checked; deployment ZIP must contain root `index.html` byte-identical to standalone. This release changes catalog/prompt/state/UI, not renderer or encoder. Actual AI provider, artistic template parity, real clipboard/storage, WebCodecs HTTPS and high-res/long export remain open. Cover art intentionally schematic. No custom style creator or character creator yet; roadmap stages explicit.

---

# Addendum v1.6.18 — RC.5.3 integrated acting candidate

Current baseline RC.5.3; this supersedes earlier implementation status only for the features explicitly described below. All earlier product requirements and planned assets/marketplace/membership retained.

# RC.5.3 — Integrated Character Acting candidate

## Changes
- FCActing 1.1 adds `walk(t,{at,duration,from,to,ground,stance,steps,lift,bob})`, a finite deterministic level-ground walk cue. Alternating foot swing arcs and planted world-coordinate stance feet, exact final stance, bob, lean and arm-swing cues. Caller supplies leg IK and verifies reach. Not a universal locomotion or physics solver.
- FCCharacter 1.5 adds `solvePair` and `drawPair` for authored rectangular rigid-object edge contacts. Solves both wrist targets, rejects blocked/unreachable or badly oriented contact, then draws both arms, one object and front grip silhouettes. Does not automatically search whole-body positions, solve articulated fingers or check arbitrary prop geometry/continuous collision. Existing single-arm spatial solver, wrist contour, face and equipment retained.
- New prompt guidance for thought → gaze → action → contact → reaction → settle, stable foot plants, object ownership and state continuity across cuts. New library markers fc-acting-v11 and fc-character-v15; previous markers recognized. FCEmotion 1.2 dense anchored tremor unchanged. No UI, schema, encoder or backend changes.
- Manual 3-scene benchmark: LivingToon — Paket tertinggal. Walk toward parcel, crouch and lift with two hands, look toward friend and friend responds with smile/gesture. Same scene coordinates and global cue time across scene boundaries. Procedural background. Visual review corrected knee posture, mirrored gesture and framing. Demo is illustrative, not Gemini output or proof of artist-quality natural movement.

## Verified in Chromium
- Batch prompt advertises FCActing 1.1 and solvePair. One HTML imported; runtime preflight succeeds; all 3 scenes enter Preview. Library injection markers verified.
- 219 scene/time samples (3 × 73, 24 FPS inclusive) rendered without exception; repeated timestamp pixels matched for each scene. 991 fixed-stance comparisons on walk test, deterministic re-sampling, final stance exact; impossible paired target rejected. Scope limited to tested cues.
- RC.5.2 raw source imported with new helper and 219 samples rendered; legacy RC.5.3b embedded code and marker preserved byte-for-byte on normalization.
- App MP4 MediaRecorder export: H.264, 480 × 854, 216 decoded frames, 8.963833 s vs target 9 s; FFmpeg -xerror decode returned 0 without errors for final demo. No pageerror recorded in primary test.
- cPanel archive contains root index.html byte-identical to standalone, verified.

## Open quality gates
- Natural walk/acting remains stylized, manually staged; no universal foot grounding on stairs/slopes, continuous collision or automatic hand-transfer/prop physics. Pair helper uses fixed grip silhouettes. This benchmark does not cover crying, complex dialogue, hand-to-hand transfer or all gestures. Visual comparison to user's reference and real external-AI results remain necessary. WebM, HTTPS, high-res/long exports, real clipboard/storage and production security not re-tested. Prior MediaRecorder timing issues cannot be considered globally resolved by this result.
- RC.5.3 is an integrated candidate, not V5 Stable or completion of all artistic requirements. LivingToon provisional style family and universal acting pattern retained. Mandatory profile from actual rig + optional 3–6s preview in V7, custom styles, custom characters, membership quotas, marketplace, revenue sharing, modular architecture remain requirements/planned.

---

# Addendum v1.6.17 — RC.5.3c/d updates

Current application baseline: RC.5.3d (targeted wrist/grip/facial polishing and dense anchored tremor). Supersedes only earlier implementation status for these changes. All previous requirements retained.

# RC.5.3d — Wrist, Grip & Facial Acting (targeted polishing)

## Implemented
- FCCharacter 1.4: bounded cubic wrist transition follows the final forearm axis and hand tangent; matching width and same-color fill overlap eliminate the abrupt round wrist termination in rig drawing. Existing IK bone lengths, bend and collision solver retained. Visual wrist smoothing is not separately collision-tested.
- Three optional grip silhouettes (`edge`, `cylinder`, `pinch`) with `held.gripType`. The existing held prop offset, dimensions, rotation and bounds remain authored, and solver still rejects blocked targets. New low-level `contactArm`/`finishGrip` lets an authored pair of arms share one prop, with rear arms drawn before prop and front hand silhouette after prop. It is not a general two-hand IK or finger physics solver; caller must validate poses and contacts. Grip silhouettes have fixed shapes, not automatic surface-fitting articulated fingers.
- `faceDetail:true` with white eyes enables lower eyelid shading; cold preset gets tense brows and smaller pupils; clenched expression uses clipped tooth lines, chin creases and bounded jaw motion in projected face coordinates. Existing projection and cap retained.
- FCEmotion 1.2 keeps RC.5.3c dense 3.9–5.42 cycle anchor waveform and 73 samples; fallback also denser. Stable phase, bounded positive amplitude, fixed relative endpoints. Update injection marker to `fc-emotion-v12`; old v1/v11 and character v1/v11/v12/v13 remain recognized. New character marker v14. New batch prompt describes helpers and limitations. No changes to encoder, UI or data schema.
- Fix packaging: ZIP contains `index.html` at root, byte-identical to standalone. RC.5.3c ZIP used standalone filename at root.

## Verified
- Chromium: raw batch import, preflight, preview; prompt advertises FCCharacter 1.4 and FCEmotion 1.2; both correct library IDs injected. 73 scene samples (0–3 s at 24 FPS inclusive), repeated timestamp pixel equality; no app pageerror.
- 17,593 point checks (241 timestamps × 73 points) on stationary straight anchor: no tangential drift, sign reversal or endpoint offset; 8 extrema in test waveform. Not a proof for changing arbitrary silhouette topology.
- Manual two-hand box / cold face demo, plus actual helper render sheet of edge/phone, cylinder/cup and pinch/pencil with solver-backed single arms. Visual inspection of screenshots. Manual authored demo, not Gemini output; artistic acceptance not established.
- MP4 via app MediaRecorder: H.264 480×854, 72 decoded frames, 2.969100 s vs 3 s target; FFmpeg -xerror decode passed.
- Regression: RC.5.2 raw source imported and 219 scene/frame samples rendered with new character helper.
- Old project normalization preserved embedded RC.5.3b source byte-for-byte and its legacy emotion library ID.

## Open work / scope limits
- Full RC.5.3 and V5 Stable remain open: generic two-hand constraint solving, continuous collision, articulated finger contacts, expanded emotional acting, artistic benchmark, Gemini real responses, HTTPS, production security and high resolution / WebM regressions. Face and body remain stylized 2.5D. No claim that all unnatural poses or intersections are eliminated. LivingToon provisional style specification: round/big head, thin dark limbs, seamless wrists, expressive face, contextual grip and local emotion FX, adaptable to illustrative or realistic environments; universal acting patterns are shared helpers, not restricted to this style. Character profile from actual rig mandatory; optional lazy 3–6s preview, V7 planned. Marketplace, membership quotas and custom assets retained; no new UI, DB or marketplace feature.

---

# Addendum v1.6.16 — RC.5.3b implementation

Current application baseline: RC.5.3b (targeted anchored tremor). The earlier v1.6.15 planning status is superseded only for this patch. Full RC.5.3 and V5 Stable are not complete. LivingToon remains a provisional style name. Character profile image and optional actual-rig short preview remain requirements for V7 Character Studio/Library and future marketplace, without extra quota usage. Preserve all prior custom style, character, membership and marketplace requirements.

# RC.5.3b — Anchored Contour Tremor

## Implemented
- FCEmotion 1.1: explicit `anchors(t,m)` callback returns up to 32 unique stable IDs with 2–128 local points each. `arc(cx,cy,rx,ry,start,end,rotation)` supplies a rotated ellipse arc; `strokePoints(points,t,intensity,id)` samples 49 positions at fixed relative parameters. Spatial phase is fixed per ID; amplitude has a positive bounded time-varying envelope, no phase travel, no animated center or length, no tangential motion. Endpoint offsets are zero. Caller must provide stable pose-attached paths outside the actual actor/prop silhouette, with consistent point order and clearance; this is not an automatic semantic anatomy tracker.
- `draw` uses the same pure local-time motion values for the actor and anchors. The demo's 13 explicit paths follow head rotation, shoulders, elbows, shared box/grip position and legs. No independent scrolling, background shake, or animated opacity modulation. Existing auto-alpha silhouette fallback retains compatibility and now uses stationary spatial phase, but contour topology/segmentation can still shift as the pose changes. Explicit anchors recommended in new batch prompts. Existing embedded FCEmotion 1.0 sources retained on import; regenerate a batch to use the new helper. No other renderer/encoder or character anatomy changes.

## Verified in Chromium
- Fresh app loads, batch prompt advertises FCEmotion 1.1, new raw HTML imports with `fc-emotion-v11`, preflight completes and preview opens; no pageerror.
- Static path: 241 timestamps × 49 points = 11,809 point checks; no tangential drift, phase/sign reversal or displacement exceeding 3 logical px, fixed endpoints. At all 241 timestamps, all 13 demo anchor IDs and endpoints match their pose-attached paths. These checks are not optical flow on arbitrary AI assets.
- 73 rendered scene samples (0–3 seconds at 24 FPS including endpoints), same-time pixel equality after another timestamp; zero-intensity motion returns all zero. Visual inspection of the generated demo screenshot.
- MP4 via app MediaRecorder: H.264, 480×854, 72 decoded frames, 2.973100 s vs 3 s target; FFmpeg -xerror decode passed. Manual demo, not Gemini output. No WebM, real HTTPS/clipboard/storage or high-resolution regression in this targeted patch.
- Standalone interactive preview: checkbox off/on tested, no pageerror.
- ZIP root index.html byte-identical to standalone; CRC verified.

## Open work
- Full RC.5.3 (seamless wrist, object-aware grip, two-hand coordination, expressive face, broader emotion FX) still planned. Artistic acceptance remains with user; auto silhouette fallback may remap, arbitrary custom rigs must provide their own correct anchors. Existing embedded old library does not change automatically. No claim of general collision-free or nonrobotic motion.
- Character profile and short preview requirements from PRD v1.6.15 retained for V7: mandatory actual-rig profile per asset version; optional 3–6 second preview, lazy playback, no extra slot consumption. No Character Library UI, DB or marketplace implementation here. Actual Gemini, HTTPS, production security and final V5 Stable gates remain open.

---

# Addendum v1.6.15 — Stationary contour tremor & visual character identity (requirements audit)

Status: requirements/planning only. Application baseline remains RC.5.3a; no code or renderer changes in this revision. Full RC.5.3 and the V5 Stable gates remain open. Preserve all previous product, membership, custom style/character and marketplace requirements.

## RC.5.3b — Anchored Contour Tremor (proposed next targeted patch)
- Audit source: RC.5.3a `FCEmotion.strokes` and the actual three-second tremor demo. The spatial phase in `sin(u*tau*(1.6+span/17)+phase)` advances with local time, so wave crests travel along each stroke even when the nominal center does not move. Contour extraction is rebuilt from the current alpha mask; arc-length segmentation can also shift when the silhouette changes. This explains the reported crawling/snake-like appearance. Frame sampling and source inspection, not a measured optical-flow analysis.
- FR-tremor-anchors: use stable per-body-region anchors on head, shoulders, arms, hands, legs and held prop as appropriate. Maintain attachment to the animated silhouette and its local tangent/normal; strokes float at a small offset without crawling tangentially, orbiting or sliding between regions. Do not independently animate stroke center, length or spatial phase along the contour. Avoid unstable remapping when silhouette topology changes; use pose-attached anchors or persistent local contour correspondences, not history-dependent frame accumulation.
- FR-tremor-standing-wave: fixed spatial wave shape/phase per stroke, time-varying amplitude and small bounded normal displacement, varied per region; stationary endpoints relative to their anchors. No repeated traveling phase, scrolling dash, blinking/rapid flashing, or whole-screen shake for localized tremor. Keep body acting organic and asymmetrical; feet and grasped object remain logically connected. No unnecessary FX when intensity zero.
- QA: inspect stationary actor and moving/turning actor; verify stroke identities and endpoints remain attached, no net tangential drift on a static silhouette, no visible crawling or snapping during movement, repeated timestamp pixel consistency, intensity zero, preview/export parity and subjective visual approval. Preserve deterministic synchronous rendering and one HTML per batch. Do not claim implementation or test pass before actual work.

## Character visual identity — mandatory for future Character Studio / Library / Marketplace
- FR-character-profile: each official, custom, imported or marketplace character version has a recognizable profile image generated from the actual saved rig/design (not unrelated AI concept art). Default portrait 1:1, proposed 512px, clean background, face readable, characteristic clothing/accessories visible. Optional full-body thumbnail/model sheet. Consistent image generated on import/save/publish, user can select a representative pose and regenerate; no extra required AI prompt or server rendering. Legacy missing previews use a clearly marked temporary placeholder until regeneration.
- FR-character-motion-preview: optional short 3–6 second silent loop from actual saved rig, showing natural gaze/head movement, expressions, hand gesture and pose; avoid robotic repetition. Play on deliberate tap/hover where appropriate, never autoplay all cards, respect reduced motion and provide static fallback. Generate locally with the same deterministic renderer; if video unsupported, interactive canvas or static preview remains available. Clip duration/resolution are suggested defaults, not final commercial limits.
- FR-character-card: profile image, name, style family and concise identity; selected state and quick detail preview. User can distinguish similar characters visually and choose one or more compatible rigs for a project. Marketplace listing previews must represent actual purchased asset version. Preview assets are derived data attached to character ID/version; editing design or rig marks old preview stale. Preserve purchased/archived version previews; profile image and preview do not consume extra custom asset slots. Store metadata and thumbnails separately from animation source, lazy-load and cache; later use IndexedDB and server storage as appropriate. No account/DB or Character Library implementation in this PRD revision.
- FR-style-independence: retain provisional LivingToon identity as distinct style family, while natural gestures, anatomy, grip, acting and anchored emotion FX are universal compatible helper patterns, not hardcoded to LivingToon.

---

# Addendum v1.6.14 — RC.5.3a localized emotion FX

Baseline: RC.5.3a, targeted tremor fix. Full RC.5.3 remains planned. User requires natural gestures, contour-aware effects, logical hand/prop contact, expressive face and body. LivingToon is a provisional internal style family name, not cleared trademark. Natural movement principles are universal, not exclusive to that style. Separate visual identity from reusable acting core; preserve Custom Character/Style Studio, marketplace and membership plans.

# RC.5.3a — Contour-following tremor (targeted patch)
- New optional FCEmotion 1.0, injected into fresh shared HTML batches referencing it. No UI or renderer/encoder changes. Existing embedded character helpers retained.
- FCEmotion.draw renders a transparent character/prop layer, derives a downsampled alpha silhouette, dilates the mask, traces external boundaries, smooths them and draws separated wavy strokes with local normals, varying phase, intensity and length. This is not fixed world-space decoration. Character/held prop drawn above FX. Stable local bounds, padding and transparent actor layer required. Approximate sampled contours may change discretely as silhouettes change; holes excluded. No automatic collision or facial animation guarantees.
- Pure FCEmotion.tremor local-time channels: head, shoulders, lean, hip, grip and jaw; intensity zero disables effects. Caller coordinates pose and grip; demo uses shared box/hand coordinates and fixed foot anchors. No changes to general FCCharacter anatomy or grip solver in this patch.
- Chromium: prompt/injection, preflight, preview, 73 scene samples including endpoints (24 FPS), repeat pixel equality at identical timestamp after another frame, zero-intensity motion, no pageerror. MP4 MediaRecorder export H.264 480×854, 72 decoded frames, 2.988433 seconds; FFmpeg -xerror decode succeeded. Manual 3-second custom-drawn demo, not Gemini or generic FCCharacter fixture.
- Remaining: full RC.5.3 seamless wrist, object-aware grips, expressions, two-hand IK, LivingToon template, broader artistic approval, high-res performance, WebM regression, actual Gemini, HTTPS and production security. No claim of nonrobotic motion for arbitrary custom code.

---

# Addendum v1.6.13 — RC.5.2 Hand Logic, Occlusion & Collision Polishing

**Baseline:** V5 RC.5.2, 9 December 2026. This release candidate responds to the user's sample of an arm crossing in front of the torso with an implausible elbow bend. Core rendering remains client-side, single HTML per batch, no AI API/backend. The earlier product requirements for marketplace, custom styles/characters, membership quotas, versioning and modular production architecture remain unchanged.


- FCCharacter 1.3: new constrained `draw` path uses a stable outward elbow branch per anatomical side; downward reaches require a minimum downward upper-arm component. Default flex limit 2.18 rad (~125°), wrist 0.90 rad (~52°); bone lengths preserved. Low-level legacy `ik`/`arm` still available and unchanged. `solveArm` searches a deterministic bounded angular grid, refines candidates, returns corrected end, grip, plane, held bounds, or blocked. `draw` throws on blocked rather than drawing an invalid arm; sampled import preflight can catch such runtime errors.
- Explicit front/side/back whole-arm layer; back arms behind backpack/torso, front/side after torso, head on top. Front overlap can be intentional (e.g. strap), not a 3D intersection test. Conservative projected head, side torso and backpack (side/back) colliders, plus explicitly supplied circle/rectangle props by depth plane. Shoulder attachment has an intentional exit allowance. Hand checked by approximate swept-shape capsule at each requested time. Not per-finger collisions or mesh physics.
- Held prop bounds and callback attached at corrected grip; prop drawn before hand, overlap at gripping hand intentional. Hand arc helper, deterministic local-time quadratic path with eased timing. New prompt explains planes, correct contact, declared obstacle bounds, and safe target correction. No new UI, no backend, existing embedded helpers preserved; fresh shared batch uses fc-character-v13. Arbitrary AI drawing code/custom rig is not automatically protected.
- Chromium: 324 sampled targets across two sides and three planes with a circle obstacle; all had a valid candidate, 288 corrected (deliberately difficult grid); independently checked lengths, elbow side, flex, circle collision and deterministic repeated result. Impossible obstacle covering the shoulder correctly returned blocked. Six pose gallery rendered. All 219 demo time samples (three scenes, 0..72 inclusive at 24 FPS) rendered without exception. This does not prove continuous collision-free trajectories, no pose jumps, or subjective natural acting. Existing 9,000 FCActing samples, planar IK tests, preflight/preview, compact round-trip, manual profile lock, AI/manual/off workflow and legacy import fixture passed; no pageerrors in these tests.
- Manual 9-second night-alley demo, strap-like front gesture and phone attachment; same reference character, not Gemini output. MP4 H.264 480×854, 211 decoded frames versus target 216, 9.233033s; WebM VP8 480×854, 72 decoded frames, 3.149099s. FFmpeg framehash decode completed with -xerror for both. MediaRecorder fallback still has frame-count/duration drift; no frame-exact guarantee, encoder unchanged.
- ZIP root index.html byte-identical, CRC checked.

## Open gates and acceptance requirements
No general 3D collision, arm-arm collision, full per-segment depth switching, continuous collision detection, arbitrary prop inference or individual fingers/cloth simulation. Conservative correction can move a grip away from desired target or cause visible jumps near boundaries; use safe staged arcs, explicit planes and review preview. Artistic acceptance, actual Gemini, HTTPS/cPanel, WebCodecs, real clipboard/storage, long/high-resolution rendering and production security remain open. RC.5 background import retained but not rerun. Release candidate, not V5 Stable.

Next: visual review of corrected hand movement, then final V5 quality audit. Do not claim stable until the export, real-AI and artistic gates are addressed. V6–V10 roadmap unchanged.

---

# Addendum v1.6.12 — RC.5.1 Organic Motion & Character Acting

**Baseline:** V5 RC.5.1, 9 December 2026. Release candidate, not Stable. Preserves RC.5 environment, RC.4.2 anatomy/equipment, Smart Auto, prior template/character library, marketplace and membership quota requirements. This is a motion quality iteration prompted by the robotic, slow repeated head-turn sample in RC.5.

## Implemented
- `FCActing 1.0`: optional self-contained helper injected into new shared HTML when referenced, using `fc-acting-v1` marker. Pure local-time samplers; no animation clock or prior-frame state. Existing stored source remains untouched. `turn(t, options)` returns FCCharacter-compatible head yaw/pitch/tilt, gaze, lean, weight shift, crouch, head offset, blink and breathing plus progress/reaction channels. Five default action durations: startled .24 s, curious .43 s, conversational .58 s, suspicious .78 s, dramatic 1.25 s. Eye lead .075–.19 s and body delay .13–.23 s by default; adjustable duration/lead/delay/intensity, bounded angles, anticipation and short damped settle. Timings are creative starting points, not guarantees of biomechanical realism. `gesture` samples a target move/hold/optional return; `beat` interpolates sorted scalar keyframes; `blink` uses explicit event times; `settle` finite decaying offset. Custom rigs may consume numeric values; no dependency on a specific visual template. Stillness and calm motion supported.
- Idea, storyboard and batch prompts now request motivated attention shifts, short varied action beats, eye/head/body/hand staggering, pose holds, reaction-based facial changes, asymmetrical gestures and planted feet. Avoid robotic sweeps, constant idle bounce, repetitive head turning and unrelated shake. Preserve manual style/tempo/energy, no-character mode, CTA and single HTML contract. No new UI controls. AI determines actual choreography, not forced helper use. Motion library is optional and does not automatically improve arbitrary AI-produced code.
- Manual night-alley benchmark, same procedural location and rig as RC.5: scene 1 startled turn (.24 s) and grip pose; scene 2 curious (.43 s) and suspicious (.78 s) turns, pause between and shoulder framing; scene 3 conversational turn (.48 s) and phone gesture (.38 s), holds. Uses existing actual worldGrip for phone. Not an AI-generated sample. Rigid cap stays fixed to head, backpack follows torso as before. Independent flexible cloth/strap simulation and arbitrary accessory follow-through are not implemented; prompt guidance only. No walk-cycle/contact solver expansion or new facial anatomy.

## Validation and remaining gates
- Head/eye/body sequencing, preset timing, gesture hold/return, blink and 9,000 finite bounded repeatable timing samples; existing planar IK test, profile lock, compact source, sampled preflight, preview and MP4/WebM decode passed in Chromium. Three narrative modes and legacy import fixture passed. MP4 216 frames 480×854 duration 9.120233 s; WebM 72 frames duration 3.048099 s. Framehash decode succeeded; null muxer reported non-monotonic DTS warnings for MP4 fallback. Encoder unchanged, precise timing is still open. Artistic quality and user approval cannot be inferred from numerical tests. Real Gemini, physical anatomy, flexible equipment, visual reference parity, long/high-resolution export, HTTPS/clipboard/storage/WebCodecs, security remain open. RC.5 background import retained; image import end-to-end not rerun this release. Next: user reviews benchmark and final quality audit before V5 Stable; V6–V10 roadmap unchanged.

---

# Addendum v1.6.11 — RC.5 Hybrid Cinematic Visual Engine

**Current baseline:** V5 RC.5, 9 December 2026. All previous requirements, roadmap for custom styles/characters, quotas, licensing and marketplace remain in force. RC.5 is a release candidate, not V5 Stable.

## Implemented scope
- `FCEnvironment` 1.0 optional host-injected, version-marked helper for shared HTML batches. `background`/`cover`: image cover crop, zoom, focus and approximate blur; `shadow`: elliptical contact and elongated cast approximation; `glow`: radial screen blend; `fog` and `rain`: bounded deterministic time-driven effects; `vignette`, `grade`: compositing overlays; `camera`: 2D transform; `layer`: parallax translation and isolated draw order/blur; `characterLight`: directional FCCharacter gradient parameters. No 3D mesh, physically based lighting, volumetric simulation, auto depth map, automatic occlusion or photographic generator. AI must direct framing, layer order, perspective matching, and draw foreground occluders. Existing FCCharacter 1.2, FCMotion, manual locks and one HTML batch contract retained.
- Adaptive creative direction in animation prompt; no forced cinematic look for minimalist/flat styles, no effect overload. No external URLs; all pixels drawn into one Canvas 2D. Imported image decoding is gated before sandbox ready, preserving synchronous renderAt and capture. Asset is embedded at batch parse; initial draw can use fallback during decoding. Failed decode reported as scene error. Import path statically checks for FCEnvironment.background call if a draft selected; this cannot establish correct use in every scene.
- Optional collapsed Environment/background panel on batch prompt screen: copy separate background image prompt, choose local JPG/PNG/WebP, preview, remove draft. File max 10 MB, decoded max 24 MP (checked after decode), resampled longest side max 1440, flattened to JPEG, base64 data URL max 350,000 characters. One background per current batch; intended for scenes sharing a location. Draft is session-only, cleared on project replacement or switching batches, not committed until successful batch preflight. Source is self-contained after commit; no image bytes in AI prompt, no network requests. Existing code remains intact when draft changes or is removed; regenerate to change embedded background. Batch target signature includes draft identity. Committed images travel with project JSON and compact local source storage. Expanded JSON repeats source per scene; localStorage quota and 20 MB project import limit remain, so backup frequently and keep image assets small. Persistent asset library, multi-image per scene, per-location mapping, IndexedDB, background depth segmentation and reusable asset management remain planned.
- Canonicalize empty Story Bible for scene code fingerprints to prevent false stale flags after JSON round trip. Accept prior raw/empty Bible stamps when semantically unchanged; actual edits still invalidate.

## Test scope and gates
Manual procedural night alley fixture, three scenes, 9 seconds, using helpers and RC.4.2 rig; image fixture verifies local file input, prompt metadata, asset injection, capture colors, backup/compact round trip and MP4 export. Not an AI-generated background or evidence of photorealistic output. Simulated responses, Chromium MediaRecorder/FFmpeg. Real Gemini, imported photographic composition/artistic approval, high-resolution and long exports, HTTPS/clipboard/local persistence, WebCodecs, security and physical depth/lighting accuracy remain open. Next: V5 final validation before stable, then modular architecture (V6), custom characters (V7), composer/audio (V8), membership/database (V9), marketplace (V10).

---

# Addendum v1.6.10 — RC.4.2 Equipment & Accessory Fix

**Baseline:** RC.4.2, 9 December 2026. Supersedes RC.4.1 as current release candidate. RC.5 Hybrid Cinematic Visual Engine remains next; all earlier product and marketplace requirements preserved.

## Implemented
- `FCCharacter` 1.2, marker `fc-character-v12` for newly imported shared HTML. Embedded v1/v11/v12 markers recognized; existing source kept intact. Generate a new batch to upgrade equipment. Existing FCMotion, anatomy constraints, expression and preview/export contract unchanged.
- Replaces screen-space cap crown and shifted visor with fitted spherical crown (front higher than back) and curved visor sampled in head-local coordinates and orthographically projected using the same yaw/pitch as face. Crown and visor use projected silhouette hulls; approximate depth visibility rejects rear samples. Thickness, panel seams, stitching, color and directional gradient shading. `cap` accepts color string or object: color, brimColor, brimLength (16–32 logical units), highlight, shadow, seamColor, underside, brimHighlight, brimShadow. No full mesh/z-buffer or physically correct occlusion; visible eyebrow can be covered by brim depending on angle. This is a baseball-cap helper, not a universal hat model.
- Backpack no longer flips at headYaw=0; independent torso `bodyYaw` (±1.48 rad, default .45), lean, stable anchor, pocket and straps. Optional string or {color,pocketColor,strapColor}. Torso remains planar; no full backpack turn-around, collision, cloth or strap physics.
- `equipmentAnchor(x,y,z,yaw,pitch)` provides projected x/y/depth from head-local units (reference head radius 48), for custom glasses, hats, hair and equipment. AI must apply scale, tilt, placement and depth/layering for custom assets; no built-in rig for all equipment. Held equipment uses existing actual grip coordinates from IK. Prompt describes new contract; no additional UI, one HTML per batch, no API/CDN/server rendering.

## Acceptance and open items
- Manual gallery: 15 yaw/pitch combinations; numeric/renderer sweep 205 combinations; verify uninterrupted attachment visually throughout turn, not just stills. Torso crop invariant under head yaw with fixed bodyYaw; legacy v11 marker retained. Demo uses existing procedural alley; not real Gemini. MP4/WebM exported and decoded; timestamp warnings in MP4 fallback null muxer noted in report. Artist approval, general equipment fitting, complete occlusion, performance at high resolution, real Gemini/hosting/clipboard/WebCodecs and production security remain open. RC.5 environment pipeline is unchanged/planned.

## Roadmap
RC.4.2 Equipment & Accessory Fix → RC.5 Hybrid Cinematic Visual Engine & creative audit → V5 Stable → V6 Modular Architecture & Custom Style Studio → V7 Custom Character Studio & Visual Library → V8 Advanced Composer & Audio → V9 Database, Admin & Membership → V10 Character & Style Marketplace. Preserve versioned Character DNA, Style DNA, reusable assets, membership quotas and marketplace plans.

---

# Addendum v1.6.9 — RC.4.1 Anatomy & Perspective; RC.5 Hybrid Cinematic plan

**Baseline:** V5 RC.4.1 implemented release candidate, 9 December 2026. **Next:** RC.5 Hybrid Cinematic Visual Engine, then V5 Stable after acceptance. Supersedes earlier RC.4 → RC.5 wording. All earlier product requirements including custom character/style, membership, quotas, ownership, versioning, admin and marketplace remain in this document.

## RC.4.1 — implemented scope
- New imports referencing `FCCharacter` embed 1.1 with marker `fc-character-v11`. Existing embedded v1 and v11 documents remain intact; both markers recognized; legacy FCMotion unchanged. One shared HTML per batch, deterministic renderScene, sandbox, local rendering and preview-first remain unchanged.
- Constrained planar two-bone IK preserves lengths, fixed bend branch and clamps flexion to 150° (zero = straight); arm maxFlex may be reduced; returned reachable/flex/bend report actual result. Wrist relative to forearm defaults to ±60° (1.05 rad) and adjustable up to 1.22 rad; reports wristClamped and actual angle. Author must keep bend stable and use returned grip for contact. Upper arm and forearm rendered as straight axes with short rounded elbow and tapered wrist; no arbitrary S-shaped forearm. Default hand scale .68; existing seven silhouettes retained. No complete 3D anatomical or shoulder constraint, finger articulation or collision solver.
- Face anchor orthographic projection on spherical head: headYaw ±1.48 rad, headPitch ±.45 rad; eye and brow anchors foreshorten, far-side features occlude, mouth follows perspective with stylized near-edge correction. Head shading uses directional gradient (lightX/lightY, skin/shade/highlight). Cap follows approximate head yaw, backpack behind torso (simple stylized accessory). Face is 2.5D, not 3D mesh or physical lighting; body is still planar, no 360° turn. Expression blending and independent gaze remain. Foot targets preserved when reachable; no guaranteed walk/foot lock or global collision avoidance.
- Batch prompt advertises the new helper controls and constraints; artist can choose custom code instead. No new UI controls; Smart Auto and explicit locks retained. Demo is hand-authored: head turn, face close-up and phone gesture on procedural alley. Not Gemini output; not a realistic background benchmark.

## RC.5 — agreed plan, NOT implemented in RC.4.1
Goal: stylized cartoon characters integrated into cinematic realistic/painterly environments, inspired by the supplied horror alley and night car references. Style family: Cartoon in Real World, Cinematic Horror, Urban Night Ride, Slice of Life, Emotional Night Scene, Mystery and Cinematic Motivation. Preserve cartoon identity, not mandatory photorealistic character.
- Environment sources: procedural Canvas; externally generated background image via copy prompt/import asset; reusable environment asset library. Photorealistic background not promised from Canvas code alone. No paid AI API, CDN or server rendering. Asset workflow needs offline/local asset handling, validated formats, size limits, deterministic readiness, safe transfer into isolated renderer, portable project/export, and provenance/licensing. Do not let generated code access account/database/network.
- Compositing: perspective, camera framing, layer order/occlusion, depth/parallax, contact and cast shadows, ambient color, rim light, color grading, depth of field and atmospheric effects (fog/rain/dust). Match light direction and contact plane; avoid pasted-on appearance. Character DNA, Style DNA and Environment assets remain distinct, versioned and reusable; custom rig and style remain supported. No forced generic rig.
- Acceptance: inspect close-up/front/three-quarter/profile, natural elbow/wrist, consistent bone lengths, object contact, body acting, expression readability and accessories; realistic world integration and occlusion, grounded shadows, light/color match. Compare actual Gemini results to user references, test without shake, walk and interaction, real hosting/clipboard, high-res/long render, preview/export, WebCodecs and security before public Stable. Artistic approval is separate from technical success.

## Roadmap (supersedes previous milestone order)
RC.4.1 Anatomy & Perspective → RC.5 Hybrid Cinematic Visual Engine & creative audit → V5 Stable → V6 Modular Architecture & Custom Style Studio → V7 Custom Character Studio & Visual Library → V8 Advanced Composer & Audio → V9 Database, Admin & Membership → V10 Character & Style Marketplace. Active custom character/style slots (proposed Free 1/1, Creator 5/5, Professional 10/10, Studio 50/50); purchased assets excluded from custom slot quota, downgrade does not delete assets. PHP/MySQL are proposed cPanel production architecture, not implemented.

---

# Addendum v1.6.8 — V5 RC.4 Natural Character & Acting Engine

**Baseline:** V5 RC.4, implemented candidate; not public Stable. **Next:** RC.5 creative polishing and validation. This implementation addendum supersedes the planned status of RC.4 in v1.6.7; commercial/product scope and roadmap V6–V10 remain unchanged.

## Implemented scope
- New optional `window.FCCharacter` 1.0 library, separate from legacy `FCMotion` 1.0. Automatically embedded in newly imported shared batch HTML referencing it, with marker `fc-character-v1`, before generated scripts. Embedded source makes adapted per-scene documents portable; old code and motion library unchanged. Existing compact source dedup and sandbox/export pipeline reused.
- Seven proportionate stylized hand silhouettes: relaxed, pointing, grip, fist, open, pinch, present. Palm silhouette overlaps tapered wrist; rounded elbow and curved forearm approach wrist angle. Scale, rotation, mirror, limb width configurable; default dark thin limbs inspired by reference direction, not a forced universal rig. Four-digit stylized design; wave can be choreographed using open pose; independent finger joints and pose morphs deferred. No imposed one-size ratio across custom styles.
- `FCCharacter.ik(root,target,upper,lower,bend)` returns elbow, end, reachable; two-bone geometry with reach clamping. `arm(ctx,root,target,options)` returns grip and angle; `hand(ctx,x,y,options)` renders silhouette. `draw` returns worldGrip/worldWrist in caller coordinates (before external camera transform); use for prop alignment, layering and contact. Grip is approximate and not a physics constraint. Planted foot targets maintained if reachable.
- `expression(from,to,progress)` interpolates face channels with easing: browInner/browOuter, eyeOpen, smile, mouthOpen, asymmetry, squint. Twelve mood presets; independent gaze, blink, head shape, dot/white eyes, mouth/teeth/tongue and optional tears. Face controls and `face` are reusable. `draw(ctx,x,y,scale,params)` supports headSize/headAspect, bodyWidth/bodyLength, legLength, armLength/armWidth, handScale, clothing, skin, ink, shade, lean, weightShift, crouch, breathing, headTilt, per-hand target/pose/bend/angle, and explicit foot targets. Optional custom art remains supported.
- Storyboard prompts carry character silhouette/proportion/hand/face/costume/personality and acting beats; batch prompt instructs natural wrist, asymmetrical expression, staggered action/reaction, actual contact and framing. Reuse helper when style fits, no forced character where user forbids. Existing Smart Auto, manual locks, one HTML per batch, preview first and toast preserved. No new settings or workflow step. Source remains standalone HTML until modular architecture milestone.

## Verification and remaining gate
See RC.4 test report. Chromium fixture verified seven silhouettes, twelve mood presets, numeric blend and IK, legacy RC.3 renderer, all narrative modes, compact roundtrip, autoplay and export (MP4 216 frames/9.032033 s; WebM 72 frames/2.983600 s). Demo is authored locally, not generated by Gemini. Artistically equivalent output, walk/cold/full acting benchmark, independent fingers, general-purpose rig or physical contact constraints are not claimed. RC.5 needs real AI outputs, human visual benchmark against user references, long/high-res, production security and hosting/device validation. No database, custom style/character studio, membership or marketplace yet; their requirements are retained below from v1.6.7.

---

# Addendum v1.6.7 — Product direction: Character & Style Creator Economy

**Tanggal:** 9 Desember 2026 · **Status:** perencanaan produk, belum implementasi.
**Baseline aplikasi:** V5 RC.3 (release candidate, bukan Stable publik). **Prioritas implementasi berikutnya:** RC.4 Natural Character & Acting Engine.

Addendum ini menjadi sumber keputusan terbaru untuk roadmap, perluasan scope, dan arah komersial. Addendum lama tetap dipertahankan sebagai riwayat implementasi; rencana RC.4/ V6–V8 yang berbeda di bagian historis tidak lagi menjadi roadmap aktif. Tidak ada perubahan source, deployment, database, atau hasil QA dalam revisi dokumen ini.

## A. Visi dan prinsip produk
Framecraft berkembang dari AI-assisted animation generator menjadi platform kreator animasi: user dapat membuat video, memilih atau menciptakan karakter dan gaya visual sendiri, menyimpan dan memakai ulang aset, serta mempublikasikan/menjual aset melalui marketplace. Style Library, Character Library, dan Story Engine merupakan tiga komponen terpisah yang bertemu pada Core Animation Engine. Pilihan karakter dan style dapat dikombinasikan selama kontrak kompatibilitasnya terpenuhi.

- Bring Your Own AI: deskripsi → Salin prompt → AI eksternal → Tempel → Preview → Simpan; tidak mewajibkan AI API milik Framecraft.
- Rendering dan encoding tetap dilakukan di browser user. Backend di masa depan menangani akun, proyek, aset, hak akses, kuota, dan transaksi, bukan rendering video.
- Hybrid engine: AI mengarahkan cerita, desain, akting, komposisi dan timing; web menyediakan helper anatomi, pose, ekspresi, kamera, motion, impact dan rendering. Helper modular/parametrik dengan custom override tervalidasi; tidak memaksakan satu desain karakter.
- Smart Auto merupakan default kreatif, bukan mode basic. Pilihan eksplisit user dilindungi. UI visual compact, progressive disclosure, satu HTML per batch animasi, Tempel → Preview → toast sukses/error tetap berlaku.

## B. RC.4 — fondasi Natural Character & Acting Engine (rencana)
Prioritas sebelum membuat koleksi template dan creator studio: perbaiki kekakuan karakter RC.3 sesuai masukan video referensi user. Demo RC.3 baru membuktikan runtime/ekspor, bukan kesetaraan artistik.

| ID | Kebutuhan | Acceptance target (belum diuji) |
|---|---|---|
| CHAR-01 | Anatomi parametrik: tangan, telapak, ibu jari, jari, taper pergelangan, lekukan lengan | Siluet lengan–pergelangan–telapak terlihat menyatu, ukuran tangan mengikuti proporsi dan framing karakter; tidak terlihat seperti sarung tangan besar yang ditempel. Tidak menetapkan satu rasio universal. |
| CHAR-02 | Gesture library: relaxed, open, point, grasp, hold, pinch, fist, present, wave | Pose berbeda dapat terlihat jelas; kontak tangan dengan benda masuk akal. |
| CHAR-03 | Facial rig parametrik: pupil, tatapan, kelopak, alis, pipi, mulut, gigi/lidah, asimetri dan expression blending | Ekspresi subtil dan kompleks terbaca tanpa teks; tidak sekadar pergantian ikon emosi. |
| CHAR-04 | Body language, curved limbs, articulated pose, IK dasar | Bahu, torso, pinggul, kepala, lengan, kaki merespons emosi; pijakan kaki stabil dan tangan dapat mengikuti target kontak dalam batas rig. |
| CHAR-05 | Acting beats: thought, anticipation, action, reaction, follow-through, recovery; micro motion | Timing organik, karakter merespons karakter/benda/lingkungan, tidak semua sendi bergerak serempak. |
| CHAR-06 | Design Bible dan rig reusable, ID/versi/kontrak helper | Identitas, proporsi, pakaian, desain tangan/wajah dan kepribadian konsisten antar-scene/batch; helper mendukung berbagai siluet dan custom rig. |
| CHAR-07 | Uji kualitas dan kompatibilitas | Benchmark karakter menabung, menggenggam benda, tertawa, kedinginan, berjalan, interaksi dua karakter; tinjau kualitas tanpa shake; preview dan ekspor tetap sesuai. Uji manual terhadap referensi, bukan skor otomatis semata. |

Implementasi RC.4 direncanakan sebagai peningkatan nyata helper JavaScript dan prompt ringkas, bukan prompt-only. Detail kontrak rig, pilihan kurva/IK, dan batas kinerja diputuskan saat implementasi. RC.5 untuk polishing/benchmark AI nyata dan gate Stable, bukan pengembangan marketplace sebelum fondasi matang.

## C. Custom Style Studio & Style Library (V6, rencana)
- User membuat gaya melalui deskripsi prompt (atau memilih preset resmi/aset yang dimiliki); menerima paket style terstruktur dari AI, validasi, preview visual/animasi, revisi, dan simpan ke Personal Library.
- Style DNA mendefinisikan palet, garis/bentuk, tekstur, lighting, depth, environment, komposisi, tipografi, kamera, karakteristik motion/impact, kompatibilitas dan batas kinerja; style tidak harus memiliki karakter tertentu. Pisahkan style visual dari template struktur cerita (misalnya emotional storytelling), meskipun dapat dipaketkan bersama secara opsional.
- Library berupa kartu dengan thumbnail, nama, kategori, owner, versi, status dan animated preview dari engine aktual. Pilih, cari, filter, favorit, duplikasi sebagai custom jika lisensi mengizinkan, revisi, arsip dan impor/ekspor paket portable.
- Contoh arah gaya: Stickman Cartoon, Big Head Cartoon, Cinematic 2D, Modern Flat, Motion Graphics, Whiteboard, Comic, Anime-inspired, Rubber Hose, Paper Cutout, Infographic, Isometric, Custom. Daftar bukan katalog yang sudah tersedia.
- Paket berisi ID, versi schema, engine compatibility, data Style DNA, preview/asset references dan helper khusus bila diperlukan. Utamakan data/preset deklaratif; kode custom bersifat opsional dan wajib melalui validasi isolasi. Proyek mengunci versi style agar perubahan library tidak mengubah hasil lama diam-diam.

## D. Custom Character Studio & Character Library (V7, rencana)
- User memasukkan nama, deskripsi penampilan, proporsi, kepribadian, gaya, ekspresi/gerakan khas; workflow Salin prompt → AI → Tempel paket karakter → validasi → preview → revisi → Simpan. Aset bukan hanya gambar statis: rig harus dapat digunakan kembali di scene.
- Character DNA: ID, nama, siluet, proporsi, anatomi, desain tangan/jari/wrist, wajah, pakaian/aksesori, palet, personality, acting style, model/pose/expression sheet, parameter rig dan dependensi, versi, thumbnail, owner/lisensi.
- Visual library berisi kartu karakter resmi, custom pribadi, dan aset marketplace yang dimiliki; user dapat memilih satu atau beberapa karakter untuk dialog, perbandingan, komedi, serial atau storytelling. Preview dibuat dari rig aktual (pose, gesture, ekspresi, dan animasi singkat), bukan gambar promosi yang berbeda dari karakter saat render.
- Prompt batch membawa identitas/parameter karakter yang diperlukan dan kontrak helper; runtime menyediakan rig versi yang dipilih tanpa meminta AI menggambar ulang karakter dari nol. Konsistensi tidak hanya bergantung pada prompt. Periksa kompatibilitas dengan style; jika tidak cocok, tampilkan alasan dan opsi ganti/aset adaptasi eksplisit, jangan mengubah identitas diam-diam.
- Versi karakter dipin pada proyek; revisi membuat versi baru, bukan menimpa snapshot proyek lama. Impor/ekspor aset portable, duplikasi dengan izin, pengarsipan dan pemulihan perlu didukung.

## E. Membership dan kuota custom (V9, rencana)
Keputusan arah dari user: membership memberikan jatah membuat karakter dan style, misalnya 5 atau 10 sesuai paket. Rekomendasi produk yang masih dapat diubah: dua kuota terpisah berupa slot aset custom aktif, bukan jumlah panggilan AI atau percobaan generate.

| Paket ilustratif | Slot karakter custom | Slot style custom | Marketplace |
|---|---:|---:|---|
| Free | 1 | 1 | Akses sebagai pembeli |
| Creator | 5 | 5 | Beli dan ajukan publish/jual |
| Professional | 10 | 10 | Beli dan ajukan publish/jual |
| Studio | 50 | 50 | Beli dan ajukan publish/jual |

Angka, nama paket, harga langganan dan hak penjual di atas adalah usulan awal, bukan kebijakan final. Paket 5/10 mencerminkan contoh user; model dua kuota terpisah, Free/Studio dan slot tambahan merupakan rekomendasi desain.

**Aturan kuota yang diusulkan:**
- Satu karakter/style baru yang disimpan sebagai aset aktif menggunakan satu slot pada kategori terkait. Edit, preview, retry, ekspor video, memakai ulang aset yang sama, dan revisi versi tidak memakai slot baru. Duplikasi menjadi aset independen atau hasil impor yang disimpan sebagai custom baru memakai slot baru. Aset resmi dan aset marketplace yang diperoleh secara sah tidak mengurangi slot custom; turunan baru yang diizinkan lisensi dihitung sebagai custom.
- Draft/preview boleh dibuat tanpa commit aset; jika slot habis, blokir penyimpanan baru dengan informasi kuota, opsi arsip atau upgrade. Kebijakan retensi draft dan arsip, serta batas penyimpanan byte/versi ditetapkan kemudian agar slot tidak disalahgunakan.
- Upgrade menambah kapasitas sesuai entitlement. Downgrade tidak menghapus aset atau merusak proyek lama; tetap dapat memakai aset yang telah dimiliki sesuai lisensi dan kebijakan akses, tetapi tidak menambah aset aktif sampai kuota memungkinkan. Arsip/hapus tidak boleh memutus proyek atau listing marketplace yang bergantung pada versi tersebut; pertahankan snapshot/referensi dan atur unpublish secara eksplisit.
- Backend menjadi sumber kebenaran untuk entitlement, kepemilikan, kuota dan pembayaran. Enforcement atomik saat create/duplicate/import/restore, bukan sekadar dropdown atau localStorage; cegah race condition dan bypass. Client menampilkan progres kuota terpisah karakter/style, slot tersisa, aset dibeli, aset dipublish, serta riwayat penghasilan bila marketplace aktif.
- Opsional: tambahan slot berbayar, official premium packs, paket studio/agensi. Jumlah, masa berlaku tambahan slot, kebijakan expired membership, lisensi, dan hak jual setelah downgrade merupakan keputusan bisnis terbuka.

## F. Character & Style Marketplace (V10, rencana)
Marketplace mempunyai dua katalog: Characters dan Animation Styles. Official assets dan aset komunitas dapat free atau premium; personal library terpisah dari katalog publik. User yang memenuhi entitlement dan persyaratan penjual dapat mengajukan aset untuk dipublikasikan dan memperoleh bagian hasil penjualan.

| ID | Kebutuhan | Acceptance target |
|---|---|---|
| MKT-01 | Katalog visual | Kartu menampilkan thumbnail/animated preview aktual, nama, kreator, harga/gratis, kategori, versi, lisensi, kompatibilitas engine; cari/filter dan detail aset. |
| MKT-02 | Publish dan moderasi | Draft → submit → validasi keamanan/kompatibilitas → review kualitas/hak aset → approve/reject → published/unpublished. Aset pribadi tetap private sampai persetujuan eksplisit. |
| MKT-03 | Pembelian dan entitlement | Transaksi sukses memberi hak akses aset/version sesuai lisensi ke library; idempotent, webhook tervalidasi, tidak menghitung slot custom, tidak memberikan hak sebelum pembayaran terkonfirmasi. |
| MKT-04 | Versioning dan lisensi | Versi yang dibeli dapat direproduksi; pembaruan tidak merusak proyek. Hak penggunaan komersial, redistribusi, duplikasi, atribusi, dan update dinyatakan jelas. Penjual menyatakan hak atas aset dan mematuhi aturan penyedia AI; mekanisme pengaduan/pelanggaran hak cipta. |
| MKT-05 | Revenue sharing | Harga dan komisi transparan; ledger transaksi, pendapatan kreator, biaya platform, refund/chargeback, saldo dan payout dapat diaudit; status serta jadwal payout jelas. |
| MKT-06 | Admin | Kelola listing, kategori, aset resmi, moderasi, user, entitlement, komisi, transaksi, refund dan sengketa dengan role-based access serta audit log. |

Revenue stream: langganan bulanan/tahunan, komisi marketplace, aset resmi premium, slot custom tambahan, bundle aset, studio membership. Ilustrasi komisi 20% platform / 80% kreator belum final; pada transaksi Rp49.000 × 100, total bruto Rp4.900.000; platform Rp980.000 dan kreator Rp3.920.000 sebelum biaya, pajak/refund. Harga aset, komisi, metode pembayaran, verifikasi penjual, payout, pajak dan kepatuhan ditentukan sebelum rilis komersial. Tidak ada janji pendapatan atau proyeksi penjualan.

## G. Arsitektur dan data jangka panjang
V5 tetap HTML standalone. Setelah core stabil, V6 memisahkan UI, CSS, prompt/narrative/storyboard/attention, character/anatomy/hands/facial/acting, motion/camera/impact/typography, renderer/exporter, template/character packages, dan storage menjadi modul versioned. Usulan stack kompatibel cPanel: PHP API + MySQL pada V9, IndexedDB/cache lokal di browser. Tidak menambah API AI wajib atau server GPU. Library local-first dapat dibangun V6–V7; akun, entitlement authoritative, server sync dan transaksi baru aktif setelah backend siap.

| Kelompok | Rancangan entitas data (usulan, bukan schema SQL final) |
|---|---|
| Akun & membership | users, roles, plans, subscriptions, entitlements, quota_usage, quota_addons, user_settings |
| Proyek | projects, scenes, batches, project_characters, project_styles; pin asset_version_id dan engine version |
| Karakter | characters, character_versions, character_assets, character_expressions, character_poses, character_categories, character_favorites |
| Style | styles, style_versions, style_assets, style_categories, style_favorites; template versions terpisah bila diperlukan |
| Engine | engine_versions, prompt_presets, app_settings |
| Marketplace | listings, listing_versions, reviews/moderation, purchases, asset_entitlements, licenses, transactions, ledger, refunds, payouts, audit_logs |

Setiap aset memiliki owner/ID stabil, versi immutable, schema/engine compatibility, checksum integritas, metadata lisensi, dan preview terverifikasi. API wajib cek otorisasi per objek; akses database atau credential tidak diberikan ke source AI. Jalankan kode aset tak tepercaya dalam sandbox tanpa akses jaringan/parent/storage, validasi schema dan kemampuan runtime, batasi ukuran/resource, dan sediakan recovery. Sandbox saat ini belum merupakan jaminan keamanan; audit dan isolasi yang lebih kuat diperlukan sebelum membuka marketplace. Prioritaskan format deklaratif untuk aset komunitas; jangan mengandalkan review visual saja untuk mendeteksi kode berbahaya. Video final tetap diunduh lokal secara default; penyimpanan cloud video tidak diwajibkan. Backup portable dan migrasi versi tetap penting.

## H. Roadmap aktif & gate
| Tahap | Status | Fokus dan gate |
|---|---|---|
| V5 RC.3 | Implementasi tersedia; fixture lulus | Dynamic Animation Quality; artistik belum setara referensi. |
| RC.4 | Planned — next | Natural Character & Acting Engine, helper nyata, benchmark tangan/wajah/postur/interaksi. |
| RC.5 | Planned | Creative polishing; AI eksternal nyata, benchmark lintas gaya, perangkat/resolusi tinggi, security/HTTPS, perbaiki temuan. |
| V5 Stable | Planned | Lulus gate kualitas, keamanan, dan workflow end-to-end sebelum klaim Stable publik. |
| V6 | Planned | Modular Architecture & Custom Style Studio; library visual, preview, paket versi portable, penyimpanan lokal. |
| V7 | Planned | Custom Character Studio & Visual Library; DNA, reusable rig, karakter multi-cast, pin versi. |
| V8 | Planned | Advanced Scene Composer & Audio; timeline, thumbnail, reorder, regenerate, transisi, voice-over, musik, subtitle. |
| V9 | Planned | Database, Admin & Membership; akun, entitlement, kuota server-side, pembayaran dan storage/sync yang aman. |
| V10 | Planned | Character & Style Marketplace; moderation, lisensi, transaksi, revenue sharing dan payout setelah gate keamanan/komersial. |

Acceptance tambahan produk masa depan: uji slot 5/10 hingga batas; revisi/retry tidak menambah penggunaan; concurrent create tidak melewati limit; downgrade tidak menghapus aset; aset dibeli tidak mengurangi slot; preview kartu sama dengan rig aktual; proyek memakai kembali versi lama secara identik; akses private/premium tidak bocor; listing invalid/berbahaya tidak dipublish; pembayaran duplikat tidak memberi entitlement ganda; refund/payout direkonsiliasi. Seluruhnya target, belum dijalankan.

---

# Addendum v1.6.6 — V5 RC.3: Advanced Animation Quality Engine

Status: release candidate, implementation and fixture validation; NOT public Stable. RC.4 creative quality audit is next, before V5 Stable and template styles.

## User experience and Smart Auto
- Two optional dropdowns in Pengaturan Lanjutan; defaults Otomatis (Recommended). Visual quality: Simple & Clean, Rich & Detailed, Cinematic, Premium Animation. Energy: Calm & Smooth, Balanced, Dynamic & Expressive, Punchy & Energetic, High Energy / Viral Style.
- For new projects and regenerated ideas, both settings participate in the RC.2 concrete auto contract, allowed-option validation, manual override protection, snapshots and locked effective settings. Narrative AI mode resolves at idea stage; manual/off at storyboard. Missing Auto recommendation rejected atomically. Global profile remains consistent across batches; intensity may vary by beat; explicit tempo, style, character, CTA and transitions still respected. Auto is adaptive and not necessarily maximal visual density.
- Legacy projects keep old signatures and settings on import; no forced regeneration or fingerprint invalidation. They receive adaptive creative directions when making a new batch. To opt in to concrete profiles, regenerate ideas, or change a new profile control and rebuild storyboard; manual/off without existing storyboard enables profile resolution when copying storyboard. Backup JSON before changing settings.

## Creative pipeline
- Narrative prompt: purposeful visual storytelling, emotional contrast and character performance when relevant.
- Storyboard prompt: preserve silhouette, costume, facial design, and palette; plan timed action, reaction, contact with objects, scene depth, shot scale, impact and settle via existing visual/motion/camera fields; avoid additional required JSON fields beyond two configuration keys.
- Batch prompt: profile-specific art direction, character-led solo shots typically 45–75% frame height, two figures 40–60% if appropriate, close-ups for emotion, wide shots for geography. Character size is a guideline, not a runtime guarantee. Expression, gaze, pose, micro motion, joint articulation, object interaction and environmental layers, kinetic text, camera, lighting and depth. Short decaying impact where relevant, stable readable text, no continuous shake or rapid flashing. Avoid clutter; respect no-character/abstract style and user selections. Keep one HTML block, one canvas, absolute scene IDs and synchronous deterministic renderScene.
- Quality and energy are global profiles, not per-scene forced effects. Runtime validation remains technical and sampled. Optional human review panel covers artistry, readability, continuity and factual integrity. No automated artistic score, no guaranteed viral result, no built-in voice-over/audio lip-sync in this release.

## Real reusable motion library (FCMotion 1.0)
- Pure time-based helpers clamp, lerp, smooth, out, back, phase, pulse, shake, zoom, bounce, blink. Drawing helpers camera transform, burst, optional stylized modular cartoon character with palette, gaze, expression, head tilt, breath, body lean and explicit joint pose arrays for arms and legs. Moods neutral/happy/sad/angry/surprise/fear/laugh/cold. Optional rig is not a universal skeletal or physics engine; AI can draw other geometry and must implement contact/choreography and style-specific art.
- Imported shared batch HTML referencing FCMotion gets the library embedded before AI scripts, once per shared source (unless the same library marker is already present). The source copied from AI is Framecraft-dependent until imported when it uses this library; the adapted scene HTML contains the helper and adapter and can render standalone. Compact storage deduplicates it. No external CDN/API/network. Legacy JSON/HTML parser stays supported.
- All effects deterministic by local time; no autonomous timers. Host sandbox, transitions, exact pixel contract, validation and encoding unchanged. Shake amplitude bounded by helper; intensity and other effects controlled by scene code. No promise that untrusted JS cannot hang the browser.

## Acceptance evidence
- Chromium fixture tests: AI/manual/off, manual locks, missing settings (existing validation), profile propagation, legacy import; shared batch three scenes, runtime preflight, preview auto, toast, compact source roundtrip, standalone scene render; MP4 H.264 480×854 144 frames 5.9848 s and WebM VP8 480×854 48 frames 1.988899 s, FFmpeg decode.
- Demo: hand-authored six-second character animation, not Gemini output and not equivalent to uploaded references. No real AI/HTTPS/WebCodecs or device/storage durability/security/visual A/B test. RC.4: real AI sample across styles, human visual review, long/high-resolution performance, fix measured failure cases; then stable gate and future Template Style System.
- Deployment: root index.html only in `framecraft-v5-rc.3-cpanel.zip`; standalone application, PRD, roadmap, test report, demo project/source/video separately.

---

# Addendum v1.6.4 — V5 RC.1: Release Candidate

Status: uji terbatas; V5 Stable/public release belum diluluskan.

- FR-freshness: setiap scene baru yang lolos impor batch mendapat fingerprint dari kode, konfigurasi kreatif, Story Bible, narasi, identitas, posisi, durasi dan metadata visual/kontinuitas. Fingerprint disimpan dalam backup expanded dan compact. Jika berbeda, batch ditandai perlu generate ulang; ekspor scope yang mencakup scene tersebut diblokir. Kode lama dipertahankan, preview tetap dapat ditinjau. Perubahan global dapat menandai banyak scene, termasuk perubahan judul proyek secara konservatif. Proyek legacy tanpa fingerprint tetap dapat dibuka dan diekspor dengan keterbatasan freshness lama. Fingerprint nonkriptografis bukan bukti keamanan atau kesesuaian visual.
- FR-import: file proyek dengan scene null/nonobjek, code nonstring, atau versi compact tidak didukung ditolak tanpa mengganti proyek. Setelah impor berhasil, navigasi ke Video jika ada kode, storyboard jika ada storyboard, selain itu Proyek. Kode impor tidak dijalankan otomatis. Toast sukses/error sesuai hasil.
- NFR-recovery: jika backup lokal tidak dapat dinormalisasi, byte asli dilindungi dari autosave; menu Proyek menyediakan unduhan raw backup dan reset autosave dengan konfirmasi. Penggantian proyek di memori tidak membuka lock; user harus reset eksplisit. Key penyimpanan tidak berubah; backup expanded sebelum upgrade.
- FR-preflight: lakukan warm-up frame tengah, kemudian pemeriksaan eksak tengah→awal→akhir→tengah. Bila mismatch, ulangi rangkaian sekali. Tolak jika kedua rangkaian gagal; error runtime tetap ditolak segera. Tujuan mengurangi penolakan sesekali, bukan mengabaikan determinisme atau menjamin seluruh frame.
- FR-download: tautan unduh ulang yang sudah ada dibersihkan ketika proyek diedit/diganti; ekspor dan frame check dibatalkan saat proyek diganti. UI utama, satu HTML per batch, Tempel → Preview → Toast, serta pilihan download manual/otomatis tetap berlaku.
- QA: Chromium set_content; impor file JSON 4 scene langsung Video tanpa autoplay; batch 3+1, stamp compact roundtrip, penolakan stale Scene 2, recovery mock Storage, malformed import, penolakan stateful dan kode lama aman; MP4 H.264 480×854 360 frame 14.924500 s dan WebM VP8 480×854 72 frame 2.983699 s, decode FFmpeg lulus. Detail keterbatasan di test report.
- Gate belum lulus: AI eksternal asli, domain HTTPS cPanel/clipboard OS, WebCodecs, storage nyata, audit kualitas kreatif dan keamanan, performa resolusi tinggi. Jangan mengklaim public Stable. Setelah gate, V5 Stable kemudian V6.
- Paket deployment: `framecraft-v5-rc.1-cpanel.zip`, hanya index.html di root. Dokumen dan roadmap terpisah.

---

# Addendum v1.6.3 — Shared Batch Storage & Export Regression (V5 Beta.3)

Status: limited beta; public MVP gate remains open.

- FR-storage: locally serialize shared HTML only once per exact common source, with per-scene absolute ID reference. Expand to the original renderAt adapters before normalization/runtime. Legacy source remains untouched. No change to encoder or one-click preview-first UI. Portable project JSON export remains expanded for compatibility. Existing local key retained; before upgrading or downgrading, export project JSON. Older builds cannot read the new compact local references directly; restore the expanded backup if rolling back.
- FR-demo: provide a four-scene, 15-second vertical “Disiplin olahraga” fixture, grouped 3+1, with one HTML document for each batch. Shared character and palette, truthful hook, simple practical payoff, no fabricated scientific claims. This is a hand-authored validation example, not an actual external AI response or proof of virality.
- QA: Chromium direct document load, actual runtime preflight of both shared HTML batches; preview/toast success for 3 and 1 scene. Compact serialization roundtrip restored all code strings exactly: 17,023 to 9,252 serialized characters (45.65% smaller for this fixture), two stored sources. Actual localStorage origin blocked; browser reload/persistence not tested. MP4 whole project, portrait 480×854 at target 24 FPS: 360 decoded frames, 14.934133 s (target 15 s), H.264. WebM first batch with durations reduced to 1 s each for test: 72 decoded frames, 2.986800 s (target 3 s), VP8. Both MediaRecorder outputs decode using FFmpeg; no pageerror during test. Native clipboard and automatic download preference not retested; importer called directly. WebCodecs secure context and real deployment remain untested. No change to sandbox security limitations.
- Release package: `framecraft-v5-beta.3-cpanel.zip` containing `index.html` at root. Demo JSON, HTML batches, video, PRD, roadmap and test report are distributed separately. V5 stable remains conditional on real AI workflow, HTTPS/clipboard, security and quality testing. V6 editing is not implemented.

---

# Addendum v1.6.2 — Shared HTML Batch (V5 Beta.2)

This addendum supersedes earlier animation batch output contracts; idea and storyboard JSON are unchanged.

- AI returns one standalone HTML document in one html code block, with one Canvas 2D, shared helpers, meta name="framecraft-batch" content="1,2,3" (actual absolute IDs), and synchronous deterministic window.renderScene(scene, seconds, size).
- Host validates IDs and creates a per-scene renderAt adapter; existing sandbox, preflight, preview-first workflow and export pipeline remain. Legacy JSON/marker formats still accepted.
- Prompt removes repeated requested/effective settings and redundant scene context. Unsupported factual claims must not be presented as certain.
- Preserve one-click paste, atomic preflight and toast. Shared source is currently duplicated in stored per-scene HTML for compatibility; large batches may increase storage.
- Chromium checks: parse three IDs, capture distinct scene frames, single-scene last batch, reject wrong IDs and truncation, legacy JSON parse. Real Gemini output, full video encoding regression and deployed HTTPS not verified in this hotfix.

---

# Framecraft Studio
## Product Requirements Document (PRD)
**Versi dokumen 1.6.7 · 9 Desember 2026 · V5 RC.3, gate MVP publik terbuka**

**Baseline produk:** Studio V5 RC.3 — Advanced Animation Quality Engine; RC.4 dan ekosistem kreator masih rencana. Belum rilis publik.

**Target rilis fungsional:** V5 — MVP Release (setelah Creative Planner, audit V4.5.4 dan penyelesaian gate V5)

**Visi produk**

Mengubah ide atau narasi cerita menjadi animasi multi-scene yang dapat diputar dan diunduh sebagai video. AI eksternal menghasilkan pilihan ide, storyboard dan kode; Framecraft mengatur prompt, kontinuitas, batch, rendering, timeline, dan ekspor di perangkat pengguna.

**Bring Your Own AI · Render Locally · Download Your Video**

Visi jangka panjang: ekosistem kreator dengan Custom Character Studio, Custom Style Studio, visual library, membership berkuota, dan marketplace karakter/style (lihat addendum v1.6.7).

### Keputusan inti
| Aspek | Ketentuan |
|---|---|
| Narasi | Opsional: AI ide (default), narasi sendiri (global/per scene), atau tanpa narasi. |
| Jumlah scene | Auto target 4 detik per scene; AI optimasi beat, atau jumlah manual. Default 60 detik → target 15 scene. |
| Batch | Default 3 scene per prompt; dapat diubah (1–10). |
| AI | Eksternal melalui copy-paste; tanpa API key wajib. |
| Rendering & encoding | Di browser pengguna; tanpa server GPU. |
| Output akhir | Video MP4 jika didukung; WebM sebagai alternatif. |

### Peta dokumen
01–03A · Tujuan, workflow, storyboard, batch dan clipboard.

03B–03I · Creative Planner, 16 kategori konten, Attention & Retention Engine, kontrak ide, metadata scene, compact UX, requirement baru dan rubric kualitas.

04–06 · Renderer, capture, timeline, ekspor, audio dan keamanan.

07–10 · Roadmap, acceptance test, bukti QA dan deployment.

**Perubahan utama v1.4:** Creative Planner dan prinsip atensi otomatis menjadi requirement; audit V4.5 tetap wajib. Implementasi V4.5 dicatat dalam revisi 1.5 pada bagian 11.

**Status dokumen:** Persyaratan mendatang merupakan target, bukan klaim bahwa fitur sudah tersedia. Detail teknis yang belum diputuskan ditandai sebagai usulan atau keputusan terbuka.

<!-- PAGE -->
## 01 / Tujuan dan ruang lingkup
### Masalah dan pengguna
Kreator membutuhkan cara menghasilkan animasi dari AI tanpa mengelola server GPU, kode yang terfragmentasi, atau respons AI yang terlalu panjang. Framecraft menyatukan workflow tersebut dengan kontrak keluaran yang dapat divalidasi. Target pengguna awal (hipotesis): kreator konten, edukator, pembuat explainer, pemilik UMKM, dan motion designer pemula.

### Tujuan produk dan ukuran keberhasilan
| ID | Tujuan | Ukuran kelulusan (target awal) |
|---|---|---|
| G-01 | Cerita menjadi storyboard | 3 jenis cerita uji (pendek, sedang, panjang) diimpor tanpa hilangnya beat penting menurut review manusia. |
| G-02 | Output AI terkelola | Fixture 10 scene, batch 3 → 4 kelompok; seluruh ID dipetakan tepat. |
| G-03 | Playback konsisten | Seek acak menghasilkan frame yang sesuai; tidak ada scene hilang/tertukar. |
| G-04 | Video dapat diunduh | Video contoh 71 detik bisa diputar, durasi meleset maksimal satu frame pada jalur ekspor deterministik. |
| G-05 | Biaya rendering rendah | Tidak ada permintaan AI atau encoding video dari server Framecraft dalam workflow inti. |

### Scope rilis
- V4–V4.3: storyboard AI luar, batching, clipboard-first, renderer Canvas dan capture frame.
- V4.4: encoder lokal dan unduhan video tersedia awal. V4.5.1–V4.5.3: Creative Planner, Content Intelligence dan Attention & Retention Engine. V4.5.4–V5: audit, hardening dan rilis MVP.
- RC.4–RC.5: natural character acting dan creative quality audit; V5 Stable setelah gate.
- V6–V8: arsitektur modular, Custom Style Studio, Custom Character Studio, visual library, timeline dan audio.
- V9–V10: database/admin/membership berkuota, kemudian Character & Style Marketplace (rencana).

### Di luar scope inti
Model AI bawaan, API berbayar wajib, render farm, penyimpanan video cloud, editor node/3D profesional, kolaborasi realtime, dan jaminan ekspor segala jenis HTML. Marketplace dan pembayaran di luar MVP V5, tetapi direncanakan pada V9–V10. TTS otomatis bukan bagian baseline; dapat dikaji pada V8. Penggunaan AI eksternal tetap tunduk pada biaya dan aturan penyedianya.

### Prinsip desain
Minimum click, maximum function. Workflow compact lima tahap (empat jika ide dilewati), satu aksi utama per tahap, dan progressive disclosure untuk pengaturan teknis. Fungsi dan stabilitas didahulukan dari kosmetik. Dropdown untuk parameter terstruktur, opsi custom untuk arahan kreatif. Narasi opsional; target 4 detik per scene dengan durasi total yang dipilih dan opsi jumlah manual. Pengguna selalu dapat meninjau dan mengubah keputusan AI sebelum generate kode.

<!-- PAGE -->
## 02 / Alur pengguna & storyboard
### Workflow utama
1. Proyek: isi brief, metode narasi, jenis konten, bahasa, durasi, rasio; parameter lain melalui Pengaturan lanjutan. Default AI ide.
2. Ide (AI only): Salin prompt ide → AI luar → Tempel ide. Pilih/edit satu narasi lengkap lalu Pilih & salin storyboard. Mode manual/off langsung Salin prompt storyboard dari proyek.
3. Storyboard: Tempel & buat scene; validasi total durasi, Story Bible, metadata atensi, dan batch otomatis; review dan edit bila perlu.
4. Animasi: pilih batch, Salin prompt → AI luar → Tempel & render. Preview batch otomatis; lanjut batch berikutnya atau perbaiki hasil.
5. Preview & download: putar proyek, cek kelengkapan, Render & download di browser. Exporter baseline V4.4 dipertahankan.

### Functional requirements — Storyboard (P0)
| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-01 | Project dan preset | Creative configuration sesuai 03B–03C; Canvas 2D; dropdown dan custom, Auto tidak menimpa pilihan eksplisit. |
| FR-02 | Narasi opsional | Mode AI (default), manual global/per scene, off. Manual/off melewati ide; scene manual lama tetap kompatibel. |
| FR-03 | Intelligent split | Auto target ceil(durasi/4); AI optimasi beat, aksi, lokasi, emosi; jumlah manual wajib dihormati. Batch tetap terpisah. |
| FR-04 | Durasi dinamis | Setiap scene mempunyai durasi valid 1–120 detik (batas V4); dapat diedit. Total sesuai target proyek; rekomendasi kreatif berdasarkan kebutuhan adegan, bukan kuota kata. |
| FR-05 | Import storyboard | JSON utuh atau satu fenced block; validasi sebelum commit. Tolak JSON rusak, ID ganda atau durasi tidak valid; proyek lama tidak berubah. |
| FR-06 | Story Bible | Karakter, lingkungan, gaya, palet, lighting, kamera, motion, continuity; dapat diedit dan disertakan pada prompt. |
| FR-07 | Scene editor | Tambah, hapus, duplikat, urutkan, edit narasi/visual/gerak; konfirmasi impor yang mengganti proyek; backup JSON tersedia. |
| FR-08 | Continuity review | Start/end state dan konteks tetangga; tandai field kosong, review makna oleh manusia atau AI eksternal. |

### Aturan pembagian cerita
Pertahankan kejadian, urutan dan karakter sumber. Satu scene idealnya satu beat visual yang terbaca; pecah adegan jika aksi atau perubahan setting terlalu kompleks. Gabung beat yang terlalu singkat bila tidak mengorbankan cerita. Transisi tidak menambah durasi total pada baseline. Fitur bagi lokal (heuristik pembagian teks) dihapus dari workflow utama V4.2; bukan alternatif analisis semantik. Gunakan storyboard AI atau scene manual.

<!-- PAGE -->
## 03 / Batch generation & kontrak data
### Aturan batch (V4.2 tersedia sebagian; V5, P0)
| Batch | Scene | Durasi contoh |
|---|---|---|
| 01 | 1, 2, 3 | 5 + 6 + 8 = 19 detik |
| 02 | 4, 5, 6 | 5 + 7 + 6 = 18 detik |
| 03 | 7, 8, 9 | 10 + 12 + 7 = 29 detik |
| 04 | 10 | 5 detik |
| Total | 10 scene / 4 prompt | 71 detik |

Jumlah batch = ceil(jumlah scene / batchSize). Default 3, pilihan 1–10. Batch terakhir tidak diisi scene dummy. Perubahan ukuran batch atau urutan scene tidak mengubah ID stabil atau menghapus kode yang masih sesuai. Batch dihitung dari urutan scene, bukan disimpan sebagai sumber kebenaran terpisah.

| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-09 | Prompt per batch | Satu prompt berisi judul SCENE n — judul, nomor absolut, durasi, Story Bible, visual/motion, start/end state dan konteks tetangga. Tidak meminta scene di luar batch. |
| FR-10 | Impor batch | Satu respons dengan tepat satu blok Markdown `json` berisi satu objek `framecraft-batch-1.0` dan array `scenes` dengan nomor absolut dan string HTML lengkap. Format marker V4.5.2 dan Markdown V4.2 tetap diterima sebagai fallback. Cek nomor target, duplikat dan kelengkapan. Validasi semua sebelum mengganti kode; konfirmasi overwrite. |
| FR-11 | Status dan repair | Empty / pending / invalid / ready / runtime error / stale. Repair prompt mengutip error dan scene ID; retry scene atau batch tanpa mengubah scene lain. |
| FR-12 | Revisi | Perubahan input relevan menandai kode/prompt stale; pengguna memilih regenerasi. |

### Model data target (usulan schema V5)
| Entitas | Field utama |
|---|---|
| Project | schemaVersion, projectId, title, settings, storyMode, storyText, storyBible, batchSize, scenes[] |
| Scene | id (stabil), title, role, duration, narration, visual, camera, motion, tempo, transition, startState, endState, code, status, revision |
| Storyboard response | schemaVersion, title, storyBible, scenes[]; tanpa kode animasi. |
| Batch response | V4.5.5: satu objek JSON berisi seluruh HTML scene sebagai string; kompatibel dengan marker V4.5.2 dan heading Markdown V4.2; nomor absolut sesuai posisi saat prompt dibuat. Target: ID stabil/revisi terverifikasi. |

V4.2 mempertahankan model version:4 dengan field name/description/code. Storyboard tetap JSON; respons animasi batch bukan JSON. Parser memetakan nomor absolut ke urutan scene dan memeriksa signature target saat impor. ID stabil pada kontrak respons, status stale persisten dan adapter migrasi tetap target V5. Jangan mengganti format respons tanpa parser kompatibel dan uji regresi.

<!-- PAGE -->
## 03A / UX & clipboard-first workflow
### Persyaratan wajib (P0)
| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-26 | Guided workflow | Proyek → Ide (opsional) → Storyboard → Animasi → Preview & download. Detail pada 03G. Navigasi kembali tanpa kehilangan input. Mode tanpa narasi tetap tersedia. |
| FR-27 | UI minimal | Hanya input utama, pilihan batch, status dan aksi utama terlihat. Prompt hasil generate, kode HTML/JSON dan pengaturan teknis tersembunyi secara default; tampil melalui dialog/advanced bila perlu. Tidak ada tombol bagi lokal pada alur utama. |
| FR-28 | Salin prompt | Satu klik membangun prompt terbaru dan menyalinnya; tanpa tombol generate tambahan. Sediakan copy manual jika izin clipboard gagal. |
| FR-29 | Tempel & render | Satu aksi membaca clipboard, memvalidasi semua scene, memetakan nomor, menyimpan dan memulai playback batch. Tidak ada tombol render kedua. Jika clipboard ditolak, dialog paste memproses Ctrl+V otomatis. |
| FR-30 | Feedback & recovery | Tampilkan batch aktif, jumlah scene berkode, error spesifik, tombol batch berikutnya. Respons kurang/salah tidak mengganti kode lama. Konfirmasi overwrite; repair per scene dan status runtime terperinci tetap target V4.5–V5. |

### Kontrak respons batch V4.5.5 — satu objek JSON, satu Copy
Prompt P3 meminta tepat satu blok Markdown `json`, bukan satu blok HTML per scene. Semua scene ada di satu array `scenes`; setiap item memiliki `scene` (nomor absolut integer) dan `html` (string dokumen HTML lengkap sesuai AnimationSpec 1.1). Contoh struktur batch 2 (placeholder ilustratif, bukan kode siap render):

```json
{
  "schemaVersion": "framecraft-batch-1.0",
  "scenes": [
    {"scene": 4, "html": "[HTML lengkap Scene 4]"},
    {"scene": 5, "html": "[HTML lengkap Scene 5]"},
    {"scene": 6, "html": "[HTML lengkap Scene 6]"}
  ]
}
```

HTML di-escape sesuai JSON. Dilarang membuat blok Markdown HTML, preview, artifact atau jawaban terpisah untuk tiap scene. Parser menerima objek mentah atau satu fence luar, memeriksa schema, nomor, duplikat, kelengkapan paket dan HTML (maksimal 12 MB) sebelum menyimpan semua scene. Data lama tidak ditimpa bila validasi gagal. Format marker V4.5.2, heading Markdown V4.2, dan fallback HTML tunggal tetap diterima untuk kompatibilitas. Struktur valid tidak menjamin keamanan atau kualitas runtime; kepatuhan AI eksternal perlu diuji nyata.

### Perubahan versi dokumen
v1.0: baseline storyboard V4. v1.1: baseline V4.2, aturan UX wajib, format Markdown batch aktual, aksi clipboard gabungan dan gate V5 yang diperbarui. v1.2: baseline V4.3, kontrak AnimationSpec 1.1, capture frame lokal dan komposisi transisi awal; target unduhan dipercepat ke V4.4. v1.3: implementasi awal encoder/muxer dan unduhan, pengujian file aktual serta standar paket cPanel. v1.4: Creative Planner, kategori konten, target durasi/scene, compact UX, Attention & Retention Engine dan roadmap V4.5.1–V4.5.4.

<!-- PAGE -->
## 03B / Creative Planner: pengaturan proyek
**Status:** implementasi awal V4.5.1–V4.5.3; lihat bagian 11 untuk bukti dan gap audit. Default baru berlaku untuk proyek baru, bukan migrasi otomatis proyek lama.

### Konfigurasi default dan progressive disclosure
| Field | Default / opsi | Perilaku UX |
|---|---|---|
| Brief | Kosong; topik, tujuan, audiens opsional | Input utama; cukup satu brief untuk mulai. |
| Metode narasi | AI; narasi sendiri; tanpa narasi | Segmented control; manual membuka teks global/per scene. |
| Jenis konten | Otomatis; 16 pilihan (lihat 03C) | Dropdown utama; custom bila dipilih. |
| Bahasa | Indonesia; English, Melayu, Jawa, Arab, Jepang, Korea, Mandarin, custom | Bahasa narasi, hook, CTA, teks canvas; instruksi teknis boleh Inggris. |
| Durasi video | 60 detik; preset 15/30/45/60/90/120/180/300/600 dan custom | Input utama; validasi 1–600 detik untuk ekspor baseline. |
| Rasio | 16:9; 9:16, 1:1, 4:3, 21:9 | Dropdown utama; 9:16 disarankan untuk konten vertikal. |
| Jumlah scene | Auto, target 4 detik; manual 1–200 | Ringkasan otomatis; edit lewat pengaturan lanjutan. |
| Template video | Auto; storytelling, AIDA, PAS, hook/problem/solution/CTA, educational, showcase, before/after, emotional, documentary, comedy, custom | Lanjutan; menentukan struktur cerita, bukan jumlah scene. |
| Gaya visual | Auto; cinematic 2D, flat, motion graphics, whiteboard, stickman, pixel, anime-inspired, minimal, infographic, custom | Lanjutan; seluruh output tetap Canvas 2D. |
| Karakter | Auto; tanpa karakter, manusia, hewan, maskot, robot, stickman, custom | Lanjutan; detail custom kondisional. |
| Warna brand | Auto; preset palet atau HEX custom | Lanjutan; warna primer/sekunder/aksen dan kontras. |
| Tempo | Auto; slow, balanced, fast, build-up, custom | Lanjutan; mengatur ritme, bukan mengubah target durasi. |
| Transisi | Auto; hard cut, fade hitam/putih, wipe, slide, zoom | Lanjutan; dissolve ditawarkan hanya setelah composer mendukungnya. |
| Ajakan penutup | Auto; tanpa CTA, follow, like/share, subscribe, komentar, website, beli, WhatsApp, custom | Lanjutan; tidak mengarang URL atau klaim. |
| Ide / batch | 3 ide (3/5/10); 3 scene per batch (1–10) | Lanjutan; hitung otomatis. |

### Durasi dan batching
Target awal = ceil(durasi / 4). Contoh 30 detik → target 8 scene → 3 batch (3+3+2). Mode Auto membolehkan AI menyesuaikan jumlah scene berdasarkan beat, dengan total durasi tetap tepat; mode manual wajib menghormati jumlah pilihan. Jumlah final dan batch dihitung dari storyboard aktual. Durasi setiap scene 1–120 detik; jumlah scene maksimal 200. Tolak kombinasi yang mustahil (misalnya 30 detik / 40 scene). Validasi jumlah durasi pada presisi milidetik; toleransi pembulatan impor maksimal 1 ms, bukan pembiaran selisih beberapa detik. Pengguna dapat memilih koreksi eksplisit tanpa mengubah narasi diam-diam.

<!-- PAGE -->
## 03C / Content Intelligence
Jenis konten = tujuan pesan; template = struktur penyampaian; style = rupa visual. Ketiganya tidak saling mengunci. Pilihan manual mengalahkan rekomendasi AI.

| Jenis konten | Formula kreatif / fokus |
|---|---|
| Otomatis (diatur AI) | Analisis brief, pilih kategori dan template yang paling sesuai; jelaskan singkat dalam kartu ide. |
| Motivasi | Hook relevan → perjuangan → kesadaran → perubahan → pesan yang dapat diterapkan. |
| Fakta Unik | Pertanyaan menarik → fakta → demonstrasi → kejutan → penutup; tandai klaim yang perlu diverifikasi. |
| Tips Praktis | Masalah → langkah konkret → contoh → manfaat → penutup. |
| Cerita Kisah | Opening → konflik → perjalanan → klimaks → resolusi. |
| Pain-Gain | Pain → dampak → tindakan/solusi → gain yang realistis → CTA. |
| Pembandingan Dua Hal | Pertanyaan → A dan B dalam konteks setara → perbedaan proses/hasil → kesimpulan. |
| Edukasi | Hook → konsep → penjelasan → contoh → ringkasan. |
| Iklan Produk | Masalah/keinginan → fitur → manfaat → bukti bila tersedia → CTA. |
| Promosi Bisnis | Kebutuhan audiens → solusi layanan → pembeda → ajakan. |
| Brand Awareness | Situasi relatable → identitas/nilai brand → memorable moment. |
| Konten Viral | Hook → curiosity → progres → payoff; tanpa janji viral. |
| Explainer | Pertanyaan → visualisasi proses → contoh → takeaway. |
| Dokumenter | Konteks → bukti → perkembangan → kesimpulan faktual. |
| Hiburan & Komedi | Setup → eskalasi → kejutan/punchline → resolusi. |
| Custom | Formula dari arahan pengguna; AI mengisi detail yang belum ditentukan. |

### Pengaturan kondisional
Pembandingan Dua Hal membuka dua input ringkas (A dan B), opsional jika brief sudah menyebut keduanya; mode visual Auto, split screen, bergantian, before/after, parallel storytelling, infografik. Pendekatan Auto, objektif, motivasi, emosional, humor atau persuasif. Jangan otomatis menganggap A baik/B buruk; gunakan konteks pembanding yang adil dan jangan mengarang angka. Pain-Gain dapat memakai brief untuk masalah dan hasil; tidak perlu form baru. Jenis lain tidak memunculkan field tambahan kecuali custom.

**Contoh:** “Konsisten vs inkonsisten membangun kebiasaan”, 30 detik, 9:16, stickman, CTA “Mulai satu kebiasaan kecil hari ini”. Ide dapat memakai metafora dua tanaman, dua kalender, atau dua pelari. Masing-masing harus berbeda secara substansial, bukan sekadar ganti judul. Diagram pertumbuhan ilustratif tidak boleh disajikan sebagai statistik nyata.

<!-- PAGE -->
## 03D / Attention & Retention Engine
**Tujuan:** meningkatkan peluang menarik perhatian, mempertahankan penonton dan mendorong pembagian konten secara sukarela. Tidak ada jaminan viral, prediksi algoritma platform, atau klaim skor sebagai peluang view. Mesin ini adalah template instruksi, aturan validasi dan review; AI luar yang menghasilkan keputusan kreatif. Default aktif secara adaptif, tanpa panel teknis baru.

| Prinsip | Instruksi yang ditanam ke prompt |
|---|---|
| Hook awal | Frame pertama sudah bermakna; dalam 0–3 detik tampilkan pertanyaan, konflik, aksi, visual kontras atau hasil yang relevan. Hindari intro logo panjang. |
| Curiosity gap | Buka pertanyaan spesifik dengan janji yang jujur; beri petunjuk progres dan tutup pertanyaan dalam video. |
| Relatability | Gunakan situasi yang dikenali audiens, contoh konkret atau karakter yang punya tujuan jelas. |
| Emotional arc | Pilih emosi utama; bangun perubahan, kontras dan klimaks sesuai kategori. Bukan dramatisasi paksa. |
| Pacing | Setiap beat punya fungsi. Hilangkan pengulangan dan dead time; beri waktu membaca atau memahami. Target 4 detik/scene bukan kewajiban cut setiap 4 detik. |
| Pattern variation | Variasikan framing, gerak, skala, warna aksen, reveal atau komposisi saat ada alasan naratif. Hindari gerak berlebihan dan flash cepat. |
| Visual hierarchy | Satu fokus utama, siluet jelas, kontras, teks singkat, ruang aman dan ukuran proporsional. Logo/CTA tidak menutupi fokus. |
| Progress & micro-payoff | Tunjukkan progres langkah demi langkah, sebab-akibat, visual before/after atau jawaban kecil; jangan menunda seluruh nilai ke akhir. |
| Payoff & ending | Penuhi janji hook dengan bukti, perubahan atau kesimpulan yang dapat dipahami; CTA singkat dan natural setelah nilai disampaikan. |
| Shareability & loop | Beri takeaway berguna, relatable atau mengejutkan secara wajar. Loop visual/naratif opsional jika cocok; akhir tetap bermakna tanpa replay. |
| Sound-off | Pesan inti tetap terbaca tanpa audio; visual dan teks penting dirender ke canvas. Cue voice-over/musik hanya metadata sampai V7. |

### Aturan kreatif dan batas etika
Hook tidak boleh memakai klaim palsu, judul menipu, data rekaan, fake urgency, testimoni palsu, penghinaan, manipulasi ketakutan atau engagement bait. CTA “tanpa CTA” berarti tidak ada ajakan terselubung. Jika fakta belum didukung materi pengguna, kembalikan catatan verifikasi; jangan membuat referensi palsu. Hindari strobe, transisi agresif dan teks yang terlalu cepat. Pengaturan tempo slow/edukatif tetap dihormati; kualitas pemahaman lebih penting daripada jumlah cut. Default seimbang, opsi gaya atensi hanya “Adaptif” atau “Tenang” di lanjutan bila diperlukan.

<!-- PAGE -->
## 03E / Tiga tingkat prompt dan kontrak ide
### P1 — Ide narasi (AI Creative Planner)
Input: brief, audiens bila ada, seluruh konfigurasi proyek (termasuk Auto vs eksplisit), durasi, target scene, template, bahasa, CTA, jumlah alternatif dan aturan atensi. Minta konsep berbeda, narasi lengkap sesuai durasi, hook 0–3 detik, beat, payoff, CTA dan rekomendasi kreatif. Jangan menghasilkan storyboard atau kode animasi pada tahap ini. Return JSON murni atau satu fenced json. Semua teks penonton memakai bahasa terpilih.

Contoh bentuk respons (disingkat; bukan fixture lengkap untuk tiga ide):
```json
{
  "schemaVersion": "ideas-1.0",
  "ideas": [{
    "id": "idea-01", "title": "Dua Tanaman",
    "hook": "Kenapa hasilnya berbeda?",
    "synopsis": "Dua kebiasaan, dua perjalanan.",
    "narrative": "Narasi lengkap sesuai durasi.",
    "visualDirection": "Split screen, stickman.",
    "ending": "Perubahan kecil bertumbuh.",
    "cta": "Mulai satu kebiasaan kecil hari ini.",
    "creativeSettings": {"contentType": "comparison"},
    "attention": {"hookType": "visual contrast",
      "curiosity": "Apa penyebab perbedaan?",
      "payoff": "Rutinitas diperlihatkan sebagai proses.",
      "shareReason": "Metafora mudah dipahami."},
    "verificationNotes": []
  }]
}
```
Validasi JSON sebagai data saja, jumlah ide tepat sesuai permintaan, ID unik, string wajib tidak kosong (CTA boleh kosong), panjang payload dibatasi; tolak field berbahaya sebagai markup, render teks dengan textContent. Impor atomik; jangan hapus ide lama pada respons invalid. Tidak ada eksekusi JSON sebagai kode. Rekomendasi AI hanya mengisi field Auto, sedangkan nilai custom/manual tetap terkunci. Pengguna memilih dan boleh mengedit satu narasi lengkap; pilihan tidak mengubah proyek sampai dikonfirmasi melalui aksi salin storyboard. Simpan snapshot input dan revisi; apabila brief berubah, tandai ide lama tidak mutakhir.

### P2 — Storyboard
Input: narasi pilihan atau narasi manual/brief tanpa narasi, konfigurasi efektif, durasi, target/scene manual, Story Bible, attention plan. Output JSON storyboard yang kompatibel dengan importer lama melalui adapter; tidak ada HTML. Tambahkan metadata perhatian per scene pada bagian berikutnya.

### P3 — Animasi per batch
Input: Story Bible, konfigurasi efektif, scene bernomor absolut, local duration, global timeline offsets, attention metadata, konteks tetangga. Output satu blok Markdown JSON dengan schemaVersion framecraft-batch-1.0 dan array scenes (scene + html AnimationSpec 1.1). Parser mempertahankan kompatibilitas kontrak batch lama, tidak mengubah total waktu maupun penomoran dan tidak mengulang hook pembuka pada tiap batch.

<!-- PAGE -->
## 03F / Attention plan: storyboard → frame
### Model data aditif (usulan V4.5)
| Entitas | Tambahan / aturan |
|---|---|
| Project settings | language, targetDurationMs, sceneMode, fixedSceneCount, targetSecondsPerScene=4, contentType, template, character, brandColors, tempo, transition, cta, ideaCount, audience, brief; auto/manual flag. |
| Project narrative | narrativeMode (ai/manual/off), ideas[], selectedIdeaId, selectedNarrative, creativeSettingsEffective, inputRevision, attentionMode. |
| Storyboard | storyBible, scenes[], attentionPlan (hook, openQuestion, payoff, shareReason, cta, loopIntent, verificationNotes). |
| Scene | attentionRole, focalPoint, beatPurpose, screenText, visualChange, openLoop/ref, payoffRef, narration; tetap mempertahankan seluruh field AnimationSpec/batch. |
| Revision | fingerprint pengaturan efektif, narasi dan urutan scene; tandai downstream stale bila relevan; jangan hapus kode tanpa konfirmasi. |

ID scene tetap stabil dalam data; nomor SCENE n untuk format batch yang kompatibel. Scene tanpa metadata baru masih bisa dibuka lewat migrasi default. Simpan pilihan Auto dan nilai hasil resolusi terpisah; AI tidak boleh mengubah nilai eksplisit. Prompt selalu dibangun dari snapshot terbaru yang sama.

### Aturan per scene dan rendering
Scene pertama memuat hook visual yang segera terbaca. Scene tengah masing-masing memajukan informasi, emosi atau aksi. Scene penutup menjawab hook, memenuhi payoff dan CTA jika dipilih. Waktu hook dihitung dari timeline global, bukan 0–3 detik untuk setiap scene. Motion mengikuti timestamp deterministik; gunakan easing, antisipasi, staging, parallax atau perubahan ekspresi sesuai konteks. Frame harus tetap dapat dibaca saat dijeda. Teks, kontras dan safe area relatif terhadap rasio; usulan awal margin horizontal 8% dan vertikal 12% untuk 9:16, dapat disesuaikan saat preview platform. Tidak mengandalkan DOM overlay yang hilang saat export. Transisi diproses oleh host; jika AI menyarankan jenis yang belum didukung, tampilkan fallback dan alasannya sebelum komit.

### Contoh fixture kreatif (30 detik, 8 scene, 3 batch)
| Scene / waktu | Peran dan aksi visual |
|---|---|
| 1 / 0–3 s | Hook: dua tanaman terlihat sangat berbeda; pertanyaan muncul singkat. |
| 2 / 3–7 s | Mundur ke kondisi awal setara; perkenalkan kebiasaan A dan B. |
| 3 / 7–11 s | Perlihatkan rutinitas A dan perubahan kecil. |
| 4 / 11–15 s | Perlihatkan B dan alasan rutinitas terputus. |
| 5 / 15–19 s | Progres waktu paralel; perbandingan tetap terbaca. |
| 6 / 19–23 s | Titik balik: B mulai mencoba langkah kecil. |
| 7 / 23–27 s | Payoff: pertumbuhan menggambarkan hasil kumulatif, bukan angka faktual. |
| 8 / 27–30 s | Takeaway dan CTA pilihan; akhir dapat berdiri sendiri. |

<!-- PAGE -->
## 03G / Compact UX — spesifikasi layar
**North star:** minimalis, compact, powerful. Kompleksitas berada di mesin prompt, bukan di layar. User dapat menyelesaikan alur tanpa memahami JSON, JavaScript, codec atau Story Bible.

| Tahap | Konten utama dan aksi |
|---|---|
| 1. Proyek | Brief, metode narasi, jenis konten, bahasa, durasi, rasio; satu ringkasan target scene/batch. Semua lainnya satu disclosure “Pengaturan lanjutan”. AI: Salin prompt ide; manual/off: Salin prompt storyboard. |
| 2. Ide | Tempel ide dari AI (otomatis validasi); kartu ringkas judul/hook/sinopsis, pilih satu, narasi lengkap melalui detail/edit. Pilih & salin storyboard adalah satu aksi. Generate ulang sekunder. Tahap dilewati jika manual/off. |
| 3. Storyboard | Tempel storyboard & buat scene; otomatis menampilkan scene/batch. Ringkasan jumlah/durasi, edit scene, Story Bible dan data teknis dilipat. |
| 4. Animasi | Batch aktif dan status scene. Salin prompt batch → Tempel & render; autoplay batch setelah berhasil; batch berikutnya jelas. Raw HTML/JSON tetap hidden. |
| 5. Preview & download | Player, timeline compact, status kelengkapan; tombol Render & download. Pilihan ekspor default Auto/1080p/30 FPS, scope seluruh proyek; opsi lain di panel ringkas. |

### Interaksi dan visual system
- Gunakan satu primary CTA per state (salin atau tempel, bukan keduanya bersaing). Copy menyiapkan prompt sekaligus; setelah salin, fokus berpindah ke tindakan tempel. Paste membaca clipboard, validasi, impor, navigasi; untuk animasi sekaligus render dan autoplay. Fallback dialog Ctrl+V memproses langsung. Jika clipboard gagal, salin manual melalui dialog; jangan tampilkan status berhasil palsu.
- Stepper ringkas 5 tahap (4 pada mode manual/off), posisi saat ini jelas; back dan next tidak menghapus input. Pengaturan proyek dan aksi destruktif dipisahkan dalam menu. Tidak ada bagi lokal, form teknis panjang, tombol Generate terpisah atau render kedua.
- Desktop: sidebar ringkas atau stepper, satu area kerja utama. Mobile: satu kolom, CTA mudah dijangkau, tanpa horizontal overflow. Target desain: 390 px dan 1440 px, kontrol sentuh minimal 44 px, label eksplisit, fokus keyboard terlihat, kontras teks 4,5:1 untuk teks normal, status tidak hanya warna. Spasi konsisten 8/12/16 px; dark neutral + aksen lime yang sudah digunakan V4.4; tidak menambah ornamen yang mengganggu.
- Tampilkan status yang dapat ditindaklanjuti: “3/8 scene siap”, “Batch 2 dari 3”, “Scene 4 belum lengkap”; pesan singkat, detail error opsional. Jangan tampilkan skor viral fiktif atau checklist teknik atensi di layar utama. Preview boleh menampilkan catatan kualitas singkat di disclosure.
- Jangan meminta konfirmasi untuk tindakan reversibel biasa; konfirmasi hanya ketika mengganti data/kode yang sudah ada, atau menggunakan ekspor realtime yang bisa meleset. Jika import gagal, state lama tetap utuh. Jika setting berubah, beri status perlu generate ulang, bukan menghapus hasil.

**Target uji UX:** dari proyek baru dengan AI default, satu brief valid cukup untuk menyalin prompt ide. Setelah jawaban AI disalin, satu aksi di Framecraft untuk impor ide; satu aksi pilih + salin storyboard; satu aksi tempel storyboard; dua aksi utama per batch (salin, tempel & render). Penggunaan AI luar dan pemilihan kartu tetap membutuhkan interaksi user; tidak dihitung sebagai otomatisasi tersembunyi. Uji minimal lima pengguna baru (target), tanpa instruksi teknis; minimal empat mampu mencapai preview dan unduhan tanpa bantuan moderator selain masalah provider.

<!-- PAGE -->
## 03H / Requirement baru dan acceptance tests
Semua berikut P0 kecuali FR-41 (P1). Status: implementasi awal sebagian, gate audit terbuka (lihat bagian 11); FR-01–35 dan NFR lama tetap berlaku kecuali diperbarui eksplisit.

| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-36 | Creative config | 16 kategori, mode AI/manual/off, bahasa, durasi, auto scene 4 s, template, karakter, brand, tempo, transisi, CTA; preset/custom; default sesuai 03B. |
| FR-37 | Ide AI | Salin satu prompt berisi seluruh setting, minta tepat 3/5/10 ide JSON; paste valid menampilkan kartu; malformed/duplikat/kurang ide tidak overwrite. |
| FR-38 | Pilih ide | Pilih/edit narasi lengkap; rekomendasi hanya untuk Auto; satu aksi pilih & salin storyboard. Manual/off melewati tahap ide. |
| FR-39 | Duration control | Auto 30 s → target 8; manual jumlah persis; total duration valid 1 ms; batch dari jumlah aktual. Invalid ditolak dengan alasan. |
| FR-40 | Attention engine | P1 memuat hook/curiosity/payoff, P2 merencanakan global beats, P3 memvisualisasikan per scene; tidak mengulang intro di batch selanjutnya. CTA off dipatuhi. |
| FR-41 | Quality review | Catatan kualitas opsional dan rubric manual/AI eksternal; tidak menyatakan peluang viral. A/B alternatif hook dapat diuji pada versi berikutnya. |
| FR-42 | Minimal UX | 5 tahap, skip ide, lanjutan satu disclosure, prompt/code hidden, satu aksi utama per state, mobile/keyboard; no local split. |
| FR-43 | Revisi & migrasi | Proyek V4.4 tetap dapat dibuka; pilihan Auto/manual dan ide disimpan; revisi stale tidak merusak kode, backup JSON dapat dipulihkan. |
| FR-44 | Integrity | Fakta tidak direka, verificationNotes dipertahankan, CTA sesuai pilihan, teks aman; validasi ide dan storyboard tanpa eksekusi kode. |
| FR-45 | Regression | Batch 3+3+3+1, AnimationSpec 1.1, capture, transisi dan ekspor MP4/WebM tetap berfungsi. |

### Acceptance matrix tambahan
| Test | Skenario dan expected result |
|---|---|
| T-10 | Brief saja, default Indonesia/60 s/15 target scene/5 batch; salin prompt memuat semua parameter. |
| T-11 | 3/5/10 ide, malformed JSON/HTML injection/duplicate ID; import atomik dan aman. |
| T-12 | Pilih ide, setting eksplisit tidak berubah; Auto terisi; edit narasi mengubah prompt storyboard. |
| T-13 | 15/30/60 s, manual 7 scene/30 s, kombinasi tidak mungkin ditolak; 10 scene tetap 3+3+3+1. |
| T-14 | Motivasi, Fakta Unik, Tips, Kisah, Pain-Gain, Comparison dan Auto; formula tepat, bahasa/CTA konsisten, pembanding adil. |
| T-15 | Hook awal, payoff akhir, teks terbaca sound-off dan tanpa intro berulang di batch 2; review video nyata. |
| T-16 | Clipboard ditolak, back, reload, mobile 390 px, keyboard, project legacy import; tidak kehilangan input. |
| T-17 | Video end-to-end 30 s/8 scene dan fixture 71 s; MP4/WebM, frame, transisi, cancel, keamanan HTTPS. |

<!-- PAGE -->
## 03I / Quality rubric dan validasi peluang atensi
### Rubric review internal (bukan skor viral)
Nilai 0–2 per dimensi: 0 = tidak terpenuhi; 1 = sebagian; 2 = jelas terpenuhi. Penilaian oleh manusia pada video final atau AI eksternal sebagai saran; mesin lokal hanya dapat memeriksa keberadaan metadata, timestamp, format dan beberapa aturan struktural. Tidak mengklaim mampu menilai emosi/retensi dari kode saja.

| Dimensi | Pertanyaan penilai |
|---|---|
| Hook | Dalam 0–3 detik, apakah penonton memahami alasan untuk lanjut menonton? |
| Curiosity & payoff | Apakah pertanyaan terjawab secara jujur dan memuaskan? |
| Pacing | Apakah tiap beat memajukan cerita tanpa terlalu cepat atau lambat? |
| Visual clarity | Apakah fokus, teks, safe area, kontras dan gerak terbaca tanpa audio? |
| Emotional relevance | Apakah situasi atau manfaat relevan terhadap audiens? |
| Continuity | Apakah karakter, warna, aksi, waktu dan transisi konsisten antar-batch? |
| Share value | Apakah ada insight, manfaat atau pengalaman yang layak dibagikan? |
| Ending & integrity | Apakah CTA natural, tidak menipu, klaim faktual ditandai, akhir memuaskan? |

Usulan gate internal: minimal 12/16 dan tidak ada skor 0 pada hook, visual clarity, payoff, integrity. Untuk video tenang/edukasi, hook boleh berupa pertanyaan atau demonstrasi sederhana. Review dua orang bila tersedia; perbaiki perbedaan penilaian melalui catatan. Ambang ini hipotesis produk, bukan hasil riset atau jaminan performa. Factual claim belum diverifikasi → label belum siap publikasi; jangan dianggap lolos hanya karena skor tinggi.

### Evaluasi nyata setelah MVP
- Bandingkan dua versi hook/pacing dengan isi, audiens dan durasi sebisa mungkin setara; jangan mengubah banyak faktor sekaligus. Catat platform, waktu posting, distribusi dan ukuran sampel sebagai konteks.
- Ukur retensi awal (misalnya 3 detik jika metrik tersedia), average watch time, persentase selesai, replay, share/save per view dan CTA conversion bila relevan. Definisi metrik berbeda antar-platform; jangan membandingkan angka yang definisinya berbeda.
- Tidak ada target view universal; tetapkan baseline dari data pengguna dan uji perubahan relatif. Jika sampel kecil atau distribusi berbeda, tandai hasil tidak konklusif. Jangan menyimpulkan sebab-akibat dari satu video viral.
- V4.5 tidak menambah integrasi analytics, auto-publishing atau akses akun sosial. Data evaluasi dapat dicatat manual, dengan persetujuan pengguna. Ke depan gunakan hasil review untuk memperbaiki template prompt, bukan memaksakan satu formula pada semua jenis konten.

**Prinsip rilis:** video yang jelas, jujur, menarik dan selesai lebih penting daripada efek berlebihan atau mengejar metrik. Attention & Retention Engine tidak mengubah kontrak Canvas, timeline deterministik atau batas keamanan.

<!-- PAGE -->
## 04 / Renderer & timeline
### Kontrak AnimationSpec 1.1 (V4.3, P0)
Scene baru wajib satu Canvas 2D dengan id scene. Semua visual, latar, teks dan efek digambar ke canvas; DOM/CSS overlay bukan bagian frame. Kode mandiri; tanpa aset eksternal dan timer otonom. Preview kode lama tetap tersedia; ekspor tidak dijamin. Pilihan renderer lama disembunyikan karena prompt baru selalu Canvas 2D.

```html
<!doctype html><html><head><style>
html,body{margin:0;overflow:hidden}canvas{display:block;width:100vw;height:100vh}
</style></head><body><canvas id="scene"></canvas><script>
const c=document.getElementById('scene'),g=c.getContext('2d');
window.renderAt = function(seconds,size){
  const w=size?.width ?? Math.round(innerWidth*devicePixelRatio);
  const h=size?.height ?? Math.round(innerHeight*devicePixelRatio);
  if(c.width!==w || c.height!==h){c.width=w;c.height=h;}
  g.fillStyle='#101522'; g.fillRect(0,0,w,h);
  g.fillStyle='#00ddff'; g.beginPath();
  g.arc(w*(0.5+0.3*Math.sin(seconds*2)),h/2,h*.04,0,Math.PI*2);g.fill();
}; window.renderAt(0);
</script></body></html>
```
size bersifat opsional untuk preview; saat capture, width dan height adalah piksel backing-store yang tepat, tanpa multiplier DPR. Host memberi timestamp lokal dan memvalidasi dimensi. Kode produksi harus menangani resize, reset drawing state, batas durasi dan determinisme. Contoh di atas hanya demonstrasi kontrak.

| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-13 | Render deterministik | Timestamp lokal detik, sinkron, independen dari urutan seek; seeded randomness bila diperlukan. Tidak ada timer atau animasi otonom. |
| FR-14 | Validasi | Tolak output hanya canvas/placeholder, script atau renderAt hilang; runtime handshake menguji frame awal dan seek. |
| FR-15 | Transfer frame | Bridge iframe opaque-origin mengirim ImageBitmap via postMessage. Validasi source/token/request ID/dimensi; satu capture in-flight, timeout 6 detik, close bitmap dan iframe. |
| FR-16 | Timeline (V6) | Play/pause/stop/seek, play scene/all, loop, urutkan scene, fullscreen, thumbnail. Waktu global dipetakan ke offset scene. |
| FR-17 | Transisi (V4.3/V6) | Hard cut, fade, wipe, slide, zoom; pengaturan durasi. Shared transitionPlan untuk CSS preview dan Canvas composer; uji kesetaraan visual sebelum rilis. Pengaturan durasi lanjutan V6. |

Waktu scene = waktu global − jumlah durasi scene sebelumnya. Batas scene memakai interval [start, end); seek di akhir film menampilkan frame terakhir. Preview dapat real-time; ekspor memakai timestamp tetap. V4.3 menggunakan transitionPlan bersama untuk preview dan composer Canvas; durasi efek maksimal 0,6 detik per sisi atau sepertiga durasi scene. Kesetaraan visual seluruh efek belum diverifikasi. Tidak ada overlap scene; efek fade/wipe menggunakan hitam atau putih, bukan cross-dissolve dua scene.

<!-- PAGE -->
## 04A / Fondasi capture lokal V4.3
### Implementasi dan acceptance criteria
| ID | Kebutuhan | Acceptance criteria / status |
|---|---|---|
| FR-31 | Capture sesuai ukuran | captureSession(code,width,height,signal) menjalankan iframe terisolasi. renderAt(t,{width,height}) sinkron; satu Canvas 2D dengan dimensi tepat. ImageBitmap dipindahkan ke host; scene non-kompatibel diberi error. |
| FR-32 | Frame stream | projectFrames(scenes,{width,height,fps,signal}) menghasilkan frame berurutan pada n/FPS, timestamp µs, scene index dan durasi frame. Canvas output digunakan ulang; konsumen wajib selesai sebelum next(). |
| FR-33 | Komposisi | composeFrame menggunakan transitionPlan yang juga dipakai preview. Rasio proyek dipertahankan dengan dimensi genap; satu iframe capture aktif, satu bitmap in-flight. |
| FR-34 | Uji kesiapan | Tombol Uji kesiapan video pada Preview memeriksa scene seluruh proyek pada long edge 1280. Capture tengah → awal → akhir → tengah; dua frame tengah dibanding piksel. Hasil per scene, progres, batal, tanpa download palsu. |
| FR-35 | Recovery | Error script, dimensi salah, ketiadaan canvas/renderAt, timeout dan cancel diberi pesan; resource ditutup. Data proyek tidak ditimpa oleh pengujian. |

### Batas dan integrasi encoder
- Ukuran maksimum 3840 per sisi dan 8.294.400 piksel; outputSize membulatkan kedua sisi ke bilangan genap. Pilihan FPS engine 24/30/60; UI ekspor tersedia mulai V4.4.
- projectFrames memakai snapshot scene, timestamp n/FPS, interval scene [start,end), dan durasi frame terakhir disesuaikan dengan akhir timeline. Encoder V4.4 harus menyalin frame sebelum generator melanjutkan; antrean dibatasi dan resource ditutup saat cancel/error.
- Tidak semua kode lama siap video. Uji sampling bukan bukti semua frame deterministik, bebas overlay, atau benar secara artistik. Canvas transparan dikomposisi di atas hitam. Kode lama satu canvas dapat lolos bila ukuran tepat, namun tetap harus direview.
- Sandbox tanpa allow-same-origin, CSP dan validasi pesan mengurangi risiko, tetapi kode scene dapat mengganggu iframe/bridge atau menghabiskan CPU. Timeout tidak dapat menjamin pemulihan infinite loop yang memblokir thread. Jalankan hanya kode yang dipercaya; keamanan produksi masih terbuka.
- Penyimpanan V4.3 memakai key lokal baru; impor backup JSON V4.2 untuk migrasi. Schema project version:4 dipertahankan. Tidak ada API AI, upload frame, encoder, audio atau unduhan video pada V4.3.

### Handoff V4.4
Integrasikan stream dengan WebCodecs + muxer yang sesuai (atau fallback MediaRecorder yang dinyatakan realtime). Deteksi codec, dukungan secure context dan resolusi aktual. Tambahkan satu tombol Render & Download, progress/cancel, scope seluruh proyek/batch/scene, file valid. Jangan mengklaim MP4 sebelum kontainer dan playback diverifikasi.

<!-- PAGE -->
## 05 / Ekspor video & audio
### Local Video Exporter (V4.4, P0)
Browser pengguna merender frame, mengomposisi transisi, melakukan encoding/muxing, lalu mengunduh file. Tidak ada upload frame/video ke server Framecraft. Gunakan timestamp n/FPS dan antrean encoder terbatas; frame segera dilepas. WebCodecs memerlukan deteksi kemampuan browser dan muxer untuk menghasilkan kontainer video yang valid; MediaRecorder dapat dipakai sebagai fallback realtime dengan batasan kualitas/FPS yang dijelaskan.

| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-18 | Export settings | Default 1080p (sisi panjang 1920), 30 FPS, format otomatis. Pilihan 480p/720p/1080p/1440p/4K dan 24/30/60 FPS hanya ditawarkan jika layak. Rasio proyek dipertahankan. |
| FR-19 | Codec | Deteksi H.264/MP4 dan alternatif WebM yang didukung. Tidak mengubah ekstensi WebM menjadi MP4 palsu. Beri alasan jika tidak didukung. |
| FR-20 | Scope | Ekspor scene aktif, batch aktif, atau seluruh scene berurutan sebagai satu video. Tolak scene invalid sebelum render; deteksi stale menyeluruh tetap gate V5. |
| FR-21 | Progress & cancel | Tampilkan jumlah frame, progres, tahap render/encode; cancel menghentikan antrean dan membebaskan frame/encoder. File parsial tidak ditawarkan sebagai video selesai. |
| FR-22 | Download | File valid dapat diputar; dimensi dan jenis file benar. Jalur deterministik menargetkan durasi/FPS presisi; mode realtime dapat meleset. Tidak ada scene/transisi yang hilang (gate audit). |

Contoh: 71 detik × 30 FPS = 2.130 frame. Pada 1920 × 1080 RGBA, satu frame mentah sekitar 7,9 MiB; jangan menahan seluruh frame di RAM. Encoding dapat lebih cepat atau lebih lambat dari playback. Kinerja bergantung perangkat, codec dan kompleksitas. 4K/60 FPS bukan jaminan universal.

### Audio & narration (V7, P1)
| ID | Kebutuhan | Acceptance criteria |
|---|---|---|
| FR-23 | Audio opsional | Upload voice-over, musik, sound effects; kontrol volume, trim, offset, fade. Video tanpa audio tetap berfungsi. |
| FR-24 | Subtitle | Buat cue awal dari teks narasi dan timing scene; dapat diedit, bukan pengakuan ucapan otomatis. |
| FR-25 | Sinkronisasi | Audio/video dimux dengan timeline yang sama; tidak ada drift yang terlihat pada fixture 71 detik. Uji audio pendek/panjang dan mute. |

Narasi teks pada V4 adalah arahan visual, bukan rekaman suara. TTS, ekspor GIF, dan ekspor banyak file sekaligus adalah kandidat setelah jalur video utama stabil; bukan syarat MVP.

<!-- PAGE -->
## 06 / Keamanan, penyimpanan & kualitas
### Non-functional requirements
| ID | Persyaratan | Kriteria verifikasi |
|---|---|---|
| NFR-01 | Isolasi kode AI | Anggap HTML/JS tidak tepercaya. iframe sandbox allow-scripts tanpa allow-same-origin; CSP ketat, tidak akses host, network atau navigasi luar. Uji negatif. |
| NFR-02 | Bridge terbatas | Validasi event.source, token sesi dan schema pesan; origin sandbox dapat null. Batasi jenis pesan, ukuran, frame rate; tidak ada eksekusi string di host. |
| NFR-03 | Resource limits | Batasi ukuran kode/JSON, resolusi, antrean frame dan waktu. Timeout, cancel, recovery. Sandbox iframe saja tidak menjamin penghentian infinite loop; evaluasi worker/isolasi proses. |
| NFR-04 | Privasi | Konten proyek tersimpan lokal secara default; pengguna memilih sendiri data yang dikirim ke AI luar. Tidak menyimpan API key atau upload video otomatis. |
| NFR-05 | Penyimpanan | Baseline localStorage + export JSON; V8 IndexedDB, schema migration, recovery, quota error, backup. Konfirmasi overwrite/destructive actions. |
| NFR-06 | Kompatibilitas | Target awal desktop Chrome/Edge dengan feature detection. Uji Firefox/Safari dan mobile sebelum menyatakan dukungan; sediakan fallback atau pesan jelas. |
| NFR-07 | UX & aksesibilitas | Lima tahap (empat jika ide dilewati), aksi utama jelas, prompt/kode tersembunyi, clipboard fallback, label, keyboard, focus, error spesifik, status dan responsive layout. |
| NFR-08 | Performa | Preview target 30 FPS pada perangkat referensi yang ditetapkan saat QA; tidak ada klaim universal. Ekspor frame-by-frame tidak mengharuskan realtime. |

### Arsitektur target
Static hosting → Project Store → Idea/Storyboard/Batch Prompt Builder (Content Intelligence + Attention Engine) → AI eksternal (copy-paste) → Import Validator → Sandbox Renderer → Timeline/Compositor → Encoder/Muxer → Download. AI eksternal tidak dipanggil otomatis. Pemrosesan dan penyimpanan hasil lokal; biaya hosting/domain tetap mungkin ada.

### Risiko dan mitigasi
| Risiko | Mitigasi |
|---|---|
| Respons AI terpotong atau hanya canvas | Batch kecil, schema ketat, validasi atomik, repair prompt. |
| Karakter berubah antar-batch | Story Bible konsisten; referensi state; review visual. Tidak menjamin konsistensi piksel. |
| Kode AI berbahaya / hang | Isolasi berlapis, pembatasan resource, security audit sebelum publikasi. |
| Encoder tidak tersedia / RAM habis | Feature detection, WebM fallback, turunkan resolusi/FPS, antrean terbatas. |
| Proyek hilang | Autosave, ekspor JSON, backup dan recovery; jangan mengandalkan localStorage saja. |

<!-- PAGE -->
## 07 / Roadmap & release gates
**Roadmap aktif diperbarui oleh addendum v1.6.7; gate dan bukti historis di bawah tetap berlaku sebagai konteks pengembangan.**
| Versi | Fokus / status per 8 Des 2026 | Gate sebelum lanjut |
|---|---|---|
| V1–V3 | Fondasi tersedia (legacy) | Prompt per scene, editor, demo preview, impor/ekspor proyek. |
| V4 | Storyboard tersedia awal | Uji AI nyata pendek/sedang/panjang, review makna, uji penyimpanan lokal. |
| V4.1 | Guided workflow — tersedia | Enam langkah, pengaturan lanjutan, progres, mobile. |
| V4.2 | Clipboard-first batch — tersedia awal | 3+3+3+1, heading scene, copy, paste & render, fallback. Uji AI nyata dan file lokal masih terbuka. |
| V4.3 | Renderer Ready — implementasi awal tersedia | Capture, seek, stream, dimensi, komposisi dasar; QA AI nyata dan keamanan masih terbuka. |
| V4.4 | Local Video Exporter — implementasi awal tersedia | Unduhan MP4 bila didukung, WebM fallback; playback, resolusi/FPS/durasi dan cancel teruji. |
| V4.5.1 | Project Configuration — implementasi awal | Default/preset/custom, 16 kategori, bahasa/durasi, 4 s per scene, compact UI. |
| V4.5.2 | AI Creative Planner — implementasi awal | P1 ide JSON, pilih/edit, Auto resolution, hook/payoff, validasi atomik. |
| V4.5.3 | Storyboard Integration — implementasi awal | P2/P3 metadata atensi, total durasi, Story Bible, batch dan regresi. |
| V4.5.4 | Quality & performance audit — berikutnya | AI nyata, UX, rubric video, fixture 71 detik, transisi, memory/CPU, keamanan, HTTPS. |
| V5 | MVP Release — rencana | Workflow ide/cerita/visual hingga video; repair prompt, retry, stale/ID stabil, recovery dan gate keamanan. |
| RC.4 | Natural Character & Acting — rencana berikutnya | Anatomi, tangan, ekspresi, body language, rig modular. |
| RC.5 | Creative polishing — rencana | Benchmark visual, AI nyata, performa dan gate Stable. |
| V5 Stable | Finalisasi core — rencana | Seluruh gate publik lulus. |
| V6 | Modular Architecture & Custom Style Studio — rencana | Paket style, visual library, engine modular. |
| V7 | Custom Character Studio — rencana | Character DNA, reusable rig dan visual library. |
| V8 | Advanced Composer & Audio — rencana | Timeline, thumbnail, reorder, narasi, musik, subtitle. |
| V9 | Database, Admin & Membership — rencana | Akun, kuota custom dan entitlement server-side. |
| V10 | Character & Style Marketplace — rencana | Moderasi, lisensi, transaksi, revenue sharing. |

### Test matrix prioritas (tambahan V4.5: lihat 03H)
| Test ID | Skenario / expected result |
|---|---|
| T-01 | 1, 2, 3, 10 scene; batch size 3 → 1, 1, 1, 4 batch. Untuk 10: 1–3/4–6/7–9/10; ubah ke 4 → 3 batch. |
| T-02 | Narasi off/global/per scene; cerita pendek, sedang, panjang; tidak ada beat penting hilang atau scene dummy. |
| T-03 | Impor JSON rusak, ID ganda, durasi salah, batch kurang/lebih ID, HTML hanya canvas; tidak menimpa proyek. |
| T-04 | Seek tidak berurutan; boundary scene; resize; frame deterministic; runtime error dan timeout. |
| T-05 | Coba akses parent, storage, network, navigasi; host terlindungi; dokumentasikan keterbatasan isolasi dan recovery. |
| T-06 | Ekspor fixture 71 detik 30 FPS = 2.130 frame, cek playback, transisi, dimensi; cancel; codec unsupported. |
| T-07 | Reload, impor versi lama, quota error, recovery, audio off/on dan mobile/desktop sesuai tahap. |
| T-08 | Copy prompt satu klik; paste tiga blok lengkap → simpan dan autoplay. Clipboard ditolak → dialog, Ctrl+V langsung proses. |
| T-09 | Nomor ganda/salah, output kurang, pengaturan berubah, overwrite batal → kode lama aman. Batch akhir hanya Scene 10. |

<!-- PAGE -->
## 08 / Hasil pengujian dan keputusan terbuka
### Bukti V4.3 — Chromium headless
Pengujian menggunakan HTML yang dimuat langsung (set_content), dengan kode fixture buatan dan demo Saturnus. Pembukaan file:// ditolak oleh kebijakan lingkungan pengujian. Pengujian tidak menggunakan Gemini nyata.

| Test ID | Skenario | Hasil aktual |
|---|---|---|
| QA-01 | Storyboard 10 scene | 10 scene, 71 detik, 4 batch (3+3+3+1). |
| QA-02 | Clipboard fallback dan output canvas saja | Dialog tersedia; output tidak lengkap ditolak, 0 kode tersimpan. |
| QA-03 | Paste batch 1 dan batch terakhir | 3 kode masuk dan autoplay; berpindah scene; batch terakhir hanya Scene 10. Tidak ada runtime error pada regresi batch. |
| QA-04 | Preview demo Saturnus | 2 scene; handshake ready. |
| QA-05 | Capture dan seek demo | 2/2 lulus sampel pada 1280×720. |
| QA-06 | Stream dua scene @24 FPS | Fixture 0,25+0,25 detik, 320×180: 12 frame; boundary frame 6 pada 250.000 µs, scene kedua. Capture iframe ditutup, iframe preview tetap ada. |
| QA-07 | Error dan cancel | Throw pada renderAt terdeteksi; abort mengembalikan AbortError. Error disengaja muncul pada log pengujian negatif. |

### Gate yang masih terbuka
- Gemini/AI nyata, file lokal, persistensi, kualitas storyboard dan visual lintas batch, DPR/rasio/resolusi/perangkat lain, kesetaraan semua efek transisi, limit resource/infinite loop dan keamanan produksi belum terverifikasi.
- Uji sample 2/2 tidak berarti semua scene proyek lain kompatibel. Status “Ada kode” berbeda dari lulus capture; diagnostic hanya berlaku pada snapshot saat diuji.
- V4.4 menambahkan video download dan encoder/muxer; lihat bukti baru pada bagian 09. Audio dan benchmark ekspor penuh 71 detik masih terbuka. Tidak ada persentase kesiapan produk yang disimpulkan dari fixture.
- Prioritas: V4.5.1–V4.5.3 Creative Planner → V4.5.4 audit → V5 MVP. Tentukan perangkat referensi dan verifikasi codec/resolusi, ketahanan, kualitas dan keamanan sebelum rilis publik.

**Referensi internal:** Framecraft-PRD v1.1; animation-studio-v4-batch.html (baseline V4.2); animation-studio-v4.3.html (implementasi); pengujian fixture Chromium. Bukti historis V4.3; bagian 09 memperbarui status dan keputusan untuk V4.4.


<!-- PAGE -->
## 09 / Implementasi V4.4 & hasil QA
### Keputusan implementasi
- Satu panel Download video di Preview: format Auto/MP4/WebM, resolusi sisi panjang 854–3840 piksel, 24/30/60 FPS, scope proyek/batch/scene, progress, cancel. Diagnostik frame opsional dilipat. Alur copy/paste batch tetap sama.
- WebCodecs + muxer mandiri (AVC MP4 atau VP8/VP9 WebM) menggunakan frame timestamp dari projectFrames; pilih encoder melalui feature detection. Auto memprioritaskan jalur deterministik, lalu MediaRecorder; format manual tidak diam-diam berubah. Mode realtime meminta persetujuan karena FPS/durasi dapat meleset. Tidak otomatis mengganti codec jika encoding yang sudah berjalan gagal.
- Batas implementasi: 600 detik, 60.000 frame, 512 MiB data video terkompresi, 3840 piksel per sisi dan 8.294.400 piksel per frame. Antrean encoder dibatasi, frame dilepas, video tanpa audio. Memori aktual bisa lebih besar dari batas payload; perangkat lemah dapat gagal. Gunakan tab aktif dan resolusi lebih kecil bila perlu.
- MediaRecorder WebM dengan segmen tak berukuran dan Info tanpa durasi mendapat metadata durasi realtime perkiraan; bukan jaminan akurasi seek di semua browser. Muxer WebCodecs membuat kontainer tanpa dependensi, mengharuskan chunk berurutan dan konfigurasi codec tetap.
- Perbaikan autosave: penyimpanan dengan isi identik tidak membatalkan diagnostik. Perubahan proyek membatalkan capture/ekspor; snapshot ekspor mempertahankan scope. Key penyimpanan V4.3 dipertahankan untuk deployment domain yang sama. Backup JSON sebelum upgrade.

### Hasil aktual V4.4
| Test ID | Skenario | Hasil |
|---|---|---|
| QA-08 | Storyboard 10 scene & diagnostik demo | 71 detik, 4 batch; 2/2 lulus 1280×720, tanpa menunggu autosave. |
| QA-09 | Unduh MP4 seluruh proyek | MediaRecorder, H.264, 854×480, 24 frame; durasi 0,987 s untuk target 1 s. |
| QA-10 | Unduh WebM batch aktif | MediaRecorder, VP8, 854×480, 24 frame; 0,996 s untuk target 1 s. |
| QA-11 | Unduh WebM scene aktif | 12 frame, 854×480, 0,497 s untuk target 0,5 s. |
| QA-12 | Muxer mandiri MP4 dan WebM | Fixture packet aktual dengan timestamp 24 FPS; 24 frame, 1,000 s, 854×480, decode FFmpeg lulus. Bukan tes WebCodecs langsung. |
| QA-13 | Cancel & kode kosong | Cancel tidak membuat unduhan; kode kosong ditolak. Tidak ditemukan page error pada jalur uji. |

Chromium headless memuat HTML langsung; FFprobe/FFmpeg memverifikasi file nyata. Fixture demo dipersingkat dan hard cut, bukan video cerita 71 detik. WebCodecs tidak tersedia dalam konteks tes tidak aman; pipeline encoder langsung pada HTTPS belum teruji. Navigasi hosting cPanel nyata, file lokal, 1080p/4K, 60 FPS, transisi, AI nyata dan pengujian keamanan tetap gate V4.5.

<!-- PAGE -->
## 10 / Deployment & gate V4.5
### Standar rilis cPanel (artefak baseline V4.4; rilis berikutnya mengganti nomor versi)
| Artefak | Isi |
|---|---|
| framecraft-v4.4-cpanel.zip | index.html di root; aplikasi statis tanpa dependency. |
| Framecraft-PRD-v1.3.md / .docx | Dokumen produk internal, tidak masuk ZIP publik. |
| framecraft-roadmap-v4.4.html | Tracker internal dengan status bukti dan checklist. |
| framecraft-v4.4-test-report.md | Hasil pengujian, keterbatasan dan langkah verifikasi. |

Upload ZIP ke document root domain (mis. public_html), backup index.html lama, ekstrak dan buka melalui HTTPS. Tidak perlu database, Node.js atau API key. Uji menu demo Saturnus → Preview → Render & download video. Lalu uji narasi Lentera Terakhir menggunakan AI eksternal. Jangan publikasikan sebagai layanan production-ready sebelum audit keamanan kode AI; sandbox tidak menjamin menghentikan infinite loop. Tidak ada proses encoding di server Framecraft; HTTPS, hosting dan biaya AI eksternal tetap menjadi tanggung jawab terkait.

### Prioritas V4.5.1–V4.5.4 — Creative Planner & audit
- Implementasi konfigurasi → ide AI → pilih narasi → storyboard → metadata atensi ke prompt batch. Uji T-10–T-17, termasuk migrasi dan UX compact. Tidak mengubah renderer/encoder tanpa kebutuhan dan regression test.
- Review hasil video final dengan rubric 03I; lakukan perbaikan prompt sebelum gate MVP. Tidak perlu integrasi sosial atau analytics untuk tahap ini.
- Uji WebCodecs langsung pada Chrome/Edge HTTPS; verifikasi MP4/VP8/VP9 dan fallback pada perangkat nyata. Audit muxer, timestamp, keyframe, seek, finalisasi/cancel, batas memori dan codec failure.
- Uji narasi panjang, respons Gemini asli, semua scene dan transisi; fixture 71 detik @30 FPS, rasio portrait/square, resolusi 720p/1080p dan performa 60 FPS/4K jika mampu.
- Audit sandbox, CSP, navigation, payload berbahaya, resource limit, recovery, storage dan clipboard di domain aktual. Perbaiki stale code dan identitas scene sebelum V5.
- Pertahankan prinsip UX minimum click, maximum function. Hanya fitur utama terlihat; pengaturan teknis tetap opsional.

### Kriteria rilis MVP V5
Workflow brief → ide (opsional) → storyboard → batch → preview → unduh video harus berhasil pada perangkat referensi menggunakan AI nyata. Unduhan deterministik harus memiliki durasi dalam toleransi satu frame dan dimensi/FPS sesuai pilihan; mode realtime diberi penjelasan jelas. Kegagalan tidak merusak proyek dan tidak menawarkan file parsial. Keamanan produksi wajib ditinjau sebelum akses publik. Gate Creative Planner dan UX (03H–03I) harus lulus; data performa sosial dievaluasi setelah MVP, bukan syarat view tertentu.

<!-- PAGE -->
## 11 / Implementasi V4.5 — Creative Planner & Attention Engine
**Status:** implementasi awal V4.5.1–V4.5.3 tersedia; V4.5.4 audit belum lulus. Persyaratan v1.4 tetap berlaku; bagian ini mengoreksi status sebelumnya, bukan membatalkan acceptance criteria.

### Keputusan implementasi
- Proyek baru kosong dengan default Ide AI, Indonesia, durasi 60 detik, target 15 scene, 3 ide, batch 3, rasio 16:9. Narasi sendiri dan tanpa narasi melewati langkah ide. Setting proyek utama terlihat; opsi lanjutan dilipat. Langkah Storyboard mencakup impor dan review scene; total lima langkah visual (empat untuk manual/off).
- P1 `ideas-1.0`: validasi jumlah, ID unik, field teks, metadata perhatian, verificationNotes; render kartu melalui textContent. Pilih dan edit narasi; pengaturan eksplisit terkunci, hanya Auto diisi rekomendasi yang sesuai. P2 memuat kontrak durasi milidetik, metadata perhatian dan label tempo/transisi; P3 menyertakan konfigurasi efektif, Story Bible dan posisi global, tidak mengulang hook setiap batch.
- Default scene auto = ceil(durasi/4), bukan jumlah scene wajib. Manual harus tepat dan memungkinkan durasi 1–120 detik per scene. Storyboard target 30 s boleh 8 scene dengan 3+3+2 batch; jumlah akhir dari JSON valid. Pengaturan berubah menandai hasil lama tidak mutakhir, tanpa menghapus kode. Perubahan batch size sendiri tidak mengharuskan storyboard ulang.
- Penyimpanan `framecraft-v45-creative` terpisah. Import JSON lama memakai mode durasi bebas (legacy) agar tidak memaksakan target 60 detik pada proyek lama. Encoder V4.4 dan AnimationSpec 1.1 dipertahankan. Penilaian kreatif bersifat review, bukan skor viral prediktif; voice-over belum dibuat.

### Hasil pengujian dan gate
| Skenario | Hasil |
|---|---|
| Default 60 s / 15 scene; 30 s / 8 scene | Lulus perhitungan target |
| Tiga ide, pilih narasi, pengaturan eksplisit | Lulus fixture; content type dan bahasa terkunci, karakter Auto terselesaikan |
| JSON rusak / ID duplikat / durasi salah | Ditolak; ide lama dipertahankan |
| Manual dan off; 40 scene / 30 s | Lewati ide; kombinasi mustahil ditolak |
| Storyboard baru | 8 scene, 30 s, 3 batch; hook tersimpan |
| Legacy dan batch playback | 10 scene / 71 s / 4 batch; tiga HTML masuk dan autoplay |
| Mobile / desktop | 390 px tanpa overflow pada setup; Chromium tanpa page error pada jalur uji |
| MP4 / WebM | MediaRecorder, H.264 / VP8, 854×480, masing-masing 24 frame; durasi 0,9872 / 0,994599 s, FFmpeg decode lulus |

Uji menggunakan fixture buatan, ekspor dua scene Saturnus yang dipersingkat menjadi 1 detik, dan Chromium set_content. File:// diblokir; bukan pengujian cPanel HTTPS. Jumlah ide 5/10, semua opsi custom, reload, storage, clipboard domain, pengguna nyata, WebCodecs langsung, video panjang, seluruh transisi, performa dan keamanan masih perlu audit. Tidak ada klaim bahwa Creative Planner menghasilkan video viral. Detail lihat `framecraft-v4.5-test-report.md`.

### Rilis dan langkah berikutnya
Paket publik `framecraft-v4.5-cpanel.zip` berisi `index.html` di root. Backup index lama dan ekspor JSON proyek sebelum upgrade; gunakan HTTPS. PRD dan roadmap internal dipisahkan. Berikutnya V4.5.4: uji nyata satu video 30 detik dari brief hingga file akhir, review rubric, regresi dan security/performance audit sebelum V5.


## 12 / Hotfix V4.5.1 — Clipboard tanpa kolom paste

- **FR-29 / UX wajib:** tombol Tempel ide, Tempel storyboard, dan Tempel & render membaca clipboard langsung dan otomatis memvalidasi serta mengimpor hasil. Tidak ada kolom raw JSON/HTML atau tombol proses tambahan.
- Bila clipboard kosong, tidak diizinkan, atau output tidak valid, tampilkan petunjuk ringkas dan pesan error; Ctrl+V / Cmd+V pada dialog langsung memicu pemrosesan. Tombol coba lagi tersedia untuk meminta ulang akses clipboard. Fallback salin prompt tetap boleh menampilkan teks terpilih jika copy otomatis gagal.
- Payload invalid tidak menimpa data valid sebelumnya. Kunci penyimpanan V4.5 dipertahankan untuk kompatibilitas upgrade pada origin yang sama.
- Uji Chromium dengan clipboard API simulasi: impor tiga kartu satu klik, penolakan izin tanpa field, event paste otomatis, penolakan JSON rusak tanpa kehilangan ide, retry dan lanjut storyboard lulus. Pengujian clipboard OS asli dan origin HTTPS tidak dapat dijalankan karena navigasi diblokir lingkungan uji. Fallback keyboard asli dan perangkat mobile perlu diverifikasi; terutama izin clipboard pada HP.
- Hotfix ini tidak mengubah kontrak AI, renderer, atau encoder. Audit V4.5.4 masih terbuka. Paket publik: `framecraft-v4.5.1-cpanel.zip`.

## 13 / Hotfix V4.5.2 — Single-copy batch response

- Temuan audit: P3 V4.5.1 meminta satu jawaban tetapi beberapa fenced HTML, menyebabkan beberapa tombol Copy pada AI eksternal.
- FR-10 dan FR-28/29: satu prompt per batch, satu jawaban dalam satu blok text, satu Copy, satu Tempel & render. Default tiga scene tetap berlaku; batch akhir hanya meminta scene tersisa. Judul dan nomor absolut scene tetap terdapat dalam prompt.
- Parser baru menerima paket mentah atau satu fence luar; CRLF dinormalisasi. Marker akhir, semua nomor yang diminta, dokumen HTML lengkap, dan tidak adanya duplikat wajib. Format lama tetap didukung. Renderer, encoder, penyimpanan dan mode clipboard tidak diubah.
- Tes Chromium dengan fixture demo: format fenced/raw/CRLF, nomor 4–6, scene 10 tunggal, duplikat, nomor salah, scene hilang, paket/HTML terpotong, kompatibilitas format lama, prompt satu fence, simulasi Copy, Tempel & render serta autoplay lulus. Tidak ada page error pada tes final. Bukan tes respons Gemini nyata atau clipboard OS/HTTPS. Regresi ekspor video tidak diulang pada hotfix ini. Audit V4.5.4 tetap terbuka.
- Paket deployment: `framecraft-v4.5.2-cpanel.zip`, index.html di root. Backup proyek dan index sebelumnya. Key penyimpanan tetap sama.


## 14 / Hotfix V4.5.3 — Native clipboard fallback

- FR-29: tetap satu klik baca clipboard dan proses jika API tersedia dan diizinkan. Pada HTTP/non-secure context atau API tidak tersedia, langsung tampilkan fallback native, tanpa mencoba memaksa izin. Pada akses ditolak, timeout (8 detik), clipboard kosong, atau payload invalid, tampilkan penyebab yang sesuai.
- Fallback memfokuskan satu area tempel native ringkas; menerima Ctrl+V/Cmd+V atau paste bawaan keyboard/menu HP. Event paste langsung memvalidasi dan memproses isi; fallback event input menerima paste yang tidak menghasilkan ClipboardEvent yang dapat digunakan. Teks tidak ditampilkan atau disimpan dalam area fallback; tidak ada tombol submit. Copy prompt fallback lama dipertahankan. Tombol coba tempel otomatis hanya muncul jika API didukung dan secure context.
- Tidak menjanjikan pembacaan clipboard tanpa izin pengguna; HTTPS diperlukan pada hosting publik. Tidak mengubah kontrak batch satu blok, renderer, encoder, atau key penyimpanan.
- Tes Chromium set_content: non-secure fallback, fokus area, tiga ide melalui event paste, input simulasi mobile, validasi invalid tanpa menimpa ide, direct read mock, NotAllowedError mock, retry, clipboard kosong, copy fallback, storyboard 10 scene, impor batch tiga scene dan autoplay melalui fallback lulus. Tidak ada page error pada skenario tersebut. Event dan API clipboard disimulasikan; clipboard OS, native long-press HP, HTTPS/cPanel nyata belum diverifikasi karena navigasi localhost diblokir. Ekspor video tidak diuji ulang.
- Paket publik `framecraft-v4.5.3-cpanel.zip` hanya berisi index.html; ekstrak setelah backup file dan proyek JSON. Audit kualitas V4.5.4 tetap terbuka.


## 15 / V4.5.4 — Audit internal dan stabilitas

- FR-10/29: kontrak single-copy batch dan clipboard native tetap wajib.
- FR-10/renderer/export: storyboard stale (signature tersedia, konfigurasi berubah) tidak boleh generate/import batch atau unduh video; scope tanpa kode tidak dapat diekspor. Data lama dipertahankan dan dapat dibackup sebagai proyek JSON. Proyek legacy tanpa signature tidak mendapat jaminan freshness.
- FR-duration: storyboard baru wajib sesuai total durasi target pada presisi milidetik, bukan toleransi 1 ms. Ekspor storyboard harus mempertahankan attentionPlan dan metadata perhatian setiap scene.
- FR-renderer: error capture menampilkan nomor absolut dan waktu lokal; kode preview invalid menghentikan playback. Playback batch tidak menerapkan transisi keluar ke scene di luar batch. Readiness check dan export tidak berjalan bersamaan.
- FR-export: mode kompatibilitas MediaRecorder menampilkan waktu rekam terhadap target dan peringatan drift; label ini tidak dianggap durasi aktual kontainer. WebCodecs jalur presisi tetap direncanakan diuji pada HTTPS.
- NFR-storage: flush edit yang tertunda pada pagehide jika browser mengizinkan. Key V4.5 tidak berubah; persistensi domain perlu diuji.
- Gate V5: audit kualitas manusia pada respons AI nyata, HTTPS, clipboard perangkat, WebCodecs, keamanan dan kinerja belum lulus. Jangan menandai MVP siap produksi.

### Hasil audit dan bukti
Chromium headless, set_content, fixture buatan; bukan AI eksternal asli.

| Tes | Hasil |
|---|---|
| Clipboard langsung (mock), permission denied, paste event, input mobile simulasi, retry, kosong | Lulus |
| Ide tiga kartu, invalid JSON mempertahankan data, storyboard 10 scene, batch tiga scene autoplay | Lulus |
| Storyboard valid tidak dianggap stale; perubahan brief mengalihkan ke storyboard; unduh scope kosong/stale dinonaktifkan | Lulus |
| Error capture pada offset 6 menunjukkan Scene 7 dan waktu lokal | Lulus |
| Sandbox: akses parent DOM dan localStorage oleh fixture ditolak | Lulus sampel; bukan security audit lengkap |
| MP4 8 scene, 8 s, 1280×720 @24 FPS | 192 frame; 7,973 s sebelum tambahan label waktu rekam; unduhan MP4 diulang setelah label ditambahkan |
| MP4 8 scene, 30 s, 1280×720 @24 FPS; semua 8 jenis transisi digunakan | 720 frame, 30,017267 s, H.264, 3.871.047 byte; decode lulus |
| WebM 2 scene, 1 s, 854×480 @24 FPS | 24 frame, 0,992099 s, VP8; decode lulus; unduhan diulang setelah label ditambahkan |
| WebM 2 scene, 1 s, 1920×1080 @24 FPS | 24 frame, 1,292500 s, VP8; decode lulus, target waktu tidak tercapai |
| Runtime pageerror pada skenario di atas | Tidak ditemukan |

FFprobe dan FFmpeg digunakan untuk memeriksa unduhan aktual. MP4 30 s mencatat satu peringatan DTS pada muxer null FFmpeg saat decode; PTS dan DTS paket sumber terurut ketat menurut FFprobe (720/720). Tidak mengklaim presisi frame timing MediaRecorder atau kompatibilitas semua player. Tes 30 s dan 1080p dilakukan sebelum penambahan label waktu rekam; tidak ada perubahan algoritme encoding setelahnya. Seluruh efek transisi dijalankan, tetapi kesetaraan pixel preview vs ekspor belum diuji. Fixture memakai ulang ilustrasi Saturnus, bukan video narasi siap publikasi.

## Gate terbuka
- P0: uji AI Gemini/ChatGPT nyata dari ide ke video, kualitas hook/payoff, kontinuitas karakter, pemeriksaan fakta dan penilaian manusia.
- P0: HTTPS cPanel/Chrome/Edge nyata, clipboard OS/HP, WebCodecs end-to-end. Navigasi HTTPS di lingkungan ini gagal ERR_BLOCKED_BY_ADMINISTRATOR.
- P0: keamanan penuh sandbox (termasuk navigasi iframe, resource exhaustion, infinite loop); isolasi origin sampel bukan jaminan keamanan. Jangan gunakan kode tidak tepercaya pada produksi tanpa audit.
- P1: 71 detik @30 FPS, 1080p/4K pada perangkat referensi, portrait, paritas transisi, profiling CPU/RAM/GPU, storage dan recovery aktual, aksesibilitas/UI pengguna nyata. MediaRecorder 1080p mengalami drift pada fixture; gunakan resolusi lebih rendah atau WebCodecs jika didukung (belum teruji end-to-end).
- P1: identitas dan freshness kode per scene, repair prompt dan retry, cancellation stress test. Guard baru hanya mendeteksi perubahan terhadap signature storyboard pada proyek yang memilikinya; tidak membuktikan setiap kode cocok dengan scene, khususnya proyek legacy.

## Paket rilis
`framecraft-v4.5.4-cpanel.zip`: index.html di root. Backup index dan ekspor JSON sebelum ekstrak; gunakan HTTPS. PRD dan roadmap internal di luar ZIP. Status V4.5.4: implementasi perbaikan tersedia, audit belum ditutup; V5 belum dirilis.

## 16 / Hotfix V4.5.5 — JSON single-copy batch

- Menggantikan format output utama marker V4.5.2 dengan satu objek JSON, untuk mengurangi kecenderungan AI memisahkan HTML menjadi beberapa blok. Default 3 scene per batch; batch sisa mengikuti jumlah sebenarnya.
- Prompt memprioritaskan satu blok JSON sejak awal dan mengulang kontrak di akhir. Renderer, encoder, clipboard dan key penyimpanan tidak berubah. UI utama tetap Salin prompt batch → Tempel & render.
- Chromium: impor 10 scene; satu paste JSON fenced memasukkan 3 scene dan autoplay; parser menerima JSON mentah untuk batch 4–6 dan batch akhir 10; menolak scene hilang, duplikat, di luar batch, schema invalid, JSON terpotong dan HTML tidak lengkap; format marker lama tetap diterima; tidak ada pageerror dalam skenario tes.
- Belum menguji respons Gemini sungguhan, clipboard OS, deployment HTTPS, atau mengulang ekspor video. Tidak menjamin AI mematuhi satu blok; audit V4.5.4 tetap terbuka.
- Paket deployment `framecraft-v4.5.5-cpanel.zip` berisi index.html di root.

## 17 / Hotfix V4.5.6 — Auto batch video download

- FR-export (override workflow sebelumnya): secara default Tempel & render melakukan validasi satu paket batch, impor atomik seluruh kode, membuka halaman Video, menetapkan scope Batch aktif, lalu memulai capture, encoding dan permintaan unduhan otomatis tanpa tombol ekspor kedua. Batch 1–3 menghasilkan satu video untuk tiga scene; batch terakhir mengikuti jumlah scene sebenarnya. Tidak menunggu batch lain dan tidak mengunduh ulang seluruh proyek otomatis.
- Pengaturan format, FPS, dan resolusi ekspor tetap tersedia. Default resolusi 720p (sebelumnya 1080p), FPS 30, format Auto. Mode MediaRecorder memberi peringatan timing tanpa dialog konfirmasi tambahan.
- Satu checkbox compact, Unduh video batch otomatis, default aktif; opt-out tersimpan lokal jika browser mengizinkan dan mempertahankan preview autoplay tanpa ekspor. Ekspor manual Seluruh proyek/Batch aktif/Scene aktif tetap tersedia.
- File hasil encoding tersedia dalam tautan Blob terpasang di halaman, dengan atribut download dan nama file. Otomatis memanggil klik, tetapi browser berwenang memblokir atau meminta konfirmasi; UI tidak mengklaim file sudah disimpan. Tautan unduh ulang tersedia tanpa encoding ulang hingga ekspor berikutnya atau halaman ditutup.
- Data invalid tidak memicu ekspor; batal tidak menghasilkan file parsial dan kode yang sudah diimpor tetap tersimpan. Key proyek dan kontrak JSON batch tidak berubah. Algoritme encoder tidak berubah.
- QA Chromium headless, fixture lokal, simulasi native paste event: 3 scene / 0,75 s otomatis menghasilkan MP4 H.264 854×480, 18 frame, 0,748867 s; batch akhir 1 scene / 0,25 s menghasilkan WebM VP8 6 frame, 0,249399 s; manual seluruh proyek 4 scene / 1 s menghasilkan MP4 24 frame, 0,988 s. Semua decode FFmpeg berhasil. Unduh ulang MP4 identik byte-for-byte. Opt-out memulai playback saja; JSON invalid ditolak, cancel tanpa file parsial. Tidak ada pageerror pada skenario tersebut.
- Belum menguji unduhan yang benar-benar diblokir oleh browser pengguna, clipboard OS, perangkat mobile nyata, WebCodecs secure context, respons Gemini asli, atau deployment cPanel. Gate audit V5 tetap terbuka.
- Paket: `framecraft-v4.5.6-cpanel.zip` berisi `index.html` di root.

## 18 / V5 Beta — Runtime preflight & batch recovery

- FR-preflight (baru): setiap Tempel & render memeriksa struktur satu paket JSON lengkap, kemudian menjalankan sampel Canvas setiap scene pada resolusi ekspor yang dipilih: tengah, awal, mendekati akhir, lalu tengah kembali. Verifikasi dimensi, error runtime, dan kesamaan piksel dua frame tengah. Sampel ini bukan bukti seluruh timestamp valid atau penilaian kualitas visual.
- FR-atomic-runtime (baru): kode batch lama tidak diganti sebelum seluruh sampel lolos. Batal, JSON invalid, atau kegagalan runtime tidak memulai unduhan. Setelah lolos, konfirmasi penggantian lama tetap berlaku; impor lalu ekspor otomatis mengikuti aturan V4.5.6. Tombol batch dinonaktifkan selama pemeriksaan; navigasi keluar atau penggantian proyek membatalkan pemeriksaan.
- FR-repair (baru): jika parsing atau pemeriksaan runtime gagal, tampilkan nomor scene bila diketahui, diagnosis singkat, dan satu tombol Salin prompt perbaikan. Prompt berisi konteks batch yang sama dan meminta ulang seluruh batch sebagai satu objek JSON; tidak meminta user menyalin potongan scene. Diagnosis diperlakukan sebagai data. Repair tidak menampilkan kode mentah, tidak memakai API.
- FR-retry: user menempel jawaban perbaikan melalui tombol Tempel & render yang sama. Setelah seluruh batch lolos, otomatis unduh satu video bila preferensi aktif. Ekspor gagal setelah preflight masih menggunakan pesan error/ekspor ulang yang ada; repair otomatis untuk kegagalan encoder belum tersedia.
- NFR: tetap memakai key penyimpanan lama, tanpa dependensi/backend, format batch framecraft-batch-1.0 dan encoder V4.5.6. Preflight menambah pekerjaan beberapa frame sebelum encoding. Keamanan sandbox dan penghentian infinite loop tetap belum dijamin.
- Acceptance test: batch valid 3 scene menghasilkan satu MP4 18 frame; batch terakhir 1 scene menghasilkan WebM 6 frame; ekspor seluruh proyek 4 scene menghasilkan MP4 24 frame. Scene 2 yang melempar runtime error ditolak, kode lama identik, repair menyebut scene dan meminta satu JSON lengkap; JSON rusak dan cancel mempertahankan kode lama; jawaban perbaikan menghasilkan MP4 18 frame. FFmpeg decode lulus untuk semua file uji.
- Release gate: V5 Beta untuk uji terbatas, bukan MVP publik. AI eksternal asli, cPanel HTTPS, clipboard OS/HP, WebCodecs end-to-end, 1080p timing, performa panjang, stale-code per scene, kualitas kreatif dan security audit belum ditutup.
- Paket: framecraft-v5-beta-cpanel.zip berisi index.html di root. Backup JSON dan index lama; HTTPS dan hard refresh setelah ekstrak.


## 19 / V5 Beta.1 — Preview-first UX (override aturan paste/auto-export sebelumnya)

- Tombol animasi utama hanya **Tempel**. Satu blok JSON untuk satu batch; baca clipboard, validasi struktur dan preflight runtime, lalu impor atomik seperti V5 Beta. Tidak ada kolom kode atau aksi render tambahan.
- Jika berhasil, langsung buka halaman Video, pilih scope Batch aktif, mulai playback dari scene pertama batch dan tampilkan toast hijau `✓ Berhasil! N scene siap. Preview diputar.` selama sekitar 4 detik. Toast menyatakan keberhasilan impor dan mulai preview, bukan jaminan kualitas atau keberhasilan ekspor.
- Jika gagal, tetap di halaman Animasi, toast error merah dengan diagnosis dan repair prompt bila tersedia; kode lama dipertahankan.
- Opsi unduh otomatis dipindah dari halaman Animasi ke panel Download video. Default nonaktif jika belum ada preferensi tersimpan; preferensi lama tetap dihormati. Jika aktif ketika batch ditempel, preview diputar dahulu dan encoding/unduh otomatis hanya dimulai setelah playback batch berakhir secara natural. Pause, navigasi keluar, perubahan batch, atau kegagalan playback membatalkan unduhan tertunda. Loop dimatikan saat memulai preview hasil impor baru. Ekspor manual tetap tersedia.
- QA Chromium headless menggunakan native paste event sintetis: batch tiga scene tampil pada halaman Video, autoplay, toast success, tidak ada encoder aktif saat preview, berhenti pada scene terakhir; JSON invalid tetap di Animasi dengan toast error dan kode lama utuh; batch terakhir satu scene dengan auto-download aktif tampil preview sebelum ekspor WebM. Tidak ada pageerror dalam tes ini. Node syntax check lulus. Browser/clipboard OS, AI eksternal nyata dan deployment cPanel masih belum diuji.
- Paket: `framecraft-v5-beta.1-cpanel.zip` berisi index.html di root. Key penyimpanan proyek, parser, preflight dan algoritme encoder tidak berubah. Gate V5 Public Release tetap terbuka.

# Addendum v1.6.5 — V5 RC.2: Smart Auto Configuration

Status: release candidate uji terbatas. Menggantikan perilaku Auto sebelumnya; gate V5 Stable tetap terbuka.

- FR-auto-resolution: ide AI wajib mengembalikan nilai konkret untuk setiap parameter Auto (jenis konten, gaya, template, karakter, warna brand, tempo, transisi, CTA dan opsi pembandingan yang relevan). Bahasa/opsi eksplisit serta nilai Custom milik user tidak diganti. Prompt menyertakan daftar pilihan yang kompatibel. Warna brand dan CTA dapat berupa teks konkret; Tanpa CTA adalah keputusan valid. Alias umum (fast → Fast / energetic, fade → Fade to black, dll.) dinormalisasi; pilihan yang tidak didukung tidak ditebak.
- FR-auto-validation: import ide bersifat atomik; jika rekomendasi Auto hilang, kosong, placeholder atau opsi enum tidak valid, seluruh impor ditolak dengan nama field/ide. Ide lama tetap utuh. User dapat menyalin prompt terbaru dan meminta AI melengkapi jawaban, kemudian tempel kembali. Tidak menambahkan langkah atau field input.
- FR-auto-lock: pemilihan ide menyimpan effective settings dan signature terpisah dari requested settings; dropdown tetap Otomatis. Ringkasan hasil resolusi hanya dalam Pengaturan lanjutan. Storyboard tidak boleh mengubah konfigurasi yang dipilih. Tempo dan transisi global yang sudah konkret diterapkan ke scene baru; user masih dapat mengedit scene, dengan guard freshness RC.1.
- FR-auto-manual: narasi sendiri / tanpa narasi menyelesaikan Auto melalui creativeSettings pada jawaban storyboard pertama. Setelah impor sukses, konfigurasi dikunci seperti mode ide. Mode tanpa narasi tetap mengosongkan teks narasi.
- FR-auto-inheritance: prompt seluruh batch membawa pengaturan efektif yang sama, termasuk layout/tone pembandingan. AI tidak diminta memilih ulang tiap batch. Tanpa CTA diteruskan sebagai larangan CTA, bukan placeholder. Pemilihan ide baru atau perubahan pengaturan memerlukan storyboard yang mutakhir.
- NFR: renderer, encoder, kontrak satu HTML per batch, preview-first, penyimpanan compact, dan key proyek tidak berubah. Backup lama dapat dibuka; proyek lama yang belum mempunyai resolusi lengkap tidak dimigrasikan paksa. Untuk memakai Smart Auto pada ide lama yang belum lengkap, generate ide/storyboard baru. Backup JSON sebelum upgrade.
- QA RC.2: Node syntax dan Chromium set_content lulus. Fixture tiga ide dengan nilai manual yang bertentangan tetap menggunakan pilihan user; alias fast/fade dinormalisasi, Auto yang belum terisi ditolak tanpa mengubah daftar ide; empat scene 15 detik dibagi 3+1, konfigurasi sama pada dua prompt batch, tempo/transisi efektif diterapkan. Manual/off dan pembandingan Auto lulus, roundtrip normalize mempertahankan lock, demo storyboard legacy 10 scene / 71 detik dan proyek demo empat scene berkode dapat dibuka. Tidak ada pageerror selama skenario.
- Belum diuji ulang: actual Gemini/ChatGPT, clipboard OS, storage persistensi nyata, rendering/encoding video, cPanel HTTPS, WebCodecs, security dan kualitas kreatif. Data tes bukan respons AI asli.
- Paket deployment: framecraft-v5-rc.2-cpanel.zip, index.html di root.
