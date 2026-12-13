#!/usr/bin/env python3
"""Assemble V6 S1–S9 source fragments in their original byte order (assembler v103)."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# v103: require native Web IDL method admission for production M24 panel mounting.
# v102: append M24 Character Compatibility after the current V7-4 Character Library source.

# v95: integrate M23 Character Library after the latest M22 preview fragment without replacing V7-3.
# v93: detect orphaned style nodes to prevent duplicate mounts after cross-evaluation rollback failure.
# v92: require complete rollback capability and block retries after incomplete rollback.
# v57: M23 revalidates M20 read authorization immediately before selection.
# v58: M23 reports catalog-wide invalid counts only when no valid class items exist.
# v62: M23 captures M20 contract methods through own data descriptors.
# v64: M23 publishes its global API only into an absent host slot.
# v66: M23 falls back when native dialog methods fail.
# v65: M23 avoids shadowing inherited host global API slots.
# v68: M23 uses descriptor-safe DOM ID lookup and fails closed when unavailable.
# v69: M23 keeps API publication alive when host DOM bootstrap is unsafe.
# v70: M23 rejects accessor-backed DOM element factories before mounting.
# v71: M23 bounds DOM prototype lookup and rejects cycles.
# v72: M23 resolves dialog open/close/focus methods through safe descriptors.
# v73: M23 contains throwing host Proxy descriptor/prototype traps during dialog method lookup.
# v74: M23 preflights external container append methods before creating or attaching UI.
# v75: M23 resolves native head/body accessors through querySelector and retries DOMContentLoaded without readyState.
# v76: M23 stages the full UI before external DOM insertion and contains late factory failures.
# v77: M23 routes Library-owned attribute, listener, and list methods through safe data descriptors.
# v79: M23 validates the search input getter and enforces the 160-character query boundary.
# v80: M23 renders tab state from a private registry and dispatches selection via safe data methods.
# v81: M23 snapshots native Reflect.apply from an own data descriptor for all dispatch.
# v82: M23 avoids DOM property accessors and reads only native search/input accessors.
# v83: M23 publishes the global API only after descriptor-only host slot traversal.
# v84: M23 snapshots native descriptor, own-key, freeze and DOM mutation primitives.
# v85: M23 pins string, array, collection, JSON and numeric intrinsics after initialization.
# v86: M23 pins Error construction and removes mutable Array iteration from runtime paths.
# v87: M23 validates captured bootstrap intrinsics before runtime use.
# v88: M23 avoids invoking an untrusted Error constructor during bootstrap admission.
# v90: M23 resolves global document through data descriptors or a vetted native getter.
# v89: M23 defines error codes as own data properties, bypassing inherited Error.prototype setters.
# v77: M23 invokes internal Library append methods only through safe data descriptors.
# v63: M23 reads parsed asset metadata only through own enumerable data descriptors.
# v61: M23 non-modal fallback focuses the close control and supports Escape.
# v60: M23 fallback dialog close works without HTMLDialogElement.close and restores opener focus.
# v59: M23 mounts an explicit unavailable state when M20 is missing.
# v56: M23 bounds M20 reason byte scans before whitespace checks.
# v55: M23 M20 authorization decisions are read as safe data descriptors.
# v54: M23 empty-state messaging is scoped to the active source class.
# v53: M23 validates native plain-object contracts across JavaScript realms.
# v52: M23 NO NOSE accepts only ordinary/null-prototype data records.
# v51: M23 UI copy keeps NO NOSE REVIEW_REQUIRED and never promises PASS.
# v50: M23 accepts only exact M20 REVIEW_REQUIRED; malformed/PASS statuses stay blocked.
# v49: M23 NO NOSE review-gated selection and accessible status exposure.
# v48: M23 UTF-8 bounds, composite identity, and explicit fail-closed status messaging.
# v94: pin JSON serialization and preserve variadic Object.assign merges for M22 state transitions.
# v93: admit implementation-defined native parameter lists for M22 intrinsic trust checks.
# v91: snapshot M22 host validation, serialization, collection, and traversal intrinsics.
# v90: correct bounded M22 descriptor sanitization and isolate its hostile-intrinsic fixture.
# v89: remove mutable numeric/string/sort dispatch from bounded M22 descriptor inspection.
# v88: pin M22 UTF-8 admission to a verified native code-unit reader.
# v87: snapshot M22 collection/invocation intrinsics and remove mutable subscriber dispatch.
# v86: stop stale M22 subscriber fan-out after reentrant state changes.
# v85: suppress stale M22 state notifications and block recursive M20 authority diagnostics.
# v84: return the latest controller snapshot when M22 subscribers re-enter during state emission.
# v83: guard M22 candidate intake, exact-version resolution, and metadata planning against reentrant state changes.
# v82: re-check M21 panel identity and lifecycle revision after M20 candidate validation.
# v81: re-check active M21 panel identity after handoff to close panel-replacement race.
# v80: require a working M21 lifecycle subscription before M22 accepts candidate handoff.
# v79: ignore late M21 notifications after its panel has been replaced in M22.
# v78: subscribe M22 to M21 session transitions and clear stale candidate snapshots immediately.
# v77: add M21 in-memory immutable candidate handoff to M22; keep identity unverified and rendering blocked.
# v76: accept one bounded slash-version M20 compatibility token as UNVERIFIED-only metadata.
# v75: snapshot M20 diagnostics and surface missing authority/resolver APIs as startup blockers.
# v74: snapshot M20 callable members through own data descriptors; never invoke dependency accessors.
# v72: bound M20 authorization and resolver own-key cardinality before descriptor reads.
# v33: SS4 mutation-removal history, section ownership and pre-handoff context validation.

# v53: require explicit M20 limits status and invalidate candidates on contract failure.
# v71: require genuine native Object constructor provenance for cross-realm M20 authorization.
# v69: gate metadata planning UI on current M20 use authority.
# v68: cap M22 object descriptor key selection and avoid sorting unbounded key lists.
# v67: gate metadata planning on current M20 use authority and clear stale tiles on denial.
# v66: stop UTF-8 scans at field limits and cap M22 text normalization before sanitizing.
# v65: reject authorization status that sanitizes to empty; keep sanitized optional reasons non-empty.
# v64: bound M22 DNA descriptor traversal and skip accessor/proxy-backed metadata without invoking getters.
# v63: restore literal C0/DEL control-character sanitization in bounded M22 diagnostics; add regression coverage.
# v62: normalize thrown error codes/messages through own data descriptors; accessor failures stay fail-closed.
# v61: bind resolved DNA to the exact requested M20 character reference before read authorization.
# v60: reject non-string M20 authorization reason fields before accepting an allow decision.
# v59: bound M20 resolver status/reason and validate exact snapshot payload types.
# v58: validate strict M20 exact-version resolver response data before reading payload fields.
# v57: validate bounded plain-data M20 read/use authorization responses in M22.
# v56: validate strict bounded plain-data NO NOSE evidence at M22 intake and matrix planning.
# v55: make M22 cancellation inert without an active matrix and idempotent after cancellation.
# v54: append V7-3 M22 read-only preview after the merged M21 source; keep the handoff fail-closed.
# v52: invalidate prior candidates after failed revalidation.
# v51: pre-insertion UTF-8 admission and bounded input residency.
# v50: exact M20 visual enum parity and UTF-8 UI no-truncation regression.
# v49: fail-closed M21 UTF-8 bounds and invalid-input lifecycle handling.
# v48: fail-closed NO NOSE status and dispose M21 session on teardown.
# v47: add M21 draft-only Character Studio after M20 and before M02.
# v46: detach editable state from checked project candidates.
# v45: isolate app scope and gate project roots before import and replacement.
# v44: M20 primitive input boundary and M02 duplicate-aware project decoding.
# v43: crypto-only Character DNA IDs and broader NO NOSE guards; M20 remains after M01.
# Each entry consumes the next N bytes from that source pack.
ORDER = (
    ("src/index.html", 193),
    ("css/host.css", 16516),
    ("src/index.html", 1),
    ("css/host.css", 1498),
    ("src/index.html", 1),
    ("css/host.css", 9781),
    ("src/index.html", 35566),
    ("css/host.css", 257),
    ("src/index.html", 6),
    ("css/host.css", 1806),
    ("src/index.html", 3350),
    ("js/core.js", 537),
    ("js/character-model.js", 30001),
    ("js/character-studio.js", 34859),
    ("js/project-model.js", 4991),
    ("js/demos.js", 4085),
    ("js/project-model.js", 555),
    ("js/style-gallery.js", 8031),
    ("js/project-model.js", 7291),
    ("js/project-flow.js", 1),
    ("js/storage.js", 1274),
    ("js/project-model.js", 1710),
    ("js/storage.js", 75),
    ("js/project-model.js", 938),
    ("js/storage.js", 2022),
    ("js/preview.js", 211),
    ("js/scenes.js", 167),
    ("js/core.js", 254),
    ("js/storage.js", 1120),
    ("js/core.js", 115),
    ("js/narration.js", 2417),
    ("js/scenes.js", 7992),
    ("js/narration.js", 5700),
    ("js/core.js", 308),
    ("js/narration.js", 473),
    ("js/preview.js", 10052),
    ("js/core.js", 346),
    ("js/scenes.js", 183),
    ("js/storage.js", 157),
    ("js/project-flow.js", 2936),
    ("js/demos.js", 3385),
    ("js/project-model.js", 446),
    ("js/scenes.js", 1243),
    ("js/narration.js", 6206),
    ("js/scenes.js", 547),
    ("js/demos.js", 2330),
    ("js/wizard.js", 5158),
    ("js/demos.js", 331),
    ("js/wizard.js", 921),
    ("js/clipboard.js", 207),
    ("js/wizard.js", 17),
    ("js/batch.js", 1816),
    ("js/wizard.js", 902),
    ("js/batch.js", 5828),
    ("js/clipboard.js", 7252),
    ("js/narration.js", 761),
    ("js/demos.js", 230),
    ("js/clipboard.js", 308),
    ("js/batch.js", 3030),
    ("js/runtime-sources.js", 17094),
    ("js/batch.js", 5983),
    ("js/preview.js", 9557),
    ("js/batch.js", 1314),
    ("js/project-flow.js", 137),
    ("js/batch.js", 61),
    ("js/wizard.js", 35),
    ("js/frame-capture.js", 526),
    ("js/core.js", 75),
    ("js/frame-capture.js", 8094),
    ("js/video-export.js", 131),
    ("js/muxer.js", 4108),
    ("js/core.js", 755),
    ("js/video-export.js", 17157),
    ("js/narration.js", 32773),
    ("js/runtime-sources.js", 39934),
    ("js/narration.js", 10727),
    ("js/batch.js", 8294),
    ("js/narration.js", 2203),
    ("js/project-flow.js", 228),
    ("js/wizard.js", 2256),
    ("js/demos.js", 716),
    ("js/wizard.js", 1653),
    ("js/narration.js", 2121),
    ("js/batch.js", 4308),
    ("js/narration.js", 2285),
    ("js/storage.js", 3900),
    ("js/project-flow.js", 1201),
    ("js/style-gallery.js", 1),
    ("js/environment.js", 5388),
    ("js/style-gallery.js", 22956),
    ("js/style-media.js", 100100),
    ("js/style-gallery.js", 0),
    ("js/style-media.js", 92189),
    ("js/style-gallery.js", 45423),
    ("js/device-audit.js", 6796),
    ("js/project-flow.js", 8924),
    # SS1 foundation: append declarations in dependency order before closing script.
    ("js/project-model.js", 9209),
    ("js/storage.js", 12095),
    ("js/character-preview.js", 72846),
    ("js/character-library.js", 61718),
    ("js/character-compatibility.js", 81723),
    ("src/index.html", 130),
)


def assemble(root):
    sources = {path: (root / path).read_bytes() for path, _ in ORDER}
    cursors = dict.fromkeys(sources, 0)
    result = bytearray()
    for path, length in ORDER:
        start = cursors[path]
        end = start + length
        piece = sources[path][start:end]
        if len(piece) != length:
            raise ValueError(f"Incomplete source pack: {path}")
        result.extend(piece)
        cursors[path] = end
    for path, data in sources.items():
        if cursors[path] != len(data):
            raise ValueError(f"Unused bytes in source pack: {path}")
    return bytes(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/index.html")
    args = parser.parse_args()
    result = assemble(ROOT)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(result)


if __name__ == "__main__":
    main()
