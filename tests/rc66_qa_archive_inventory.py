"""Inspect the actual internal QA archive, never certify vendor approval."""
import hashlib
import json
import pathlib
import subprocess
import zipfile

root=pathlib.Path(".")
lock_path=root/"vendor-release-lock.json"
archive_path=root/"framecraft-v5-rc.6.6-qa-only.zip"
lock_bytes=lock_path.read_bytes()
lock=json.loads(lock_bytes)
assert lock["status"]=="UNAPPROVED" and lock["release_enabled"] is False
assert lock["approval"] is None
assert all(p["tarball_sha512"] is None for p in lock["packages"])
def sha(data): return hashlib.sha256(data).hexdigest()
with zipfile.ZipFile(archive_path) as z:
    assert z.testzip() is None
    names=z.namelist()
    assert len(names)==len(set(names))
    expected_root={"index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json"}
    assert expected_root <= set(names)
    assert all(n in expected_root or n.startswith("vendor/ffmpeg/") for n in names)
    assert all(not n.startswith("/") and ".." not in pathlib.PurePosixPath(n).parts for n in names)
    assert z.read("index.html")== (root/"index.html").read_bytes()
    warning=z.read("QA-ONLY-NOT-FOR-DISTRIBUTION.txt").decode()
    assert "DO NOT DEPLOY OR DISTRIBUTE" in warning
    manifest=json.loads(z.read("QA-PACKAGE-MANIFEST.json"))
    assert manifest["purpose"]=="internal_qa" and manifest["distribution_approved"] is False
    assert manifest["packages"]==[{"name":p["name"],"version":p["version"]} for p in lock["packages"]]
    inventory=[{"path":i.filename,"size":i.file_size,"sha256":sha(z.read(i))} for i in sorted(z.infolist(),key=lambda x:x.filename)]
    vendor=[i for i in inventory if i["path"].startswith("vendor/ffmpeg/")]
    assert {"vendor/ffmpeg/"+n for n in ("ffmpeg.js","814.ffmpeg.js","ffmpeg-core.js","ffmpeg-core.wasm")} <= set(names)
    notices=[i["path"] for i in vendor if any(x in pathlib.PurePosixPath(i["path"]).name.upper() for x in ("LICENSE","COPYING","NOTICE"))]
report={"status":"QA_ARCHIVE_SCOPED_PASS","tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
        "archive_sha256":sha(archive_path.read_bytes()),"lock_sha256":sha(lock_bytes),
        "lock_status":lock["status"],"manifest":manifest,"warning":warning,
        "inventory":inventory,"vendor_notice_paths":notices,
        "release_approved":False,"provenance":"observed CI bytes, not authenticated vendor pins",
        "license_completeness":"NOT_VERIFIED"}
(root/"evidence").mkdir(exist_ok=True)
(root/"evidence"/"qa-archive-inventory.json").write_text(json.dumps(report,indent=2))
print(json.dumps(report),flush=True)
