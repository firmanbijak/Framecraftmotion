"""Offline negative tests. No vendor download or release output."""
import importlib.util
import json
import pathlib
import shutil
import subprocess
import sys
import tempfile
import unittest
import zipfile
from unittest.mock import patch

ROOT=pathlib.Path(__file__).resolve().parents[1]

class VendorGate(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root=pathlib.Path(self.tmp.name)
        shutil.copyfile(ROOT/"setup-ffmpeg.py",self.root/"setup-ffmpeg.py")
        (self.root/"index.html").write_text("synthetic fixture")
        self.lock=self.root/"vendor-release-lock.json"
        self.qa=self.root/"framecraft-v5-rc.6.6-qa-only.zip"
        self.release=self.root/"framecraft-v5-rc.6.6-with-vendor.zip"

    def assert_blocked(self):
        result=subprocess.run([sys.executable,str(self.root/"setup-ffmpeg.py")],
                              capture_output=True,text=True,timeout=5)
        self.assertNotEqual(result.returncode,0)
        self.assertFalse(self.release.exists())
        self.assertFalse(self.qa.exists())

    def test_missing_lock(self):
        self.assert_blocked()

    def test_invalid_lock(self):
        self.lock.write_text("{")
        self.assert_blocked()

    def test_unapproved_lock(self):
        shutil.copyfile(ROOT/"vendor-release-lock.json",self.lock)
        self.assert_blocked()

    def test_forged_approval_does_not_enable_release(self):
        self.lock.write_text(json.dumps({"status":"APPROVED","release_enabled":True}))
        self.assert_blocked()

    def test_failed_qa_removes_stale_fixture(self):
        self.qa.write_bytes(b"synthetic stale output")
        spec=importlib.util.spec_from_file_location("vendor_setup",self.root/"setup-ffmpeg.py")
        module=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        with patch.object(sys,"argv",["setup-ffmpeg.py","--qa-only"]), patch.object(module,"get",side_effect=RuntimeError("synthetic download failure")) as get:
            with self.assertRaisesRegex(RuntimeError,"synthetic download failure"):
                module.main()
            get.assert_called_once()
        self.assertFalse(self.qa.exists())
        self.assertFalse(self.release.exists())
        self.assertFalse(list(self.root.glob(".qa-package-*")))

    def load_installer(self):
        spec=importlib.util.spec_from_file_location("vendor_setup",self.root/"setup-ffmpeg.py")
        module=importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def test_atomic_publish_success(self):
        module=self.load_installer()
        source=self.root/"synthetic.zip"
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr("fixture.txt","synthetic")
        module.publish_qa_zip(source,self.qa)
        self.assertEqual(self.qa.read_bytes(),source.read_bytes())
        self.assertFalse(list(self.root.glob(".qa-package-*")))

    def test_copy_failure_cleanup(self):
        module=self.load_installer()
        source=self.root/"synthetic.zip"
        source.write_bytes(b"synthetic")
        with patch.object(module.shutil,"copyfileobj",side_effect=OSError("copy failure")):
            with self.assertRaisesRegex(OSError,"copy failure"):
                module.publish_qa_zip(source,self.qa)
        self.assertFalse(self.qa.exists())
        self.assertFalse(list(self.root.glob(".qa-package-*")))

    def test_replace_failure_cleanup(self):
        module=self.load_installer()
        source=self.root/"synthetic.zip"
        with zipfile.ZipFile(source,"w") as archive:
            archive.writestr("fixture.txt","synthetic")
        with patch.object(module.os,"replace",side_effect=OSError("replace failure")):
            with self.assertRaisesRegex(OSError,"replace failure"):
                module.publish_qa_zip(source,self.qa)
        self.assertFalse(self.qa.exists())
        self.assertFalse(list(self.root.glob(".qa-package-*")))

    def test_corrupt_zip_cleanup(self):
        module=self.load_installer()
        source=self.root/"synthetic.zip"
        source.write_bytes(b"not a zip")
        with self.assertRaises(zipfile.BadZipFile):
            module.publish_qa_zip(source,self.qa)
        self.assertFalse(self.qa.exists())
        self.assertFalse(list(self.root.glob(".qa-package-*")))

    def test_legacy_release_retained(self):
        self.release.write_bytes(b"synthetic legacy artifact")
        self.lock.write_text(json.dumps({"status":"UNAPPROVED"}))
        result=subprocess.run([sys.executable,str(self.root/"setup-ffmpeg.py")],
                              capture_output=True,text=True,timeout=5)
        self.assertNotEqual(result.returncode,0)
        self.assertEqual(self.release.read_bytes(),b"synthetic legacy artifact")

if __name__=="__main__":
    unittest.main()
