"""Native Chromium encoder QA using the visible app controls and independent media decode."""
import argparse, functools, hashlib, http.server, json, os, pathlib, platform, ssl, subprocess, threading, traceback
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("--engine",choices=["webcodecs","realtime"],required=True)
parser.add_argument("--format",choices=["mp4","webm"],required=True)
parser.add_argument("--root",default="runtime")
parser.add_argument("--out",default="evidence")
parser.add_argument("--browser",choices=["chromium","chrome"],default="chromium")
parser.add_argument("--source-tree",action="store_true")
args=parser.parse_args()
root=pathlib.Path(args.root).resolve()
out=pathlib.Path(args.out).resolve()
out.mkdir(parents=True,exist_ok=True)
result={"engine":args.engine,"format":args.format,
        "tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
        "source_sha256":None,"cases":[],"http_requests":[],"console":[],"page_errors":[],
        "status":"NOT TESTED"}

DEPENDENCIES=[
    "js/dialog-editor.js","js/voice-dialog-timing-ui.js","js/voice-dialog-timing.js",
    "v8/voice-provider-status.js","v8/voice-provider.js"
]
PACKAGE_FILES=sorted(["index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt",
                      "QA-PACKAGE-MANIFEST.json",*DEPENDENCIES])

def save():
    (out/"result.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))

def record(name,**data):
    row={"name":name,"status":"PASS",**data}
    result["cases"].append(row)
    save()
    print(json.dumps({"case":row},ensure_ascii=False),flush=True)

def blocked(reason,capability):
    result.update(status="BLOCKED",blocked_reason=reason,capability=capability)
    save()
    print(json.dumps({"summary":result},ensure_ascii=False),flush=True)
    raise SystemExit(0)

def probe(path):
    raw=subprocess.check_output([
        "ffprobe","-v","error","-select_streams","v:0","-show_frames",
        "-show_entries","stream=codec_name,width,height,avg_frame_rate,r_frame_rate",
        "-show_entries","frame=best_effort_timestamp_time",
        "-show_entries","format=duration,format_name","-of","json",str(path)
    ],text=True)
    (out/"ffprobe.json").write_text(raw)
    data=json.loads(raw)
    assert data.get("streams"),data
    stream=data["streams"][0]
    fmt=data["format"]
    width,height=stream["width"],stream["height"]
    duration=float(fmt["duration"])
    names=fmt["format_name"].split(",")
    expected_codec=("h264",) if args.format=="mp4" else ("vp8","vp9")
    frames=data.get("frames",[])
    pts=[float(frame["best_effort_timestamp_time"]) for frame in frames]
    assert (width,height)==(480,854),(width,height)
    assert duration>0 and pts,(duration,frames)
    assert stream["codec_name"] in expected_codec,stream
    assert ("mp4" if args.format=="mp4" else "webm") in names,names
    assert all(right>left for left,right in zip(pts,pts[1:])),pts
    if args.engine=="webcodecs":
        assert len(pts)==120,(len(pts),120)
        assert abs(duration-5.0)<=0.03,duration
        max_pts_error=max(abs(t-i/24) for i,t in enumerate(pts))
        assert max_pts_error<=0.0021,max_pts_error
    else:
        max_pts_error=None
        assert 4.0<=duration<=6.5,duration
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-f","null","-"],check=True)
    return {"codec":stream["codec_name"],"width":width,"height":height,
            "duration_seconds":duration,"frame_count":len(pts),"container":names,
            "avg_frame_rate":stream.get("avg_frame_rate"),
            "r_frame_rate":stream.get("r_frame_rate"),
            "max_pts_error_seconds":max_pts_error,
            "bytes":path.stat().st_size,
            "sha256":hashlib.sha256(path.read_bytes()).hexdigest(),
            "independent_ffmpeg_decode":"PASS"}

class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,fmt,*values):
        result["http_requests"].append(fmt%values)

try:
    result["source_sha256"]=hashlib.sha256((root/"index.html").read_bytes()).hexdigest()
    expected=subprocess.check_output(["git","show",result["tested_sha"]+":index.html"])
    assert result["source_sha256"]==hashlib.sha256(expected).hexdigest(),"served index differs from exact checkout"
    assert not (root/"vendor").exists(),"vendor directory must remain absent"
    if args.source_tree:
        assert (root/"js").is_dir() and (root/"v8").is_dir()
        result["package_mode"]="source_tree"
    else:
        actual=sorted(str(path.relative_to(root)) for path in root.rglob("*") if path.is_file())
        assert actual==PACKAGE_FILES,(actual,PACKAGE_FILES)
        manifest=json.loads((root/"QA-PACKAGE-MANIFEST.json").read_text())
        assert manifest["distribution_approved"] is False
        assert sorted(manifest["dependencies"])==DEPENDENCIES
        assert manifest["files"]==PACKAGE_FILES
        assert all((root/name).is_file() for name in DEPENDENCIES)
        result["package_files"]=actual
        result["package_mode"]="qa_only_first_party_runtime"

    cert=out/"qa-cert.pem";key=out/"qa-key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1",
                    "-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1",
                    "-keyout",str(key),"-out",str(cert)],
                   check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    tls=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    tls.load_cert_chain(cert,key)
    key.unlink();cert.unlink()
    server.socket=tls.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()

    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel=args.browser)
        result["browser"]=browser.version
        page=browser.new_page(ignore_https_errors=True,accept_downloads=True,viewport={"width":1360,"height":900})
        page.on("console",lambda message:result["console"].append({"type":message.type,"text":message.text}))
        page.on("pageerror",lambda error:result["page_errors"].append(str(error)))
        page.on("request",lambda request:result.setdefault("requests",[]).append(request.url))
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        page.locator("#stepNav button").first.wait_for()
        assert page.evaluate("isSecureContext") and page.evaluate("location.protocol")== "https:"

        capability=page.evaluate("""async ({engine,format})=>{
          const out={secure:isSecureContext,webCodecs:typeof VideoEncoder!=='undefined'&&typeof VideoFrame!=='undefined',
            mediaRecorder:typeof MediaRecorder!=='undefined'&&!!HTMLCanvasElement.prototype.captureStream,
            codecs:[],vendorWasm:typeof window.FFmpegWASM!=='undefined'};
          if(engine==='realtime'){
            const mimes=format==='webm'
              ?['video/webm;codecs=vp8','video/webm;codecs=vp9','video/webm']
              :['video/mp4;codecs=avc1.42E01E','video/mp4'];
            out.codecs=mimes.map(mime=>({mime,supported:!!out.mediaRecorder&&MediaRecorder.isTypeSupported(mime)}));
          }else if(out.webCodecs){
            const codecs=format==='webm'?['vp8','vp09.00.10.08']:['avc1.420034'];
            for(const codec of codecs){
              const config={codec,width:480,height:854,bitrate:1000000,framerate:24,latencyMode:'realtime',
                ...(format==='mp4'?{avc:{format:'avc'}}:{})};
              try{const answer=await VideoEncoder.isConfigSupported(config);out.codecs.push({codec,supported:answer.supported===true});}
              catch(error){out.codecs.push({codec,supported:false,error:String(error)});}
            }
          }
          out.supported=engine==='realtime'?out.codecs.some(x=>x.supported):out.webCodecs&&out.codecs.some(x=>x.supported);
          return out;
        }""",{"engine":args.engine,"format":args.format})
        result["capability"]=capability
        assert capability["secure"] and not capability["vendorWasm"],capability
        if not capability["supported"]:
            blocked("requested browser API/container/codec is explicitly unsupported",capability)

        # Use the visible demo action to create a real two-scene project; no private state access.
        dialogs=[]
        page.on("dialog",lambda dialog:(dialogs.append(dialog.message),dialog.accept()))
        # Trigger the real Demo button handler; the details summary is intentionally
        # not a visible navigation affordance in the compact host header.
        page.locator("#demoBtn").dispatch_event("click")
        page.wait_for_function("document.getElementById('projectName').value.includes('Saturn')",timeout=10000)
        page.locator("#stepNav button").nth(0).click()
        page.locator("#ratio").select_option("9:16")
        page.locator("#stepNav button").nth(5).click()
        page.locator("#scenePlayBtn").click()
        page.wait_for_function("document.querySelectorAll('#stage iframe').length===1",timeout=10000)
        page.locator("#stopBtn").click()
        assert dialogs and page.locator("#projectName").input_value().startswith("Saturn")

        # For exact WebCodecs paths, also run the app's visible one-second device audit.
        if args.engine=="webcodecs":
            page.locator("#fcDeviceAudit summary").click()
            page.locator("#fcAuditEngine").select_option("webcodecs")
            page.locator("#fcAuditFormat").select_option(args.format)
            page.locator("#fcAuditRun").click()
            page.wait_for_function("!document.getElementById('fcAuditReport').disabled",timeout=60000)
            audit=page.locator("#fcAuditStatus").inner_text()
            assert audit.startswith("Lulus uji pendek"),audit
            record("visible built-in 1s WebCodecs encode/decode audit",status_text=audit)

        page.locator("#videoScope").select_option("scene")
        page.locator("#videoFormat").select_option(args.format)
        page.locator("#videoEngine").select_option(args.engine)
        page.locator("#videoResolution").select_option("854")
        page.locator("#videoFPS").select_option("24")
        page.wait_for_function("document.getElementById('videoSummary').textContent.length>0")
        page.wait_for_function("JSON.parse(localStorage.getItem('framecraft-v45-creative')||'{}').ratio==='9:16'",timeout=10000)
        before=page.evaluate("localStorage.getItem('framecraft-v45-creative')")
        assert page.locator("#downloadVideoBtn").is_enabled()
        with page.expect_download(timeout=120000) as download_info:
            page.locator("#downloadVideoBtn").click()
        download=download_info.value
        path=out/("chromium-export."+args.format)
        download.save_as(path)
        page.wait_for_function("document.getElementById('videoStatus').textContent.toLowerCase().includes('selesai')",timeout=120000)
        page.wait_for_function("document.getElementById('cancelVideoBtn').hidden",timeout=10000)
        status=page.locator("#videoStatus").inner_text()
        assert "Ekspor gagal:" not in status and "dibatalkan" not in status.lower(),status
        assert page.evaluate("localStorage.getItem('framecraft-v45-creative')") == before,"export mutated project storage"
        assert path.stat().st_size>0,path
        if args.format=="webm":
            assert path.read_bytes()[:4]==bytes.fromhex("1a45dfa3"),"invalid WebM EBML header"
        else:
            assert b"ftyp" in path.read_bytes()[:64],"invalid MP4 ftyp box"
        media=probe(path)
        if args.engine=="webcodecs":
            assert abs(media["duration_seconds"]-5.0)<=0.03,media
        else:
            assert 4.0<=media["duration_seconds"]<=6.5,media
        result["export"]=media
        result["status"]="PASS"
        assert not result["page_errors"],result["page_errors"]
        assert all(url.startswith((f"https://127.0.0.1:{server.server_port}/","data:","blob:")) for url in result.get("requests",[])),result.get("requests")
        bad=[entry for entry in result["http_requests"] if " 404 " in entry and "/favicon.ico" not in entry]
        assert not bad,bad
        record("real visible export/download + independent ffprobe/ffmpeg decode",status_text=status,
               file=path.name,metadata=media)
        browser.close()
    server.shutdown()
except SystemExit:
    raise
except Exception:
    result["error"]=traceback.format_exc()
    result["status"]="FAIL"
finally:
    save()
    print(json.dumps({"summary":result},ensure_ascii=False),flush=True)
if result["status"]=="FAIL":
    raise SystemExit(1)
