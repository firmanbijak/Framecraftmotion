#!/usr/bin/env python3
"""Assemble V6 S1–S3 source fragments in their original byte order."""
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
    ("src/legacy.js", 7821),
    ("js/project-model.js", 6538),
    ("src/legacy.js", 1275),
    ("js/project-model.js", 1669),
    ("src/legacy.js", 75),
    ("js/project-model.js", 904),
    ("src/legacy.js", 2400),
    ("js/core.js", 254),
    ("src/legacy.js", 1120),
    ("js/core.js", 115),
    ("src/legacy.js", 16109),
    ("js/core.js", 308),
    ("src/legacy.js", 10525),
    ("js/core.js", 346),
    ("src/legacy.js", 6478),
    ("js/project-model.js", 446),
    ("src/legacy.js", 37087),
    ("js/runtime-sources.js", 17094),
    ("src/legacy.js", 8548),
    ("js/core.js", 75),
    ("src/legacy.js", 8225),
    ("js/muxer.js", 4108),
    ("js/core.js", 755),
    ("src/legacy.js", 49930),
    ("js/runtime-sources.js", 39934),
    ("src/legacy.js", 57208),
    ("js/style-media.js", 100100),
    ("src/legacy.js", 123),
    ("js/style-media.js", 80340),
    ("src/legacy.js", 21693),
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
