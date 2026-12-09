"""Dedicated diagnostic UI regression on native candidate, isolated loopback only."""
import argparse, base64, functools, hashlib, http.server, json, math, pathlib, subprocess, tempfile, threading, traceback
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("--format",choices=["mp4","webm"],required=True)
p.add_argument("--browser",choices=["chrome","chromium"],required=True)
a=p.parse_args()
root=pathlib.Path("runtime").resolve()
out=pathlib.Path("evidence").resolve();out.mkdir(exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"format":a.format,"cases":[],"page_errors":[],"requests":[],"status":"FAIL"}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,fmt,*args):
        r["requests"].append(fmt%args)
try:
    source=(root/"index.html").read_bytes()
    r["source_sha256"]=hashlib.sha256(source).hexdigest()
    assert source==subprocess.check_output(["git","show",r["tested_sha"]+":index.html"])
    assert sorted(str(f.relative_to(root)) for f in root.rglob("*") if f.is_file())==["QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json","index.html"]
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser)
        r["browser"]=browser.version
        page=browser.new_page(accept_downloads=True)
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        assert page.evaluate("isSecureContext"),"loopback must be secure context"
        page.evaluate("goStep(5)")
        page.locator("#fcDeviceAudit > summary").click()
        page.locator("#fcAuditFormat").select_option(a.format)
        before=page.evaluate("JSON.stringify(project)")
        # Observe the very Blob passed to the real browser decode, not a second encode.
        # Disposable QA page only; preserve original args, return value and exceptions.
        page.evaluate("""()=>{window.qaDiagnosticBlobs=[];window.qaOriginalAuditDecode=fcAuditDecode;fcAuditDecode=function(...args){qaDiagnosticBlobs.push(args[0]);return Reflect.apply(qaOriginalAuditDecode,this,args)}}""")
        r["independent_media"]=[]
        def no_decode_blob(label):
            count=page.evaluate("qaDiagnosticBlobs.length")
            r.setdefault("decode_boundary_controls",{})[label]=count
            assert count==0,(label,count)
        def independent_probe(label,data):
            count=page.evaluate("qaDiagnosticBlobs.length")
            entry={"label":label,"decode_blob_count":count,"status":"FAIL"}
            r["independent_media"].append(entry)
            assert count==1,(label,count)
            # The fixture is synthetic; bound QA transfer, not a new product size limit.
            captured=page.evaluate("""async()=>{const b=qaDiagnosticBlobs[0];if(!(b instanceof Blob)||b.size<=0||b.size>16*1024*1024)throw Error('Missing/invalid QA diagnostic Blob');const bytes=new Uint8Array(await b.arrayBuffer());const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));let raw='';for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.subarray(i,i+32768));return {size:b.size,mime:b.type,sha256:Array.from(digest,x=>x.toString(16).padStart(2,'0')).join(''),base64:btoa(raw)}}""")
            raw=base64.b64decode(captured.pop("base64"),validate=True)
            entry.update({"blob":captured,"report_bytes":data.get("bytes"),"sha256":hashlib.sha256(raw).hexdigest()})
            assert len(raw)==captured["size"]==data["bytes"] and entry["sha256"]==captured["sha256"],entry
            # Keep synthetic media bytes transient. Retain structured probe and decoder logs in existing QA artifacts.
            with tempfile.TemporaryDirectory(prefix="fc-native-diagnostic-") as tmp:
                path=pathlib.Path(tmp)/("diagnostic."+a.format)
                path.write_bytes(raw)
                assert hashlib.sha256(path.read_bytes()).hexdigest()==entry["sha256"]
                probe=subprocess.run(["ffprobe","-v","error","-count_frames","-show_streams","-show_format","-of","json",str(path)],capture_output=True,text=True,timeout=30)
                (out/(label+".ffprobe.json")).write_text(probe.stdout)
                (out/(label+".ffprobe.stderr.txt")).write_text(probe.stderr)
                entry["probe_exit"]=probe.returncode
                assert probe.returncode==0 and not probe.stderr.strip(),probe.stderr
                result=json.loads(probe.stdout)
                assert len(result["streams"])==1,result["streams"]
                stream=result["streams"][0];container=result["format"]["format_name"].split(",")
                duration=float(result["format"]["duration"])
                entry["media"]={"container":container,"codec":stream.get("codec_name"),"width":stream.get("width"),"height":stream.get("height"),"frames":stream.get("nb_read_frames"),"duration":duration}
                assert a.format in container,entry
                assert stream["codec_type"]=="video" and stream["codec_name"]==("h264" if a.format=="mp4" else "vp8"),entry
                assert (stream["width"],stream["height"])==(480,854) and int(stream["nb_read_frames"])==24,entry
                # Same short diagnostic duration tolerance as the PRD and browser check.
                assert math.isfinite(duration) and abs(duration-1)<=1/24+.005,entry
                assert abs(duration-data["decoded"]["duration"])<=1/24+.005,entry
                decode=subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-map","0:v:0","-f","null","-"],capture_output=True,text=True,timeout=30)
                (out/(label+".decode.stderr.txt")).write_text(decode.stderr)
                entry["decode_exit"]=decode.returncode
                assert decode.returncode==0 and not decode.stderr.strip(),decode.stderr
            assert page.evaluate("qaDiagnosticBlobs.length===1")
            page.evaluate("qaDiagnosticBlobs.length=0")
            entry["status"]="PASS"
            return entry
        def report():
            assert page.evaluate("exportController===null")
            assert page.locator("#fcAuditCancel").is_hidden()
            for ident in ["fcAuditRun","fcAuditEngine","fcAuditFormat","fcAuditReport","videoEngine","videoFormat","checkFramesBtn"]:
                assert page.locator("#"+ident).is_enabled(),ident
            assert page.evaluate("document.querySelectorAll('iframe[aria-hidden=true]').length===0")
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("readyVideoURL===null"),"diagnostic must not publish video"
            with page.expect_download(timeout=10000) as dl:
                page.locator("#fcAuditReport").click()
            path=out/("report-"+str(len(r["cases"]))+".json")
            dl.value.save_as(path)
            data=json.loads(path.read_text())
            assert data==page.evaluate("fcAuditResult")
            assert data["schema"]=="framecraft-device-audit/1" and data["format"]==a.format
            assert data["target"]=={"width":480,"height":854,"fps":24,"frames":24,"duration":1}
            assert not any(k in data for k in ["project","scenes","code","storage"])
            return data
        # Positive real diagnostic through UI; no mocked encoder.
        no_decode_blob("initial-empty")
        page.locator("#fcAuditRun").click()
        page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=60000)
        positive=report()
        assert positive["status"]=="pass",positive
        assert positive["decoded"]["width"]==480 and positive["decoded"]["height"]==854
        assert abs(positive["decoded"]["duration"]-1)<=1/24+.005 and abs(positive["decoded"]["seekSeconds"]-.9)<.05
        media=independent_probe("initial",positive)
        r["cases"].append({"name":"actual diagnostic decode and report","status":"PASS","report":positive,"independent_media":media})
        # Capability-negative simulation only: temporarily force browser capability query to say no.
        # Real encoder and app implementation remain unchanged.
        page.evaluate("""()=>{window.qaOriginalSupport=VideoEncoder.isConfigSupported;VideoEncoder.isConfigSupported=async config=>({supported:false,config})}""")
        try:
            page.locator("#fcAuditRun").click()
            page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=30000)
            negative=report()
            assert negative["status"]=="fail" and negative["phase"]=="preflight" and "tidak tersedia" in negative["error"],negative
            assert "Uji gagal" in page.locator("#fcAuditStatus").inner_text()
            no_decode_blob("simulated-unsupported")
            r["cases"].append({"name":"simulated unsupported capability","status":"PASS","report":negative})
        finally:
            page.evaluate("VideoEncoder.isConfigSupported=window.qaOriginalSupport;delete window.qaOriginalSupport")
        # Mutation observer triggers the real Cancel button handler after an actual submitted frame.
        # Synthetic DOM click, not a physical user input or encoder mock.
        page.evaluate("""()=>{window.qaCancelObservation=null;window.qaObserver=new MutationObserver(()=>{const text=$('fcAuditStatus').textContent,m=text.match(/WebCodecs[^0-9]*(\d+)\/(\d+) frame/);if(!m||Number(m[1])<1||Number(m[1])>=Number(m[2])||!exportController)return;qaCancelObservation={progress:Number(m[1]),total:Number(m[2]),locked:['fcAuditRun','fcAuditEngine','fcAuditFormat','videoEngine','videoFormat','checkFramesBtn'].every(id=>$(id).disabled),cancelVisible:!$('fcAuditCancel').hidden,reportDisabled:$('fcAuditReport').disabled};qaObserver.disconnect();$('fcAuditCancel').click()});qaObserver.observe($('fcAuditStatus'),{childList:true,characterData:true,subtree:true})}""")
        page.locator("#fcAuditRun").click()
        page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=60000)
        page.evaluate("qaObserver.disconnect()")
        observed=page.evaluate("qaCancelObservation")
        cancelled=report()
        assert observed and observed["locked"] and observed["cancelVisible"] and observed["reportDisabled"],observed
        assert cancelled["status"]=="cancelled" and cancelled["phase"]=="encode" and cancelled["error"]=="Dibatalkan",cancelled
        assert "Uji dibatalkan" in page.locator("#fcAuditStatus").inner_text()
        no_decode_blob("active-cancellation")
        r["cases"].append({"name":"active diagnostic cancellation by DOM button","status":"PASS","observation":observed,"report":cancelled})
        page.locator("#fcAuditRun").click()
        page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=60000)
        retry=report()
        assert retry["status"]=="pass" and retry["decoded"]["width"]==480 and retry["decoded"]["height"]==854 and abs(retry["decoded"]["duration"]-1)<=1/24+.005,retry
        media=independent_probe("recovery",retry)
        r["cases"].append({"name":"fresh actual diagnostic recovery","status":"PASS","report":retry,"independent_media":media})
        no_decode_blob("final-empty")
        page.evaluate("fcAuditDecode=qaOriginalAuditDecode;delete window.qaOriginalAuditDecode;delete window.qaDiagnosticBlobs")
        assert not r["page_errors"],r["page_errors"]
        assert not any("vendor/" in x.lower() or "ffmpeg" in x.lower() for x in r["requests"])
        r["status"]="SCOPED_PASS"
        browser.close()
except Exception:
    r["error"]=traceback.format_exc()
    raise
finally:
    (out/"diagnostic.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
    print(json.dumps(r,ensure_ascii=False),flush=True)
