"""FC-019 browser tests using a real isolated HTTPS origin and localStorage."""
import os, sys, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd();out=root/"evidence";out.mkdir(exist_ok=True)
target="dist/index.html"
revision=":" if sys.argv[1:]==["--staged"] else "HEAD:"
r={"tested_sha":"local-index" if revision==":" else subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/target).read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def save(): (out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
def passed(name):r["rows"].append({"name":name,"status":"PASS"});save()
try:
    assert hashlib.sha256(subprocess.check_output(["git","show",revision+target])).hexdigest()==r["source_sha256"]
    key=out/"tls-key.pem";cert=out/"tls-cert.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        b=pw.chromium.launch(**({"executable_path":os.environ["QA_CHROMIUM"]} if "QA_CHROMIUM" in os.environ else {"channel":"chromium"}));r["browser"]=b.version
        base=f"https://127.0.0.1:{server.server_port}/"
        url=base+target
        key="framecraft-v45-creative"
        def verify(response):
            assert response.url==url and response.status==200 and not response.request.redirected_from
            digest=hashlib.sha256(response.body()).hexdigest()
            assert digest==r["source_sha256"]
            r.setdefault("documents",[]).append({"url":url,"sha256":digest})
        # Real distribution, in a separate profile with no private test adapter.
        with b.new_context(ignore_https_errors=True,accept_downloads=True) as clean:
            clean.on("page",lambda tab:tab.on("pageerror",lambda e:r["page_errors"].append(str(e))))
            clean.tracing.start(snapshots=True)
            ui=clean.new_page()
            consent=[True]
            ui.on("dialog",lambda d:d.accept() if consent[0] else d.dismiss())
            verify(ui.goto(url))
            assert ui.evaluate("isSecureContext")
            names=["project","editorProject","candidateGraphs","checkProjectGraph","registerCandidate","localProjects","originalNormalize","normalizeDecodedProject","packForStorage","compactLocalProject",
                   "characterContract","requireLocalProject","normalize","packLocalProject","parseProjectRaw",
                   "serializeProject","replace","replaceLocalProject","resetProject","freshProject","commitImportedProject",
                   "oldReplace","oldReplace45","rcReplace","envReplace","v5Replace","save","requestNewProject"]
            for name in names:
                assert ui.evaluate(f"typeof {name}==='undefined' && !('{name}' in globalThis)"),name
            assert ui.evaluate("!!window.FramecraftCharacterDNA && !!window.FramecraftMediaIntake")
            assert ui.evaluate("""()=>{try{window.mountStyleStudioPersistenceQA('test')}catch(e){return e.message.includes('allowlisted')}return false}""")
            def upload(data):
                ui.locator("#importFile").set_input_files({"name":"project.json","mimeType":"application/json","buffer":data})
                ui.wait_for_function("document.getElementById('importFile').value===''")
            ui.evaluate("""key=>{window.writes=0;const set=Storage.prototype.setItem;
                Storage.prototype.setItem=function(k,v){if(k===key)writes++;return set.call(this,k,v)}}""",key)
            prior=ui.evaluate("key=>localStorage.getItem(key)",key)
            upload(b'{"scenes":[],"scenes":[{}]}')
            assert ui.evaluate("document.getElementById('toast').textContent.includes('duplikat')")
            assert ui.evaluate("key=>localStorage.getItem(key)",key)==prior and ui.evaluate("writes===0")
            src='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body><canvas></canvas><script>window.renderScene=()=>{};</script></body></html>'
            fixture={"name":"Compact","version":4,"sharedStorageVersion":1,"sharedSources":[src],"scenes":[{"sharedCode":{"index":0,"scene":1}}]}
            ref={"format":"framecraft.character-ref","schemaVersion":1,"id":"char_a","assetVersion":3,
                 "sourceClass":"personal","owner":"alice","namespace":"personal:alice","dependencies":[],
                 "rig":{"id":"rig-2d-basic","version":1,"type":"2d articulated","contractVersion":"2d-rig/1","parameters":{}}}
            pair={"format":"framecraft.character-style-pair","schemaVersion":1,"characterId":"char_a","assetVersion":3,
                  "styleRef":{"format":"framecraft.style-ref","schemaVersion":1,"id":"livingtoon-classic@2"}}
            fixture.update(characterRefs=[ref],characterStylePairs=[pair])
            # Duplicate direct and pair IDs must be rejected before overwrite consent.
            dialogs=[]
            ui.on("dialog",lambda dialog:dialogs.append(dialog.message))
            before_name=ui.input_value("#projectName")
            for field,escaped in [("id",r"i\u0064"),("characterId",r"characterI\u0064")]:
                token=json.dumps(field)+': "char_a"'
                for duplicate in (field,escaped):
                    bad=json.dumps(fixture).replace(token,'"'+duplicate+'": "other", '+token,1)
                    assert bad!=json.dumps(fixture)
                    ui.evaluate("document.getElementById('toast').textContent=''")
                    upload(bad.encode())
                    assert "duplikat" in ui.inner_text("#toast")
                    assert not dialogs and ui.input_value("#projectName")==before_name
                    assert ui.evaluate("key=>localStorage.getItem(key)",key)==prior and ui.evaluate("writes===0")
            ui.wait_for_timeout(400)
            assert ui.evaluate("writes===0") and not ui.locator("iframe").count()
            consent[0]=False
            upload(json.dumps(fixture).encode())
            assert len(dialogs)==1 and ui.input_value("#projectName")==before_name
            assert ui.evaluate("writes===0") and ui.evaluate("key=>localStorage.getItem(key)",key)==prior
            consent[0]=True
            upload(json.dumps(fixture).encode())
            assert ui.evaluate("writes===1") and ui.locator("iframe").count()==0
            ui.evaluate("""()=>{const n=document.getElementById('projectName');n.value='Edited';n.dispatchEvent(new Event('input',{bubbles:true}))}""")
            ui.wait_for_function("key=>JSON.parse(localStorage.getItem(key)).name==='Edited'",arg=key)
            verify(ui.reload())
            assert ui.input_value("#projectName")=="Edited" and ui.locator("iframe").count()==0
            with ui.expect_download() as download:ui.evaluate("document.getElementById('exportBtn').click()")
            exported=download.value.path().read_bytes()
            data=json.loads(exported)
            assert data["name"]=="Edited" and data["characterRefs"]==[ref] and data["characterStylePairs"]==[pair]
            upload(exported)
            assert ui.evaluate("key=>JSON.parse(localStorage.getItem(key)).sharedStorageVersion===1",key)
            assert ui.locator("iframe").count()==0
            ui.evaluate("document.getElementById('renderBtn').click()")
            ui.wait_for_function("document.getElementById('previewTag').textContent==='READY'")
            tab=clean.new_page()
            verify(tab.goto(url))
            assert tab.input_value("#projectName")=="Edited"
            tab.close()
            ui.evaluate("document.getElementById('newBtn').click()")
            reset=ui.evaluate("key=>JSON.parse(localStorage.getItem(key))",key)
            assert reset["name"]=="Proyek baru" and "characterRefs" not in reset and "characterStylePairs" not in reset
            # Real File UI for legacy and expanded v4. Scene duplication builds
            # new editor objects and must survive the detached-candidate guard.
            for version in [None,4]:
                source={"name":"Legacy","scenes":[{"id":"one","code":""}]}
                if version:source.update(version=version,characterRefs=[ref],characterStylePairs=[pair])
                upload(json.dumps(source).encode())
                assert ui.input_value("#projectName")=="Legacy"
                ui.evaluate("document.getElementById('dupBtn').click()")
                ui.wait_for_function("key=>JSON.parse(localStorage.getItem(key)).scenes.length===2",arg=key)
                verify(ui.reload())
                with ui.expect_download() as dl:ui.evaluate("document.getElementById('exportBtn').click()")
                backup=dl.value.path().read_bytes()
                restored=json.loads(backup)
                assert len(restored["scenes"])==2 and restored["name"]=="Legacy"
                if version:assert restored["characterRefs"]==[ref] and restored["characterStylePairs"]==[pair]
                else:assert "characterRefs" not in restored and "characterStylePairs" not in restored
                upload(backup)
                assert "berhasil diimpor" in ui.inner_text("#toast")
                ui.evaluate("document.getElementById('newBtn').click()")
                assert ui.input_value("#projectName")=="Proyek baru"
            clean.tracing.stop(path=out/"dist-trace.zip")
            r["distribution"]="PASS"
        # Private fault injection only. Strip exactly the two shell markers in
        # memory for a different URL/profile. Never change the served dist.
        private_url=base+"private-rc66.html"
        body=(root/target).read_bytes()
        for marker in (b"(()=>{ // Framecraft private scope",b"})(); // End Framecraft private scope"):
            assert body.count(marker)==1
            body=body.replace(marker,b"")
        r["private_harness_sha256"]=hashlib.sha256(body).hexdigest()
        def private_context():
            context=b.new_context(ignore_https_errors=True,accept_downloads=True)
            context.route(private_url,lambda route:route.fulfill(content_type="text/html; charset=utf-8",body=body))
            return context
        browser_context=private_context()
        page=browser_context.new_page()
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        dialogs=[]; accept_dialog=[True]; attached=[]
        page.on("dialog",lambda d:(dialogs.append(d.message),d.accept() if accept_dialog[0] else d.dismiss()))
        page.on("frameattached",lambda f:attached.append(f.url))
        page.goto(private_url)
        assert page.evaluate("isSecureContext")
        r["rows"]=page.evaluate((root/"tests"/"rc66_compact_guard.js").read_text());save()
        assert all(x["status"]=="PASS" for x in r["rows"])
        # Separate profile for positive explicit and default expectedRaw controls.
        with private_context() as controls:
            probe=controls.new_page()
            probe.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            probe.goto(private_url)
            assert probe.evaluate("""()=>{
              const set=Storage.prototype.setItem;
              let writes=0;
              Storage.prototype.setItem=function(k,v){if(k===KEY)writes++;return set.call(this,k,v)};
              try{
                for(const make of [freshProject,()=>parseProjectRaw(serializeProject(project))]){
                  for(const explicit of [true,false]){
                    const candidate=make(), name='Control '+writes, before=writes;
                    candidate.name=name;
                    const saved=explicit?commitImportedProject(candidate,lastPersistedRaw):commitImportedProject(candidate);
                    Object.defineProperty(candidate.scenes[0],'code',{get(){throw Error('live alias')}});
                    if(!saved||writes!==before+1||project===candidate||project.name!==name||
                       serializeProject(project)!==localStorage.getItem(KEY))return false;
                  }
                }
                return writes===4;
              }finally{Storage.prototype.setItem=set}
            }""")
            probe.reload()
            assert probe.input_value("#projectName")=="Control 3"
            passed("fresh and parsed commit explicit/default baseline, one write each and detached reload")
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
            page.wait_for_function("project.name==='FC019 valid' && ramOnly")
            assert page.evaluate("localStorage.getItem(KEY)")==stored and not attached
            assert page.evaluate("document.getElementById('saveState').textContent.includes(RAM_NOTICE)")
            page.evaluate("save();scheduleSave();window.dispatchEvent(new Event('pagehide'))")
            assert page.evaluate("localStorage.getItem(KEY)")==stored
            passed("simulated quota failure opens consented RAM-only, no writes")
        finally:page.evaluate("Storage.prototype.setItem=qaOriginalSetItem;delete window.qaOriginalSetItem")
        # Reload normalizes the serialized project, not the initial freshProject object.
        expected_reload=page.evaluate("raw=>JSON.stringify(parseProjectRaw(raw))",stored)
        page.reload()
        assert page.evaluate("localStorage.getItem(KEY)")==stored,"persistent prior bytes changed"
        assert page.evaluate("JSON.stringify(project)")==expected_reload,"restored project differs from normalized prior backup"
        before=page.evaluate("JSON.stringify(project)")
        passed("RAM-only quota import reload restores persistent prior project")
        page.evaluate("()=>{window.qaOriginalReplace=replace;replace=function(p){qaOriginalReplace(p);throw Error('QA replacement failure')}}")
        page.evaluate("document.getElementById('toast').textContent=''")
        try:
            page.locator("#importFile").set_input_files({"name":"qa-rollback.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
            page.wait_for_function("document.getElementById('toast').textContent.startsWith('Impor gagal:')")
            assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored and not attached
            passed("simulated UI replacement failure rolls back project and stored bytes")
        finally:page.evaluate("replace=qaOriginalReplace;delete window.qaOriginalReplace")
        page.reload()
        assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored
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
        res=page.evaluate("""()=>{const old=project;try{const src='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body>'+('x'.repeat(200000))+'</body></html>';project=editorProject(freshProject());project.scenes=Array.from({length:200},(_,i)=>({...makeScene(i+1),code:src.replace('</body>',sharedAdapter(i+1)+'</body>')}));save();return document.getElementById('saveState').textContent;}finally{project=old;}}""")
        assert "batas backup compact" in res and page.evaluate("localStorage.getItem(KEY)")==good
        passed("oversized autosave preserves prior stored bytes")
        # R52-QA04: no old writer in startup recovery fixtures. Keep both original
        # operands, raw download and failed-reset assertions; record hashes only.
        origin=page.url
        def digest(v):
            return None if v is None else hashlib.sha256(v.encode("utf-8")).hexdigest()
        def trace_tab(p,tab,seed=None):
            p.add_init_script("""(() => {if(window!==window.top)return;
              const key='framecraft-v45-creative',set=Storage.prototype.setItem,get=Storage.prototype.getItem;
              window.qaRecoveryTrace=[];window.qaRecoveryReason='startup';
              const fp=v=>{if(v===null)return null;let h=2166136261;for(let i=0;i<v.length;i++)h=Math.imul(h^v.charCodeAt(i),16777619);return {length:v.length,fnv32:(h>>>0).toString(16)};};
              const log=(event,v)=>qaRecoveryTrace.push({tab:TAB,event,reason:qaRecoveryReason,seq:qaRecoveryTrace.length,t:performance.now(),value:fp(v)});
              window.qaRecoveryLog=log;
              if(SEED!==null){qaRecoveryReason='fixture-seed';set.call(localStorage,key,SEED);log('seed',SEED);qaRecoveryReason='startup';}
              Storage.prototype.setItem=function(k,v){if(k===key)log('setItem',String(v));return set.call(this,k,v);};
              addEventListener('storage',e=>{if(e.key===key||e.key===null)log('storage',e.newValue);},true);
              addEventListener('pagehide',()=>{qaRecoveryReason='pagehide';log('pagehide',get.call(localStorage,key));},true);
            })()""".replace("TAB",json.dumps(tab)).replace("SEED",json.dumps(seed)))
        def recovery_check(p,raw,fixture_name,stage):
            operands=p.evaluate("""raw=>({memoryEqual:recoveryRaw===raw,storedEqual:localStorage.getItem(KEY)===raw,memory:recoveryRaw,stored:localStorage.getItem(KEY),trace:qaRecoveryTrace,locked:storageLocked()})""",raw)
            diag={"fixture":fixture_name,"stage":stage,"expected_sha256":digest(raw),"expected_length":len(raw),"memoryEqual":operands["memoryEqual"],"storedEqual":operands["storedEqual"],"memory_sha256":digest(operands["memory"]),"stored_sha256":digest(operands["stored"]),"locked":operands["locked"],"trace":operands["trace"]}
            r.setdefault("recovery_diagnostics",[]).append(diag);save();print(json.dumps({"recovery_diagnostic":diag}),flush=True)
            assert operands["memoryEqual"],"recoveryRaw operand failed: "+json.dumps(diag)
            assert operands["storedEqual"],"localStorage operand failed: "+json.dumps(diag)
        for name,obj in [("malformed",malformed),("over budget",huge)]:
            raw=json.dumps(obj,ensure_ascii=False,indent=1)
            isolated=private_context()
            next_page=isolated.new_page();next_page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            trace_tab(next_page,"isolated-"+name,raw)
            next_page.goto(origin)
            recovery_check(next_page,raw,name,"startup")
            next_page.evaluate("qaRecoveryReason='explicit save';save()")
            assert next_page.evaluate("raw=>localStorage.getItem(KEY)===raw",raw)
            with next_page.expect_download() as info:next_page.evaluate("recoverBtn.click()")
            path=out/("recovered-"+name.replace(" ","-")+".json");info.value.save_as(path)
            assert path.read_bytes()==raw.encode("utf-8")
            next_page.evaluate("()=>{window.qaOriginalSetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new DOMException('QA quota','QuotaExceededError');return qaOriginalSetItem.call(this,k,v)}}")
            next_page.on("dialog",lambda d:d.accept())
            next_page.evaluate("qaRecoveryReason='failed reset';resetStorageBtn.click()")
            recovery_check(next_page,raw,name,"failed-reset")
            assert next_page.evaluate("!recoverBtn.hidden")
            next_page.evaluate("Storage.prototype.setItem=qaOriginalSetItem;delete window.qaOriginalSetItem")
            passed("failed recovery reset preserves original "+name+" backup")
            isolated.close()
            passed("startup rejects "+name+", raw recovery download byte-identical")
        # Separate real two-tab test: old writer timer queued, new tab seeds malformed
        # raw, suppress delivery of storage event to writer to exercise pre-write guard.
        # #98 must protect raw even before event delivery, not merely harness isolation.
        for name,obj in [("malformed",malformed),("over budget",huge)]:
            raw=json.dumps(obj,ensure_ascii=False,indent=1)
            pair=private_context()
            writer=pair.new_page();writer.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            trace_tab(writer,"writer-"+name);writer.goto(origin)
            writer.evaluate("""()=>{qaRecoveryReason='prior valid save';project.name='QA prior writer';save();
              addEventListener('storage',e=>e.stopImmediatePropagation(),true);
              window.qaDelayedSave=null;const real=setTimeout;
              window.setTimeout=function(fn,ms,...args){if(fn===save&&ms===250){qaDelayedSave=fn;return real(()=>{},60000);}return real(fn,ms,...args);};
              project.name='QA stale pending';qaRecoveryReason='queue autosave';scheduleSave();window.setTimeout=real;
              if(!qaDelayedSave)throw Error('Expected actual scheduleSave callback');}""")
            reader=pair.new_page();reader.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            trace_tab(reader,"reader-"+name,raw);reader.goto(origin)
            recovery_check(reader,raw,name,"two-tab-startup")
            writer.evaluate("""()=>{qaRecoveryReason='fire queued timer';qaRecoveryLog('timer-before',localStorage.getItem(KEY));qaDelayedSave();qaRecoveryReason='explicit save';save();window.dispatchEvent(new PageTransitionEvent('pagehide'));}""")
            recovery_check(reader,raw,name,"after stale timer/save/pagehide")
            diag=writer.evaluate("""()=>({trace:qaRecoveryTrace,conflict:storageConflict,locked:storageLocked(),oldWrites:qaRecoveryTrace.filter(x=>x.event==='setItem'&&x.reason!=='prior valid save').length})""")
            r["recovery_diagnostics"].append({"fixture":name,"stage":"stale-writer","writer":diag});save();print(json.dumps({"stale_writer":diag}),flush=True)
            assert diag["conflict"] and diag["locked"] and diag["oldWrites"]==0,diag
            with reader.expect_download() as info:reader.evaluate("recoverBtn.click()")
            path=out/("two-tab-"+name.replace(" ","-")+".json");info.value.save_as(path)
            assert path.read_bytes()==raw.encode("utf-8")
            pair.close()
            passed("R52-QA04 two-tab "+name+" queued stale timer/save/pagehide blocked, exact recovery")
        # Isolated browser contexts: fault injection on actual Storage methods.
        # No network policy changes. Prior raw bytes are real localStorage values.
        origin=page.url
        def fresh_context():
            c=private_context()
            p=c.new_page();p.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            p.on("dialog",lambda d:d.accept())
            p.goto(origin)
            return c,p
        def import_valid(p):
            p.locator("#importFile").set_input_files({"name":"qa-a1.json","mimeType":"application/json","buffer":json.dumps(fixture).encode()})
            p.wait_for_function("document.getElementById('importFile').value===''",timeout=15000)
        for present in [True,False]:
            c,p=fresh_context()
            if present:p.evaluate("save()")
            else:p.evaluate("localStorage.removeItem(KEY)")
            old_raw=p.evaluate("localStorage.getItem(KEY)");old_active=p.evaluate("JSON.stringify(project)")
            old_normalized=p.evaluate("raw=>JSON.stringify(parseProjectRaw(raw))",old_raw) if present else None
            assert (old_raw is not None)==present
            p.evaluate("""()=>{window.qaWrites=0;window.qaRemoves=0;const set=Storage.prototype.setItem,remove=Storage.prototype.removeItem,replace0=replace;
                Storage.prototype.setItem=function(k,v){if(k===KEY&&++qaWrites>1)throw new DOMException('QA rollback denied','QuotaExceededError');return set.call(this,k,v)};
                Storage.prototype.removeItem=function(k){if(k===KEY){qaRemoves++;throw new DOMException('QA remove denied','SecurityError')}return remove.call(this,k)};
                replace=function(v){replace0(v);throw Error('QA UI failure')};
            }""")
            import_valid(p)
            assert p.evaluate("JSON.stringify(project)")==old_active
            assert p.evaluate("localStorage.getItem(KEY)")==old_raw
            assert p.evaluate("ramOnly && qaWrites===0 && qaRemoves===0 && document.getElementById('saveState').textContent.includes(RAM_NOTICE)")
            p.evaluate("save();scheduleSave();window.dispatchEvent(new Event('pagehide'))")
            p.wait_for_timeout(350)
            assert p.evaluate("qaWrites===0&&qaRemoves===0")
            passed("dual failure prior KEY "+("present" if present else "absent")+": zero destructive/rollback writes")
            p.reload()
            assert p.evaluate("localStorage.getItem(KEY)")==old_raw
            if present:assert p.evaluate("JSON.stringify(project)")==old_normalized
            passed("durable reload after dual failure prior KEY "+("present" if present else "absent"))
            c.close()
        c,p=fresh_context()
        p.evaluate("project.name='QA persistent prior';save();localStorage.setItem('framecraft-auto-batch-download','true')")
        old_raw=p.evaluate("localStorage.getItem(KEY)")
        # A new document sees a startup read failure, even though a prior value exists.
        locked=c.new_page();locked.on("pageerror",lambda e:r["page_errors"].append(str(e)));locked.on("dialog",lambda d:d.accept())
        locked.add_init_script("""(()=>{const get=Storage.prototype.getItem,set=Storage.prototype.setItem,remove=Storage.prototype.removeItem;
          window.qaStorage={get,set,remove,writes:0,removes:0,denyRead:true,prefOps:[]};
          const pref='framecraft-auto-batch-download';
          Storage.prototype.getItem=function(k){if(k===pref)qaStorage.prefOps.push('get');if(k==='framecraft-v45-creative'&&qaStorage.denyRead)throw new DOMException('QA read denied','SecurityError');return get.call(this,k)};
          Storage.prototype.setItem=function(k,v){if(k===pref)qaStorage.prefOps.push('set');qaStorage.writes++;return set.call(this,k,v)};
          Storage.prototype.removeItem=function(k){if(k===pref)qaStorage.prefOps.push('remove');qaStorage.removes++;return remove.call(this,k)};
        })()""")
        locked.goto(origin)
        assert locked.evaluate("storageReadFailed&&ramOnly&&qaStorage.writes===0")
        # A transient read recovery must not silently reopen the write gate.
        locked.evaluate("qaStorage.denyRead=false;project.name='QA temporary edit';save();scheduleSave();window.dispatchEvent(new Event('pagehide'));if(document.getElementById('autoBatchDownload'))throw Error('Removed auto-export control returned')")
        locked.wait_for_timeout(350)
        with locked.expect_download() as info:locked.evaluate("document.getElementById('exportBtn').click()")
        path=out/"startup-ram-export.json";info.value.save_as(path)
        assert json.loads(path.read_text())["name"]=="QA temporary edit"
        assert locked.evaluate("qaStorage.writes===0&&qaStorage.removes===0&&storageReadFailed&&qaStorage.prefOps.length===0&&qaStorage.get.call(localStorage,'framecraft-auto-batch-download')==='true'")
        assert p.evaluate("localStorage.getItem(KEY)")==old_raw
        passed("startup read failure blocks direct delayed pagehide export and preference writes, RAM export works")
        import_valid(locked)
        assert locked.evaluate("project.name==='FC019 valid'&&ramOnly&&storageReadFailed&&frame===null&&!playing&&qaStorage.writes===0")
        assert p.evaluate("localStorage.getItem(KEY)")==old_raw
        passed("startup read failure consented valid import stays RAM-only and inert")
        locked.evaluate("qaStorage.denyRead=true;resetStorageBtn.click()")
        assert locked.evaluate("storageReadFailed&&ramOnly&&qaStorage.writes===0")
        assert p.evaluate("localStorage.getItem(KEY)")==old_raw
        passed("explicit reset with read still unavailable does not write")
        locked.evaluate("qaStorage.denyRead=false")
        # use actual existing reset confirmation, accepted by page dialog handler
        locked.evaluate("resetStorageBtn.click()")
        assert locked.evaluate("!storageLocked()&&qaStorage.writes===1&&document.getElementById('saveState').textContent==='Tersimpan lokal'")
        assert json.loads(p.evaluate("localStorage.getItem(KEY)"))["name"]=="FC019 valid"
        assert locked.evaluate("qaStorage.prefOps.length===0&&qaStorage.get.call(localStorage,'framecraft-auto-batch-download')==='true'&&!document.getElementById('autoBatchDownload')")
        passed("explicit verified reset re-enables persistent save; obsolete preference never read/written/removed")
        c.close()
        c,p=fresh_context()
        # Corrupt-but-persistent prior bytes must remain untouched when a valid
        # project is opened for temporary review under the recovery lock.
        raw=json.dumps(malformed,ensure_ascii=False,indent=1)
        p.evaluate("raw=>localStorage.setItem(KEY,raw)",raw)
        lock=c.new_page();lock.on("pageerror",lambda e:r["page_errors"].append(str(e)));lock.on("dialog",lambda d:d.accept())
        lock.goto(origin)
        import_valid(lock)
        assert lock.evaluate("raw=>recoveryRaw===raw&&ramOnly&&project.name==='FC019 valid'&&frame===null&&document.getElementById('saveState').textContent.includes(RAM_NOTICE)",raw)
        lock.evaluate("save();scheduleSave();window.dispatchEvent(new Event('pagehide'))")
        assert p.evaluate("localStorage.getItem(KEY)")==raw
        passed("recovery lock valid import is explicitly unsaved, prior persistent bytes untouched")
        lock.reload()
        assert lock.evaluate("raw=>recoveryRaw===raw&&localStorage.getItem(KEY)===raw",raw)
        passed("recovery lock survives actual reload byte-identically")
        # Successful reset is explicit; cancelled reset keeps protected data.
        lock.evaluate("()=>{const c=window.confirm;window.confirm=()=>false;try{resetStorageBtn.click()}finally{window.confirm=c}}")
        assert lock.evaluate("raw=>recoveryRaw===raw&&localStorage.getItem(KEY)===raw",raw)
        passed("cancelled existing recovery reset preserves persistent bytes")
        import_valid(lock)
        lock.evaluate("resetStorageBtn.click()")
        assert lock.evaluate("!storageLocked()&&JSON.parse(localStorage.getItem(KEY)).name==='FC019 valid'")
        passed("accepted recovery reset stores active project and releases lock")
        c.close()
        assert not r["page_errors"],r["page_errors"]
        r["status"]="PASS";b.close()
except Exception:r["error"]=traceback.format_exc()
finally:save();print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"]!="PASS":raise SystemExit(1)
