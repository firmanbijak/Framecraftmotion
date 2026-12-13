#!/usr/bin/env python3
"""Assemble V6 S1–S9 source fragments in their original byte order (assembler v118)."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# v33: SS4 mutation-removal history, section ownership and pre-handoff context validation.
# v103: isolate M25 QA v70 typed-array getter poisoning from native TextEncoder internals.
# v104: resolve native digest-decoder admission from the constructor's own function realm.
# v105: walk the complete %TypedArray% constructor chain to its realm's Function.prototype.
# v106: reject Proxy-wrapped native digest decoders by exact intrinsic source name.
# v107: report inspection capability only when captured integrity primitives are available.
# v108: isolate QA v74 UTF-8 fixtures for both raw envelope and canonical digest payload.
# v109: isolate QA v75 typed-array poisoning from the host Web Crypto realm.
# v110: reject shared typed-array backing stores in M25 UTF-8 integrity buffers.
# v111: bind SHA-256 provider to captured Crypto/SubtleCrypto instance prototypes.
# v112: revalidate pinned Web Crypto prototypes and descriptors before every digest.
# v113: reject pre-initialization Web Crypto prototype poisoning and borrowed constructors.
# v114: validate browser-native or pinned Node Web Crypto implementation signatures.
# v115: recognize the browser-native Crypto.subtle accessor source grammar.
# v116: accept native built-in getter function source grammar across browser engines.
# v117: require native function source names to match own intrinsic names; reject Proxy wrappers.
# v118: pin complete Node Web Crypto constructor/getter/digest source signatures.

# v65: cap diagnostic input scans and check M20 reason byte bounds before trim.
# v87: bound canonical M20 export serialization before JSON parsing.
# v88: resolve Web Crypto digest through inherited data descriptors; reject own overrides.
# v89: pin the Web Crypto digest provider at module initialization.
# v90: pin canonical JSON parser and serializer intrinsics at module initialization.
# v91: pin Web Crypto invocation and digest byte-decoding intrinsics at module initialization.
# v92: pin exact-key package schema enumeration at module initialization.
# v93: pin Reflect invocation and own-key enumeration across M25 runtime paths.
# v96: pin String/RegExp validation and indexed UTF-8/diagnostic scans in M25.
# v101: define M25 rejection codes as own data without mutable prototype setters.
# v103: derive the digest decoder from the validated native typed-array prototype, not the global alias.
# v102: admit only the native Uint8Array constructor for digest-byte decoding.
# v100: capture Error construction and remove mutable Math.min from the M25 byte ceiling.
# v99: pin TextEncoder.encode and typed-array brand getters at module initialization.
# v98: capture the TextEncoder constructor as an own data primitive.
# v97: capture wrapper-local Object descriptors before resolving the global M20 contract.
# v95: pin Object validation/reflection intrinsics and remove mutable array dispatch from M25.
# v94: require platform-branded Web Crypto accessors and digest methods.
# v86: verify UTF-8 encoder byte content before parsing or integrity hashing.
# v85: expose only the exact canonical M20 limits-status token.
# v84: reject mark-only diagnostic reasons while preserving marks on readable text.
# v83: filter default-ignorables while preserving supplementary variation selectors.
# v82: normalize all Unicode Cf format controls in bounded diagnostics.
# v81: neutralize invisible fillers and historic format controls.
# v80: neutralize extended invisible Unicode controls in bounded diagnostics.
# v79: require visible NO NOSE reason content after bounded normalization.
# v78: normalize C1 control characters in bounded M20 diagnostics.
# v77: cap unratified M20 rawBytes metadata at the local 256 KiB defensive ceiling.
# v76: sanitize invisible Unicode direction controls in bounded M20 diagnostics.
# v74: sanitize bounded M20 authorization reasons before exposing diagnostics.
# v73: avoid inferring per-asset denial from M20 contract presence alone.
# v72: share truthful M20 authority diagnostics between status and commitImport.
# v71: distinguish unavailable M20 authorization reports from canonical denial.
# v70: report unavailable M20 capabilities and authority state truthfully.
# v67: read M20 limit metadata through own data descriptors; retain a defensive fallback.
# v66: fail closed when disabled export contract or NO NOSE reporting fails.
# v64: correct bounded parser-diagnostic regression coverage and assembler history formatting.
# v63: bound rejection-message normalization and reject oversized export JSON before M20 parsing.
# v62: inspect thrown NO NOSE error codes through own data descriptors only.
# v61: bound UTF-8 preflight scans and avoid encoding oversized M20 reports.
# v59: bound UTF-8 encoder allocation and verify intrinsic output byte length.
# v57: validate genuine cross-realm UTF-8 byte buffers by internal-slot brand.
# v50: freeze M25 blocker collections; preserve immutable fail-closed reports.
# v49: require M20 visual-review contract; keep unavailable runtime primitives fail-closed.
# v48: bind M25 runtime globals explicitly; keep lifecycle gates fail-closed.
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
    ("js/character-portability.js", 53633),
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
