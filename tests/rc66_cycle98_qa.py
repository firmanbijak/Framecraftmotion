"""Cycle98 reset protection + scoped storyboard computed-style evidence. Local synthetic QA."""
import base64,functools,hashlib,http.server,json,pathlib,re,subprocess,tempfile,threading,traceback
from playwright.sync_api import sync_playwright
from rc66_ui_harness import click_project_action, click_project_menu_button, fresh_project, go_step, import_project, project_storage_key

BASE="1d6a2b784115e2e7a8c0921623da447289e15507"
VISUAL_BASE="826a18cbd2334bf0ed444c0448117bfb675a8c82"
STORAGE_KEY="framecraft-v45-creative"
OUT=pathlib.Path("evidence/cycle98");OUT.mkdir(parents=True,exist_ok=True)
git=lambda *args:subprocess.check_output(["git",*args])
r={"tested_sha":git("rev-parse","HEAD").decode().strip(),"base":BASE,"visual_base":VISUAL_BASE,"source_sha256":hashlib.sha256(pathlib.Path("index.html").read_bytes()).hexdigest(),"cases":[],"page_errors":[],"status":"FAIL"}
def record(name,**data):
    row={"name":name,"status":"PASS",**data};r["cases"].append(row);print(json.dumps({"case":row},ensure_ascii=False),flush=True)
def rgb(c):
    return [float(v) for v in re.findall(r"[\d.]+",c)[:3]]
def lum(c):
    return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),[v/255 for v in rgb(c)]))
def contrast(a,b):
    x,y=sorted((lum(a),lum(b)));return (y+.05)/(x+.05)
def storyboard_ui(page, full=False):
    close_style_picker(page)
    page.locator("#narrativeMode").select_option("manual")
    page.locator("#storyText").fill("A short factual story." if full else "Storyboard QA")
    if full:
        page.locator("#targetDuration").select_option("60")
        page.locator("#ratio").select_option("9:16")
        page.locator("#contentType").select_option("Motivasi")
        open_advanced_settings(page)
        page.locator("#palette").select_option("Pastel soft")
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
    key=set_storage_key(page)
    page.evaluate("""()=>{window.qaWrites=[];window.qaDownloads=[];window.qaConfirms=[];window.qaNativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===qaStorageKey)qaWrites.push(v);return qaNativeSet.call(this,k,v)};window.confirm=msg=>{qaConfirms.push(msg);return true;};}""")
    page._fc_download_events=[]
    def capture_download(download):
        page._fc_download_events.append(download)
        if getattr(page,"_fc_skip_download_save",False):
            page.evaluate("name=>window.qaDownloads.push({n:name,c:'',t:'application/json'})",download.suggested_filename)
            return
        path=OUT/f"browser-download-{id(page)}-{len(page._fc_download_events):03d}.bin"
        download.save_as(path)
        size=path.stat().st_size
        payload=path.read_text(encoding="utf-8") if size<=1024*1024 else ""
        page.evaluate("""entry=>{if(!Array.isArray(window.qaDownloads))window.qaDownloads=[];window.qaDownloads.push(entry);}""",
                      {"n":download.suggested_filename,"c":payload,"t":"application/json","bytes":size})
    page.on("download",capture_download)
    return key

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

def close_style_picker(page):
    # Escape is the gallery's public keyboard-close path; it avoids a header hit-test
    # overlap that can intercept the close button while the overlay is active.
    gallery=page.locator(".sf-gallery.sf-active-picker")
    if gallery.is_visible():
        search=page.locator("#sfSearch")
        if search.is_visible():search.focus()
        page.keyboard.press("Escape")
        gallery.wait_for(state="hidden",timeout=5000)

def open_advanced_settings(page):
    details=page.locator("#creativeAdvanced")
    if not details.evaluate("(el)=>el.open"):
        details.locator("summary").click()
    page.locator("#projectName").wait_for(state="visible",timeout=5000)


def click_new_project(page):
    close_style_picker(page)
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


def storyboard_payload():
    settings={"contentType":"Motivasi","language":"Indonesia","style":"Cinematic","template":"Storytelling",
      "character":"Tanpa karakter","brandColors":"Pastel soft","tempo":"Normal / balanced","transition":"Hard cut",
      "cta":"Tanpa CTA","visualQuality":"Simple & Clean","animationEnergy":"Balanced","styleProfile":"motion-graphics@1"}
    scenes=[{"id":i,"title":"QA scene "+str(i),"duration":12,"role":"Beat","narration":"One line","visual":"A visible action",
      "motion":"Movement","camera":"Framing","tempo":"Normal / balanced","transition":"Hard cut","startState":"Start",
      "endState":"End","attentionRole":"Beat","focalPoint":"Subject","beatPurpose":"Progress","screenText":"",
      "visualChange":"Change","openLoop":"","payoffRef":""} for i in range(1,6)]
    return json.dumps({"title":"QA pasted storyboard","creativeSettings":settings,"storyBible":{},
      "attentionPlan":{"hook":"Question","openQuestion":"Question","payoff":"Answer","shareReason":"Insight",
      "cta":"","loopIntent":"","verificationNotes":[]},"scenes":scenes},ensure_ascii=False)

def issue_p2(page):
    page.locator("#narrativeMode").select_option("manual")
    page.locator("#storyText").fill("A short factual story.")
    open_advanced_settings(page)
    page.locator("#targetDuration").select_option("60")
    page.locator("#sceneMode").select_option("Manual")
    page.locator("#fixedCount").fill("5")
    go_step(page,0)
    page.evaluate("""()=>{window.qaClipboardWrite='';Object.defineProperty(navigator,'clipboard',{configurable:true,
      value:{readText:async()=>'',writeText:async text=>{window.qaClipboardWrite=text;}}});}""")
    close_style_picker(page)
    page.locator("#creativeStart").click()
    page.wait_for_function("()=>window.qaClipboardWrite.includes('attentionPlan')",timeout=15000)
    go_step(page,2)

def paste_storyboard_ui(page,raw):
    page.evaluate("raw=>Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw})",raw)
    page.locator("#pasteStoryboard").click()
    page.wait_for_function("()=>document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:') || document.getElementById('clipboardDialog').open",timeout=15000)
    if page.locator("#clipboardDialog").evaluate("el=>el.open"):
        page.locator("#nativePasteTarget").fill(raw)
        page.wait_for_function("()=>!document.getElementById('clipboardDialog').open && document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:')",timeout=30000)

def extended_matrix(browser,origin):
    def rearm(page):
        key=set_storage_key(page)
        page.evaluate("""key=>{window.qaWrites=[];window.qaDownloads=[];window.qaConfirms=[];window.qaNativeSet=Storage.prototype.setItem;
          Storage.prototype.setItem=function(k,v){if(k===key)window.qaWrites.push(v);return window.qaNativeSet.call(this,k,v);};
          window.confirm=msg=>{window.qaConfirms.push(msg);return true;};}""",key)
        page._fc_download_events=[]
        return key

    def compact_raw(page):
        fixture=fresh_project(page,"Compact QA",1,2)
        adapter='<script>(function(){let last=0;window.renderAt = function(seconds,size){last=seconds;return window.renderScene(1,seconds,size);};window.renderAt(0);window.addEventListener("resize",function(){window.renderAt(last);});})();</script>'
        source='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body><canvas></canvas><script>window.renderScene=(scene,seconds,size)=>{const c=document.querySelector("canvas");c.width=size?.width||480;c.height=size?.height||854;c.getContext("2d").fillRect(0,0,c.width,c.height);};</script>'+adapter+'</body></html>'
        fixture["scenes"][0]["code"]=source
        import_project(page,fixture)
        packed=json.loads(page.evaluate("()=>localStorage.getItem(qaStorageKey)"))
        assert packed.get("sharedStorageVersion")==1 and packed.get("sharedSources")
        return packed

    for kind in ("blank-unknown","known-unknown","scene-unknown","bible-unknown","compact-unused","compact-ref-unknown","duplicate-key"):
        c,p=open_page(browser,origin);init(p,False)
        if kind.startswith("compact"):
            packed=compact_raw(p)
            if kind=="compact-unused":packed["sharedSources"].append("unused source bytes")
            else:packed["scenes"][0]["sharedCode"]["qaLegacyNote"]="reference"
            raw=json.dumps(packed,ensure_ascii=False,separators=(",",":"))
        else:
            fixture=fresh_project(p,"Proyek baru" if kind=="blank-unknown" else "Known content",1,4)
            if kind in ("blank-unknown","known-unknown"):fixture["qaLegacyNote"]="do not discard"
            elif kind=="scene-unknown":fixture["scenes"][0]["qaLegacyNote"]="scene"
            elif kind=="bible-unknown":fixture["storyBible"]["qaLegacyNote"]="bible"
            raw=json.dumps(fixture,ensure_ascii=False,separators=(",",":"))
            if kind=="duplicate-key":raw='{"qaLegacyNote":"one","qaLegacyNote":"two",'+raw[1:]
        p.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw)
        p.reload();rearm(p)
        close_style_picker(p)
        menu=p.locator("details.project-menu")
        if not menu.evaluate("(el)=>el.open"):menu.locator("summary").click()
        recover=p.get_by_role("button",name="Unduh backup lokal bermasalah",exact=True)
        assert "Backup" in p.locator("#saveState").inner_text() and recover.is_visible()
        assert "Proyek sebelumnya dibuka otomatis" not in p.locator("#toast").inner_text()
        items=[];p.on("download",lambda d:items.append(d));recover.click()
        recovered=downloads_bytes(p,items,1,"raw-"+kind)[0]
        assert recovered==raw.encode("utf-8")
        click_new_project(p)
        assert p.evaluate("()=>localStorage.getItem(qaStorageKey)")==raw and p.evaluate("()=>qaWrites.length")==0
        p.goto("about:blank");p.goto(origin+"/after/index.html");rearm(p)
        assert p.evaluate("raw=>localStorage.getItem(qaStorageKey)===raw",raw)
        record("U01 protected raw recovery exact bytes "+kind,sha256=hashlib.sha256(recovered).hexdigest(),bytes=len(recovered))
        c.close()

    for kind in ("legacy","compact"):
        c,p=open_page(browser,origin);init(p,False)
        if kind=="legacy":
            raw=json.dumps({"name":"Legacy QA","scenes":[{"id":"legacy-id","name":"Legacy scene","duration":6,"description":"Legacy visual"}]},separators=(",",":"))
            expected="Legacy QA"
        else:
            packed=compact_raw(p);raw=json.dumps(packed,separators=(",",":"));expected="Compact QA"
        p.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw)
        p.reload();rearm(p)
        assert p.evaluate("()=>window.project.name")==expected
        assert "Proyek sebelumnya dibuka otomatis: "+expected+"." in p.locator("#toast").inner_text()
        close_style_picker(p)
        menu=p.locator("details.project-menu")
        if not menu.evaluate("(el)=>el.open"):menu.locator("summary").click()
        recover=p.get_by_role("button",name="Unduh backup lokal bermasalah",exact=True)
        assert p.locator("#stage iframe").count()==0 and recover.is_hidden()
        assert p.evaluate("raw=>localStorage.getItem(qaStorageKey)===raw",raw)
        active=p.evaluate("()=>JSON.stringify(window.project,null,2)")
        items=[];p.on("download",lambda d:items.append(d));click_new_project(p)
        data=downloads_bytes(p,items,1,"known-"+kind)
        assert data==[active.encode("utf-8")]
        original=json.loads(raw);backup=json.loads(data[0])
        assert backup["name"]==original["name"]
        if kind=="legacy":
            assert backup["scenes"][0]["id"]==original["scenes"][0]["id"]
            assert backup["scenes"][0]["name"]==original["scenes"][0]["name"]
            assert backup["scenes"][0]["duration"]==original["scenes"][0]["duration"]
            assert backup["scenes"][0]["description"]==original["scenes"][0]["description"]
        else:
            assert original.get("sharedStorageVersion")==1 and original.get("sharedSources")
            code=backup["scenes"][0]["code"]
            assert "<canvas>" in code and "window.renderScene" in code and "window.renderAt" in code
        assert p.evaluate("()=>qaWrites.length===1 && window.project.name==='Proyek baru'")
        record("U01 valid "+kind+" restore and active/durable backup roundtrip")
        c.close()

    for blank in (False,True):
        c,p=open_page(browser,origin);init(p)
        durable=p.evaluate("()=>localStorage.getItem(qaStorageKey)")
        p.evaluate("""()=>{const native=window.setTimeout;window.qaNativeTimeout=native;
          window.setTimeout=function(fn,ms,...args){if(ms===250){window.qaHeldSave=fn;return 987654;}return native(fn,ms,...args);};}""")
        open_advanced_settings(p)
        p.locator("#projectName").fill("Proyek baru" if blank else "Unsaved active")
        assert p.evaluate("raw=>localStorage.getItem(qaStorageKey)===raw",durable)
        active=p.evaluate("()=>JSON.stringify(window.project,null,2)")
        assert json.loads(active)["name"]==("Proyek baru" if blank else "Unsaved active")
        items=[];p.on("download",lambda d:items.append(d));click_new_project(p)
        p.evaluate("()=>{window.setTimeout=window.qaNativeTimeout;}")
        data=downloads_bytes(p,items,2,"distinct-"+str(blank))
        records=[(d.suggested_filename,data[i]) for i,d in enumerate(items)]
        expected_downloads={
            ("proyek-baru" if blank else "unsaved-active")+"-backup.json":active.encode("utf-8"),
            "qa-active-backup-lokal.json":durable.encode("utf-8")
        }
        assert len(records)==2 and len({name for name,_ in records})==2 and dict(records)==expected_downloads
        assert p.evaluate("()=>qaWrites.length===1 && qaConfirms.length===2 && window.project.name==='Proyek baru'")
        record("U01 distinct active/durable downloads "+str(blank))
        c.close()

    limit=20*1024*1024
    for unit in ("UTF16","UTF8"):
        for delta in (-1,0,1):
            c,p=open_page(browser,origin);init(p)
            advanced=p.locator("#creativeAdvanced")
            if not advanced.evaluate("(el)=>el.open"):advanced.locator("summary").click()
            p.evaluate("""()=>{const native=window.setTimeout;window.qaNativeTimeout=native;
              window.setTimeout=function(fn,ms,...args){if(ms===250){window.qaHeldSave=fn;return 987654;}return native(fn,ms,...args);};}""")
            base=p.evaluate("""()=>{const q={...window.project};q.global='';const raw=JSON.stringify(q,null,2);return {units:raw.length,bytes:new Blob([raw]).size};}""")
            target=limit+delta
            if unit=="UTF16":amount=target-base["units"];assert amount>0;count,rem=amount,0
            else:amount=target-base["bytes"];count,rem=divmod(amount,2);assert count>0
            p.evaluate("""([unit,count,rem])=>{const field=document.getElementById('global');field.value=unit==='UTF16'?'x'.repeat(count):'é'.repeat(count)+'x'.repeat(rem);field.dispatchEvent(new Event('input',{bubbles:true}));}""",[unit,count,rem])
            measured=p.evaluate("""()=>{const raw=JSON.stringify(window.project,null,2);return {units:raw.length,bytes:new Blob([raw]).size};}""")
            assert measured["units" if unit=="UTF16" else "bytes"]==target
            before=snap(p);p._fc_skip_download_save=True
            close=p.locator("#sfClose")
            if close.count() and close.is_visible():close.click()
            p.locator("#newProjectBtn").click();p.evaluate("()=>{window.setTimeout=window.qaNativeTimeout;}")
            if delta<=0:
                wait_download_events(p,1)
                assert p.evaluate("()=>qaWrites.length===1 && window.project.name==='Proyek baru'")
            else:
                assert snap(p)==before and p.evaluate("()=>qaWrites.length===0 && qaDownloads.length===0")
                toast=p.locator("#toast").inner_text().lower()
                assert "melebihi batas 20 mib" in toast and "proyek lama dipertahankan" in toast,toast
            record("U01 visible reset size guard "+unit+" "+str(delta),units=measured["units"],bytes=measured["bytes"])
            c.close()

    for kind in ("second-download","snapshot-change","raw-change","serialize","read-denied","invalid-write","security-write"):
        c,p=open_page(browser,origin);init(p)
        p.evaluate("""()=>{const native=window.setTimeout;window.qaNativeTimeout=native;
          window.setTimeout=function(fn,ms,...args){if(ms===250){window.qaHeldSave=fn;return 987654;}return native(fn,ms,...args);};}""")
        open_advanced_settings(p)
        p.locator("#projectName").fill("Unsaved active");before=snap(p)
        p.evaluate("""kind=>{
          if(kind==='second-download'){const native=URL.createObjectURL.bind(URL);let n=0;URL.createObjectURL=b=>{if(++n===2)throw Error('QA second download');return native(b);};}
          if(kind==='snapshot-change'||kind==='raw-change')window.confirm=msg=>{qaConfirms.push(msg);if(qaConfirms.length===2){
            if(kind==='snapshot-change'){const e=document.getElementById('projectName');e.value='Edited during consent';e.dispatchEvent(new Event('input',{bubbles:true}));}
            else qaNativeSet.call(localStorage,qaStorageKey,'remote raw');}return true;};
          if(kind==='serialize'){window.qaNativeStringify=JSON.stringify;let once=false;JSON.stringify=function(v,...args){
            if(!once&&v&&Array.isArray(v.scenes)&&typeof v.name==='string'){once=true;throw Error('QA serialization failure');}
            return window.qaNativeStringify.call(this,v,...args);};}
          if(kind==='read-denied'){window.qaNativeGet=Storage.prototype.getItem;Storage.prototype.getItem=function(k){
            if(k===qaStorageKey)throw new DOMException('QA read denied','SecurityError');return qaNativeGet.call(this,k);};}
          if(kind==='invalid-write'||kind==='security-write')Storage.prototype.setItem=function(k,v){
            if(k===qaStorageKey){qaWrites.push(v);throw new DOMException('QA write denied',kind==='invalid-write'?'InvalidStateError':'SecurityError');}
            return qaNativeSet.call(this,k,v);};
        }""",kind)
        click_new_project(p)
        p.evaluate("""()=>{window.setTimeout=window.qaNativeTimeout;if(window.qaNativeStringify)JSON.stringify=window.qaNativeStringify;
          if(window.qaNativeGet)Storage.prototype.getItem=window.qaNativeGet;}""")
        if kind=="snapshot-change":
            state=snap(p);assert json.loads(state["active"])["name"]=="Edited during consent" and state["raw"]==before["raw"]
            assert p.evaluate("()=>qaWrites.length")==0
        elif kind=="raw-change":
            state=snap(p);assert state["raw"]=="remote raw" and state["active"]==before["active"]
            assert p.evaluate("()=>qaWrites.length")==0 and "Konflik" in p.locator("#saveState").inner_text()
        else:
            assert snap(p)==before
            assert p.evaluate("()=>qaWrites.length")==int(kind in ("invalid-write","security-write"))
            assert "tersimpan." not in p.locator("#toast").inner_text().lower()
        if kind=="read-denied":assert "Status backup lokal belum diketahui" in p.locator("#saveState").inner_text()
        record("U01/C2/C4 browser fault "+kind);c.close()

    for second in (False,True):
        c,p=open_page(browser,origin);init(p);open_advanced_settings(p);p.locator("#projectName").fill("Unsaved active")
        p.wait_for_function("()=>document.getElementById('saveState').textContent==='Menyimpan…'")
        p.evaluate("""second=>{window.confirm=msg=>{qaConfirms.push(msg);return second&&qaConfirms.length===1;};}""",second)
        close=p.locator("#sfClose")
        if close.count() and close.is_visible():close.click()
        p.locator("#newProjectBtn").click()
        assert p.evaluate("()=>window.project.name")== "Unsaved active"
        if second:wait_download_events(p,1)
        p.wait_for_function("()=>qaWrites.length>=1",timeout=10000)
        assert p.evaluate("()=>JSON.parse(localStorage.getItem(qaStorageKey)).name")== "Unsaved active"
        record("pending autosave survives cancellation "+str(second));c.close()

    c,p=open_page(browser,origin);init(p);before=snap(p)
    p.evaluate("""()=>{const native=Document.prototype.querySelectorAll;window.qaNativeQueryAll=native;
      Document.prototype.querySelectorAll=function(s){if(s==='[data-page]')throw Error('QA F04 snapshot failure');return native.call(this,s);};}""")
    click_new_project(p);p.evaluate("()=>{Document.prototype.querySelectorAll=window.qaNativeQueryAll;}")
    unchanged(p,before)
    assert p.evaluate("()=>qaDownloads.length===0 && qaConfirms.length===0")
    assert "QA F04 snapshot failure" in p.locator("#toast").inner_text()
    click_new_project(p);wait_download_events(p,1)
    assert p.evaluate("()=>qaWrites.length===1 && window.project.name==='Proyek baru'")
    record("F04 public view snapshot exception and retry");c.close()

    c,p=open_page(browser,origin);init(p);storyboard_ui(p)
    assert p.locator("#storyboardStatus").is_visible()
    p.locator("#storyboardStatus").evaluate("e=>{e.textContent='QA pending status';}")
    before=snap(p)
    view=p.evaluate("""()=>JSON.stringify({pages:[...document.querySelectorAll('[data-page]')].map(e=>e.hidden),
      nav:[...document.getElementById('stepNav').children].map(e=>[e.hidden,e.classList.contains('active'),e.getAttribute('aria-current')]),
      status:document.getElementById('storyboardStatus').textContent})""")
    p.evaluate("""()=>{const d=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');window.qaInputValueDescriptor=d;
      Object.defineProperty(HTMLInputElement.prototype,'value',{configurable:true,get:d.get,set:function(v){if(this.id==='projectName')throw Error('QA preparation failure');return d.set.call(this,v);}});}""")
    click_new_project(p);p.evaluate("()=>Object.defineProperty(HTMLInputElement.prototype,'value',window.qaInputValueDescriptor)")
    unchanged(p,before)
    assert p.evaluate("""()=>JSON.stringify({pages:[...document.querySelectorAll('[data-page]')].map(e=>e.hidden),
      nav:[...document.getElementById('stepNav').children].map(e=>[e.hidden,e.classList.contains('active'),e.getAttribute('aria-current')]),
      status:document.getElementById('storyboardStatus').textContent})""")==view
    record("C4 failed preparation restores visible storyboard review");c.close()

    c,p=open_page(browser,origin);init(p,False)
    fixture=fresh_project(p,"C4 deferred preview reset",1,4,
      ['<!doctype html><html><head></head><body><canvas></canvas><script>parent.postMessage({qaCycle98SceneExecuted:true},"*");window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||480;c.height=size?.height||854;c.getContext("2d").fillRect(0,0,c.width,c.height);};</script></body></html>'],
      story_mode="story",story_text="Synthetic deferred preview reset.",storyboard_imported=True)
    p.evaluate("()=>{window.qaWrites=[];window.qaSceneExecuted=false;window.addEventListener('message',e=>{if(e.data?.qaCycle98SceneExecuted)window.qaSceneExecuted=true;});}")
    import_project(p,fixture);p.evaluate("()=>qaWrites.length=0");go_step(p,5)
    assert p.locator("#stage iframe").count()==0 and not p.evaluate("()=>window.qaSceneExecuted")
    p.evaluate("""()=>{Storage.prototype.setItem=function(k,v){if(k===qaStorageKey){qaWrites.push(v);throw new DOMException('QA quota','QuotaExceededError');}return qaNativeSet.call(this,k,v);};}""")
    before=snap(p);click_new_project(p)
    assert snap(p)==before and p.evaluate("()=>qaWrites.length")==1
    assert p.locator("#stage iframe").count()==0 and not p.evaluate("()=>window.qaSceneExecuted")
    assert "belum tersimpan permanen" in p.locator("#saveState").inner_text().lower()
    record("C4 failed reset commit restores video view without passive execution");c.close()

    for present,race in ((False,False),(True,False),(True,True)):
        c,p=open_page(browser,origin);init(p,present);before=snap(p)
        payload=json.dumps(fresh_project(p,"File import QA",1,4),ensure_ascii=False)
        p.evaluate("""()=>{const native=File.prototype.text;window.qaNativeFileText=native;window.qaImportStarted=false;
          File.prototype.text=async function(){const raw=await native.call(this);if(this.name==='delayed.json'){window.qaImportStarted=true;
            await new Promise(resolve=>window.qaReleaseImport=resolve);}return raw;};}""")
        p.locator("#importFile").set_input_files({"name":"delayed.json","mimeType":"application/json","buffer":payload.encode("utf-8")})
        p.wait_for_function("()=>window.qaImportStarted===true",timeout=15000);click_new_project(p)
        assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
        if race:
            q=c.new_page();q.goto(origin+"/after/index.html");set_storage_key(q)
            remote=q.evaluate("key=>{const raw=JSON.stringify({...window.project,name:'Actual remote'});localStorage.setItem(key,raw);return raw;}",p.evaluate("()=>window.qaStorageKey"))
            p.wait_for_function("()=>document.getElementById('saveState').textContent.includes('Konflik penyimpanan')",timeout=10000)
            p.evaluate("()=>window.qaReleaseImport()")
            p.wait_for_function("()=>document.getElementById('importFile').value===''",timeout=15000)
            assert p.evaluate("key=>localStorage.getItem(key)",p.evaluate("()=>window.qaStorageKey"))==remote
            assert "Konflik" in p.locator("#saveState").inner_text()
            p.goto("about:blank");p.goto(origin+"/after/index.html")
            assert p.evaluate("()=>window.project.name")=="Actual remote"
            record("U02 real file import detects cross-tab write and preserves remote bytes");q.close()
        else:
            p.evaluate("()=>window.qaReleaseImport()")
            p.wait_for_function("()=>document.getElementById('importFile').value===''",timeout=15000)
            assert p.evaluate("()=>window.project.name")=="File import QA" and p.evaluate("()=>qaWrites.length")==1
            record("U02 delayed file import commits with "+("present" if present else "null")+" baseline")
        p.evaluate("()=>{File.prototype.text=window.qaNativeFileText;}");c.close()

    c,p=open_page(browser,origin);init(p,False);key=p.evaluate("()=>window.qaStorageKey")
    original='{"broken":';p.evaluate("(args)=>localStorage.setItem(args.key,args.raw)",{"key":key,"raw":original})
    p.reload();key=rearm(p);q=c.new_page();q.goto(origin+"/after/index.html");set_storage_key(q)
    remote='{"external":"unparsed bytes"}';q.evaluate("(args)=>localStorage.setItem(args.key,args.raw)",{"key":key,"raw":remote})
    expected_backups={("framecraft-recovery-awal.json",original.encode()),("framecraft-recovery-lokal.json",remote.encode())}
    p.wait_for_function("()=>document.getElementById('saveState').textContent.includes('Konflik penyimpanan')")
    items=[];p.on("download",lambda d:items.append(d));close_style_picker(p);click_project_menu_button(p,"Unduh backup raw awal dan lokal terbaru")
    data=downloads_bytes(p,items,2,"coexistence-read")
    records={(d.suggested_filename,raw) for d,raw in zip(items,data)}
    assert records==expected_backups,("coexistence-read",records)
    p.evaluate("""()=>{qaConfirms.length=0;window.confirm=msg=>{qaConfirms.push(msg);return qaConfirms.length===1;};}""")
    items.clear();close_style_picker(p);click_project_menu_button(p,"Gunakan proyek aktif untuk autosave")
    data=downloads_bytes(p,items,2,"coexistence-cancel")
    records={(d.suggested_filename,raw) for d,raw in zip(items,data)}
    assert records==expected_backups,("coexistence-cancel",records)
    assert p.evaluate("key=>localStorage.getItem(key)",key)==remote
    assert p.evaluate("()=>qaWrites.length")==0
    p.evaluate("""()=>{window.qaNativeCreateObjectURL=URL.createObjectURL.bind(URL);let n=0;
      URL.createObjectURL=b=>{if(++n===2)throw Error('QA second raw backup');return window.qaNativeCreateObjectURL(b);};window.confirm=()=>true;}""")
    items.clear()
    with p.expect_download(timeout=10000):
        close_style_picker(p);click_project_menu_button(p,"Gunakan proyek aktif untuk autosave")
    assert len(items)==1 and p.evaluate("key=>localStorage.getItem(key)",key)==remote and p.evaluate("()=>qaWrites.length")==0
    p.evaluate("""()=>{URL.createObjectURL=window.qaNativeCreateObjectURL;window.qaNativeGet=Storage.prototype.getItem;
      Storage.prototype.getItem=function(k){if(k===qaStorageKey)throw new DOMException('QA read denied','SecurityError');return qaNativeGet.call(this,k);};}""")
    items.clear()
    with p.expect_download(timeout=10000):
        close_style_picker(p);click_project_menu_button(p,"Unduh backup raw awal dan lokal terbaru")
    assert len(items)==1
    p.evaluate("()=>{Storage.prototype.getItem=window.qaNativeGet;window.confirm=()=>true;}")
    items.clear();close_style_picker(p);click_project_menu_button(p,"Gunakan proyek aktif untuk autosave")
    data=downloads_bytes(p,items,2,"coexistence-resolve")
    records={(d.suggested_filename,raw) for d,raw in zip(items,data)}
    writes=p.evaluate("()=>qaWrites.length");stored=p.evaluate("key=>localStorage.getItem(key)",key)
    assert records==expected_backups and writes==1,("U03 explicit resolution",records,writes,stored)
    assert p.locator("#saveState").inner_text()=="Tersimpan lokal"
    record("U03 visible raw recovery cancel, download/read failure and explicit resolution");c.close()

    payload=storyboard_payload()
    c,p=open_page(browser,origin);init(p);issue_p2(p)
    p.evaluate("""()=>Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaReleaseClipboard=resolve)})""")
    before=snap(p);p.locator("#pasteStoryboard").click();p.wait_for_function("()=>typeof window.qaReleaseClipboard==='function'")
    click_new_project(p)
    assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
    p.evaluate("payload=>window.qaReleaseClipboard(payload)",payload)
    p.wait_for_function("()=>document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:') || document.getElementById('clipboardDialog').open",timeout=10000)
    status=p.locator("#storyboardStatus").inner_text();dialog_open=p.locator("#clipboardDialog").evaluate("el=>el.open")
    clip_status=p.locator("#clipStatus").inner_text()
    assert status.startswith("Berhasil:") and not dialog_open,("C4 clipboard read completion",status,clip_status,dialog_open)
    record("C4 real clipboard read blocks reset until paste completes");c.close()

    c,p=open_page(browser,origin);init(p);issue_p2(p);go_step(p,0)
    p.evaluate("""()=>Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:()=>new Promise(resolve=>window.qaReleaseClipboard=resolve)})""")
    p.locator("#creativeStart").click();p.wait_for_function("()=>typeof window.qaReleaseClipboard==='function'")
    p.wait_for_function("key=>localStorage.getItem(key)===JSON.stringify(window.project)",arg=STORAGE_KEY,timeout=10000)
    before=snap(p)
    assert before["active"]==before["raw"],("C4 clipboard write fixture not durably saved",before)
    click_new_project(p)
    current=snap(p);reset_toast=p.locator("#toast").inner_text()
    assert current==before,("C4 clipboard write reset changed state",current,before)
    assert reset_toast.startswith("Selesaikan atau batalkan proses aktif"),("C4 clipboard write reset guard",reset_toast)
    p.evaluate("()=>window.qaReleaseClipboard()");p.wait_for_timeout(100);click_new_project(p);wait_download_events(p,1)
    record("C4 real clipboard write blocks reset until copy completes");c.close()

    c,p=open_page(browser,origin);init(p)
    p.evaluate("""()=>{const native=window.createImageBitmap;window.qaNativeCreateImageBitmap=native;
      window.createImageBitmap=async file=>{await new Promise(resolve=>window.qaReleaseImage=resolve);return native(file);};}""")
    png=base64.b64decode(p.evaluate("""()=>{const c=document.createElement('canvas');c.width=c.height=4;const g=c.getContext('2d');
      g.fillStyle='#203040';g.fillRect(0,0,4,4);return c.toDataURL('image/png').split(',')[1];}"""))
    before=snap(p);p.locator("#envFile").set_input_files({"name":"qa.png","mimeType":"image/png","buffer":png})
    p.wait_for_function("()=>typeof window.qaReleaseImage==='function'");click_new_project(p)
    assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
    p.evaluate("()=>window.qaReleaseImage()");p.wait_for_function("()=>!document.getElementById('envThumb').hidden",timeout=15000)
    record("C4 environment image decode blocks reset through visible picker");c.close()

    scene='<!doctype html><html><head></head><body><canvas></canvas><script>window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||480;c.height=size?.height||854;c.getContext("2d").fillRect(0,0,c.width,c.height);};</script></body></html>'
    c,p=open_page(browser,origin);fixture=fresh_project(p,"Export busy",1,10,[scene])
    import_project(p,fixture);go_step(p,5);p.locator("#videoEngine").select_option("webcodecs")
    p.locator("#videoFormat").select_option("mp4");p.locator("#videoResolution").select_option("854");p.locator("#videoFPS").select_option("24")
    p.evaluate("""()=>{let first=true;VideoEncoder.isConfigSupported=()=>first?(first=false,new Promise(resolve=>window.qaReleaseEncoder=resolve)):Promise.resolve({supported:false});}""")
    before=snap(p);p.locator("#downloadVideoBtn").click();p.wait_for_function("()=>typeof window.qaReleaseEncoder==='function'")
    assert p.locator("#cancelVideoBtn").is_visible();click_new_project(p)
    assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
    p.locator("#cancelVideoBtn").click();p.evaluate("()=>window.qaReleaseEncoder({supported:false})")
    p.wait_for_function("()=>document.getElementById('cancelVideoBtn').hidden",timeout=30000)
    record("C4 active export blocks reset and cancels through visible controls");c.close()

    c,p=open_page(browser,origin);fixture=fresh_project(p,"Framecheck busy",12,2,[scene]*12)
    import_project(p,fixture);go_step(p,5)
    readiness=p.locator("#exportReadiness")
    if not readiness.evaluate("el=>el.open"):readiness.locator(":scope > summary").click()
    before=snap(p);p.locator("#checkFramesBtn").click()
    p.wait_for_function("()=>!document.getElementById('cancelFramesBtn').hidden")
    click_new_project(p)
    assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
    p.locator("#cancelFramesBtn").click();p.wait_for_function("()=>document.getElementById('cancelFramesBtn').hidden",timeout=30000)
    record("C4 frame readiness check blocks reset until visible cancel");c.close()

    for kind in ("device-audit","probe"):
        c,p=open_page(browser,origin);fixture=fresh_project(p,"Device busy",1,2,[scene])
        import_project(p,fixture);go_step(p,5);p.locator("#videoEngine").select_option("webcodecs")
        p.locator("#videoFormat").select_option("mp4");p.locator("#videoResolution").select_option("854");p.locator("#videoFPS").select_option("24")
        if kind=="device-audit":
            details=p.locator("#fcDeviceAudit")
            if not details.evaluate("el=>el.open"):details.locator("summary").click()
            p.evaluate("""()=>{let first=true;VideoEncoder.isConfigSupported=()=>first?(first=false,new Promise(resolve=>window.qaReleaseAudit=resolve)):Promise.resolve({supported:false});}""")
            p.locator("#fcAuditRun").click();p.wait_for_function("()=>!document.getElementById('fcAuditCancel').hidden")
        else:
            p.evaluate("""()=>{let first=true;VideoEncoder.isConfigSupported=()=>first?(first=false,new Promise(resolve=>window.qaReleaseProbe=resolve)):Promise.resolve({supported:false});}""")
            p.locator("#probeDeviceBtn").click();p.wait_for_function("()=>document.getElementById('probeDeviceBtn').disabled")
        before=snap(p);click_new_project(p)
        assert snap(p)==before and p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
        if kind=="device-audit":
            p.locator("#fcAuditCancel").click();p.evaluate("()=>window.qaReleaseAudit({supported:false})")
            p.wait_for_function("()=>document.getElementById('fcAuditCancel').hidden",timeout=30000)
        else:
            p.evaluate("()=>window.qaReleaseProbe({supported:false})")
            p.wait_for_function("()=>!document.getElementById('probeDeviceBtn').disabled",timeout=15000)
        record("C4 "+kind+" busy guard via visible controls");c.close()

    c,p=open_page(browser,origin);init(p,content=False);fixture=fresh_project(p,"Playback busy",1,10,[scene])
    import_project(p,fixture);go_step(p,5);before=snap(p);p.locator("#scenePlayBtn").click()
    assert "pause" in p.locator("#scenePlayBtn").inner_text().lower()
    p.wait_for_function("start=>Number(document.getElementById('seek').value)>start",arg=before["globalTime"],timeout=3000)
    click_new_project(p)
    after=snap(p)
    assert after["active"]==before["active"] and after["raw"]==before["raw"],("playback reset changed project or durable bytes",after,before)
    stable_keys=("step","selected","batchIndex")
    assert {k:after[k] for k in stable_keys}=={k:before[k] for k in stable_keys},("playback reset changed stable view state",after,before)
    assert after["globalTime"]>before["globalTime"],("playback timeline did not continue during blocked reset",after,before)
    assert "pause" in p.locator("#scenePlayBtn").inner_text().lower()
    assert p.locator("#toast").inner_text().startswith("Selesaikan atau batalkan proses aktif")
    assert p.evaluate("()=>window.qaDownloads.length")==0
    p.locator("#stopBtn").click();click_new_project(p);wait_download_events(p,1)
    assert p.evaluate("()=>window.qaDownloads.length")==1
    assert p.evaluate("()=>window.project.name")=="Proyek baru"
    record("C4 playback blocks reset until visible Stop");c.close()

    c,p=open_page(browser,origin);init(p);issue_p2(p)
    p.evaluate("""()=>Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>Promise.reject(new DOMException('permission denied','NotAllowedError'))})""")
    p.wait_for_function("key=>localStorage.getItem(key)===JSON.stringify(window.project)",arg=STORAGE_KEY,timeout=10000)
    before=snap(p)
    assert before["active"]==before["raw"],("C4 clipboard fallback fixture not durably saved",before)
    p.locator("#pasteStoryboard").click();p.wait_for_function("()=>document.getElementById('clipboardDialog').open")
    p.locator(".project-menu summary").evaluate("(el)=>el.click()")
    assert p.locator(".project-menu").evaluate("el=>el.open") and p.evaluate("()=>document.getElementById('clipboardDialog').open")
    p.locator("#newBtn").evaluate("(el)=>el.click()")
    after=snap(p);toast_text=p.locator("#toast").inner_text()
    assert after==before,("clipboard modal reset changed project/view state",after,before)
    assert toast_text.startswith("Selesaikan atau batalkan proses aktif"),("clipboard modal reset guard toast missing",toast_text)
    assert p.evaluate("()=>window.qaDownloads.length")==0
    p.locator("#clipClose").click();click_new_project(p);wait_download_events(p,1)
    assert p.evaluate("()=>window.qaDownloads.length")==1
    assert p.evaluate("()=>window.project.name")=="Proyek baru"
    record("C4 clipboard fallback dialog blocks reset until closed");c.close()

    for name in ("Proyek baru","<img src=x onerror=alert(1)>"):
        c,p=open_page(browser,origin);init(p);open_advanced_settings(p);p.locator("#projectName").fill(name)
        p.wait_for_function("()=>document.getElementById('saveState').textContent==='Tersimpan lokal'",timeout=10000)
        p.reload();toast=p.locator("#toast")
        expected="Proyek sebelumnya dibuka otomatis." if name=="Proyek baru" else "Proyek sebelumnya dibuka otomatis: "+name+"."
        assert toast.is_visible() and toast.inner_text()==expected and toast.locator("img").count()==0
        p.wait_for_timeout(4100);p.evaluate("()=>window.dispatchEvent(new Event('focus'))")
        go_step(p,1);go_step(p,0);assert toast.is_hidden()
        record("C5 generic or escaped restore status "+("generic" if name=="Proyek baru" else "escaped"));c.close()

    c,p=open_page(browser,origin);key=init(p);raw=p.evaluate("key=>localStorage.getItem(key)",key)
    q=c.new_page();script="(()=>{const key="+json.dumps(key)+";const native=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(k===key)throw new DOMException('QA deny read','SecurityError');return native.call(this,k);};})();"
    q.add_init_script(script);q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.goto(origin+"/after/index.html")
    assert "Status backup lokal belum diketahui" in q.locator("#saveState").inner_text()
    assert "Proyek sebelumnya dibuka otomatis" not in q.locator("#toast").inner_text()
    click_new_project(q);assert p.evaluate("key=>localStorage.getItem(key)",key)==raw
    record("C5 denied startup read and visible reset preserve prior durable bytes");c.close()

    for w,h in ((1280,800),(1440,900),(360,800),(390,844)):
        metrics={};prompts={}
        for tag in ("before","visual-base","after"):
            c,p=open_page(browser,origin,tag,(w,h));storyboard_ui(p,full=True)
            p.evaluate("""()=>{window.qaCopied='';Object.defineProperty(navigator,'clipboard',{configurable:true,
              value:{readText:async()=>'',writeText:async text=>{window.qaCopied=text;}}});}""")
            copy=p.locator("#copyStoryboard");metrics[tag]=style(p,"#pasteStoryboard")
            copy.focus();copy.press("Enter");p.wait_for_function("()=>window.qaCopied.length>0")
            prompts[tag]=p.evaluate("()=>window.qaCopied")
            if tag=="after":
                copy.focus();p.keyboard.press("Tab");p.keyboard.press("Shift+Tab")
                assert copy.evaluate("e=>e===document.activeElement && e.matches(':focus-visible')")
                assert copy.evaluate("e=>parseFloat(getComputedStyle(e).outlineWidth)>=2")
                copy.evaluate("e=>e.disabled=true");assert copy.is_disabled();copy.evaluate("e=>e.disabled=false")
                p.emulate_media(reduced_motion="reduce");copy.hover();p.wait_for_timeout(120)
                assert style(p,"#copyStoryboard")["transform"]=="none"
                go_step(p,0);p.locator("#newProjectBtn").focus();p.keyboard.press("Tab");p.keyboard.press("Shift+Tab")
                assert p.locator("#newProjectBtn").evaluate("e=>e.matches(':focus-visible')")
            go_step(p,2)
            old_name=p.locator("#projectName").input_value()
            paste_storyboard_ui(p,storyboard_payload())
            assert p.locator("#storyboardStatus").inner_text().startswith("Berhasil:")
            go_step(p,3)
            scene_items=p.locator("#sceneList .scene")
            assert scene_items.count()==5
            first=scene_items.nth(0)
            assert first.locator(".detail strong").inner_text()=="QA scene 1"
            assert first.locator(".detail .muted").inner_text()=="12s"
            first.click()
            assert p.locator("#sceneName").input_value()=="QA scene 1"
            assert p.locator("#description").input_value()=="A visible action"
            assert p.locator("#durationPreset").input_value()=="Custom"
            assert p.locator("#duration").input_value()=="12"
            assert p.locator("#projectName").input_value()==old_name
            go_step(p,5)
            assert p.locator("#totalDuration").inner_text()=="60.0 detik"
            go_step(p,2)
            assert p.locator("#stage iframe").count()==0
            p.screenshot(path=str(OUT/(tag+"-"+str(w)+"-storyboard.png")),animations="disabled");c.close()
        original="Preserve the chosen narrative and language."
        addition=" Keep its human, conversational voice in every scene narration; do not formalize, flatten, or turn it into bullet points."
        assert prompts["before"].count(original)==1
        prefix,_,suffix=prompts["before"].partition(original)
        assert prompts["after"]==prefix+original+addition+suffix
        assert metrics["visual-base"]==metrics["after"]
        record("C5/polish keyboard focus reduced motion secondary/copy/paste/prompt parity "+str(w),
          prompt_sha256=hashlib.sha256(prompts["after"].encode()).hexdigest())

try:
    with tempfile.TemporaryDirectory() as td:
        root=pathlib.Path(td)
        for tag,content in [("before",git("show",BASE+":index.html")),("integrated-base",git("show","8b7698939a22baa91d246e64029bfce2c1f07931:index.html")),("visual-base",git("show",VISUAL_BASE+":index.html")),("after",pathlib.Path("index.html").read_bytes())]:
            (root/tag).mkdir();(root/tag/"index.html").write_bytes(content)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=td))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chromium");r["browser"]=browser.version
            # Baseline and candidate computed style, same viewport and mode. No fake screenshot comparison.
            for w,h in [(1280,800),(1440,900),(360,800),(390,844)]:
                metrics={}
                for tag in ["before","visual-base","after"]:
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
                open_advanced_settings(tab)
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
            external_raw=p.evaluate("""()=>{const raw=JSON.stringify({...project,name:'External focus change'});qaNativeSet.call(localStorage,qaStorageKey,raw);window.dispatchEvent(new Event('focus'));return raw;}""")
            assert "Konflik penyimpanan" in p.locator("#saveState").inner_text()
            assert p.evaluate("raw=>localStorage.getItem(qaStorageKey)===raw && qaWrites.length===0",external_raw)
            record("focus recheck detects raw mismatch without storage event through public UI; durable bytes unchanged and no overwrite");c.close()
            c,p=open_page(browser,origin);init(p);p.reload()
            assert "Proyek sebelumnya dibuka otomatis: QA active" in p.locator("#toast").inner_text()
            assert p.evaluate("document.getElementById('toast').getAttribute('role')")== "status"
            p.wait_for_timeout(4100);assert p.locator("#toast").is_hidden()
            record("meaningful successful restore toast four seconds");c.close()
            c,p=open_page(browser,origin);p.evaluate("localStorage.setItem(qaStorageKey,'{corrupt')");p.reload()
            set_storage_key(p)
            close_picker=p.locator("#sfClose")
            if close_picker.is_visible():
                close_picker.click()
            p_menu=p.locator("details.project-menu")
            if not p_menu.evaluate("(el)=>el.open"):
                p_menu.locator("summary").click()
            assert "Backup raw lokal dilindungi" in p.locator("#saveState").inner_text()
            assert p.get_by_role("button",name="Unduh backup lokal bermasalah",exact=True).is_visible()
            assert p.get_by_role("button",name="Gunakan proyek aktif untuk autosave",exact=True).is_visible()
            assert "Proyek sebelumnya dibuka otomatis" not in p.locator("#toast").inner_text()
            assert p.evaluate("localStorage.getItem(qaStorageKey)==='{corrupt'")
            click_new_project(p);assert p.evaluate("localStorage.getItem(qaStorageKey)==='{corrupt'")
            record("corrupt restore exposes protected-backup UI, suppresses success toast and preserves exact durable bytes after reset action");c.close()
            # R52-QA04 actual browser A/B/C: old baseline, accepted #98 base, candidate.
            # Reproduce a controlled queued timer overwriting raw only on old baseline.
            # Report synthetic hashes/operand equality, never raw contents.
            for tag in ("before","integrated-base","after"):
                c,p=open_page(browser,origin,tag)
                p.locator("#creativeAdvanced summary").click()
                p.evaluate("""()=>{window.qaWrites=0;const native=Storage.prototype.setItem;
                  Storage.prototype.setItem=function(k,v){if(k===qaStorageKey)qaWrites++;return native.call(this,k,v)};
                  addEventListener('storage',e=>e.stopImmediatePropagation(),true);}""")
                open_advanced_settings(p)
                p.locator("#projectName").fill("QA previous writer")
                p.wait_for_function("""()=>{try{return JSON.parse(localStorage.getItem(qaStorageKey)).name==='QA previous writer'}catch{return false}}""",timeout=5000)
                assert p.evaluate("qaWrites===1")
                p.evaluate("qaWrites=0")
                q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.goto(origin+"/"+tag+"/index.html");set_storage_key(q)
                p.bring_to_front()
                open_advanced_settings(p)
                p.locator("#projectName").fill("QA stale timer")
                assert p.locator("#saveState").inner_text()=="Menyimpan…"
                raw='{"synthetic-broken":'
                q.evaluate("raw=>localStorage.setItem(qaStorageKey,raw)",raw)
                p.wait_for_function("()=>window.qaWrites>0||document.getElementById('saveState').textContent.includes('Konflik')",timeout=5000)
                actual=q.evaluate("localStorage.getItem(qaStorageKey)");writes=p.evaluate("qaWrites")
                same=actual==raw
                assert same==(tag!="before") and (writes==0)==(tag!="before"),(tag,same,writes)
                if tag!="before":assert "Konflik" in p.locator("#saveState").inner_text() and p.evaluate("qaWrites===0")
                else:assert json.loads(actual)["name"]=="QA stale timer"
                record("R52-QA04 real browser debounce autosave differential "+tag,expected_sha256=hashlib.sha256(raw.encode()).hexdigest(),actual_sha256=hashlib.sha256(actual.encode()).hexdigest(),rawEqual=same,oldWriterWrites=writes,expected_old_exposure=tag=="before")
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
