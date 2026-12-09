"""Offline native QA packaging regression. Synthetic fixtures, no distribution."""
import hashlib, json, os, pathlib, runpy, subprocess, sys, tempfile, unittest, zipfile
from unittest.mock import patch

SOURCE=pathlib.Path(__file__).resolve().parents[1]/"setup-native.py"
FILES=("index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json")

class NativePackaging(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=pathlib.Path(self.tmp.name)
        self.script=self.root/"setup-native.py"
        self.script.write_bytes(SOURCE.read_bytes())
        self.index=self.root/"index.html"
        self.index.write_bytes(b"<!doctype html><title>synthetic QA</title>")
        self.output=self.root/"framecraft-v5-native-qa-only.zip"
        self.historical=self.root/"framecraft-v5-rc.6.6-qa-only.zip"
        self.historical.write_bytes(b"historical sentinel")
        self.vendor=self.root/"vendor"
        self.vendor.mkdir()
        (self.vendor/"sentinel").write_bytes(b"vendor sentinel")
    def tearDown(self):
        self.assertEqual(self.historical.read_bytes(),b"historical sentinel")
        self.assertEqual((self.vendor/"sentinel").read_bytes(),b"vendor sentinel")
        self.assertEqual(list(self.root.glob(".native-qa-*")),[])
    def run_cli(self,*args):
        return subprocess.run([sys.executable,str(self.script),*args],capture_output=True,text=True)
    def stale(self): self.output.write_bytes(b"stale sentinel")
    def test_default_refuses(self):
        self.assertNotEqual(self.run_cli().returncode,0)
        self.assertFalse(self.output.exists())
    def test_default_preserves_existing(self):
        self.stale()
        self.assertNotEqual(self.run_cli().returncode,0)
        self.assertEqual(self.output.read_bytes(),b"stale sentinel")
    def test_valid_archive(self):
        self.stale()
        result=self.run_cli("--qa-only")
        self.assertEqual(result.returncode,0,result.stderr)
        with zipfile.ZipFile(self.output) as archive:
            self.assertIsNone(archive.testzip())
            self.assertEqual(tuple(archive.namelist()),FILES)
            self.assertEqual(archive.read(FILES[0]),self.index.read_bytes())
            self.assertIn(b"DO NOT DEPLOY OR DISTRIBUTE",archive.read(FILES[1]))
            manifest=json.loads(archive.read(FILES[2]))
        self.assertEqual(manifest,{"purpose":"internal_qa","distribution_approved":False,"dependencies":[],"index_sha256":hashlib.sha256(self.index.read_bytes()).hexdigest(),"files":list(FILES)})
        self.assertEqual(json.loads(result.stdout)["archive_sha256"],hashlib.sha256(self.output.read_bytes()).hexdigest())
    def test_forbidden_source(self):
        self.stale();self.index.write_bytes(b"<!-- FFmpeg -->")
        self.assertNotEqual(self.run_cli("--qa-only").returncode,0)
        self.assertFalse(self.output.exists())
    def test_missing_source(self):
        self.stale();self.index.unlink()
        self.assertNotEqual(self.run_cli("--qa-only").returncode,0)
        self.assertFalse(self.output.exists())
    def injected(self,target,**kwargs):
        self.stale()
        with patch.object(sys,"argv",[str(self.script),"--qa-only"]),patch(target,**kwargs):
            with self.assertRaises((OSError,RuntimeError)):
                runpy.run_path(str(self.script),run_name="__main__")
        self.assertFalse(self.output.exists())
    def test_replace_failure(self): self.injected("os.replace",side_effect=OSError("injected replace"))
    def test_crc_failure(self): self.injected("zipfile.ZipFile.testzip",return_value="index.html")
    def test_write_failure(self): self.injected("zipfile.ZipFile.writestr",side_effect=OSError("injected write"))

if __name__=="__main__": unittest.main(verbosity=2)
