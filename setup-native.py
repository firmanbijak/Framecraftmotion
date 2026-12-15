"""Issue #29: build an internal native-export candidate, never a release ZIP."""
import argparse, hashlib, json, os, pathlib, re, tempfile, zipfile

ROOT=pathlib.Path(__file__).resolve().parent
OUTPUT=ROOT/"framecraft-v5-native-qa-only.zip"
FILES=("index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json")

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--qa-only",action="store_true")
    if not p.parse_args().qa_only:
        p.error("Only internal QA packaging is authorized.")
    OUTPUT.unlink(missing_ok=True)
    source=(ROOT/"index.html").read_bytes()
    if re.search(rb"ffmpeg|encodeWasm|fcWasm|fcSegmentPolicy|wasmVerified",source,re.I):
        raise RuntimeError("Deferred vendor runtime reference in index")
    manifest={"purpose":"internal_qa","distribution_approved":False,"dependencies":[],
              "index_sha256":hashlib.sha256(source).hexdigest(),"files":list(FILES)}
    temporary=None
    try:
        with tempfile.NamedTemporaryFile(dir=ROOT,prefix=".native-qa-",delete=False) as f:
            temporary=pathlib.Path(f.name)
        with zipfile.ZipFile(temporary,"w",zipfile.ZIP_DEFLATED) as z:
            z.writestr("index.html",source)
            z.writestr(FILES[1],"INTERNAL QA ONLY. DO NOT DEPLOY OR DISTRIBUTE.\n")
            z.writestr(FILES[2],json.dumps(manifest,indent=2))
        with zipfile.ZipFile(temporary) as z:
            if z.testzip() is not None or tuple(z.namelist())!=FILES or z.read("index.html")!=source or json.loads(z.read(FILES[2]))!=manifest:
                raise RuntimeError("Native QA archive inventory/integrity mismatch")
        os.replace(temporary,OUTPUT)
        print(json.dumps({"archive_sha256":hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),**manifest},indent=2))
    finally:
        if temporary is not None:temporary.unlink(missing_ok=True)
if __name__=="__main__":main()
