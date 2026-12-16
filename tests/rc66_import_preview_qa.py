"""FR-import regression through visible controls only; never access private app helpers."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback, uuid
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument("--mode",choices=["baseline","candidate"],required=True)
parser.add_argument("--root",default=".")
parser.add_argument("--out",required=True)
args=parser.parse_args()
root=pathlib.Path(args.root).resolve()
out=pathlib.Path(args.out).resolve()
out.mkdir(parents=True,exist_ok=True)
KEY="framecraft-v45-creative"
result={"mode":args.mode,"tested_sha":subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip(),
        "source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),
        "rows":[],"page_errors":[],"requests":[],"status":"FAIL"}

def save():
    (out/"result.json").write_text(json.dumps(result,ensure_ascii=False,indent=2))

def record(name,status="PASS",**data):
    row={"name":name,"status":status,**data}
    result["rows"].append(row)
    save()
    print(json.dumps({"case":row},ensure_ascii=False),flush=True)

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*_):
        pass

def active_step(page):
    return page.locator("#stepNav button").evaluate_all(
        "(xs)=>xs.findIndex(x=>x.getAttribute('aria-current')==='step')"
    )

def marker_state(page):
    return page.evaluate("""()=>({
      step: [...document.querySelectorAll('#stepNav button')].findIndex(x=>x.getAttribute('aria-current')==='step'),
      iframeCount: document.querySelectorAll('#stage iframe').length,
      markers: window.qaImportMarkers.slice(),
      playing: document.querySelector('#playBtn')?.textContent.includes('Pause') ||
               document.querySelector('#scenePlayBtn')?.textContent.includes('Pause'),
      projectName: document.querySelector('#projectName')?.value || '',
      brief: document.querySelector('#creativeBrief')?.value || ''
    })""")

def seed_project():
    scene={"id":uuid.uuid4().hex,"role":"","startState":"","endState":"","camera":"",
           "name":"Scene 01","duration":2,"tempo":"Normal / balanced","transition":"Hard cut",
           "engine":"","description":"","narration":"","motion":"","prompt":"","code":""}
    return {"version":4,"storyMode":"off","storyText":"","storyBible":{},
            "storyboardImported":False,"batchSize":3,"name":"Proyek baru",
            "contentType":"Otomatis (diatur AI)","palette":"Auto / sesuai gaya",
            "customPalette":"","ratio":"9:16","style":"Otomatis","global":"",
            "scenes":[scene]}

def make_fixture(seed,name,kind):
    obj=json.loads(json.dumps(seed))
    obj["name"]=name
    obj["ratio"]="9:16"
    obj["storyboardImported"]=(kind=="storyboard")
    scenes=[]
    for n in (1,2):
        scene=json.loads(json.dumps(seed["scenes"][0]))
        scene["id"]=uuid.uuid4().hex
        scene["name"]=f"Import preview fixture {n}"
        scene["duration"]=2
        scene["code"]=""
        scene.pop("sharedCode",None)
        if kind=="expanded":
            scene["code"]=f'''<!doctype html><html><head><meta charset="utf-8"></head><body><canvas></canvas><script>
parent.postMessage({{fcImportQA:"executed",scene:{n}}},"*");
window.renderAt=(t,size)=>{{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)}};
window.renderAt(0);
</script></body></html>'''
        scenes.append(scene)
    obj["scenes"]=scenes
    if kind=="compact":
        shared='''<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><script>
window.renderScene=(n,t,size)=>{if(!window.qaSent){window.qaSent=true;parent.postMessage({fcImportQA:"executed",scene:n},"*")}const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};
</script></body></html>'''
        obj["sharedStorageVersion"]=1
        obj["sharedSources"]=[shared]
        obj["scenes"]=[{**scene,"code":"","sharedCode":{"index":0,"scene":i+1}}
                       for i,scene in enumerate(obj["scenes"])]
    return obj

def do_import(page,obj,work,accept=True,valid=True):
    file=work/"fixture.json"
    file.write_text(json.dumps(obj,ensure_ascii=False))
    dialogs=[]
    def on_dialog(dialog):
        dialogs.append(dialog.message)
        if accept:
            dialog.accept()
        else:
            dialog.dismiss()
    page.on("dialog",on_dialog)
    page.evaluate("window.qaImportMarkers=[]")
    page.locator("#importFile").set_input_files({"name":file.name,"mimeType":"application/json","buffer":file.read_bytes()})
    page.wait_for_function("document.getElementById('importFile').value===''",timeout=10000)
    if valid and accept:
        page.wait_for_function("n=>document.getElementById('projectName').value===n",arg=obj["name"],timeout=10000)
    page.wait_for_timeout(350)
    page.remove_listener("dialog",on_dialog)
    return dialogs,marker_state(page)

try:
    if args.mode=="baseline":
        assert result["tested_sha"]=="a405bf3aba45e15b41433180309246915eda4b68"
    assert hashlib.sha256(subprocess.check_output(["git","-C",str(root),"show","HEAD:index.html"])).hexdigest()==result["source_sha256"]

    cert=out/"cert.pem"
    key=out/"key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost",
                    "-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],
                   check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(QuietHandler,directory=str(root)))
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert,key)
    key.unlink();cert.unlink()
    server.socket=context.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()

    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel="chromium")
        result["browser"]=browser.version
        context=browser.new_context(ignore_https_errors=True,accept_downloads=True)
        page=context.new_page()
        page.on("pageerror",lambda error:result["page_errors"].append(str(error)))
        page.on("request",lambda request:result["requests"].append(request.url))
        page.add_init_script("""(()=>{
          window.qaImportMarkers=[];
          addEventListener('message',e=>{
            if(e.data?.fcImportQA==='executed'&&typeof e.data.scene==='number')window.qaImportMarkers.push(e.data.scene);
          });
          const key='framecraft-auto-batch-download';
          const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
          if(get.call(localStorage,key)===null)set.call(localStorage,key,'true');
          window.qaPref={ops:[],get:()=>get.call(localStorage,key),seed:v=>set.call(localStorage,key,v)};
          const track=op=>qaPref.ops.push(op);
          Storage.prototype.getItem=function(k){if(k===key)track('get');return get.call(this,k)};
          Storage.prototype.setItem=function(k,v){if(k===key)track('set');return set.call(this,k,v)};
          Storage.prototype.removeItem=function(k){if(k===key)track('remove');return remove.call(this,k)};
        })();""")
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        page.locator("#stepNav button").first.wait_for()
        assert page.evaluate("isSecureContext")
        seed=seed_project()
        record("synthetic import fixtures use the documented expanded/compact project shape",
               scenes=len(seed["scenes"]),fixture_source="validated project schema; no private helper access")

        for kind in ("expanded","compact"):
            obj=make_fixture(seed,"FR-import "+kind,kind)
            dialogs,st=do_import(page,obj,out,accept=True,valid=True)
            assert len(dialogs)==1,dialogs
            assert st["step"]==5 and not st["playing"],st
            if args.mode=="baseline":
                page.wait_for_function("window.qaImportMarkers.length>0",timeout=5000)
                st=marker_state(page)
                assert st["iframeCount"]==1 and st["markers"]==[1],st
                record(kind+" baseline import auto-execution reproduced","REPRODUCED_FAIL",observed=st)
                page.locator("#stopBtn").click()
            else:
                assert st["iframeCount"]==0 and not st["markers"],st
                record(kind+" import is inert until deliberate preview",observed=st)
                page.locator("#stepNav button").nth(0).click()
                page.locator("#stepNav button").nth(5).click()
                page.wait_for_timeout(350)
                st=marker_state(page)
                assert st["step"]==5 and st["iframeCount"]==0 and not st["markers"],st
                record(kind+" passive Video re-entry remains inert",observed=st)
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)",timeout=10000)
                st=marker_state(page)
                assert st["iframeCount"]==1 and st["markers"]==[1],st
                page.locator("#stopBtn").click()
                page.wait_for_function("document.querySelectorAll('#stage iframe').length===0")
                record(kind+" manual first-scene preview executes only after user action")
                # A second scene reference in compact storage must remain distinct
                # and equally inert until the user deliberately starts it.
                page.evaluate("window.qaImportMarkers=[]")
                page.locator("#scenePick5").select_option(index=1)
                page.wait_for_timeout(250)
                st=marker_state(page)
                assert st["step"]==5 and st["iframeCount"]==0 and not st["markers"],st
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(2)",timeout=10000)
                assert marker_state(page)["markers"]==[2]
                page.locator("#stopBtn").click()
                page.wait_for_function("document.querySelectorAll('#stage iframe').length===0")
                record(kind+" manual second-scene preview preserves scene identity")

        if args.mode=="candidate":
            # A cancelled import must leave both visible project and durable bytes untouched.
            page.locator("#stepNav button").nth(0).click()
            page.locator("#creativeBrief").fill("Original project")
            page.wait_for_function("JSON.parse(localStorage.getItem('framecraft-v45-creative')||'{}').creative.brief==='Original project'")
            before=page.evaluate("localStorage.getItem('framecraft-v45-creative')")
            cancelled=make_fixture(seed,"Cancelled import","expanded")
            dialogs,st=do_import(page,cancelled,out,accept=False,valid=False)
            assert len(dialogs)==1 and st["brief"]=="Original project",st
            assert page.evaluate("localStorage.getItem('framecraft-v45-creative')") == before
            assert st["iframeCount"]==0 and not st["markers"]
            record("cancelled import preserves visible project, raw storage and preview")

            invalid=out/"invalid.json";invalid.write_text("{")
            page.locator("#importFile").set_input_files({"name":"invalid.json","mimeType":"application/json","buffer":invalid.read_bytes()})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')",timeout=10000)
            assert page.evaluate("localStorage.getItem('framecraft-v45-creative')") == before
            assert marker_state(page)["iframeCount"]==0
            record("invalid import fails closed and preserves project/storage")

            storyboard=make_fixture(seed,"Storyboard only","storyboard")
            _,st=do_import(page,storyboard,out,accept=True,valid=True)
            assert st["step"]==3 and st["iframeCount"]==0 and not st["markers"],st
            record("storyboard-only import routes to storyboard without preview",observed=st)

            empty=make_fixture(seed,"Empty project","empty")
            _,st=do_import(page,empty,out,accept=True,valid=True)
            assert st["step"]==0 and st["iframeCount"]==0 and not st["markers"],st
            record("empty project import routes to project setup",observed=st)

            for legacy in ("true","false"):
                assert page.evaluate("qaPref.ops.length===0")
                page.evaluate("v=>qaPref.seed(v)",legacy)
                page.reload(wait_until="load")
                assert page.evaluate("v=>qaPref.get()===v&&qaPref.ops.length===0&&!document.getElementById('autoBatchDownload')",legacy)
                record("legacy auto-batch preference remains inert",legacy=legacy)

        assert not result["page_errors"],result["page_errors"]
        assert all(url.startswith((f"https://127.0.0.1:{server.server_port}/","data:","blob:")) for url in result["requests"]),result["requests"]
        browser.close()
    result["status"]="PASS"
except Exception:
    result["error"]=traceback.format_exc()
finally:
    try:server.shutdown()
    except Exception:pass
    save()
    print(json.dumps({"summary":result},ensure_ascii=False),flush=True)
if result["status"]!="PASS":
    raise SystemExit(1)
