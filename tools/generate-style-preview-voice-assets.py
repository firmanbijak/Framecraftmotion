#!/usr/bin/env python3
"""Generate offline Indonesian preview dialogue assets with eSpeak NG."""
import base64
import hashlib
import json
import subprocess
import tempfile
from pathlib import Path

PHRASES = {
    "classicEh": ("Eh, ada paket!", 150, 52),
    "classicSudah": ("Sudah kuambil!", 148, 48),
    "cinematicAda": ("Ada suara!", 150, 54),
    "cinematicSiapa": ("Siapa di sana?", 146, 49),
}

def main():
    root = Path("style-preview-evidence")
    root.mkdir(exist_ok=True)
    voice_dir = root / "offline-id-voice"
    voice_dir.mkdir(exist_ok=True)
    assets = {}
    meta = {}
    with tempfile.TemporaryDirectory(prefix="fc-style-voice-") as temp:
        temp = Path(temp)
        for key, (phrase, speed, pitch) in PHRASES.items():
            wav = temp / (key + ".wav")
            mp3 = voice_dir / (key + ".mp3")
            subprocess.run([
                "espeak-ng", "-v", "id", "-s", str(speed), "-p", str(pitch),
                "-a", "180", "-g", "2", "-w", str(wav), phrase
            ], check=True)
            subprocess.run([
                "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                "-i", str(wav), "-ac", "1", "-ar", "22050",
                "-codec:a", "libmp3lame", "-b:a", "32k", str(mp3)
            ], check=True)
            data = mp3.read_bytes()
            assets[key] = base64.b64encode(data).decode("ascii")
            meta[key] = {"text": phrase, "bytes": len(data),
                         "sha256": hashlib.sha256(data).hexdigest()}
    print("STYLE_VOICE_ASSET_JSON=" + json.dumps(assets, separators=(",", ":")))
    print("STYLE_VOICE_META=" + json.dumps(meta, ensure_ascii=False, separators=(",", ":")))

if __name__ == "__main__":
    main()
