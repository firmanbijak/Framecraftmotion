"""FC-019 browser tests using a real isolated HTTPS origin and localStorage."""
import functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();out=root/"evidence";out.mkdir(exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def save(): (out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
def passed(name):r["rows"].append({"name":name,"status":"PASS"});save()
try:
    assert hashlib.sha256(subprocess.check_output(["git","show","HEAD:index.html"])).hexdigest()==r["source_sha256"]
    key=out/"tls-key.pem";cert=out/"tls-cert.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chromium");r["browser"]=b.version
        browser_context=b.new_context(ignore_https_errors=True,accept_downloads=True)
        page=browser_context.new_page()
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        dialogs=[]; accept_dialog=[True]; attached=[]
        page.on("dialog",lambda d:(dialogs.append(d.message),d.accept() if accept_dialog[0] else d.dismiss()))
        page.on("frameattached",lambda f:attached.append(f.url))
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html")
        assert page.evaluate("isSecureContext")
        r["rows"]=page.evaluate((root/"tests"/"rc66_compact_guard.js").read_text());save()
        assert all(x["status"]=="PASS" for x in r["rows"])
        fixture=page.evaluate("""()=>{const s='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=()=>{};</scr'+'ipt></body></html>';return {...freshProject(),name:'FC019 valid',sharedStorageVersion:1,sharedSources:[s],scenes:[1,2].map(n=>({...makeScene(n),sharedCode:{index:0,scene:n}}))}}""")
        malformed={**fixture,"name":"FC019 invalid","scenes":fixture["scenes"]+[{"code":9}]}
        huge={**fixture,"name":"FC019 over budget","sharedSources":["x"*200000+"</body></html>"],"scenes":[{"sharedCode":{"index":0,"scene":1}} for _ in range(200)]}
        page.evaluate("save()")
        before=page.evaluate("JSON.stringify(project)");stored=page.evaluate("localStorage.getItem(KEY)")
        bad_metadata={**fixture,"creative":{**fixture["creative"],"ideas":[None]}}
        for name,obj in [("malformed",malformed),("over budget",huge),("malformed idea metadata",bad_metadata)]:
            prior=len(dialogs)
            page.locator("#importFile").set_input_files({"name":"qa.json","mimeType":"application/json","buffer":json.dumps(obj).encode()})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')")
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("localStorage.getItem(KEY)")==stored and len(dialogs)==prior
            passed("actual file import rejects "+name+" atomically")
            page.evaluate("document.getElementById('toast').textContent=''")
        for name,buf in [("invalid JSON",b"{"),("raw over 20 MiB",b" "*(20*1024*1024+1))]:
            prior=len(dialogs);page.evaluate("document.getElementById('toast').textContent=''")
            page.locator("#importFile").set_input_files({"name":"qa.json","mimeType":"application/json","buffer":buf})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')")
            assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored and len(dialogs)==prior and not attached
            passed("actual file rejects "+name+" atomically")
        accept_dialog[0]=False; prior=len(dialogs)
        page.locator("#importFile").set_input_files({"name":"qa-cancel.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
        page.wait_for_function("document.getElementById('importFile').value===''")
        assert len(dialogs)==prior+1 and page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored and not attached
        passed("overwrite confirmation dismissed preserves active and stored project")
        accept_dialog[0]=True
        page.evaluate("()=>{window.qaOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new DOMException('QA quota','QuotaExceededError');return qaOriginalSetItem.call(this,k,v)}}")
        page.evaluate("document.getElementById('toast').textContent=''")
        try:
            page.locator("#importFile").set_input_files({"name":"qa-quota.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')")
            assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored and not attached
            passed("simulated quota failure rejects import before replacement")
        finally:page.evaluate("Storage.prototype.setItem=qaOriginalSetItem;delete window.qaOriginalSetItem")
        page.evaluate("()=>{window.qaOriginalReplace=replace;replace=function(p){qaOriginalReplace(p);throw Error('QA replacement failure')}}")
        page.evaluate("document.getElementById('toast').textContent=''")
        try:
            page.locator("#importFile").set_input_files({"name":"qa-rollback.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')")
            assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored and not attached
            passed("simulated UI replacement failure rolls back project and stored bytes")
        finally:page.evaluate("replace=qaOriginalReplace;delete window.qaOriginalReplace")
        page.locator("#importFile").set_input_files({"name":"qa-valid.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
        page.wait_for_function("project.name==='FC019 valid' && document.getElementById('toast').textContent==='Proyek berhasil diimpor.'")
        imported=page.evaluate("({frameMounted:frame!==null,playing,compact:JSON.parse(localStorage.getItem(KEY)).sharedStorageVersion===1})")
        assert not imported["playing"] and imported["compact"] and not imported["frameMounted"] and not attached,imported
        passed("valid compact file import no automatic iframe or playback")
        valid=page.evaluate("JSON.stringify(project)")
        page.reload()
        assert page.evaluate("JSON.stringify(project)")==valid
        page.evaluate("goStep(5)")
        assert page.evaluate("frame===null&&!playing&&deferImportedPreview") and not attached
        passed("actual localStorage reload and passive review no automatic iframe")
        page.evaluate("document.getElementById('renderBtn').click()")
        page.wait_for_function("frame!==null&&ready")
        assert attached
        passed("explicit Render still works after restored project")
        page.evaluate("pause();destroyFrame()")
        # Save failure must not overwrite the last good stored bytes.
        # Test the guard through save(), using a synthetic in-memory project; restore immediately.
        good=page.evaluate("localStorage.getItem(KEY)")
        res=page.evaluate("""()=>{const old=project;try{const src='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body>'+('x'.repeat(200000))+'</body></html>';project={...freshProject(),scenes:Array.from({length:200},(_,i)=>({...makeScene(i+1),code:src.replace('</body>',sharedAdapter(i+1)+'</body>')}))};save();return document.getElementById('saveState').textContent;}finally{project=old;}}""")
        assert "batas backup compact" in res and page.evaluate("localStorage.getItem(KEY)")==good
        passed("oversized autosave preserves prior stored bytes")
        for name,obj in [("malformed",malformed),("over budget",huge)]:
            raw=json.dumps(obj,ensure_ascii=False,indent=1)
            page.evaluate("raw=>localStorage.setItem(KEY,raw)",raw)
            # Use a new tab in the same context: avoid pagehide autosave overwriting the seeded fixture.
            next_page=page.context.new_page();next_page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            next_page.goto(page.url)
            assert next_page.evaluate("raw=>recoveryRaw===raw && localStorage.getItem(KEY)===raw",raw)
            next_page.evaluate("save()")
            assert next_page.evaluate("raw=>localStorage.getItem(KEY)===raw",raw)
            with next_page.expect_download() as info:next_page.evaluate("recoverBtn.click()")
            path=out/("recovered-"+name.replace(" ","-")+".json");info.value.save_as(path)
            assert path.read_bytes()==raw.encode("utf-8")
            next_page.evaluate("()=>{window.qaOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new DOMException('QA quota','QuotaExceededError');return qaOriginalSetItem.call(this,k,v)}}")
            next_page.on("dialog",lambda d:d.accept())
            next_page.evaluate("resetStorageBtn.click()")
            assert next_page.evaluate("raw=>recoveryRaw===raw && localStorage.getItem(KEY)===raw && !recoverBtn.hidden",raw)
            next_page.evaluate("Storage.prototype.setItem=qaOriginalSetItem;delete window.qaOriginalSetItem")
            passed("failed recovery reset preserves original "+name+" backup")
            next_page.close()
            passed("startup rejects "+name+", raw recovery download byte-identical")
        assert not r["page_errors"],r["page_errors"]
        r["status"]="PASS";b.close()
except Exception:r["error"]=traceback.format_exc()
finally:save();print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"]!="PASS":raise SystemExit(1)
