#!/usr/bin/env python3
"""Assemble V6 S1–S9 source fragments in their original byte order (assembler v155)."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# v142: gallery auto-running preview restored (Firman), export busy null-guard kept.
# v141: gallery closed by default, export busy null-guard.
# v140: pause cancels and replays the preview line instead of synth.pause (wedges local speech).
# v139: resume local SpeechSynthesis after queue cancellation to recover sequential style previews.
# v134: include the expanded SS5 synchronized Style Studio preview lifecycle source fragment.
# v129: append the same-origin email-verification fragment handler to the auth UI source pack.
# v127: add fail-closed V8-5 provider status adapter to the source pack.
# v126: include the V8-2 character voice profile model before the main Character Studio UI.
# v125: add authority-gated V8-1 dialogue validation to the main UI.

# v124: integrate M24 v49 after M23 and before the M25 candidate extension.
# v123: include the M23 Character Library before the M25 candidate extension.
# v122: keep the M25 v76 candidate extension outside the merged M20-M22 core source order.
# v33: SS4 mutation-removal history, section ownership and pre-handoff context validation.

# v102: use null-prototype descriptors for M21 host publication and cleanup against Object.prototype pollution.
# v101: publish M21 host panel through captured native Object.defineProperty; inherited accessors cannot intercept handoff.
# v100: pin M20 NO NOSE review at validation and keep session sequence independent of mutable Number intrinsics.
# v99: add immutable M21-to-M22 candidate handoff and session lifecycle notifications.
# v98: integrate merged V7-3 M22 preview into the V7-2 M21 canonical source pack.
# v97: inspect candidate prototype toString descriptors and retain cross-realm native intrinsic support.
# v96: reject prototype-poisoned M21 native source candidates before inherited toString lookup.
# v95: invalidate a throwing M21 descriptor primitive after the first failed bootstrap probe.
# v94: guard the initial M21 descriptor primitive capture against accessor exceptions.
# v93: prefer native Reflect.apply and avoid mutable Function call/bind bootstrap when available.
# v90: complete indexed deletion input classification after post-load String method substitution.
# v89: pin native String methods and remove mutable Array helpers from M21 input/prompt paths.
# v88: pin native M21 budget arithmetic and remove mutable Set from clipboard cycle detection.
# v85: pin M21 prototype and array classification intrinsics against post-load substitution.

# v84: pin M21 descriptor and Reflect own-key primitives against post-load substitution.
# v83: capture M21 Reflect.apply only from own data descriptors; accessor-backed globals fail closed.
# v82: pin Reflect.apply at M21 module initialization against post-load invocation substitution.
# v81: reject terminal Object.prototype lookup across same- and cross-realm clipboard objects.
# v80: stop clipboard method lookup before Object.prototype to block ambient prototype pollution.
# v79: bound clipboard descriptor prototype walks and reject cyclic or excessive chains.
# v78: invalidate prompt/copy/response and candidate when M21 Validate admission fails.
# v77: preserve only current M20-admitted input while invalidating stale prompt after a failed action gate.
# v76: clear stale prompt/copy/response state when the live M20 UI admission gate fails.
# v75: re-read live M20 byte budgets at every M21 UI admission and action boundary.
# v74: resolve clipboard getData through data descriptors; reject accessors without invocation.
# v73: check the live M20 raw-response budget before trimming during M21 validation.
# v72: bound M21 insertion normalization before scanning beyond existing M20 budgets.
# v71: normalize textarea line endings and reject line breaks in single-line M21 controls.
# v70: confirm M21 event cancellation and gate Generate/Validate on last-admitted input.
# v69: reject unknown M21 insertion input types even when data is present.
# v68: fail closed on hostile M21 clipboard/DataTransfer event access.
# v67: dispose M21 input-admission references and listeners on teardown.
# v66: reset M21 response admission state after programmatic response clears.
# v65: consume a paste-event admission exactly once when the following beforeinput fires.
# v64: close unpaired M21 UI insertion paths and admit only deletion-only fallback.
# v63: use aggregate budget for M20 status metadata; per-string budget for NO NOSE reason.
# v62: bound M20 status and NO NOSE reason strings before trimming.
# v61: inspect M20 parser/resource contract members through own data descriptors.
# v60: sanitize only a bounded M21 parser-error prefix.
# v59: reject over-budget raw M21 name/description before trimming.
# v58: stop M21 UTF-8 scans at the first byte beyond existing M20 resource ceilings.
# v57: admit only own data text fields at the M21 prompt-builder boundary.
# v56: normalize thrown M20 errors through own data message descriptors.
# v55: revalidate M20 budgets and require the exact NO NOSE review-result record.
# v54: clear stale prompts on failed regeneration and preserve mount retry after failed initialization.
# v53: require explicit M20 limits status and invalidate candidates on contract failure.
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
# M25 is a candidate extension appended after the merged M20-M22 core packs.
M25_SOURCE = ("js/character-portability.js", 53729)
AUTH_UI_SOURCE = ("js/auth-ui.js", 22414)

ORDER = (
    ("src/index.html", 193),
    ("css/host.css", 16516),
    ("src/index.html", 1),
    ("css/host.css", 1498),
    ("src/index.html", 1),
    ("css/host.css", 9781),
    ("src/index.html", 37267),
    ("css/host.css", 257),
    ("src/index.html", 6),
    ("css/host.css", 1806),
    ("src/index.html", 3350),
    ("js/core.js", 537),
    ("js/character-model.js", 30001),
    ("js/character-voice-profile.js", 10780),
    ("js/character-studio.js", 89423),
    ("js/project-model.js", 4991),
    ("js/demos.js", 4085),
    ("js/project-model.js", 555),
    ("js/style-gallery.js", 24677),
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
    ("js/storage.js", 1477),
    ("js/core.js", 115),
    ("js/narration.js", 2898),
    ("js/scenes.js", 7992),
    ("js/narration.js", 5700),
    ("js/core.js", 308),
    ("js/narration.js", 473),
    ("js/preview.js", 10771),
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
    ("js/video-export.js", 17175),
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
    ("js/style-gallery.js", 23331),
    ("js/style-media.js", 100100),
    ("js/style-gallery.js", 0),
    ("js/style-media.js", 92189),
    ("js/style-gallery.js", 169940),
    ("js/device-audit.js", 6814),
    ("js/project-flow.js", 8924),
    # SS1 foundation: append declarations in dependency order before closing script.
    ("js/project-model.js", 9209),
    ("js/storage.js", 12095),
    ("js/character-preview.js", 72846),
    ("js/character-library.js", 61718),
    ("js/character-compatibility.js", 82694),
    ("v8/dialogue-model.js", 7395),
    ("js/dialogue-studio.js", 6400),
    ("src/index.html", 233),
)


def assemble(root):
    sources = {path: (root / path).read_bytes() for path, _ in ORDER}
    cursors = dict.fromkeys(sources, 0)
    result = bytearray()
    # Keep the final 233-byte HTML closing fragment last; M25 sits immediately before it.
    for path, length in ORDER[:-1]:
        start = cursors[path]
        end = start + length
        piece = sources[path][start:end]
        if len(piece) != length:
            raise ValueError(f"Incomplete source pack: {path}")
        result.extend(piece)
        cursors[path] = end
    m25_path, m25_length = M25_SOURCE
    m25_data = (root / m25_path).read_bytes()
    if len(m25_data) != m25_length:
        raise ValueError(f"Incomplete source pack: {m25_path}")
    result.extend(m25_data)
    auth_ui_path, auth_ui_length = AUTH_UI_SOURCE
    auth_ui_data = (root / auth_ui_path).read_bytes()
    if len(auth_ui_data) != auth_ui_length:
        raise ValueError(f"Incomplete source pack: {auth_ui_path}")
    result.extend(auth_ui_data)
    for path, length in ORDER[-1:]:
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
