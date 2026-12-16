"""Build a self-contained first-party native-export candidate for internal QA only."""
import argparse, hashlib, json, os, pathlib, re, tempfile, zipfile

ROOT = pathlib.Path(__file__).resolve().parent
OUTPUT = ROOT / "framecraft-v5-native-qa-only.zip"
DEPENDENCIES = (
    "js/dialog-editor.js",
    "js/voice-dialog-timing-ui.js",
    "js/voice-dialog-timing.js",
    "v8/voice-provider-status.js",
    "v8/voice-provider.js",
)
FILES = tuple(sorted((
    "index.html",
    "QA-ONLY-NOT-FOR-DISTRIBUTION.txt",
    "QA-PACKAGE-MANIFEST.json",
    *DEPENDENCIES,
)))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--qa-only", action="store_true")
    if not parser.parse_args().qa_only:
        parser.error("Only internal QA packaging is authorized.")

    OUTPUT.unlink(missing_ok=True)
    source = (ROOT / "index.html").read_bytes()
    if re.search(rb"ffmpeg|encodeWasm|fcWasm|fcSegmentPolicy|wasmVerified", source, re.I):
        raise RuntimeError("Deferred vendor runtime reference in index")

    referenced = tuple(sorted(
        path.decode("utf-8")
        for path in re.findall(rb"""<script\s+src=["']([^"']+)["']""", source)
    ))
    if referenced != tuple(sorted(DEPENDENCIES)):
        raise RuntimeError(f"Unexpected local script inventory: {referenced!r}")
    for name in DEPENDENCIES:
        path = pathlib.PurePosixPath(name)
        if path.is_absolute() or ".." in path.parts or not (ROOT / name).is_file():
            raise RuntimeError(f"Missing or unsafe first-party runtime dependency: {name}")

    manifest = {
        "purpose": "internal_qa",
        "distribution_approved": False,
        "dependencies": list(DEPENDENCIES),
        "index_sha256": hashlib.sha256(source).hexdigest(),
        "files": list(FILES),
    }
    temporary = None
    try:
        with tempfile.NamedTemporaryFile(dir=ROOT, prefix=".native-qa-", delete=False) as handle:
            temporary = pathlib.Path(handle.name)
        with zipfile.ZipFile(temporary, "w", zipfile.ZIP_DEFLATED) as archive:
            archive.writestr("index.html", source)
            for name in DEPENDENCIES:
                archive.write(ROOT / name, name)
            archive.writestr("QA-ONLY-NOT-FOR-DISTRIBUTION.txt",
                             "INTERNAL QA ONLY. DO NOT DEPLOY OR DISTRIBUTE.\n")
            archive.writestr("QA-PACKAGE-MANIFEST.json", json.dumps(manifest, indent=2))
        with zipfile.ZipFile(temporary) as archive:
            if archive.testzip() is not None or tuple(sorted(archive.namelist())) != FILES:
                raise RuntimeError("Native QA archive inventory/integrity mismatch")
            if archive.read("index.html") != source:
                raise RuntimeError("Native QA index integrity mismatch")
            for name in DEPENDENCIES:
                if archive.read(name) != (ROOT / name).read_bytes():
                    raise RuntimeError(f"Native QA dependency integrity mismatch: {name}")
            if json.loads(archive.read("QA-PACKAGE-MANIFEST.json")) != manifest:
                raise RuntimeError("Native QA manifest mismatch")
        os.replace(temporary, OUTPUT)
        print(json.dumps({
            "archive_sha256": hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
            **manifest,
        }, indent=2))
    finally:
        if temporary is not None:
            temporary.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
