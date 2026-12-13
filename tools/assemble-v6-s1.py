#!/usr/bin/env python3
"""Assemble V6 S1–S9 source fragments in their original byte order (assembler v101)."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# v33: SS4 mutation-removal history, section ownership and pre-handoff context validation.

# v57: M23 revalidates M20 read authorization immediately before selection.
# v58: M23 reports catalog-wide invalid counts only when no valid class items exist.
# v62: M23 captures M20 contract methods through own data descriptors.
# v69: M24 invokes captured dependencies via Reflect.apply and bounds untrusted M23 diagnostics.
# v71: snapshot normalized M20 records through bounded own-data inspection.
# v72: M24 rejects every Unicode General_Category=Cf format control in diagnostics and engine labels.
# v73: revoked M20 resolver/M23 catalog result proxies degrade to unavailable without escaping.
# v76: validate standalone M20 reference/StyleRef envelopes and project UTF-8 byte limits.
# v77: require exact M17 style-catalog membership and strict M20 project/status envelopes.
# v78: read M02 project/selected globals only through accessor-safe binding checks.
# v80: wrap M02 lifecycle hooks only through own data descriptors and safe publication.
# v81: preserve safe lexical/global M02 hook bindings while rejecting accessors.
# v82: M24 snapshots native Reflect.apply so later global replacement cannot redirect dispatch.
# v83: acquire the global Reflect object through its own data descriptor before pinning apply.
# v84: M24 pins native Object.keys/Reflect.ownKeys and guards the M17 global catalog binding.
# v85: M24 pins own-data reflection, prototype, type-validation, JSON and freeze intrinsics.
# v86: M24 pins collection/string/RegExp methods and removes mutable array/string iteration.
# v87: M24 array transforms avoid ArraySpeciesCreate/inherited index setters; regex checks call captured RegExpExec directly.
# v88: M24 project-hook fallback writes use captured Object.defineProperty after strict assignment failure.
# v89: M24 admits native Map/Set/WeakSet constructors and methods; WeakSet failure uses local freeze tracking.
# v90: M24 admits native Object.keys/Reflect.ownKeys; untrusted Object.keys falls back to one native own-key snapshot.
# v91: M24 admits captured native validation intrinsics and uses bounded local Array helper loops.
# v92: bound cross-realm Object.prototype name lists before sorting.
# v93: bootstrap Reflect.apply admission through Function.prototype.call; keep fail-closed results frozen without it.
# v94: validate native data/accessor descriptors on local and cross-realm Object.prototype.
# v95: runtime descriptor revalidation uses the admitted Reflect.apply, not mutable Function.prototype.call.
# v96: runtime native prototype method checks bypass bootstrap Function.prototype.call admission.
# v97: skip M23 diagnostic catalog dispatch when WeakSet.prototype.add is not native.
# v98: recheck live Object.freeze and WeakSet.add before M23 diagnostic catalog dispatch.
# v99: bind Object.prototype native methods/accessors to canonical property-derived function names.
# v100: M24 resolves document and status-panel DOM access through fail-closed descriptors.
# v101: serialize bounded M24 snapshots without inherited Array/Object.prototype toJSON dispatch.
# v79: dispatch M02 lifecycle hooks via Reflect.apply without reading host-function apply accessors.
# v75: revalidate complete canonical M20 character-reference and style-pair envelopes.
# v70: reject invisible/bidirectional display controls in diagnostics and engine labels.
# v68: M24 captures M20/M23 globals and methods through own data descriptors; safe API publication.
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
# v47: register the read-only, fail-closed M23 Character Library after existing runtime fragments.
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
    ("src/index.html", 35460),
    ("css/host.css", 257),
    ("src/index.html", 6),
    ("css/host.css", 1806),
    ("src/index.html", 3350),
    ("js/core.js", 537),
    ("js/character-model.js", 30001),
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
    ("js/character-library.js", 23844),
    ("js/character-compatibility.js", 78898),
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
