"""FR-import: actual browser JSON file import, baseline reproduction and candidate check.
Only benign synthetic scene scripts; no external requests, user data, or hostile payload.
"""
import argparse,functools,hashlib,http.server,json,pathlib,ssl,subprocess,threading,traceback
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument("--mode",choices=["baseline","candidate"],required=True);p.add_argument("--root",default=".");p.add_argument("--out",required=True);a=p.parse_args()
root=pathlib.Path(a.root).resolve();out=pathlib.Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
r={"mode":a.mode,"tested_sha":subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def save():(out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
def record(name,status="PASS",**data):r["rows"].append({"name":name,"status":status,**data});save()
try:
    assert hashlib.sha256(subprocess.check_output(["git","-C",str(root),"show","HEAD:index.html"])).hexdigest()==r["source_sha256"]
    if a.mode=="baseline":assert r["tested_sha"]=="a405bf3aba45e15b41433180309246915eda4b68"
    cert=out/"cert.pem";key=out/"key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True);threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chromium");r["browser"]=b.version
        c=b.new_context(ignore_https_errors=True,accept_downloads=True)
        page=c.new_page();page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        dialogs=[];accept=[True];downloads=[]
        def on_dialog(d):
            dialogs.append(d.message)
            if accept[0]:d.accept()
            else:d.dismiss()
        page.on("dialog",on_dialog);page.on("download",lambda d:downloads.append(d.suggested_filename))
        page.add_init_script("""window.qaImportMarkers=[];addEventListener('message',e=>{if(e.data?.fcImportQA==='executed'&&typeof e.data.scene==='number')window.qaImportMarkers.push(e.data.scene)})""")
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load");assert page.evaluate("isSecureContext")
        def fixture(name,kind="expanded"):
            obj=page.evaluate("""({name,kind})=>{const p=freshProject();p.name=name;p.creative.mode='off';p.storyMode='off';p.storyboardImported=kind==='storyboard';p.ratio='9:16';
                const raw=n=>'<!doctype html><html><head></head><body><canvas></canvas><scr'+'ipt>parent.postMessage({fcImportQA:"executed",scene:'+n+'},"*");window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};window.renderAt(0);</scr'+'ipt></body></html>';
                p.scenes=[1,2].map(n=>({...makeScene(n),duration:2,code:kind==='expanded'?raw(n):''}));
                if(kind==='compact'){const shared='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=(n,t,size)=>{if(!window.qaSent){window.qaSent=true;parent.postMessage({fcImportQA:"executed",scene:n},"*")}const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</scr'+'ipt></body></html>';p.sharedStorageVersion=1;p.sharedSources=[shared];p.scenes=p.scenes.map((s,i)=>({...s,sharedCode:{index:0,scene:i+1}}));}
                return p;}""",{"name":name,"kind":kind})
            return obj
        def state():
            return page.evaluate("""()=>({step:uxStep,mounted:frame!==null,iframeCount:document.querySelectorAll('#stage iframe').length,playing,markers:window.qaImportMarkers.slice(),exporting:exportController!==null,source:project.scenes.map(s=>s.code)})""")
        def do_import(obj,confirm=True,valid=True):
            accept[0]=confirm;page.evaluate("window.qaImportMarkers=[]")
            before=len(dialogs);page.locator("#importFile").set_input_files({"name":"synthetic-qa.json","mimeType":"application/json","buffer":json.dumps(obj,ensure_ascii=False).encode()})
            page.wait_for_function("document.getElementById('importFile').value===''")
            if valid and confirm:page.wait_for_function("name=>project.name===name",arg=obj["name"])
            if valid:assert len(dialogs)==before+1
            else:assert len(dialogs)==before
            page.wait_for_timeout(350)
            return state()
        for kind in ["expanded","compact"]:
            obj=fixture("FR-import "+kind,kind)
            expected=page.evaluate("p=>normalize(p).scenes.map(s=>s.code)",obj)
            st=do_import(obj)
            assert st["step"]==5 and not st["playing"] and not st["exporting"] and st["source"]==expected
            assert not downloads
            assert page.evaluate("p=>JSON.stringify(normalize(JSON.parse(localStorage.getItem(KEY))))===JSON.stringify(normalize(p))",obj)
            if a.mode=="baseline":
                page.wait_for_function("window.qaImportMarkers.length>0",timeout=5000);st=state()
                assert st["mounted"] and st["iframeCount"]==1 and st["markers"]==[1],st
                record(kind+" import auto-execution reproduction","REPRODUCED_FAIL",observed={k:v for k,v in st.items() if k!="source"})
            else:
                assert not st["mounted"] and not st["iframeCount"] and not st["markers"],st
                record(kind+" import remains inert, destination and storage preserved",observed={k:v for k,v in st.items() if k!="source"})
                # Passive page navigation must not bypass import deferral.
                page.evaluate("goStep(0);goStep(5)");page.wait_for_timeout(350);st=state()
                assert st["step"]==5 and not st["mounted"] and not st["markers"],st
                record(kind+" passive Video re-entry stays inert")
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&ready",timeout=10000)
                assert page.evaluate("playing && frame!==null")
                page.locator("#stopBtn").click()
                assert page.evaluate("!playing && frame===null")
                record(kind+" deliberate Play scene renders and Stop works")
            page.evaluate("goStep(0)")
        if a.mode=="candidate":
            for kind in ["expanded","compact"]:
                for action in ["select","seek","render"]:
                    obj=fixture("Explicit "+action+" "+kind,kind)
                    st=do_import(obj)
                    assert not st["mounted"] and not st["markers"],st
                    if action=="select":
                        page.locator("#timeline .clip").nth(1).click()
                        expected_scene=2
                    elif action=="seek":
                        # Dispatch the same input event as the native range control.
                        page.locator("#seek").evaluate("(e)=>{e.value='2.5';e.dispatchEvent(new Event('input',{bubbles:true}))}")
                        expected_scene=2
                    else:
                        # Legacy render button is hidden in this UX; exercise its handler only.
                        page.evaluate("document.getElementById('renderBtn').click()")
                        expected_scene=1
                    page.wait_for_function("n=>window.qaImportMarkers.includes(n)&&ready",arg=expected_scene,timeout=10000)
                    assert page.evaluate("!playing && frame!==null && !deferImportedPreview")
                    assert page.evaluate("frameIndex") == expected_scene-1
                    if action=="seek":assert abs(page.evaluate("globalTime")-2.5)<0.01
                    record(kind+" explicit "+action+" starts expected scene",interaction="visible timeline click" if action=="select" else "DOM input event" if action=="seek" else "hidden legacy button handler")
                    page.locator("#stopBtn").click()
                obj=fixture("Reload "+kind,kind)
                st=do_import(obj)
                assert not st["mounted"] and not st["markers"]
                before=page.evaluate("JSON.stringify(project)")
                page.reload(wait_until="load")
                page.wait_for_timeout(350)
                st=state()
                assert st["step"]==0 and not st["mounted"] and not st["markers"] and not st["playing"],st
                assert page.evaluate("JSON.stringify(project)")==before
                record(kind+" reload starts on Project without automatic execution")
                # FC-024: restored projects are unreviewed on each new page load.
                page.evaluate("goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert st["step"]==5 and not st["mounted"] and not st["markers"] and not st["playing"],st
                page.evaluate("goStep(0);goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert not st["mounted"] and not st["markers"],st
                record(kind+" post-reload passive navigation stays inert")
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&ready",timeout=10000)
                assert page.evaluate("playing && frame!==null")
                page.locator("#stopBtn").click()
                record(kind+" deliberate Play after reload works")
                page.reload(wait_until="load");page.wait_for_timeout(350)
                assert page.evaluate("uxStep===0 && frame===null && deferImportedPreview")
                page.evaluate("goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert not st["mounted"] and not st["markers"],st
                record(kind+" subsequent reload resets session preview permission")
                page.evaluate("goStep(0)")
        # Cancel and malformed import must preserve memory and existing localStorage bytes.
        before=page.evaluate("JSON.stringify(project)");stored=page.evaluate("localStorage.getItem(KEY)")
        do_import(fixture("Cancelled"),confirm=False)
        assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored
        assert not state()["markers"] and not state()["mounted"]
        record("cancelled import preserves project and storage")
        invalid=fixture("Invalid");invalid["scenes"]=[None]
        do_import(invalid,valid=False)
        assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored
        assert page.locator("#toast").inner_text().startswith("Impor gagal:")
        assert not state()["markers"] and not state()["mounted"]
        record("invalid import preserves project and storage")
        st=do_import(fixture("Storyboard only","storyboard"))
        assert st["step"] in (2,3) and not st["mounted"] and not st["markers"]
        record("storyboard-only routes to Storyboard")
        st=do_import(fixture("Empty project","empty"))
        assert st["step"]==0 and not st["mounted"] and not st["markers"]
        record("empty project routes to Project")
        if a.mode=="candidate":
            # An explicit batch import retains the existing preview-first contract.
            obj=fixture("Explicit batch","empty");obj["scenes"]=obj["scenes"][:1];obj["scenes"][0]["duration"]=3
            do_import(obj)
            # Seed a synthetic, valid locked storyboard (not a real external AI response).
            # Keep requireStyleReady enabled; the original fixture had not established this prerequisite.
            page.evaluate("""()=>{project.storyboardImported=true;C().styleProfile='livingtoon-classic@2';C().styleNeedsStoryboard=false;lockAuto({...rawSettings(),styleProfile:'livingtoon-classic@2'});C().storyboardSignature=storyboardSnapshot();requireStyleReady();goStep(4);document.getElementById('autoBatchDownload').checked=false;document.getElementById('videoResolution').value='854';}""")
            batch='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body><canvas></canvas><script>window.renderScene=(n,t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</script></body></html>'
            page.evaluate("raw=>importBatch(raw,batchIndex,targetSignature(...bounds()))",batch)
            page.wait_for_function("uxStep===5&&frame!==null&&ready&&playing",timeout=15000)
            assert page.evaluate("project.scenes[0].code.includes('renderScene')&&mode==='batch'&&exportController===null")
            page.locator("#stopBtn").click()
            record("explicit batch import preflight and preview-first autoplay preserved")
        assert not downloads and not r["page_errors"],(downloads,r["page_errors"])
        r["status"]="PASS" if a.mode=="candidate" else "BASELINE_DEFECT_REPRODUCED"
        c.close();b.close()
except Exception:r["error"]=traceback.format_exc()
finally:save();print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"] not in ("PASS","BASELINE_DEFECT_REPRODUCED"):raise SystemExit(1)
