"""Dedicated diagnostic UI regression on native candidate, isolated loopback only."""
import argparse, functools, hashlib, http.server, json, pathlib, subprocess, threading, traceback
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
        page.locator("#fcAuditRun").click()
        page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=60000)
        positive=report()
        assert positive["status"]=="pass",positive
        assert positive["decoded"]["width"]==480 and positive["decoded"]["height"]==854
        assert abs(positive["decoded"]["duration"]-1)<=1/24+.005 and abs(positive["decoded"]["seekSeconds"]-.9)<.05
        r["cases"].append({"name":"actual diagnostic decode and report","status":"PASS","report":positive})
        # Capability-negative simulation only: temporarily force browser capability query to say no.
        # Real encoder and app implementation remain unchanged.
        page.evaluate("""()=>{window.qaOriginalSupport=VideoEncoder.isConfigSupported;VideoEncoder.isConfigSupported=async config=>({supported:false,config})}""")
        try:
            page.locator("#fcAuditRun").click()
            page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=30000)
            negative=report()
            assert negative["status"]=="fail" and negative["phase"]=="preflight" and "tidak tersedia" in negative["error"],negative
            assert "Uji gagal" in page.locator("#fcAuditStatus").inner_text()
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
        r["cases"].append({"name":"active diagnostic cancellation by DOM button","status":"PASS","observation":observed,"report":cancelled})
        page.locator("#fcAuditRun").click()
        page.wait_for_function("exportController===null&&fcAuditResult!==null",timeout=60000)
        retry=report()
        assert retry["status"]=="pass" and retry["decoded"]["width"]==480 and retry["decoded"]["height"]==854 and abs(retry["decoded"]["duration"]-1)<=1/24+.005,retry
        r["cases"].append({"name":"fresh actual diagnostic recovery","status":"PASS","report":retry})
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
