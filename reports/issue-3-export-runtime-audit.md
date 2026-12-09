# GPT-1 — Issue #3 export runtime audit (2026-12-09)

Baseline tested: `07f9fdf6a05b8c372aad5c18090aeaa8031c22b0` (develop, RC.6.6).
Source provenance: original baseline ZIP; all ten SHA-256 manifest entries match. index.html Git blob 8ebdf60c599f88f171ad17ea6c32e85d9da3d026; SHA-256 69036a6caf4b9435ddd08cfdde8b27b4209084bc3858e43423930d420fffc9a6. Installer SHA-256 29dbc83b2fe3e6bd5ac214dedd9e2642a76e3cd819b8d3e4ef1736b7c63e6332. No production changes. QG-03 BLOCKED.

## Executed this cycle

| Check | Result | Evidence |
|---|---|---|
| Baseline manifest | PASS | sha256sum -c BASELINE-SHA256.txt: 10/10 OK |
| Inline JavaScript syntax | PASS | node --check extracted single script, exit 0 |
| Administrator vendor installer | BLOCKED | python setup-ffmpeg.py: urllib.error.URLError: [Errno -3] Temporary failure in name resolution, while requesting @ffmpeg/ffmpeg 0.12.15 |
| HTTPS navigation | BLOCKED | Chromium Playwright probe to https://framecraft.test/ (local route fixture): net::ERR_BLOCKED_BY_ADMINISTRATOR; no hosted runtime tested |
| Explicit WebCodecs MP4/WebM negative tests | PASS (2/2) | insecure set_content, VideoEncoder undefined; both audit status fail with "Format/encoder tidak tersedia. Coba WebM, resolusi lebih rendah atau Chrome/Edge HTTPS." |
| Explicit WASM MP4/WebM negative tests | PASS (2/2) | same page, both fail with "FFmpeg.wasm perlu dibuka melalui hosting HTTP(S), disarankan HTTPS. Bukan file://." |
| Project preservation & busy lock | PASS (4/4) | JSON.stringify(project) unchanged; exportController===null after every failure |
| Page errors | PASS | [] across the four negative cases |
| Real WASM, WebCodecs, positive export/playback | BLOCKED | no vendor or permitted HTTPS test origin |
| Actual physical mobile, longer exports, audio, performance, real cancellation/retry | NOT TESTED | no runtime evidence this cycle |

Chromium 144.0.7559.96, Linux container; secureContext=false, VideoEncoder=undefined, VideoFrame=function. The negative tests do not certify successful encoding. One earlier test invocation timed out before obtaining results (audit details were closed); rerun with details opened produced all four outcomes above. Historical native bridge evidence is not counted as real WASM.

## Static inspection (not runtime verification)

- Installer pins @ffmpeg/ffmpeg 0.12.15 and @ffmpeg/core 0.12.10, checks registry-provided SHA-512 SRI and WASM magic. Registry-provided integrity is not an independently pinned digest; capture reviewed hashes and license inventory before commercial distribution.
- chooseVideoPath selects exact WebCodecs or WASM; MediaRecorder requires explicit realtime selection. Offline negative tests cover diagnostics, not all production Auto fallback branches.
- encodeWasm uses local vendor, single-thread, segment PNG limits, concat copy and FFprobe checks of count/dimensions/duration (6 ms tolerance). It does not explicitly probe FPS or per-frame PTS; verify those independently, including noninteger segment boundaries (e.g. 30 FPS).
- encodeExact checks sample counts and ordered timestamps, then muxes; validate actual output with independent ffprobe and decode, not just API support.
- Both paths are video-only; WASM args include -an. Audio composer is planned V8 in original roadmap. GPT-2 must reconcile QG-03 audio sync wording with approved V5 scope; no scope waiver or claim of audio sync here.
- No server rendering, no silent quality change. Do not install any software on end-user devices; tooling below is for QA/admin only.

## Reproduce offline (developer machine; install Playwright/Chromium separately if needed)

Run from extracted baseline or checkout of tested commit.

```python
from pathlib import Path
import re, subprocess
from playwright.sync_api import sync_playwright
html = Path("index.html").read_text()
Path("/tmp/fc3-syntax.js").write_text("\n;\n".join(re.findall(r"<script(?:\s[^>]*)?>(.*?)</script\s*>",html,re.S|re.I)))
subprocess.run(["node","--check","/tmp/fc3-syntax.js"],check=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/chromium",args=["--no-sandbox","--disable-dev-shm-usage"])
    page = b.new_page()
    errors = []
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_content(html)
    page.evaluate("goStep(5)")
    before = page.evaluate("JSON.stringify(project)")
    print(b.version,page.evaluate("({secure:isSecureContext,encoder:typeof VideoEncoder,frame:typeof VideoFrame})"))
    page.locator("#fcDeviceAudit").evaluate("(e)=>e.open=true")
    for engine in ["webcodecs","wasm"]:
        for fmt in ["mp4","webm"]:
            page.select_option("#fcAuditEngine",engine)
            page.select_option("#fcAuditFormat",fmt)
            page.evaluate("fcRunDeviceAudit()")
            r = page.evaluate("fcAuditResult")
            print(engine,fmt,r["status"],r.get("error"))
            assert r["status"]=="fail"
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("exportController===null")
    assert not errors, errors
    b.close()
```

This negative test assumes an insecure set_content origin without VideoEncoder. Record actual capabilities and adjust expected outcomes if the environment differs.

## Independent positive acceptance plan — NOT TESTED

Founder-approved staging only. QA/admin builds vendor ZIP from exact tested source via setup-ffmpeg.py, records package hashes, installed license files, hosting HTTPS URL and deployed index SHA-256. Do not deploy without approval. Use actual browser, not mocked encoder, not native bridge. Keep original project backups. Capture console, network vendor requests and actual downloaded JSON diagnostics; record SHA, browser/OS and timestamps. Confirm secureContext true and verify successful local vendor load (no CDN/runtime upload). Run built-in device audit for both engines and both formats at 480x854 24 FPS (1 s), then project exports using a known valid manual fixture.

| Case | Resolution (portrait) | FPS | Target seconds | Expected frames |
|---|---|---|---|---|
| Short | 480x854 | 24 | 1 | 24 |
| Segments | 480x854 | 30 | 3 | 90 |
| Cinematic | 720x1280 | 30 | 9 | 270 |
| Cinematic | 1080x1920 | 24 | 9 | 216 |
| Longer | 720x1280 | 30 | 30 | 900 |

Run each supported combination explicitly. Record unsupported cases and preserve original settings. Additional 60 s/24 and 30 FPS if memory permits; >1800 WASM frames should reject explicitly. Test missing vendor, cancellation during load/render/encode, tab hidden, retry, no partial download, unchanged project, explicit Auto vs manual selection. Measure elapsed time, available memory indicators and limitations. For each actual video, check playback/seek and use external QA ffprobe:

```sh
ffprobe -v error -select_streams v:0 -count_frames -show_entries stream=codec_name,width,height,avg_frame_rate,r_frame_rate,nb_read_frames:format=duration -of json output.mp4
ffprobe -v error -select_streams v:0 -show_frames -show_entries frame=best_effort_timestamp_time,pkt_duration_time -of json output.mp4
```

Retain outputs, compare frame count, dimensions, cadence, timestamps, decoded duration and format with target. Do not equate count alone with exact timing. Document tolerances and explain discrepancies; never certify a test not performed.

## Handover
Issue #3 claimed per GPT-2 comment. No index.html/installer changes, no manifest or master PRD changes. PR is evidence/QA plan only; not a fix for external access. GPT-3 independently reviews/reproduces; GPT-2 coordinates authorized staging access or CI and decides next work. No deployment, no merge, no Stable promotion. Rollback: revert this report-only commit.
