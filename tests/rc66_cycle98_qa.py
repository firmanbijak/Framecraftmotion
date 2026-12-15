"""Cycle98 reset protection + scoped storyboard computed-style evidence. Local synthetic QA."""
import base64,functools,hashlib,http.server,json,pathlib,re,subprocess,tempfile,threading,traceback
from playwright.sync_api import sync_playwright
from rc66_ui_harness import click_project_action, fresh_project, go_step, import_project, project_storage_key

BASE="1d6a2b784115e2e7a8c0921623da447289e15507"
STORAGE_KEY="framecraft-v45-creative"
OUT=pathlib.Path("evidence/cycle98");OUT.mkdir(parents=True,exist_ok=True)
git=lambda *args:subprocess.check_output(["git",*args])
r={"tested_sha":git("rev-parse","HEAD").decode().strip(),"base":BASE,"source_sha256":hashlib.sha256(pathlib.Path("index.html").read_bytes()).hexdigest(),"cases":[],"page_errors":[],"status":"FAIL"}
def record(name,**data):
    row={"name":name,"status":"PASS",**data};r["cases"].append(row);print(json.dumps({"case":row},ensure_ascii=False),flush=True)
def rgb(c):
    return [float(v) for v in re.findall(r"[\d.]+",c)[:3]]
def lum(c):
    return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),[v/255 for v in rgb(c)]))
def contrast(a,b):
    x,y=sorted((lum(a),lum(b)));return (y+.05)/(x+.05)
def storyboard_ui(page, full=False):
    page.locator("#narrativeMode").select_option("manual")
    page.locator("#storyText").fill("A short factual story." if full else "Storyboard QA")
    if full:
        page.locator("#targetDuration").select_option("60")
        page.locator("#ratio").select_option("9:16")
        page.locator("#contentType").select_option("Motivasi")
        page.locator("#palette").select_option("Pastel soft")
        page.locator("#creativeAdvanced summary").click()
        page.locator("#projectName").fill("Storyboard QA")
        page.locator("#template").select_option("Storytelling")
        page.locator("#character").select_option("Tanpa karakter")
        page.locator("#creativeTempo").select_option("Normal / balanced")
        page.locator("#creativeTransition").select_option("Hard cut")
        page.locator("#cta").select_option("Tanpa CTA")
        page.locator("#visualQuality").select_option("Simple & Clean")
        page.locator("#animationEnergy").select_option("Balanced")
        page.locator("#sceneMode").select_option("Manual")
        page.locator("#fixedCount").fill("5")
    go_step(page,2)
def style(page,sel):
    return page.locator(sel).evaluate("""e=>{const s=getComputedStyle(e);return {bg:s.backgroundColor,color:s.color,border:s.borderTopColor,shadow:s.boxShadow,transform:s.transform,height:e.getBoundingClientRect().height,disabled:e.disabled}}""")
def set_storage_key(page):
    key=project_storage_key(page) or STORAGE_KEY
    page.evaluate("key=>{window.qaStorageKey=key}",key)
    return key

def init(page,content=True):
    if content:
        fixture=fresh_project(page,"QA active",1,4)
        fixture["creative"]["brief"]="Backup this active project"
        fixture["scenes"][0]["description"]="Original visual"
        import_project(page,fixture)
    set_storage_key(page)
    page.evaluate("""()=>{window.qaWrites=[];window.qaDownloads=[];window.qaConfirms=[];window.qaNativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===qaStorageKey)qaWrites.push(v);return qaNativeSet.call(this,k,v)};window.confirm=msg=>{qaConfirms.push(msg);return true;};}""")
    page._fc_download_events=[]
    def capture_download(download):
        page._fc_download_events.append(download)
        path=OUT/f"browser-download-{id(page)}-{len(page._fc_download_events):03d}.bin"
        download.save_as(path)
        payload=path.read_bytes().decode("utf-8")
        page.evaluate("""entry=>{if(!Array.isArray(window.qaDownloads))window.qaDownloads=[];window.qaDownloads.push(entry);}""",
                      {"n":download.suggested_filename,"c":payload,"t":"application/json"})
    page.on("download",capture_download)

def snap(page):
    return page.evaluate("""()=>({
      active:JSON.stringify(window.project),
      raw:localStorage.getItem(qaStorageKey),
      step:Array.from(document.querySelectorAll('[data-page]')).findIndex(el=>!el.hidden),
      selected:Array.from(document.querySelectorAll('#sceneList .scene')).findIndex(el=>el.classList.contains('active')),
      globalTime:Number(document.getElementById('seek')?.value||0),
      batchIndex:Number(document.getElementById('batchPick')?.value||0)
    })""")
def unchanged(page,before):
    assert snap(page)==before,(snap(page),before)
    assert page.evaluate("qaWrites.length")==0
def open_page(browser,origin,path="after",viewport=(1280,800)):
    c=browser.new_context(viewport={"width":viewport[0],"height":viewport[1]},accept_downloads=True)
    p=c.new_page();p.on("pageerror",lambda e:r["page_errors"].append(str(e)))
    p.goto(origin+"/"+path+"/index.html",wait_until="load")
    set_storage_key(p)
    return c,p

def click_new_project(page):
    # The active Style Studio picker is a real modal overlay; close it through its
    # visible close control before using the visible Project menu action.
    close_picker=page.locator("#sfClose")
    if close_picker.is_visible():
        close_picker.click()
    click_project_action(page,"newBtn")

def wait_download_events(page,expected):
    page.wait_for_function("n=>Array.isArray(window.qaDownloads)&&window.qaDownloads.length>=n",
                           arg=expected,timeout=10000)

def downloads_bytes(page,items,expected,label):
    # Download events are real browser downloads; confirmations may be scripted.
    for _ in range(100):
        if len(items)>=expected:break
        page.wait_for_timeout(50)
    assert len(items)==expected,(label,len(items),expected)
    result=[]
    for i,d in enumerate(items):
        path=OUT/f"{label}-{i}.json"
        d.save_as(path)
        data=path.read_bytes()
        result.append(data)
    return result

def extended_matrix(browser,origin):
    # U01: exact raw preservation including unknown and unused compact fields.
    for kind in ("blank-unknown","known-unknown","scene-unknown","bible-unknown","compact-unused","compact-ref-unknown","duplicate-key"):
        c,p=open_page(browser,origin)
        raw=p.evaluate("""kind=>{const q=normalize(freshProject());
          if(kind==='blank-unknown'||kind==='known-unknown'){q.qaLegacyNote='do not discard';if(kind==='known-unknown')q.name='Known content';}
          if(kind==='scene-unknown')q.scenes[0].qaLegacyNote='scene';
          if(kind==='bible-unknown')q.storyBible.qaLegacyNote='bible';
          if(kind.startsWith('compact')){q.name='Compact source';const source='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body></body></html>';q.scenes[0].code=source.replace('</body>',sharedAdapter(1)+'</body>');const packed=packLocalProject(q);if(kind==='compact-unused')packed.sharedSources.push('unused source bytes');else packed.scenes[0].sharedCode.qaLegacyNote='reference';return JSON.stringify(packed);}
          const raw=JSON.stringify(q);return kind==='duplicate-key'?'{"qaLegacyNote":"one","qaLegacyNote":"two",'+raw.slice(1):raw;
        }""",kind)
        p.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw);p.reload()
        assert p.evaluate("raw=>recoveryRaw===raw&&storageLocked()&&localStorage.getItem(qaStorageKey)===raw",raw)
        assert "Proyek sebelumnya dibuka otomatis" not in p.locator("#toast").inner_text()
        init(p,False);p.evaluate("save();scheduleSave()");click_new_project(p);p.evaluate("window.dispatchEvent(new Event('pagehide'))")
        assert p.evaluate("qaWrites.length===0 && qaConfirms.length===0")
        assert p.evaluate("localStorage.getItem(qaStorageKey)")==raw
        # Check real navigation/pagehide, not merely the synthetic dispatch.
        p.goto("about:blank");p.goto(origin+"/after/index.html")
        assert p.evaluate("raw=>recoveryRaw===raw&&localStorage.getItem(qaStorageKey)===raw",raw)
        items=[];p.on("download",lambda d:items.append(d));p.locator("#recoverBtn").click()
        data=downloads_bytes(p,items,1,"raw-"+kind)[0]
        assert data==raw.encode("utf-8")
        record("U01 raw protected and exact recovery bytes "+kind,sha256=hashlib.sha256(data).hexdigest(),bytes=len(data))
        c.close()
    for kind in ("legacy","compact"):
        c,p=open_page(browser,origin)
        raw=p.evaluate("""kind=>{if(kind==='legacy')return JSON.stringify({name:'Legacy QA',scenes:[{id:'legacy-id',name:'Legacy scene',duration:6,description:'Legacy visual'}]});
          const q=normalize(freshProject());q.name='Compact QA';const source='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body></body></html>';q.scenes[0].code=source.replace('</body>',sharedAdapter(1)+'</body>');return JSON.stringify(packLocalProject(q));}""",kind)
        p.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw);p.reload()
        assert p.evaluate("raw=>!storageLocked()&&rawProjectPreserved(raw,project)&&frame===null&&!playing",raw)
        assert "Proyek sebelumnya dibuka otomatis" in p.locator("#toast").inner_text()
        init(p,False);active=p.evaluate("JSON.stringify(window.project,null,2)")
        items=[];p.on("download",lambda d:items.append(d));click_new_project(p)
        data=downloads_bytes(p,items,1,"known-"+kind)[0]
        assert data==active.encode("utf-8") and p.evaluate("qaWrites.length===1")
        assert p.evaluate("raw=>parseProjectRaw(raw).name",data.decode())==("Legacy QA" if kind=="legacy" else "Compact QA")
        record("U01 known "+kind+" roundtrip real active download and inert restore",sha256=hashlib.sha256(data).hexdigest())
        c.close()
    # Distinct active / durable: durable backup must be original raw, not reserialized.
    for blank in (False,True):
        c,p=open_page(browser,origin);init(p)
        durable=p.evaluate("localStorage.getItem(qaStorageKey)")
        p.locator("#projectName").fill("Proyek baru" if blank else "Unsaved active")
        active=p.evaluate("JSON.stringify(project,null,2)")
        items=[];p.on("download",lambda d:items.append(d));click_new_project(p)
        data=downloads_bytes(p,items,2,"distinct-"+str(blank))
        assert data[0]==active.encode() and data[1]==durable.encode()
        assert p.evaluate("qaWrites.length===1&&qaConfirms.length===2&&window.project.name==='Proyek baru'")
        assert p.evaluate("raw=>parseProjectRaw(raw).name",data[0].decode())==("Proyek baru" if blank else "Unsaved active")
        assert p.evaluate("raw=>parseProjectRaw(raw).name",data[1].decode())=="QA active"
        record("U01 actual distinct downloads "+("blank active" if blank else "unsaved active"),hashes=[hashlib.sha256(x).hexdigest() for x in data])
        c.close()
    # Actual shared guard boundary sizes; separate byte/unit fixtures and full valid snapshot.
    c,p=open_page(browser,origin)
    for unit in ("UTF16","UTF8"):
        for delta in (-1,0,1):
            result=p.evaluate("""([unit,delta])=>{const n=FC_PROJECT_RAW_MAX+delta,raw=unit==='UTF16'?'x'.repeat(n):'é'.repeat(Math.floor(n/2))+'x'.repeat(n%2);
              let accepted=true;try{validateResetBackupSize(raw)}catch(e){accepted=false}
              return {units:raw.length,bytes:new Blob([raw]).size,accepted,limit:FC_PROJECT_RAW_MAX};}""",[unit,delta])
            assert result["accepted"]==(delta<=0) and result["units" if unit=="UTF16" else "bytes"]==result["limit"]+delta,result
            record("U01 actual shared size guard "+unit+" "+str(delta),**result)
    for delta in (-1,0,1):
        result=p.evaluate("""delta=>{const q=normalize(freshProject());q.global='';const base=new Blob([JSON.stringify(q,null,2)]).size,n=FC_PROJECT_RAW_MAX+delta-base;q.global='é'.repeat(Math.floor(n/2))+'x'.repeat(n%2);
          let accepted=true,size=0;try{const raw=validatedResetBackup(q);size=new Blob([raw]).size;accepted=parseProjectRaw(raw).global===q.global;}catch(e){accepted=false}
          return {accepted,size,target:FC_PROJECT_RAW_MAX+delta};}""",delta)
        assert result["accepted"]==(delta<=0),result
        if delta<=0:assert result["size"]==result["target"],result
        record("U01 validated semantic backup UTF8 "+str(delta),**result)
    for delta in (-1,0,1):
        result=p.evaluate("""delta=>{const q=normalize(freshProject());q.global='';const base=JSON.stringify(q,null,2).length,n=FC_PROJECT_RAW_MAX+delta-base;q.global='x'.repeat(n);const candidate=JSON.stringify(q,null,2),bytes=new Blob([candidate]).size;
          let accepted=true;try{const raw=validatedResetBackup(q);accepted=parseProjectRaw(raw).global===q.global;}catch(e){accepted=false}
          return {accepted,units:candidate.length,bytes,target:FC_PROJECT_RAW_MAX+delta,limit:FC_PROJECT_RAW_MAX};}""",delta)
        assert result["units"]==result["target"] and result["accepted"]==(result["units"]<=result["limit"] and result["bytes"]<=result["limit"]),result
        record("U01 validated semantic backup UTF16 "+str(delta),**result)
    c.close()
    # Both backup initiation paths, snapshot/raw change and pending save on cancellation.
    for kind in ("second-download","first-cancel-pending","second-cancel-pending","snapshot-change","raw-change","serialize","read-denied","invalid-write","security-write"):
        c,p=open_page(browser,origin);init(p)
        p.locator("#projectName").fill("Unsaved active")
        before=snap(p)
        p.evaluate("""kind=>{if(kind==='second-download'){const native=URL.createObjectURL.bind(URL);let count=0;URL.createObjectURL=blob=>{if(++count===2)throw Error('second initiation failure');return native(blob);};}
          if(kind.includes('cancel-pending')){scheduleSave();window.confirm=msg=>{qaConfirms.push(msg);return kind.startsWith('second')&&qaConfirms.length===1;};}
          if(kind==='snapshot-change'||kind==='raw-change')window.confirm=msg=>{qaConfirms.push(msg);if(qaConfirms.length===2){if(kind==='snapshot-change'){const field=document.getElementById('projectName');field.value='Edited during consent';field.dispatchEvent(new Event('input',{bubbles:true}));}else qaNativeSet.call(localStorage,qaStorageKey,'remote raw');}return true;};
          if(kind==='serialize'){const f=serializeProject;serializeProject=q=>{if(q!==project)throw Error('QA candidate serialization');return f(q);};}
          if(kind==='read-denied'){window.qaGet=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k===qaStorageKey)throw new DOMException('read denied','SecurityError');return qaGet.call(this,k);};}
          if(kind.endsWith('-write'))Storage.prototype.setItem=function(k,v){if(k===qaStorageKey){qaWrites.push(v);throw new DOMException('write denied',kind==='invalid-write'?'InvalidStateError':'SecurityError');}return qaNativeSet.call(this,k,v);};

        }""",kind)
        state=snap(p)
        if kind=="snapshot-change":
            assert json.loads(state["active"])["name"]=="Edited during consent" and state["raw"]==before["raw"]
        elif kind=="raw-change":
            assert state["raw"]=="remote raw" and p.evaluate("storageConflict") and state["active"]==before["active"]
        else:assert state==before,(kind,state,before)
        assert p.evaluate("qaWrites.length")==int(kind.endswith("-write"))
        if kind.endswith("-pending"):
            p.wait_for_timeout(400)
            assert p.evaluate("qaWrites.length===1 && JSON.parse(localStorage.getItem(qaStorageKey)).name==='Unsaved active'")
        record("U01/C2/C4 fault "+kind,transport="injected fault")
        c.close()
    # F04: failure during UI snapshot must release the reset guard before any mutation.
    c,p=open_page(browser,origin);init(p)
    before=snap(p)
    p.evaluate("""()=>{const native=Document.prototype.querySelectorAll;window.qaNativeQueryAll=native;Document.prototype.querySelectorAll=function(selector){if(selector==='[data-page]')throw Error('QA F04 snapshot failure');return native.call(this,selector);};}""")
    click_new_project(p)
    p.evaluate("Document.prototype.querySelectorAll=window.qaNativeQueryAll")
    unchanged(p,before)
    assert p.evaluate("!resetInProgress && !importApplying && qaConfirms.length===0 && qaDownloads.length===0")
    assert "QA F04 snapshot failure" in p.locator("#toast").inner_text()
    click_new_project(p)
    wait_download_events(p,1)
    assert p.evaluate("!resetInProgress && !importApplying && qaWrites.length===1 && qaConfirms.length===2 && qaDownloads.length===1 && window.project.name==='Proyek baru' && localStorage.getItem(qaStorageKey)===qaWrites[0]")
    assert p.evaluate("JSON.parse(qaDownloads[0].c).name")=="QA active"
    record("F04 snapshot exception preserves active/raw, zero durable writes, guard released and retry commits once");c.close()
    # Failed preparation restores the actual review page and request context.
    c,p=open_page(browser,origin);init(p)
    p.evaluate("""()=>{goStep(3,false);$('storyboardInput').value='QA pending input';$('storyboardStatus').textContent='QA pending status';ideaRequest='idea-qa';storyRequest='story-qa';copiedTarget={batch:batchIndex,signature:targetSignature(...bounds())};}""")
    before=snap(p);request=p.evaluate("JSON.stringify([ideaRequest,storyRequest,copiedTarget,$('storyboardInput').value,$('storyboardStatus').textContent])")
    view_expr="""()=>JSON.stringify({pages:[...document.querySelectorAll('[data-page]')].map(e=>e.hidden),nav:[...document.getElementById('stepNav').children].map(e=>[e.hidden,e.classList.contains('active'),e.getAttribute('aria-current'),e.querySelector('.step-index').textContent]),labels:['stepKicker','stepTitle','stepDesc','uxNext'].map(id=>document.getElementById(id).textContent),newHidden:document.getElementById('newProjectBtn').hidden})"""
    view=p.evaluate(view_expr)
    p.evaluate("""()=>{const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');window.qaInputValueDescriptor=descriptor;Object.defineProperty(HTMLInputElement.prototype,'value',{configurable:true,get:descriptor.get,set:function(value){if(this.id==='projectName')throw Error('QA UI failure with request context');return descriptor.set.call(this,value);}});}""")
    click_new_project(p)
    p.evaluate("Object.defineProperty(HTMLInputElement.prototype,'value',window.qaInputValueDescriptor)")
    unchanged(p,before)
    assert p.evaluate("JSON.stringify([ideaRequest,storyRequest,copiedTarget,$('storyboardInput').value,$('storyboardStatus').textContent])")==request
    assert p.evaluate(view_expr)==view
    record("C4 failed preparation preserves review page and request context");c.close()
    c,p=open_page(browser,origin);init(p,False)
    fixture=fresh_project(p,"C4 deferred preview reset",1,4,[scene_html("#345678",extra_script="parent.postMessage({qaCycle98SceneExecuted:true}, '*');")],story_mode="story",story_text="Synthetic deferred preview reset.",storyboard_imported=True)
    p.evaluate("window.qaSceneExecuted=false;window.addEventListener('message',e=>{if(e.data?.qaCycle98SceneExecuted)window.qaSceneExecuted=true})")
    import_project(p,fixture);go_step(p,5)
    assert p.locator("#stage iframe").count()==0 and not p.evaluate("qaSceneExecuted")
    p.evaluate("qaWrites.length=0;Storage.prototype.setItem=function(k,v){if(k===qaStorageKey){qaWrites.push(v);throw new DOMException('QA quota','QuotaExceededError')}return qaNativeSet.call(this,k,v)}")
    before=snap(p);view=p.evaluate(view_expr)
    click_new_project(p)
    assert snap(p)==before and p.evaluate(view_expr)==view
    assert p.evaluate("qaWrites.length===1") and p.locator("#stage iframe").count()==0 and not p.evaluate("qaSceneExecuted")
    assert "belum tersimpan permanen" in p.locator("#saveState").inner_text().lower()
    record("C4 failed commit restores video view without passive scene execution");c.close()
    # U02: immutable null baseline as well as present raw.
    for present,hit in ((p,h) for p in (True,False) for h in (0,1,2,3)):
        c,p=open_page(browser,origin);init(p,present);before=snap(p)
        assert (before["raw"] is not None)==present
        result=p.evaluate("""hit=>{const get=Storage.prototype.getItem,remote=JSON.stringify({...project,name:'Remote B'}),candidate=normalize({...freshProject(),name:'Imported C'});let reads=0,saved=null,error=null;Storage.prototype.getItem=function(k){if(k===qaStorageKey&&++reads===hit)qaNativeSet.call(this,k,remote);return get.call(this,k);};try{saved=commitImportedProject(candidate)}catch(e){error=String(e.message||e)}finally{Storage.prototype.getItem=get;}return {reads,saved,error,raw:localStorage.getItem(qaStorageKey),remote,writes:qaWrites.length,conflict:storageConflict,name:project.name,locked:storageLocked()};}""",hit)
        if hit:
            assert result["writes"]==0 and result["raw"]==result["remote"] and result["conflict"] and result["locked"] and result["saved"] is not True,result
            assert result["name"]==("Imported C" if hit==3 else ("QA active" if present else "Proyek baru")),result
        else:assert result["saved"] is True and result["writes"]==1 and result["name"]=="Imported C" and not result["conflict"],result
        record("U02 import expectedRaw "+("present" if present else "null")+" read "+str(hit),reads=result["reads"],writes=result["writes"],saved=result["saved"],conflict=result["conflict"],active=result["name"])
        c.close()
    # Actual file-picker handler with delayed file read; real two-tab change with delayed event delivery.
    for race in (False,True):
        c,p=open_page(browser,origin);init(p);old=snap(p)
        payload=p.evaluate("JSON.stringify(normalize({...freshProject(),name:'File import QA'}))")
        p.evaluate("""()=>{const orig=File.prototype.text;File.prototype.text=async function(){const raw=await orig.call(this);await new Promise(r=>window.qaRelease=r);return raw;};}""")
        p.locator("#importFile").set_input_files({"name":"delayed.json","mimeType":"application/json","buffer":payload.encode()})
        p.wait_for_function("projectIO>0&&typeof qaRelease==='function'")
        click_new_project(p);unchanged(p,old)
        if race:
            p.evaluate("window.addEventListener('storage',e=>e.stopImmediatePropagation(),true)")
            q=c.new_page();q.goto(origin+"/after/index.html");set_storage_key(q)
            remote=q.evaluate("()=>{const raw=JSON.stringify({...project,name:'Actual remote'});localStorage.setItem(qaStorageKey,raw);return raw;}")
            p.evaluate("qaRelease()")
            p.wait_for_function("projectIO===0")
            assert p.evaluate("storageConflict&&qaWrites.length===0&&project.name==='QA active'")
            assert q.evaluate("localStorage.getItem(qaStorageKey)")==remote
            p.goto("about:blank");p.goto(origin+"/after/index.html")
            assert p.evaluate("project.name")=="Actual remote" and q.evaluate("localStorage.getItem(qaStorageKey)")==remote
        else:
            p.evaluate("qaRelease()");p.wait_for_function("projectIO===0&&project.name==='File import QA'")
            assert p.evaluate("qaWrites.length===1 && frame===null&&!playing")
        record("U02/C4 actual file input delayed "+("two-tab precommit race/reload" if race else "settled import"),event_delivery="capture suppressed" if race else "normal")
        c.close()
    # U03: recovery raw and external replacement must remain distinct until explicit resolution.
    c,p=open_page(browser,origin);original='{"broken":'
    p.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",original);p.reload();init(p,False)
    q=c.new_page();q.goto(origin+"/after/index.html");set_storage_key(q);remote='{"external":"unparsed bytes"}'
    q.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",remote);p.wait_for_function("storageConflict")
    assert p.evaluate("raw=>recoveryRaw===raw",original)
    p.evaluate("recoverBtn.click()")
    assert p.evaluate("qaDownloads.map(x=>x.c)")==[original,remote]
    # Cancellation after two downloads and failure initiating second preserve both.
    p.evaluate("qaDownloads.length=0;window.confirm=msg=>{qaConfirms.push(msg);return qaConfirms.length===1}");p.locator("#resetStorageBtn").click()
    assert p.evaluate("qaWrites.length===0&&storageConflict") and p.evaluate("qaDownloads.map(x=>x.c)")==[original,remote]
    p.evaluate("""()=>{qaDownloads.length=0;qaConfirms.length=0;window.confirm=()=>true;const native=URL.createObjectURL.bind(URL);let count=0;URL.createObjectURL=blob=>{if(++count===2)throw Error('QA second download');return native(blob);};}""");p.locator("#resetStorageBtn").click()
    assert p.evaluate("qaWrites.length===0&&storageConflict") and p.evaluate("recoveryRaw")==original and q.evaluate("localStorage.getItem(qaStorageKey)")==remote
    p.evaluate("""()=>{const get=Storage.prototype.getItem;window.qaGet=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k===qaStorageKey)throw new DOMException('read denied','SecurityError');return get.call(this,k)};qaDownloads.length=0;}""");p.locator("#recoverBtn").click();p.locator("#resetStorageBtn").click();p.evaluate("Storage.prototype.getItem=qaGet")
    assert p.evaluate("qaDownloads.map(x=>x.c)")==[original] and p.evaluate("qaWrites.length===0&&storageLocked()")
    items=[];p.on("download",lambda d:items.append(d))
    p.evaluate("window.confirm=()=>true");p.locator("#resetStorageBtn").click()
    data=downloads_bytes(p,items,2,"coexistence")
    assert data==[original.encode(),remote.encode()]
    assert p.evaluate("qaWrites.length===1&&!storageLocked()&&recoveryRaw===null")
    record("U03 real two-tab recovery coexistence: cancel, second failure, read denial and actual two raw downloads",hashes=[hashlib.sha256(x).hexdigest() for x in data])
    c.close()
    # Delayed clipboard (real handlers with mocked OS transport), env decode and export path.
    for kind in ("clipboard-read","clipboard-write","env-decode","export-probe"):
        c,p=open_page(browser,origin);init(p)
        if kind=="clipboard-read":
            p.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(r=>window.qaRelease=r)});window.qaPending=pasteAction('QA delayed',raw=>{window.qaReceived=raw;});}""")
            p.wait_for_function("clipReading&&typeof qaRelease==='function'")
        elif kind=="clipboard-write":
            p.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:()=>new Promise(r=>window.qaRelease=r)});window.qaPending=copyAction('QA delayed','QA');}""")
            p.wait_for_function("projectIO>0&&typeof qaRelease==='function'")
        elif kind=="env-decode":
            p.evaluate("""()=>{const orig=createImageBitmap;window.createImageBitmap=async f=>{await new Promise(r=>window.qaRelease=r);return orig(f);};}""")
            # Generate the fixture through the same browser's real PNG encoder.
            png=base64.b64decode(p.evaluate("""()=>{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');g.fillStyle='#203040';g.fillRect(0,0,4,4);return c.toDataURL('image/png').split(',')[1];}"""))
            p.locator("#envFile").set_input_files({"name":"qa.png","mimeType":"image/png","buffer":png})
            p.wait_for_function("projectIO>0&&typeof qaRelease==='function'",timeout=10000)
        else:
            p.evaluate("""()=>{project.scenes[0].code=demoCode(1);project.scenes[0].codeStamp='';refresh();goStep(5,false);$('videoScope').value='all';chooseVideoPath=()=>new Promise((r,j)=>window.qaRelease=j);window.qaPending=runVideoExport();}""")
            p.wait_for_function("exportController!==null&&typeof qaRelease==='function'",timeout=10000)
        before=snap(p);writes=p.evaluate("qaWrites.length")
        click_new_project(p)
        assert snap(p)==before and p.evaluate("qaWrites.length")==writes
        if kind=="export-probe":
            p.evaluate("exportController.abort();qaRelease(Error('QA cancelled encoder probe'))");p.wait_for_function("exportController===null")
        elif kind=="clipboard-read":
            p.evaluate("qaRelease('QA payload')");p.wait_for_function("projectIO===0 && window.qaReceived==='QA payload'")
        else:
            p.evaluate("qaRelease()");p.wait_for_function("projectIO===0")
            if kind=="env-decode":assert p.evaluate("!!envDraft"),p.locator("#toast").inner_text()
        click_new_project(p)
        assert p.evaluate("project.name==='Proyek baru' && !playing")
        assert p.evaluate("qaWrites.length")==writes+1
        record("C4 actual delayed handler blocks reset until settled "+kind,transport="gated test transport")
        c.close()
    for kind in ("framecheck","preflight","probe","play","clipboard-dialog"):
        c,p=open_page(browser,origin);init(p);before=snap(p)
        p.evaluate("""kind=>{if(kind==='framecheck')frameCheckController=new AbortController();if(kind==='preflight')preflight=new AbortController();if(kind==='probe')$('probeDeviceBtn').disabled=true;if(kind==='play')playing=true;if(kind==='clipboard-dialog')$('clipboardDialog').showModal();}""",kind)
        click_new_project(p)
        p.evaluate("""kind=>{if(kind==='framecheck')frameCheckController=null;if(kind==='preflight')preflight=null;if(kind==='probe')$('probeDeviceBtn').disabled=false;if(kind==='play')playing=false;if(kind==='clipboard-dialog')$('clipboardDialog').close();}""",kind)
        unchanged(p,before);record("C4 active guard "+kind,transport="state injection");c.close()
    # C5 restore generic/unsafe name and denied startup (no masking).
    for name in ("Proyek baru","<img src=x onerror=alert(1)>"):
        c,p=open_page(browser,origin);init(p)
        p.evaluate("name=>{project.name=name;save();}",name);p.reload()
        toast=p.locator("#toast");assert toast.is_visible() and toast.locator("img").count()==0
        assert toast.inner_text()==("Proyek sebelumnya dibuka otomatis." if name=="Proyek baru" else "Proyek sebelumnya dibuka otomatis: "+name+".")
        p.wait_for_timeout(4100);p.evaluate("window.dispatchEvent(new Event('focus'));goStep(1,false);goStep(0,false)")
        assert toast.is_hidden()
        record("C5 once per load generic or escaped name "+("generic" if name=="Proyek baru" else "escaped"));c.close()
    c,p=open_page(browser,origin);init(p)
    raw=p.evaluate("localStorage.getItem(qaStorageKey)")
    q=c.new_page();q.add_init_script("""(()=>{window.qaStorageKey='framecraft-v45-creative';const g=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k==='framecraft-v45-creative')throw new DOMException('QA deny read','SecurityError');return g.call(this,k)}})()""")
    q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.goto(origin+"/after/index.html")
    assert q.evaluate("storageReadFailed&&storageLocked()")
    assert "Proyek sebelumnya dibuka otomatis" not in q.locator("#toast").inner_text()
    click_new_project(q);q.evaluate("save();scheduleSave()");q.goto("about:blank")
    assert p.evaluate("localStorage.getItem(qaStorageKey)")==raw
    record("C5 read-denied startup and actual navigation do not overwrite");c.close()
    # Keyboard/focus/reduced motion; secondary visual styles and prompt unchanged.
    for w,h in ((1280,800),(1440,900),(360,800),(390,844)):
        metrics={};prompts={}
        for tag in ("before","after"):
            c,p=open_page(browser,origin,tag,(w,h))
            storyboard_ui(p,full=True)
            p.evaluate("""()=>{window.qaCopied='';Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async t=>{window.qaCopied=t;}});}""")
            copy=p.locator("#copyStoryboard");paste=p.locator("#pasteStoryboard")
            metrics[tag]=style(p,"#pasteStoryboard")
            copy.focus();copy.press("Enter");p.wait_for_function("window.qaCopied.length>0")
            prompts[tag]=p.evaluate("qaCopied")
            if tag=="after":
                copy.focus();p.keyboard.press("Tab");p.keyboard.press("Shift+Tab")
                assert copy.evaluate("e=>e===document.activeElement && e.matches(':focus-visible')")
                assert copy.evaluate("e=>parseFloat(getComputedStyle(e).outlineWidth)>=2")
                copy.evaluate("e=>e.disabled=true");assert copy.is_disabled()
                copy.evaluate("e=>e.disabled=false")
                p.emulate_media(reduced_motion="reduce");copy.hover();p.wait_for_timeout(120)
                assert style(p,"#copyStoryboard")["transform"]=="none"
                p.evaluate("goStep(0,false)");p.locator("#newProjectBtn").focus();p.keyboard.press("Tab");p.keyboard.press("Shift+Tab")
                assert p.locator("#newProjectBtn").evaluate("e=>e.matches(':focus-visible')")
            # Valid current-style fixture (same concrete profile/settings as Wave1 QA).
            # Prevalidate the fixture, then exercise the actual clipboard button separately.
            p.evaluate("""()=>{goStep(2,false);window.confirm=()=>true;const settings=resolveConcrete({...rawSettings()},'QA');const sb={title:'QA pasted storyboard',creativeSettings:settings,storyBible:Object.fromEntries(Object.keys(bibleKeys).map(k=>[k,'QA guidance'])),attentionPlan:{hook:'Question',openQuestion:'Question',payoff:'Answer',shareReason:'Insight',cta:'',loopIntent:'',verificationNotes:[]},scenes:Array.from({length:5},(_,i)=>({id:i+1,title:'QA scene '+(i+1),duration:12,role:'Beat',narration:'One line',visual:'A visible action',motion:'Movement',camera:'Framing',tempo:'Normal / balanced',transition:'Hard cut',startState:'Start',endState:'End',attentionRole:'Beat',focalPoint:'Subject',beatPurpose:'Progress',screenText:'',visualChange:'Change',openLoop:'',payoffRef:''}))};window.qaPayload=JSON.stringify(sb);readStoryboard(qaPayload);window.qaPasteReads=0;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>{qaPasteReads++;return qaPayload;}});}""")
            old_name=p.evaluate("project.name")
            paste.press("Enter")
            try:p.wait_for_function("window.project.storyboardImported&&!document.querySelectorAll('[data-page]')[3].hidden",timeout=10000)
            except Exception as e:raise AssertionError(p.evaluate("""()=>({step:Array.from(document.querySelectorAll('[data-page]')).findIndex(el=>!el.hidden),name:window.project.name,imported:window.project.storyboardImported,reads:qaPasteReads,clipStatus:$('clipStatus').textContent,storyboardStatus:$('storyboardStatus').textContent,dialog:$('clipboardDialog').open})""")) from e
            # Existing importStoryboardDirect intentionally preserves the current project name.
            assert p.evaluate("project.name")==old_name
            assert p.evaluate("qaPasteReads===1&&project.scenes.length===5&&project.scenes[0].name==='QA scene 1'&&project.scenes[0].description==='A visible action'&&total()===60&&frame===null&&!playing")
            c.close()
        # PR52 explicitly authorized preservation of conversational voice in P2.
        # Assert the entire old prompt apart from precisely that sentence.
        original="Preserve the chosen narrative and language."
        addition=" Keep its human, conversational voice in every scene narration; do not formalize, flatten, or turn it into bullet points."
        assert prompts["before"].count(original)==1
        assert prompts["after"]==prompts["before"].replace(original,original+addition),"unexpected storyboard prompt change"
        assert metrics["before"]==metrics["after"],"secondary paste button style changed"
        record("C5/polish keyboard focus reduced motion secondary/copy/paste/prompt parity "+str(w),prompt_sha256=hashlib.sha256(prompts["after"].encode()).hexdigest())

try:
    with tempfile.TemporaryDirectory() as td:
        root=pathlib.Path(td)
        for tag,content in [("before",git("show",BASE+":index.html")),("integrated-base",git("show","8b7698939a22baa91d246e64029bfce2c1f07931:index.html")),("after",pathlib.Path("index.html").read_bytes())]:
            (root/tag).mkdir();(root/tag/"index.html").write_bytes(content)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=td))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chromium");r["browser"]=browser.version
            # Baseline and candidate computed style, same viewport and mode. No fake screenshot comparison.
            for w,h in [(1280,800),(1440,900),(360,800),(390,844)]:
                metrics={}
                for tag in ["before","after"]:
                    c,p=open_page(browser,origin,tag,(w,h))
                    storyboard_ui(p)
                    btn=p.locator("#copyStoryboard");assert btn.is_visible() and btn.is_enabled()
                    x=style(p,"#copyStoryboard");x["contrast"]=contrast(x["color"],x["bg"]);x["classes"]=btn.get_attribute("class")
                    assert x["contrast"]>=4.5 and p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),x
                    p.screenshot(path=str(OUT/f"{tag}-{w}-storyboard.png"),animations="disabled")
                    metrics[tag]=x
                    if tag=="after":
                        assert "primary" in x["classes"].split() and x["bg"]=="rgb(169, 154, 248)",x
                        btn.hover();p.wait_for_timeout(200);hover=style(p,"#copyStoryboard")
                        assert hover["transform"]=="matrix(1, 0, 0, 1, 0, -2)",hover
                        p.mouse.down();p.wait_for_timeout(200);pressed=style(p,"#copyStoryboard");p.mouse.up()
                        assert pressed["transform"] in ("matrix(1, 0, 0, 1, 0, 0)","none"),pressed
                    c.close()
                assert "primary" not in metrics["before"]["classes"].split() and metrics["before"]["bg"]!=metrics["after"]["bg"],metrics
                record(f"computed storyboard copy {w}x{h}",**metrics)
            c,p=open_page(browser,origin);init(p,False)
            assert p.locator("#newProjectBtn").is_visible() and p.locator("#newProjectBtn").bounding_box()["height"]>=44
            p.evaluate("goStep(1,false)");assert not p.locator("#newProjectBtn").is_visible()
            p.evaluate("goStep(0,false)");assert p.evaluate("document.getElementById('newBtn').onclick===document.getElementById('newProjectBtn').onclick")
            click_new_project(p);assert p.evaluate("qaWrites.length===1 && qaConfirms.length===0 && qaDownloads.length===0 && Array.from(document.querySelectorAll('[data-page]')).findIndex(el=>!el.hidden)===0")
            p.reload();assert p.evaluate("document.getElementById('toast').hidden && project.name==='Proyek baru'")
            record("blank reset single write and no restore toast; shared entrypoints");c.close()
            for second in [False,True]:
                c,p=open_page(browser,origin);init(p);before=snap(p)
                p.evaluate("""second=>{window.confirm=msg=>{qaConfirms.push(msg);return second&&qaConfirms.length===1};document.getElementById('newProjectBtn').click()}""",second)
                unchanged(p,before)
                if second:wait_download_events(p,1)
                assert p.evaluate("qaDownloads.length")==int(second)
                record("cancel second confirmation" if second else "cancel first confirmation");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            p.evaluate("document.getElementById('newBtn').click()")
            wait_download_events(p,1)
            assert p.evaluate("qaWrites.length===1 && qaConfirms.length===2 && qaDownloads.length===1 && Array.from(document.querySelectorAll('[data-page]')).findIndex(el=>!el.hidden)===0")
            assert p.evaluate("JSON.parse(qaDownloads[0].c).creative.brief")== "Backup this active project"
            assert p.evaluate("window.project.name==='Proyek baru' && localStorage.getItem(qaStorageKey)===qaWrites[0]")
            p.reload();assert p.evaluate("window.project.name==='Proyek baru' && document.getElementById('toast').hidden")
            record("menu reset exact active backup roundtrip; single durable write; blank reload");c.close()
            for failure in ["download","ui","quota"]:
                c,p=open_page(browser,origin);init(p);before=snap(p)
                p.evaluate("""failure=>{if(failure==='download')URL.createObjectURL=()=>{throw Error('QA download failure')};if(failure==='ui'){const descriptor=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');window.qaInputValueDescriptor=descriptor;Object.defineProperty(HTMLInputElement.prototype,'value',{configurable:true,get:descriptor.get,set:function(value){if(this.id==='projectName')throw Error('QA UI failure');return descriptor.set.call(this,value);}});}if(failure==='quota')Storage.prototype.setItem=function(k,v){if(k===qaStorageKey){qaWrites.push(v);throw new DOMException('QA quota','QuotaExceededError')}return qaNativeSet.call(this,k,v)};}""",failure)
                click_new_project(p)
                if failure=="ui":p.evaluate("Object.defineProperty(HTMLInputElement.prototype,'value',window.qaInputValueDescriptor)")
                assert snap(p)==before
                assert p.evaluate("qaWrites.length")==int(failure=="quota")
                assert "gagal" in p.locator("#toast").inner_text()
                if failure=="quota":assert p.locator("#saveState").inner_text().startswith("Proyek belum tersimpan permanen.")
                record("failed "+failure+" preserves active and exact durable bytes; no rollback write");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            fixture=fresh_project(p,"In-flight import",1,2)
            p.evaluate("""()=>{const native=File.prototype.text;let release;const pending=new Promise(resolve=>release=resolve);window.qaReleaseImport=()=>release(window.qaImportPayload);window.qaImportStarted=false;window.qaNativeFileText=native;window.qaImportPayload='';File.prototype.text=function(){if(this.name==='rc66-blocked-import.json'){window.qaImportStarted=true;return pending;}return native.call(this);};}""")
            payload=json.dumps(fixture,ensure_ascii=False)
            p.evaluate("(value)=>{window.qaImportPayload=value}",payload)
            p.locator("#importFile").set_input_files({"name":"rc66-blocked-import.json","mimeType":"application/json","buffer":payload.encode("utf-8")})
            p.wait_for_function("window.qaImportStarted===true")
            click_new_project(p);unchanged(p,before)
            p.evaluate("window.qaReleaseImport()")
            p.wait_for_function("document.getElementById('importFile').value===''")
            p.evaluate("()=>{File.prototype.text=window.qaNativeFileText}")
            record("in-flight file import blocks reset through public UI");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            q=c.new_page();q.goto(origin+"/after/index.html");set_storage_key(q)
            h=c.new_page();h.on("pageerror",lambda e:r["page_errors"].append(str(e)));h.goto(origin+"/after/index.html");set_storage_key(h)
            for tab in (p,q,h):
                if not tab.locator("#creativeAdvanced").evaluate("(el)=>el.open"):
                    tab.locator("#creativeAdvanced > summary").click()
            h.evaluate("""()=>{window.qaPagehideWrites=0;const native=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===qaStorageKey)qaPagehideWrites++;return native.call(this,k,v);};window.addEventListener('pagehide',event=>{sessionStorage.setItem('qaCycle98PagehideEvidence',JSON.stringify({writes:qaPagehideWrites,raw:localStorage.getItem(qaStorageKey),persisted:event.persisted}));},{once:true});}""")
            q.locator("#projectName").fill("Other tab")
            q.wait_for_function("""()=>{try{return JSON.parse(localStorage.getItem(qaStorageKey)).name==='Other tab'&&document.getElementById('saveState').textContent==='Tersimpan lokal';}catch(e){return false;}}""")
            p.wait_for_function("document.getElementById('saveState').textContent.includes('Konflik penyimpanan')")
            h.wait_for_function("document.getElementById('saveState').textContent.includes('Konflik penyimpanan')")
            remote=q.evaluate("()=>localStorage.getItem(qaStorageKey)")
            p.locator("#projectName").fill("Unsaved stale")
            h.locator("#projectName").fill("Unsaved pagehide")
            p.wait_for_timeout(400);h.wait_for_timeout(400)
            assert p.evaluate("remote=>localStorage.getItem(qaStorageKey)===remote && qaWrites.length===0",remote)
            assert h.evaluate("remote=>localStorage.getItem(qaStorageKey)===remote && qaPagehideWrites===0",remote)
            close_picker=h.locator("#sfClose")
            if close_picker.is_visible():
                close_picker.click()
            h_menu=h.locator("details.project-menu")
            if not h_menu.evaluate("(el)=>el.open"):
                h_menu.locator("summary").click()
            assert h.get_by_role("button",name="Gunakan proyek aktif untuk autosave",exact=True).is_visible()
            h.goto(origin+"/before/index.html",wait_until="load")
            pagehide=h.evaluate("()=>{const raw=sessionStorage.getItem('qaCycle98PagehideEvidence');return raw?JSON.parse(raw):null;}")
            assert pagehide and pagehide["writes"]==0 and pagehide["raw"]==remote and isinstance(pagehide["persisted"],bool),pagehide
            click_new_project(p)
            assert p.evaluate("remote=>localStorage.getItem(qaStorageKey)===remote && qaWrites.length===0",remote)
            assert "Konflik" in p.locator("#saveState").inner_text()
            p_menu=p.locator("details.project-menu")
            if not p_menu.evaluate("(el)=>el.open"):
                p_menu.locator("summary").click()
            resolve_storage=p.get_by_role("button",name="Gunakan proyek aktif untuk autosave",exact=True)
            assert resolve_storage.is_visible()
            resolve_storage.click()
            assert p.evaluate("qaWrites.length===1 && JSON.parse(localStorage.getItem(qaStorageKey)).name==='Unsaved stale'")
            assert p.get_by_role("button",name="Gunakan proyek aktif untuk autosave",exact=True).is_hidden() and p.locator("#saveState").inner_text()=="Tersimpan lokal"
            record("real same-origin cross-tab UI autosave conflict blocks stale autosave, actual pagehide and reset; explicit UI resolution",pagehide_persisted=pagehide["persisted"],pagehide_storage_writes=pagehide["writes"]);c.close()
            c,p=open_page(browser,origin);init(p)
            p.evaluate("""()=>{window.qaStorageEventSeen=false;window.qaFocusEvents=0;window.addEventListener('storage',event=>{if(event.key===qaStorageKey){window.qaStorageEventSeen=true;event.stopImmediatePropagation();}},true);window.addEventListener('focus',()=>{window.qaFocusEvents++;});}""")
            q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.goto(origin+"/after/index.html",wait_until="load");set_storage_key(q)
            if not q.locator("#creativeAdvanced").evaluate("(el)=>el.open"):
                q.locator("#creativeAdvanced > summary").click()
            q.locator("#projectName").fill("External focus change")
            q.wait_for_function("""()=>{try{return JSON.parse(localStorage.getItem(qaStorageKey)).name==='External focus change'&&document.getElementById('saveState').textContent==='Tersimpan lokal';}catch(e){return false;}}""")
            p.wait_for_function("window.qaStorageEventSeen===true")
            assert p.locator("#saveState").inner_text()=="Tersimpan lokal"
            p.bring_to_front()
            p.wait_for_function("window.qaFocusEvents>0")
            p.wait_for_function("document.getElementById('saveState').textContent.includes('Konflik penyimpanan')")
            external_raw=q.evaluate("()=>localStorage.getItem(qaStorageKey)")
            assert p.evaluate("raw=>localStorage.getItem(qaStorageKey)===raw && qaWrites.length===0",external_raw)
            record("real browser focus recheck detects second-tab UI autosave mismatch after storage event is suppressed; public conflict status and no overwrite");c.close()
            c,p=open_page(browser,origin);init(p);p.reload()
            assert "Proyek sebelumnya dibuka otomatis: QA active" in p.locator("#toast").inner_text()
            assert p.evaluate("document.getElementById('toast').getAttribute('role')")== "status"
            p.wait_for_timeout(4100);assert p.locator("#toast").is_hidden()
            record("meaningful successful restore toast four seconds");c.close()
            c,p=open_page(browser,origin);p.evaluate("localStorage.setItem(qaStorageKey,'{corrupt')");p.reload()
            assert p.evaluate("storageLocked() && recoveryRaw==='{corrupt'")
            assert "Proyek sebelumnya dibuka otomatis" not in p.locator("#toast").inner_text()
            click_new_project(p);assert p.evaluate("localStorage.getItem(qaStorageKey)==='{corrupt'")
            record("corrupt restore protects bytes and suppresses success toast");c.close()
            # R52-QA04 actual browser A/B/C: old baseline, accepted #98 base, candidate.
            # Reproduce a controlled queued timer overwriting raw only on old baseline.
            # Report synthetic hashes/operand equality, never raw contents.
            for tag in ("before","integrated-base","after"):
                c,p=open_page(browser,origin,tag)
                p.evaluate("""()=>{project.name='QA previous writer';save();window.qaWrites=0;const native=Storage.prototype.setItem;
                  Storage.prototype.setItem=function(k,v){if(k===qaStorageKey)qaWrites++;return native.call(this,k,v)};
                  addEventListener('storage',e=>e.stopImmediatePropagation(),true);
                  const real=setTimeout;window.qaQueued=null;window.setTimeout=function(fn,ms,...a){if(fn===save&&ms===250){qaQueued=fn;return real(()=>{},60000);}return real(fn,ms,...a)};
                  project.name='QA stale timer';scheduleSave();window.setTimeout=real;if(!qaQueued)throw Error('No scheduled save captured');}""")
                q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.goto(origin+"/"+tag+"/index.html");set_storage_key(q)
                raw='{"synthetic-broken":'
                q.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw)
                p.evaluate("qaQueued();save();window.dispatchEvent(new PageTransitionEvent('pagehide'))")
                actual=q.evaluate("localStorage.getItem(qaStorageKey)");writes=p.evaluate("qaWrites")
                same=actual==raw
                assert same==(tag!="before") and (writes==0)==(tag!="before"),(tag,same,writes)
                if tag!="before":assert "Konflik" in p.locator("#saveState").inner_text() and p.evaluate("qaWrites===0")
                record("R52-QA04 controlled queued autosave differential "+tag,expected_sha256=hashlib.sha256(raw.encode()).hexdigest(),actual_sha256=hashlib.sha256(actual.encode()).hexdigest(),rawEqual=same,oldWriterWrites=writes,expected_old_exposure=tag=="before")
                c.close()
            extended_matrix(browser,origin)
            browser.close()
        server.shutdown()
    assert not r["page_errors"],r["page_errors"]
    r["status"]="PASS"
except Exception:
    r["error"]=traceback.format_exc()
finally:
    (OUT/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps({"summary":r},ensure_ascii=False),flush=True)
if r["status"]!="PASS":raise SystemExit(1)
