#!/usr/bin/env python3
"""Assemble V6 S1 source fragments into the original single-file application."""
import argparse
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def assemble(root):
    manifest = json.loads((root / "module-manifest.json").read_text(encoding="utf-8"))
    pieces = []
    for module in manifest["modules"]:
        data = (root / module["path"]).read_bytes()
        if hashlib.sha256(data).hexdigest() != module["sha256"]:
            raise ValueError(f"Content mismatch: {module['id']}")
        cursor = 0
        for start, end in module["spans"]:
            length = end - start
            pieces.append((start, end, data[cursor:cursor + length]))
            cursor += length
        if cursor != len(data):
            raise ValueError(f"Span length mismatch: {module['id']}")
    result = bytearray()
    for start, end, data in sorted(pieces):
        if start != len(result) or end - start != len(data):
            raise ValueError("Assembly span mismatch")
        result.extend(data)
    return bytes(result)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, default=ROOT / "dist/index.html")
    args = parser.parse_args()
    result = assemble(ROOT)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_bytes(result)
    print(f"{len(result)} bytes SHA-256 {hashlib.sha256(result).hexdigest()}")


if __name__ == "__main__":
    main()
