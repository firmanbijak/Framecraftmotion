"""FR-import browser regression. Public UI + the five approved read-only/setup helpers only."""
import argparse,base64,functools,hashlib,http.server,json,pathlib,ssl,subprocess,threading,traceback
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("--mode",choices=["baseline","candidate"],required=True)
p.add_argument("--root",default=".")
p.add_argument("--out",required=True)
a=p.parse_args()
root=pathlib.Path(a.root).resolve()
out=pathlib.Path(a.out).resolve()
out.mkdir(parents=True,exist_ok=True)
r={"mode":a.mode,"tested_sha":subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def save():
    (out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
def record(name,status="PASS",**data):
    r["rows"].append({"name":name,"status":status,**data})
    save()
def legacy_fixture(name,kind="expanded",count=2,duration=2,story=False,storyboard=False,batch_size=3):
    template={"id":"qa-scene-1","name":"Scene 1","duration":duration,"role":"","startState":"","endState":"","camera":"","tempo":"Normal / balanced","transition":"Hard cut","description":"","narration":"","motion":"","prompt":"","code":""}
    obj={"version":4,"storyMode":"story" if story else "off","storyText":"Synthetic narrative" if story else "","storyBible":{},"storyboardImported":storyboard or kind=="storyboard","batchSize":batch_size,"name":name,"contentType":"Short film / storytelling","palette":"Auto / sesuai gaya","customPalette":"","ratio":"9:16","style":"Cinematic","global":"","scenes":[]}
    if kind in ("expanded","compact"):
        obj["scenes"]=[{**template,"id":"qa-scene-"+str(i),"name":"Scene "+str(i),"duration":duration,"code":""} for i in range(1,count+1)]
        if kind=="expanded":
            for i,scene in enumerate(obj["scenes"],1):
                scene["code"]='<!doctype html><html><head></head><body><canvas></canvas><script>parent.postMessage({fcImportQA:"executed",scene:'+str(i)+'},"*");window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};window.renderAt(0);</script></body></html>'
        else:
            shared='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><script>window.renderScene=(n,t,size)=>{if(!window.qaSent){window.qaSent=true;parent.postMessage({fcImportQA:"executed",scene:n},"*")}const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</script></body></html>'
            obj["sharedStorageVersion"]=1
            obj["sharedSources"]=[shared]
            for i,scene in enumerate(obj["scenes"],1):
                scene["sharedCode"]={"index":0,"scene":i}
    else:
        obj["scenes"]=[{**template,"id":"qa-scene-1","duration":duration,"code":""}]
    return obj

def make_fixture(target,name,kind="expanded",count=2,duration=2,story=False,storyboard=False,batch_size=3,legacy=False,creative_mode="off"):
    if a.mode=="baseline":
        return legacy_fixture(name,kind,count,duration,story,storyboard,batch_size)
    return target.evaluate("""({name,kind,count,duration,story,storyboard,batchSize,legacy,creativeMode})=>{
      const p=freshProject(),template=p.scenes[0];
      p.name=name;p.storyMode=story?'story':'off';p.storyText=story?'Synthetic narrative':'';p.storyboardImported=!!storyboard||kind==='storyboard';p.ratio='9:16';p.batchSize=batchSize;
      p.scenes=Array.from({length:(kind==='expanded'||kind==='compact')?count:1},(_,i)=>({...template,id:'qa-scene-'+(i+1),name:'Scene '+(i+1),duration,description:'Synthetic visual '+(i+1),narration:'',code:''}));
      if(kind==='expanded')p.scenes.forEach((s,i)=>{const n=i+1;s.code='<!doctype html><html><head></head><body><canvas></canvas><scr'+'ipt>parent.postMessage({fcImportQA:"executed",scene:'+n+'},"*");window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};window.renderAt(0);</scr'+'ipt></body></html>';});
      if(kind==='compact'){
        const shared='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=(n,t,size)=>{if(!window.qaSent){window.qaSent=true;parent.postMessage({fcImportQA:"executed",scene:n},"*")}const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</scr'+'ipt></body></html>';
        p.sharedStorageVersion=1;p.sharedSources=[shared];p.scenes=p.scenes.map((s,i)=>({...s,sharedCode:{index:0,scene:i+1}}));
      }
      if(kind==='empty'||kind==='storyboard')p.scenes[0].code='';
      p.creative.mode=creativeMode;
      if(legacy)delete p.creative.styleProfile;
      return p;
    }""",{"name":name,"kind":kind,"count":count,"duration":duration,"story":story,"storyboard":storyboard,"batchSize":batch_size,"legacy":legacy,"creativeMode":creative_mode})

def configured_fixture(target,name,creative_mode="manual",story=True,storyboard=False,batch_size=3,count=5,legacy=True):
    return target.evaluate("""({name,creativeMode,story,storyboard,batchSize,count,legacy})=>{
      const p=freshProject(),pick=(id,want)=>{const xs=options(id);return xs.includes(want)?want:(xs.find(v=>!/^auto|otomatis/i.test(v))||xs[0]);};
      p.name=name;p.contentType=pick('contentType','Motivasi');p.style=pick('style','Cinematic');p.palette=pick('palette','Pastel soft');p.ratio='9:16';p.batchSize=batchSize;
      p.creative={...p.creative,brief:'Synthetic narrative',mode:creativeMode,language:pick('language','Indonesia'),targetDuration:'60',sceneMode:'Manual',fixedCount:5,ideaCount:3,template:pick('template','Storytelling'),character:pick('character','Tanpa karakter'),creativeTempo:pick('creativeTempo','Normal / balanced'),creativeTransition:pick('creativeTransition','Hard cut'),cta:pick('cta','Tanpa CTA'),visualQuality:pick('visualQuality','Simple & Clean'),animationEnergy:pick('animationEnergy','Balanced'),qualityEnabled:true};
      if(legacy)delete p.creative.styleProfile;
      p.storyMode=story?'story':'off';p.storyText=story?'Synthetic narrative':'';p.storyboardImported=!!storyboard;
      const template=p.scenes[0];p.scenes=Array.from({length:count},(_,i)=>({...template,id:'qa-bound-'+(i+1),name:'QA '+(i+1),duration:12,description:'Synthetic visual '+(i+1),narration:'',code:''}));
      return p;
    }""",{"name":name,"creativeMode":creative_mode,"story":story,"storyboard":storyboard,"batchSize":batch_size,"count":count,"legacy":legacy})

def creative_settings(obj):
    c=obj["creative"]
    return {"contentType":obj["contentType"],"language":c["language"],"style":obj["style"],"template":c["template"],"character":c["character"],"brandColors":obj["palette"],"tempo":c["creativeTempo"],"transition":c["creativeTransition"],"cta":c["cta"],"visualQuality":c["visualQuality"],"animationEnergy":c["animationEnergy"]}
def ideas_payload(obj):
    settings=creative_settings(obj)
    return json.dumps({"schemaVersion":"ideas-1.0","ideas":[{"id":"qa-idea-"+str(i),"title":"Idea "+str(i),"hook":"Question","synopsis":"Synopsis "+str(i),"narrative":"Synthetic narrative "+str(i),"visualDirection":"Visual direction","ending":"End","cta":"","creativeSettings":settings,"attention":{"hookType":"question","curiosity":"question","payoff":"answer","shareReason":"insight"},"verificationNotes":[]} for i in range(1,4)]},ensure_ascii=False)
def storyboard_payload(obj):
    c=obj["creative"]
    return json.dumps({"title":obj["name"],"creativeSettings":creative_settings(obj),"storyBible":{},"attentionPlan":{"hook":"Question","payoff":"Answer","shareReason":"Insight","cta":""},"scenes":[{"id":i,"title":"QA "+str(i),"duration":12,"role":"Beat","narration":"Narrative","visual":"Visual "+str(i),"motion":"Motion","camera":"Frame","tempo":c["creativeTempo"],"transition":c["creativeTransition"],"startState":"Start","endState":"End","attentionRole":"Beat","focalPoint":"Focus","beatPurpose":"Beat","visualChange":"Change"} for i in range(1,6)]},ensure_ascii=False)
def batch_html(nums,gate=False):
    listing=",".join(str(x) for x in nums)
    gate_script=''
    if gate:
        gate_script='const native=window.createImageBitmap.bind(window);window.createImageBitmap=async(...args)=>{const bitmap=await native(...args);await new Promise(resolve=>{const onMessage=e=>{if(e.data?.fcImportQA==="release"){removeEventListener("message",onMessage);resolve();}};addEventListener("message",onMessage);parent.postMessage({fcImportQA:"gate"},"*");});return bitmap;};'
    return '<!doctype html><html><head><meta name="framecraft-batch" content="'+listing+'"></head><body><canvas></canvas><script>'+gate_script+'window.renderScene=(n,t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</script></body></html>'

def project_snapshot(target):
    return target.evaluate("()=>window.project?JSON.parse(JSON.stringify(window.project)):null")
def storage_snapshot(target):
    return target.evaluate("""()=>window.qaPref?.snapshot?window.qaPref.snapshot():JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))""")
def ui_state(target):
    return target.evaluate("""()=>({step:Array.from(document.querySelectorAll('#stepNav button')).findIndex(b=>b.classList.contains('active')),iframeCount:document.querySelectorAll('#stage iframe').length,markers:(window.qaImportMarkers||[]).slice(),playing:['scenePlayBtn','playBtn','playBatchBtn'].some(id=>/Pause/.test(document.getElementById(id)?.textContent||'')),exporting:!!document.getElementById('videoProgress')&&!document.getElementById('videoProgress').hidden,project:window.project?JSON.parse(JSON.stringify(window.project)):null})""")
def import_project(target,obj,confirm=True,valid=True,dialogs=None,accept=None):
    if accept is not None:accept[0]=confirm
    before=len(dialogs) if dialogs is not None else 0
    target.locator("#importFile").set_input_files({"name":"synthetic-qa.json","mimeType":"application/json","buffer":json.dumps(obj,ensure_ascii=False).encode()})
    target.wait_for_function("document.getElementById('importFile').value===''")
    if valid and confirm and a.mode=="candidate":
        target.wait_for_function("(n)=>window.project&&window.project.name===n",arg=obj["name"],timeout=10000)
    target.wait_for_timeout(250)
    if dialogs is not None:
        if valid:assert len(dialogs)==before+1,(len(dialogs),before)
        else:assert len(dialogs)==before,(len(dialogs),before)
    return ui_state(target)
def install_marker(target):
    target.add_init_script("""window.qaImportMarkers=[];addEventListener('message',e=>{if(e.data?.fcImportQA==='executed'&&typeof e.data.scene==='number')window.qaImportMarkers.push(e.data.scene)});""")
def install_accept(target,dialogs,accept):
    def on_dialog(d):
        dialogs.append(d.message)
        if accept[0]:d.accept()
        else:d.dismiss()
    target.on("dialog",on_dialog)
def read_clipboard(target,raw):
    target.evaluate("""raw=>Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw})""",raw)
def dispatch_native_paste(target,raw):
    target.evaluate("""raw=>{const d=new DataTransfer();d.setData('text/plain',raw);document.getElementById('clipboardDialog').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));}""",raw)
def brief_aba(target,temporary,original="Synthetic narrative"):
    target.locator("#creativeBrief").evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}",temporary)
    target.locator("#creativeBrief").evaluate("(e,v)=>{e.value=v;e.dispatchEvent(new Event('input',{bubbles:true}));}",original)
def guard_debug(target):
    return target.evaluate("""()=>({toast:document.getElementById('toast')?.textContent||'',batchStatus:document.getElementById('batchStatus')?.textContent||'',storyboardStatus:document.getElementById('storyboardStatus')?.textContent||'',dialogOpen:!!document.getElementById('clipboardDialog')?.open,step:Array.from(document.querySelectorAll('#stepNav button')).findIndex(b=>b.classList.contains('active')),brief:document.getElementById('creativeBrief')?.value||'',project:window.project?JSON.parse(JSON.stringify(window.project)):null,storage:JSON.stringify(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))})""")
def wait_ideas(target):
    target.wait_for_function("document.querySelectorAll('#ideaCards .idea-card').length===3",timeout=15000)
def wait_storyboard(target):
    target.wait_for_function("document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:')",timeout=30000)
def wait_batch(target):
    target.wait_for_function("document.getElementById('batchStatus').textContent.includes('scene berhasil diimpor')",timeout=30000)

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
        dialogs=[];accept=[True];downloads=[];pref_ops=[]
        install_marker(page);install_accept(page,dialogs,accept)
        page.on("download",lambda d:downloads.append(d.suggested_filename))
        if a.mode=="candidate":
            page.on("console",lambda msg:pref_ops.append(msg.text) if msg.text.startswith("QA legacy preference access:") else None)
            page.add_init_script("""(()=>{if(window!==window.top)return;const k='framecraft-auto-batch-download',g=Storage.prototype.getItem,s=Storage.prototype.setItem,d=Storage.prototype.removeItem;if(g.call(localStorage,k)===null)s.call(localStorage,k,'true');window.qaPref={ops:[],get:()=>g.call(localStorage,k),seed:v=>s.call(localStorage,k,v),snapshot:()=>JSON.stringify(Object.keys(localStorage).sort().map(key=>[key,g.call(localStorage,key)]))};const track=op=>{qaPref.ops.push(op);console.warn('QA legacy preference access:'+op);};Storage.prototype.getItem=function(key){if(key===k)track('get');return g.call(this,key)};Storage.prototype.setItem=function(key,v){if(key===k)track('set');return s.call(this,key,v)};Storage.prototype.removeItem=function(key){if(key===k)track('remove');return d.call(this,key)};})();""")
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        caps=page.evaluate("()=>fcAuditCapabilities()") if a.mode=="candidate" else {"secureContext":page.evaluate("()=>isSecureContext")}
        assert caps["secureContext"]
        if a.mode=="candidate":
            assert page.evaluate("()=>qaPref.ops.length===0&&qaPref.get()==='true'&&!document.getElementById('autoBatchDownload')")
        for kind in ("expanded","compact"):
            obj=make_fixture(page,"FR-import "+kind,kind,count=2,duration=2)
            st=import_project(page,obj,dialogs=dialogs,accept=accept)
            if a.mode=="baseline":
                page.wait_for_function("window.qaImportMarkers.length>0",timeout=5000)
                st=ui_state(page)
                assert st["step"]==5 and st["iframeCount"]==1 and st["markers"]==[1],st
                assert not st["playing"] and not st["exporting"] and not downloads
                record(kind+" import auto-execution reproduction","REPRODUCED_FAIL",observed={k:v for k,v in st.items() if k!="project"})
            else:
                assert st["step"]==5 and st["iframeCount"]==0 and not st["markers"],st
                assert not st["playing"] and not st["exporting"] and not downloads
                expected=[s["code"] for s in obj["scenes"]]
                actual_scenes=st["project"]["scenes"]
                assert len(actual_scenes)==len(expected)
                assert [s["name"] for s in actual_scenes]==[s["name"] for s in obj["scenes"]]
                if kind=="expanded":
                    assert all(isinstance(s.get("code"),str) and "renderAt" in s["code"] and "fcImportQA" in s["code"] for s in actual_scenes)
                else:
                    assert all(("renderAt" in s.get("code","") or "renderScene" in s.get("code","") or s.get("sharedCode")=={"index":0,"scene":i+1}) for i,s in enumerate(actual_scenes))
                    if st["project"].get("sharedSources"):
                        assert "renderScene" in st["project"]["sharedSources"][0]
                page.evaluate("()=>goStep(0,false)");page.wait_for_timeout(100)
                page.evaluate("()=>goStep(5,false)");page.wait_for_timeout(350)
                st=ui_state(page)
                assert st["step"]==5 and st["iframeCount"]==0 and not st["markers"] and not st["playing"],st
                record(kind+" import and passive Video re-entry remain inert")
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&document.querySelectorAll('#stage iframe').length===1",timeout=10000)
                assert ui_state(page)["playing"]
                page.locator("#stopBtn").click()
                page.wait_for_function("document.querySelectorAll('#stage iframe').length===0")
                assert not ui_state(page)["playing"]
                record(kind+" deliberate Play scene renders; Stop releases the frame")
                if kind=="expanded":
                    page.locator("#timeline .clip").nth(1).click()
                    page.locator("#scenePlayBtn").click()
                    page.wait_for_function("window.qaImportMarkers.includes(2)&&document.querySelectorAll('#stage iframe').length===1",timeout=10000)
                    page.locator("#stopBtn").click()
                    page.wait_for_function("document.querySelectorAll('#stage iframe').length===0")
                    page.locator("#seek").evaluate("(e)=>{e.value='2.5';e.dispatchEvent(new Event('input',{bubbles:true}))}")
                    page.locator("#playBtn").click()
                    page.wait_for_function("window.qaImportMarkers.includes(2)&&document.querySelectorAll('#stage iframe').length===1",timeout=10000)
                    assert float(page.locator("#timeText").inner_text().split("/")[0].strip())>=2.5
                    page.locator("#stopBtn").click()
                    record("explicit timeline selection and seek render the addressed scene")
                before=project_snapshot(page);saved=storage_snapshot(page)
                page.reload(wait_until="load");page.wait_for_timeout(350)
                st=ui_state(page)
                assert st["step"]==0 and st["iframeCount"]==0 and not st["markers"] and not st["playing"],st
                assert project_snapshot(page)==before and storage_snapshot(page)==saved
                page.evaluate("()=>goStep(5,false)");page.wait_for_timeout(350)
                assert ui_state(page)["iframeCount"]==0 and not ui_state(page)["markers"]
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&document.querySelectorAll('#stage iframe').length===1",timeout=10000)
                page.locator("#stopBtn").click()
                record(kind+" reload restores data but never grants automatic preview")
            page.evaluate("()=>window.qaImportMarkers=[]")
        if a.mode=="candidate":
            before=project_snapshot(page);stored=storage_snapshot(page)
            cancelled=make_fixture(page,"Cancelled","empty",count=1)
            import_project(page,cancelled,False,True,dialogs,accept)
            assert project_snapshot(page)==before and storage_snapshot(page)==stored
            assert not ui_state(page)["markers"] and not ui_state(page)["iframeCount"]
            record("cancelled import preserves project and all browser storage")
            invalid=make_fixture(page,"Invalid","empty",count=1);invalid["scenes"]=[None]
            import_project(page,invalid,True,False,dialogs,accept)
            assert project_snapshot(page)==before and storage_snapshot(page)==stored
            assert page.locator("#toast").inner_text().startswith("Impor gagal:")
            assert not ui_state(page)["markers"] and not ui_state(page)["iframeCount"]
            record("invalid import preserves project and all browser storage")
            storyboard_only=make_fixture(page,"Storyboard only","storyboard",count=1,storyboard=True)
            st=import_project(page,storyboard_only,dialogs=dialogs,accept=accept)
            assert st["step"] in (2,3) and not st["iframeCount"] and not st["markers"]
            record("storyboard-only import routes to Storyboard without execution")
            empty=make_fixture(page,"Empty project","empty",count=1)
            st=import_project(page,empty,dialogs=dialogs,accept=accept)
            assert st["step"]==0 and not st["iframeCount"] and not st["markers"]
            record("empty project import routes to Project")

            for legacy in ("true","false"):
                page.evaluate("v=>qaPref.seed(v)",legacy);page.reload(wait_until="load")
                assert page.evaluate("v=>qaPref.get()===v&&qaPref.ops.length===0&&!document.getElementById('autoBatchDownload')",legacy)
                obj=make_fixture(page,"Explicit batch "+legacy,"empty",count=1,duration=3,storyboard=True,batch_size=1,legacy=True)
                import_project(page,obj,dialogs=dialogs,accept=accept)
                page.evaluate("()=>goStep(4,false)")
                page.locator("#copyBatch").click()
                raw=batch_html([1]);read_clipboard(page,raw);before_downloads=len(downloads)
                page.locator("#pasteBatch").click();wait_batch(page)
                page.wait_for_function("document.getElementById('timeText').textContent.includes('3.00 / 3.00')&&document.getElementById('playBatchBtn').textContent==='Putar batch'",timeout=20000)
                assert len(downloads)==before_downloads
                assert page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v",legacy)
                record("R1 imported batch previews first; no automatic export or legacy preference access",legacy=legacy)
                page.locator("#stopBtn").click()
                page.locator("#videoScope").select_option("batch")
                page.locator("#videoFormat").select_option("webm")
                page.locator("#videoEngine").select_option("webcodecs")
                page.locator("#videoResolution").select_option("854")
                page.locator("#videoFPS").select_option("24")
                with page.expect_download(timeout=120000) as info:
                    page.locator("#downloadVideoBtn").click()
                d=info.value;path=out/("manual-"+legacy+".webm");d.save_as(path)
                raw_bytes=path.read_bytes()
                assert len(raw_bytes)>0 and raw_bytes[:4]==bytes.fromhex("1a45dfa3")
                encoded=base64.b64encode(raw_bytes).decode("ascii")
                meta=page.evaluate("""async b64=>{const bin=atob(b64),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:'video/webm'})),v=document.createElement('video');v.muted=true;v.preload='auto';try{await new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('manual decode failed'));v.src=url;});const result={width:v.videoWidth,height:v.videoHeight,duration:v.duration};await new Promise((ok,no)=>{v.onseeked=ok;v.onerror=()=>no(Error('manual seek failed'));v.currentTime=2.5;});return {...result,seek:v.currentTime};}finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(url);}}""",encoded)
                assert meta["width"]==480 and meta["height"]==854 and abs(meta["duration"]-3)<=.05 and abs(meta["seek"]-2.5)<.05,meta
                assert len(downloads)==before_downloads+1 and page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v",legacy)
                record("R1 actual manual WebM download, decode and seek",legacy=legacy,bytes=len(raw_bytes),metadata=meta)
                page.reload(wait_until="load")
                assert page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v&&!document.getElementById('autoBatchDownload')",legacy)

            q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)));install_marker(q)
            q.goto(page.url,wait_until="load");install_accept(q,dialogs,accept)
            style_project=make_fixture(q,"Style Preview QA","empty",count=1)
            import_project(q,style_project,dialogs=dialogs,accept=accept)
            classic=q.locator("#sfCards button[aria-label='Pilih LivingToon Classic']")
            assert classic.count()==1
            classic.click()
            video=q.locator("#sfPreviewStage video")
            q.wait_for_function("v=>{const e=document.querySelector('#sfPreviewStage video');return !!e&&e.readyState>=2&&e.videoWidth>0}",timeout=20000)
            initial=video.evaluate("e=>({muted:e.muted,loop:e.loop,controls:e.controls,inline:e.playsInline,width:e.videoWidth,src:e.getAttribute('src')})")
            assert not initial["muted"] and initial["loop"] and initial["controls"] and initial["inline"] and initial["width"]>0 and initial["src"]
            q.locator("#sfApply").click()
            if video.evaluate("e=>e.paused"):q.locator("#sfPause").click()
            q.wait_for_function("!document.querySelector('#sfPreviewStage video').paused")
            q.locator("#sfPause").click()
            q.wait_for_function("document.querySelector('#sfPreviewStage video').paused")
            source_before=video.get_attribute("src")
            all_tab=q.locator("#sfTabs button").filter(has_text="Semua").first
            if all_tab.count():all_tab.click()
            q.wait_for_timeout(250)
            assert video.evaluate("e=>e.paused") and video.get_attribute("src")==source_before
            record("R3 classic preview decodes; manual pause survives gallery refresh")
            q.emulate_media(reduced_motion="reduce")
            cinematic=q.locator("#sfCards button[aria-label='Pilih LivingToon Cinematic']")
            assert cinematic.count()==1
            cinematic.click()
            q.wait_for_function("v=>{const e=document.querySelector('#sfPreviewStage video');return !!e&&e.readyState>=1&&e.videoWidth>0}",timeout=20000)
            assert video.evaluate("(e,src)=>e.paused&&e.getAttribute('src')!==src",source_before)
            if video.evaluate("e=>e.paused"):q.locator("#sfPause").click()
            q.wait_for_function("!document.querySelector('#sfPreviewStage video').paused&&document.querySelector('#sfPreviewStage video').readyState>=2")
            released="()=>{const e=document.querySelector('#sfPreviewStage video');return !!e&&e.paused&&!e.hasAttribute('src')&&e.readyState===0&&e.networkState===0&&e.parentElement.hidden}"
            q.locator("#stepNav button").nth(2).focus();q.locator("#stepNav button").nth(2).press("Enter");q.wait_for_function(released)
            record("R3 leaving the setup step releases the media resource")
            q.evaluate("()=>goStep(0,false)")
            classic.click()
            if video.evaluate("e=>e.paused"):q.locator("#sfPause").click()
            q.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));}""")
            q.wait_for_function(released)
            q.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}""")
            record("R3 hidden-page transition releases preview")
            classic.click()
            if video.evaluate("e=>e.paused"):q.locator("#sfPause").click()
            q.evaluate("()=>window.dispatchEvent(new PageTransitionEvent('pagehide'))")
            q.wait_for_function(released)
            q.evaluate("()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
            record("R3 pagehide releases preview")
            seen_requests=[];q.on("request",lambda req:seen_requests.append(req.url))
            q.emulate_media(reduced_motion="reduce")
            for width in (360,390):
                q.set_viewport_size({"width":width,"height":800})
                q.locator("#sfCards button[aria-label='Pilih LivingToon Classic']").focus()
                assert q.evaluate("()=>document.documentElement.scrollWidth<=innerWidth+1")
                for i in range(12):
                    (q.locator("#sfCards button[aria-label='Pilih LivingToon Cinematic']") if i%2 else q.locator("#sfCards button[aria-label='Pilih LivingToon Classic']")).click()
                q.wait_for_function("v=>{const e=document.querySelector('#sfPreviewStage video');return !!e&&e.readyState>=1&&e.videoWidth>0}",timeout=20000)
                assert video.evaluate("e=>e.paused&&e.parentElement.querySelectorAll('video').length===1")
                record("R3 rapid source switching and mobile keyboard focus",viewport=width)
            for card in (classic,cinematic):
                card.click()
                q.wait_for_function("v=>{const e=document.querySelector('#sfPreviewStage video');return !!e&&e.readyState>=2}",timeout=20000)
                tracks=video.evaluate("""e=>{const s=e.captureStream(),v={audio:s.getAudioTracks().length,video:s.getVideoTracks().length,muted:e.muted};s.getTracks().forEach(t=>t.stop());return v;}""")
                assert tracks["video"]==1 and not tracks["muted"],tracks
                record("R3 actual preview media tracks",style=card.get_attribute("aria-label"),tracks=tracks)
            q.evaluate("()=>{window.qaHistoryPersisted=null;addEventListener('pageshow',e=>window.qaHistoryPersisted=e.persisted);}")
            if video.evaluate("e=>e.paused"):q.locator("#sfPause").click()
            q.wait_for_function("!document.querySelector('#sfPreviewStage video').paused")
            q.goto("about:blank");q.go_back(wait_until="load")
            q.wait_for_function("document.querySelector('#sfPreviewStage video')&&document.querySelector('#sfPreviewStage video').paused")
            assert not video.evaluate("e=>e.muted")
            assert all(url.startswith((f"https://127.0.0.1:{server.server_port}/","data:","blob:","about:")) for url in seen_requests)
            record("R3 real history return remains paused; no external preview request",bfcache=q.evaluate("()=>window.qaHistoryPersisted===true"),requests=len(seen_requests))
            q.close()

            clip_page=c.new_page();clip_page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            clip_page.goto(page.url,wait_until="load");install_accept(clip_page,dialogs,accept);c.grant_permissions(["clipboard-read","clipboard-write"],origin=f"https://127.0.0.1:{server.server_port}")
            clip_obj=configured_fixture(clip_page,"Clipboard QA","ai",False,False,3,5,True)
            import_project(clip_page,clip_obj,dialogs=dialogs,accept=accept);clip_page.evaluate("()=>goStep(1,false)")
            payload=ideas_payload(clip_obj)
            clip_page.evaluate("raw=>navigator.clipboard.writeText(raw)",payload)
            clip_page.locator("#pasteIdeas").click();wait_ideas(clip_page)
            assert not clip_page.locator("#clipboardDialog").evaluate("e=>e.open")
            record("R2 secure Chromium clipboard reads valid content through the visible paste action")

            clip_page.reload(wait_until="load")
            clip_obj=configured_fixture(clip_page,"Clipboard no permission query","ai",False,False,3,5,True)
            import_project(clip_page,clip_obj,dialogs=dialogs,accept=accept);clip_page.evaluate("()=>goStep(1,false)")
            payload=ideas_payload(clip_obj)
            clip_page.evaluate("""raw=>{window.qaReads=0;window.qaQueries=0;Object.defineProperty(navigator.permissions,'query',{configurable:true,value:()=>{qaQueries++;return new Promise(()=>{});}});Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>{qaReads++;return raw;}});}""",payload)
            clip_page.locator("#pasteIdeas").click();wait_ideas(clip_page)
            assert clip_page.evaluate("()=>qaQueries===0&&qaReads===1")
            record("R2 clipboard read does not wait for a permission query")

            clip_page.reload(wait_until="load")
            clip_obj=configured_fixture(clip_page,"Clipboard delayed read","ai",False,False,3,5,True)
            import_project(clip_page,clip_obj,dialogs=dialogs,accept=accept);clip_page.evaluate("()=>goStep(1,false)")
            payload=ideas_payload(clip_obj)
            clip_page.evaluate("""()=>{window.qaReads=0;window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>{qaReads++;return new Promise(resolve=>window.qaReadResolve=resolve);}});}""")
            clip_page.locator("#pasteIdeas").click();clip_page.wait_for_function("typeof window.qaReadResolve==='function'")
            clip_page.locator("#pasteIdeas").click()
            clip_page.wait_for_function("document.getElementById('clipboardDialog').open",timeout=6000)
            assert clip_page.evaluate("()=>qaReads===1&&document.querySelectorAll('#ideaCards .idea-card').length===0")
            clip_page.evaluate("raw=>qaReadResolve(raw)",payload);clip_page.wait_for_timeout(150)
            assert clip_page.locator("#clipboardDialog").evaluate("e=>e.open")
            dispatch_native_paste(clip_page,payload);wait_ideas(clip_page)
            assert not clip_page.locator("#clipboardDialog").evaluate("e=>e.open")
            record("R2 delayed read, duplicate click, late result and native paste commit")

            clip_page.reload(wait_until="load")
            clip_obj=configured_fixture(clip_page,"Clipboard denied read","ai",False,False,3,5,True)
            import_project(clip_page,clip_obj,dialogs=dialogs,accept=accept);clip_page.evaluate("()=>goStep(1,false)")
            payload=ideas_payload(clip_obj)
            clip_page.evaluate("""()=>{window.qaReads=0;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>{qaReads++;return Promise.reject(new DOMException('QA denied','NotAllowedError'));}});}""")
            clip_page.locator("#pasteIdeas").click();clip_page.wait_for_function("document.getElementById('clipboardDialog').open")
            assert clip_page.evaluate("()=>qaReads===1") and "ditolak" in clip_page.locator("#clipStatus").inner_text().lower()
            dispatch_native_paste(clip_page,payload);wait_ideas(clip_page)
            record("R2 denied automatic read falls back to native paste")

            clip_page.reload(wait_until="load")
            clip_obj=configured_fixture(clip_page,"Clipboard close pending read","ai",False,False,3,5,True)
            import_project(clip_page,clip_obj,dialogs=dialogs,accept=accept);clip_page.evaluate("()=>goStep(1,false)")
            clip_page.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
            clip_page.locator("#pasteIdeas").click();clip_page.wait_for_function("typeof window.qaReadResolve==='function'")
            clip_page.locator("#clipClose").click()
            clip_page.evaluate("()=>qaReadResolve('late content')");clip_page.wait_for_timeout(150)
            assert not clip_page.locator("#clipboardDialog").evaluate("e=>e.open")
            assert clip_page.locator("#ideaCards .idea-card").count()==0
            record("R2 closing the dialog invalidates a pending read")

            stale=clip_page
            stale.evaluate("""()=>Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async()=>{}})""")
            p1=configured_fixture(stale,"Stale ideas","ai",False,False,3,5,True)
            try:
                import_project(stale,p1,dialogs=dialogs,accept=accept);stale.locator("#creativeStart").click()
                stale_payload=ideas_payload(p1)
                stale.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
                stale.locator("#pasteIdeas").click();stale.wait_for_function("typeof window.qaReadResolve==='function'")
                brief_aba(stale,"Changed while paste was pending")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                stale.evaluate("raw=>qaReadResolve(raw)",stale_payload);stale.wait_for_function("!document.getElementById('clipboardDialog').open",timeout=6000)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
                assert "tempel ditolak" in stale.locator("#toast").inner_text().lower()
                record("R52-QA03 stale P1 brief ABA rejects without project or storage mutation")
            except Exception as e:
                record("R52-QA03 stale P1 brief ABA rejects without project or storage mutation","FAIL",error=str(e),observed=guard_debug(stale))
            stale.reload(wait_until="load")

            p2=configured_fixture(stale,"Stale storyboard","manual",True,False,3,5,True)
            try:
                import_project(stale,p2,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(2,false)");stale.locator("#copyStoryboard").click()
                story=storyboard_payload(p2)
                stale.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
                stale.locator("#pasteStoryboard").click();stale.wait_for_function("typeof window.qaReadResolve==='function'")
                brief_aba(stale,"Changed storyboard context")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                stale.evaluate("raw=>qaReadResolve(raw)",story);stale.wait_for_function("!document.getElementById('clipboardDialog').open",timeout=6000)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
                assert "tempel ditolak" in stale.locator("#toast").inner_text().lower()
                record("R52-QA03 stale P2 brief ABA rejects without project or storage mutation")
            except Exception as e:
                record("R52-QA03 stale P2 brief ABA rejects without project or storage mutation","FAIL",error=str(e),observed=guard_debug(stale))
            stale.reload(wait_until="load")

            p2identity=configured_fixture(stale,"Stale storyboard identity","manual",True,False,3,5,True)
            try:
                import_project(stale,p2identity,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(2,false)");stale.locator("#copyStoryboard").click()
                identity_story=storyboard_payload(p2identity)
                stale.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
                stale.locator("#pasteStoryboard").click();stale.wait_for_function("typeof window.qaReadResolve==='function'")
                replacement=json.loads(json.dumps(p2identity));replacement["name"]="P2 identity replacement";replacement["creative"]["brief"]="Replacement narrative"
                import_project(stale,replacement,dialogs=dialogs,accept=accept)
                stale.wait_for_function("window.project&&window.project.name==='P2 identity replacement'")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                stale.evaluate("raw=>qaReadResolve(raw)",identity_story);stale.wait_for_timeout(300)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
                assert "tempel ditolak" in stale.locator("#toast").inner_text().lower()
                record("R52-QA03 stale P2 project replacement rejects without mutation")
            except Exception as e:
                record("R52-QA03 stale P2 project replacement rejects without mutation","FAIL",error=str(e),observed=guard_debug(stale))
            stale.reload(wait_until="load")

            p2navigation=configured_fixture(stale,"Stale storyboard navigation","manual",True,False,3,5,True)
            try:
                import_project(stale,p2navigation,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(2,false)");stale.locator("#copyStoryboard").click()
                navigation_story=storyboard_payload(p2navigation)
                stale.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
                stale.locator("#pasteStoryboard").click();stale.wait_for_function("typeof window.qaReadResolve==='function'")
                stale.evaluate("()=>goStep(0,false)");stale.evaluate("()=>goStep(2,false)")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                stale.evaluate("raw=>qaReadResolve(raw)",navigation_story);stale.wait_for_function("!document.getElementById('clipboardDialog').open",timeout=6000)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
                assert "tempel ditolak" in stale.locator("#toast").inner_text().lower()
                record("R52-QA03 stale P2 step navigation rejects without mutation")
            except Exception as e:
                record("R52-QA03 stale P2 step navigation rejects without mutation","FAIL",error=str(e),observed=guard_debug(stale))
            stale.reload(wait_until="load")

            p2fallback=configured_fixture(stale,"Stale storyboard fallback","manual",True,False,3,5,True)
            try:
                import_project(stale,p2fallback,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(2,false)");stale.locator("#copyStoryboard").click()
                story=storyboard_payload(p2fallback);read_clipboard(stale,"")
                stale.locator("#pasteStoryboard").click();stale.wait_for_function("document.getElementById('clipboardDialog').open")
                brief_aba(stale,"Changed fallback context")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                dispatch_native_paste(stale,story);stale.wait_for_timeout(250)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
                assert not stale.locator("#clipboardDialog").evaluate("e=>e.open")
                record("R52-QA03 stale P2 native fallback rejects without mutation or rebind")
            except Exception as e:
                record("R52-QA03 stale P2 native fallback rejects without mutation or rebind","FAIL",error=str(e),observed=guard_debug(stale))
            stale.reload(wait_until="load")

            p3=configured_fixture(stale,"Stale batch selection","manual",True,True,3,5,True)
            import_project(stale,p3,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(4,false)");stale.locator("#copyBatch").click()
            batch=batch_html([1,2,3])
            stale.evaluate("""()=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReadResolve=resolve)});}""")
            stale.locator("#pasteBatch").click();stale.wait_for_function("typeof window.qaReadResolve==='function'")
            stale.locator("#batchPick").select_option("1");stale.locator("#batchPick").select_option("0")
            snap=project_snapshot(stale);storage=storage_snapshot(stale)
            stale.evaluate("raw=>qaReadResolve(raw)",batch);stale.wait_for_function("!document.getElementById('clipboardDialog').open",timeout=6000)
            assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage
            assert "tempel ditolak" in stale.locator("#toast").inner_text().lower()
            record("R52-QA03 stale P3 batch selection rejects without mutation")

            p1valid=configured_fixture(stale,"Valid ideas","ai",False,False,3,5,True)
            import_project(stale,p1valid,dialogs=dialogs,accept=accept);stale.locator("#creativeStart").click()
            read_clipboard(stale,ideas_payload(p1valid));stale.locator("#pasteIdeas").click();wait_ideas(stale)
            record("R52-QA03 valid P1 actual parser and UI commit")

            p2valid=configured_fixture(stale,"Valid storyboard","manual",True,False,3,5,True)
            import_project(stale,p2valid,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(2,false)");stale.locator("#copyStoryboard").click()
            read_clipboard(stale,storyboard_payload(p2valid));stale.locator("#pasteStoryboard").click();wait_storyboard(stale)
            assert project_snapshot(stale)["storyboardImported"] is True and len(project_snapshot(stale)["scenes"])==5
            record("R52-QA03 valid P2 actual parser and UI commit")

            p3valid=configured_fixture(stale,"Valid batch","manual",True,True,3,5,True)
            import_project(stale,p3valid,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(4,false)");stale.locator("#copyBatch").click()
            read_clipboard(stale,batch_html([1,2,3]));stale.locator("#pasteBatch").click();wait_batch(stale)
            snap=project_snapshot(stale)
            assert all("renderScene" in s["code"] for s in snap["scenes"][:3]) and ui_state(stale)["step"]==5
            record("R52-QA03 valid P3 actual parser, browser check and UI commit")

            p3fallback=configured_fixture(stale,"Valid batch fallback","manual",True,True,3,5,True)
            import_project(stale,p3fallback,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(4,false)");stale.locator("#copyBatch").click()
            read_clipboard(stale,"");stale.locator("#pasteBatch").click();stale.wait_for_function("document.getElementById('clipboardDialog').open")
            dispatch_native_paste(stale,batch_html([1,2,3]));wait_batch(stale)
            assert not stale.locator("#clipboardDialog").evaluate("e=>e.open")
            record("R52-QA03 native P3 fallback hands off to the real asynchronous browser check")

            p3aba=configured_fixture(stale,"P3 settings ABA","manual",True,True,3,5,True)
            import_project(stale,p3aba,dialogs=dialogs,accept=accept);stale.evaluate("()=>goStep(4,false)");stale.locator("#copyBatch").click()
            stale.evaluate("""()=>{window.qaGateReached=false;window.qaGateRelease=null;window.qaGateCount=0;addEventListener('message',e=>{if(e.data?.fcImportQA==='gate'){window.qaGateCount++;if(!window.qaGateReached){window.qaGateReached=true;window.qaGateRelease=()=>e.source.postMessage({fcImportQA:'release'},'*');}else e.source.postMessage({fcImportQA:'release'},'*');}});}""")
            read_clipboard(stale,batch_html([1,2,3],gate=True));stale.locator("#pasteBatch").click()
            stale.wait_for_function("window.qaGateReached&&typeof window.qaGateRelease==='function'",timeout=20000)
            try:
                brief_aba(stale,"Temporary browser-check setting")
                stale.wait_for_timeout(1100);snap=project_snapshot(stale);storage=storage_snapshot(stale)
                stale.evaluate("""()=>{window.qaWrites=0;const native=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){window.qaWrites++;return native.call(this,k,v);};}""")
                stale.evaluate("()=>window.qaWrites=0");stale.evaluate("()=>qaGateRelease()")
                stale.wait_for_function("!document.getElementById('batchStatus').textContent.includes('Memeriksa')",timeout=15000)
                debug=guard_debug(stale)
                assert project_snapshot(stale)==snap and storage_snapshot(stale)==storage,debug
                assert stale.evaluate("()=>qaWrites===0"),debug
                assert not any(s["code"] for s in project_snapshot(stale)["scenes"]),debug
                assert "ditolak" in debug["toast"].lower() or "berubah" in debug["toast"].lower() or "berubah" in debug["batchStatus"].lower(),debug
                record("R52-QA03 P3 settings ABA during actual browser check blocks final commit and storage write")
            except Exception as e:
                stale.evaluate("()=>qaGateRelease()") if stale.evaluate("()=>typeof window.qaGateRelease==='function'") else None
                record("R52-QA03 P3 settings ABA during actual browser check blocks final commit and storage write","FAIL",error=str(e),observed=guard_debug(stale))
            stale.close()

        assert not r["page_errors"],r["page_errors"]
        assert not pref_ops,(pref_ops,)
        r["status"]=("PASS" if all(x.get("status")=="PASS" for x in r["rows"]) else "FAIL") if a.mode=="candidate" else "BASELINE_DEFECT_REPRODUCED"
        c.close();b.close()
except Exception:
    r["error"]=traceback.format_exc()
finally:
    save()
    print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"] not in ("PASS","BASELINE_DEFECT_REPRODUCED"):
    raise SystemExit(1)
