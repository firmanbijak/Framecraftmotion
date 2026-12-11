#!/usr/bin/env python3
"""Assemble V6 S1–S8 source fragments in their original byte order."""
import argparse
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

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
    ("css/host.css", 156),
    ("src/index.html", 3315),
    ("js/core.js", 537),
    ("js/project-model.js", 1767),
    ("src/legacy.js", 4085),
    ("js/project-model.js", 555),
    ("js/style-gallery.js", 7821),
    ("js/project-model.js", 6538),
    ("js/project-flow.js", 1),
    ("src/legacy.js", 1274),
    ("js/project-model.js", 1669),
    ("src/legacy.js", 75),
    ("js/project-model.js", 904),
    ("src/legacy.js", 2022),
    ("js/preview.js", 211),
    ("js/scenes.js", 167),
    ("js/core.js", 254),
    ("src/legacy.js", 1120),
    ("js/core.js", 115),
    ("src/legacy.js", 2417),
    ("js/scenes.js", 7992),
    ("src/legacy.js", 5700),
    ("js/core.js", 308),
    ("src/legacy.js", 473),
    ("js/preview.js", 10052),
    ("js/core.js", 346),
    ("js/scenes.js", 183),
    ("src/legacy.js", 157),
    ("js/project-flow.js", 2753),
    ("src/legacy.js", 3385),
    ("js/project-model.js", 446),
    ("js/scenes.js", 1243),
    ("src/legacy.js", 6206),
    ("js/scenes.js", 547),
    ("src/legacy.js", 2330),
    ("js/wizard.js", 5158),
    ("src/legacy.js", 331),
    ("js/wizard.js", 921),
    ("js/clipboard.js", 207),
    ("js/wizard.js", 17),
    ("js/batch.js", 1816),
    ("js/wizard.js", 902),
    ("js/batch.js", 5828),
    ("js/clipboard.js", 7252),
    ("src/legacy.js", 991),
    ("js/clipboard.js", 308),
    ("js/batch.js", 3030),
    ("js/runtime-sources.js", 17094),
    ("js/batch.js", 5983),
    ("js/preview.js", 515),
    ("js/batch.js", 1314),
    ("js/project-flow.js", 114),
    ("js/batch.js", 61),
    ("js/wizard.js", 35),
    ("js/frame-capture.js", 526),
    ("js/core.js", 75),
    ("js/frame-capture.js", 8094),
    ("js/video-export.js", 131),
    ("js/muxer.js", 4108),
    ("js/core.js", 755),
    ("js/video-export.js", 17157),
    ("src/legacy.js", 32773),
    ("js/runtime-sources.js", 39934),
    ("src/legacy.js", 10727),
    ("js/batch.js", 8294),
    ("src/legacy.js", 2203),
    ("js/project-flow.js", 205),
    ("js/wizard.js", 2256),
    ("src/legacy.js", 716),
    ("js/wizard.js", 1653),
    ("src/legacy.js", 2121),
    ("js/batch.js", 4308),
    ("src/legacy.js", 6185),
    ("js/project-flow.js", 1178),
    ("js/style-gallery.js", 1),
    ("src/legacy.js", 5388),
    ("js/style-gallery.js", 11973),
    ("js/style-media.js", 100100),
    ("js/style-gallery.js", 123),
    ("js/style-media.js", 80340),
    ("js/style-gallery.js", 6272),
    ("js/device-audit.js", 6796),
    ("js/project-flow.js", 8625),
    ("src/index.html", 24),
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
