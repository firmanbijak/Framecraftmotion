"""Cycle98 reset protection + scoped storyboard computed-style evidence. Local synthetic QA."""
import functools,hashlib,http.server,json,pathlib,re,subprocess,tempfile,threading,traceback
from playwright.sync_api import sync_playwright

BASE="a9c657aba664b54aaf653a730e7cbaf7349351ab"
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
def style(page,sel):
    return page.locator(sel).evaluate("""e=>{const s=getComputedStyle(e);return {bg:s.backgroundColor,color:s.color,border:s.borderTopColor,shadow:s.boxShadow,transform:s.transform,height:e.getBoundingClientRect().height,disabled:e.disabled}}""")
def init(page,content=True):
    page.evaluate("""content=>{if(content){project.name='QA active';project.creative.brief='Backup this active project';project.scenes[0].description='Original visual';refresh();save();}window.qaWrites=[];window.qaDownloads=[];window.qaConfirms=[];window.qaNativeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)qaWrites.push(v);return qaNativeSet.call(this,k,v)};window.qaNativeDownload=download;download=(n,c,t)=>qaDownloads.push({n,c,t});window.confirm=msg=>{qaConfirms.push(msg);return true;};}""",content)
def snap(page):
    return page.evaluate("""()=>({active:JSON.stringify(project),raw:localStorage.getItem(KEY),step:uxStep,selected,globalTime,batchIndex})""")
def unchanged(page,before):
    assert snap(page)==before,(snap(page),before)
    assert page.evaluate("qaWrites.length")==0
def open_page(browser,origin,path="after",viewport=(1280,800)):
    c=browser.new_context(viewport={"width":viewport[0],"height":viewport[1]})
    p=c.new_page();p.on("pageerror",lambda e:r["page_errors"].append(str(e)))
    p.goto(origin+"/"+path+"/index.html",wait_until="load")
    return c,p
try:
    with tempfile.TemporaryDirectory() as td:
        root=pathlib.Path(td)
        for tag,content in [("before",git("show",BASE+":index.html")),("after",pathlib.Path("index.html").read_bytes())]:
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
                    p.evaluate("""()=>{project.creative.mode='manual';project.storyMode='story';project.storyText='Storyboard QA';syncCreative();goStep(2,false)}""")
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
            p.evaluate("requestNewProject()");assert p.evaluate("qaWrites.length===1 && qaConfirms.length===0 && qaDownloads.length===0 && uxStep===0")
            p.reload();assert p.evaluate("document.getElementById('toast').hidden && project.name==='Proyek baru'")
            record("blank reset single write and no restore toast; shared entrypoints");c.close()
            for second in [False,True]:
                c,p=open_page(browser,origin);init(p);before=snap(p)
                p.evaluate("""second=>{window.confirm=msg=>{qaConfirms.push(msg);return second&&qaConfirms.length===1};document.getElementById('newProjectBtn').click()}""",second)
                unchanged(p,before);assert p.evaluate("qaDownloads.length")==int(second)
                record("cancel second confirmation" if second else "cancel first confirmation");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            p.evaluate("document.getElementById('newBtn').click()")
            assert p.evaluate("qaWrites.length===1 && qaConfirms.length===2 && qaDownloads.length===1 && uxStep===0")
            assert p.evaluate("parseProjectRaw(qaDownloads[0].c).creative.brief")== "Backup this active project"
            assert p.evaluate("project.name==='Proyek baru' && localStorage.getItem(KEY)===qaWrites[0]")
            p.reload();assert p.evaluate("project.name==='Proyek baru' && document.getElementById('toast').hidden")
            record("menu reset exact active backup roundtrip; single durable write; blank reload");c.close()
            for failure in ["download","ui","quota"]:
                c,p=open_page(browser,origin);init(p);before=snap(p)
                p.evaluate("""failure=>{if(failure==='download')download=()=>{throw Error('QA download failure')};if(failure==='ui'){const orig=refresh;let once=true;refresh=()=>{if(once){once=false;throw Error('QA UI failure')}return orig()};}if(failure==='quota')Storage.prototype.setItem=function(k,v){if(k===KEY){qaWrites.push(v);throw new DOMException('QA quota','QuotaExceededError')}return qaNativeSet.call(this,k,v)};requestNewProject()}""",failure)
                assert snap(p)==before
                assert p.evaluate("qaWrites.length")==int(failure=="quota")
                assert "gagal" in p.locator("#toast").inner_text()
                if failure=="quota":assert p.evaluate("storageLocked()")
                record("failed "+failure+" preserves active and exact durable bytes; no rollback write");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            p.evaluate("projectIO=1;requestNewProject();projectIO=0");unchanged(p,before)
            record("in-flight project IO blocks reset");c.close()
            c,p=open_page(browser,origin);init(p);before=snap(p)
            q=c.new_page();q.goto(origin+"/after/index.html");q.evaluate("project.name='Other tab';save()")
            p.wait_for_function("storageConflict");remote=q.evaluate("localStorage.getItem(KEY)")
            p.evaluate("project.name='Unsaved stale';scheduleSave();save();window.dispatchEvent(new PageTransitionEvent('pagehide'));requestNewProject()")
            assert p.evaluate("localStorage.getItem(KEY)")==remote and p.evaluate("qaWrites.length===0 && storageLocked()")
            assert "Konflik" in p.locator("#saveState").inner_text()
            p.evaluate("document.getElementById('resetStorageBtn').click()")
            assert p.evaluate("!storageLocked() && qaWrites.length===1 && JSON.parse(localStorage.getItem(KEY)).name==='Unsaved stale'")
            record("real same-origin two-tab conflict blocks autosave/pagehide/reset; explicit resolution");c.close()
            c,p=open_page(browser,origin);init(p)
            p.evaluate("""()=>{qaNativeSet.call(localStorage,KEY,JSON.stringify({...project,name:'External focus change'}));window.dispatchEvent(new Event('focus'));}""")
            assert p.evaluate("storageConflict && qaWrites.length===0")
            record("focus recheck detects raw mismatch without storage event");c.close()
            c,p=open_page(browser,origin);init(p);p.reload()
            assert "Proyek sebelumnya dibuka otomatis: QA active" in p.locator("#toast").inner_text()
            assert p.evaluate("document.getElementById('toast').getAttribute('role')")== "status"
            p.wait_for_timeout(4100);assert p.locator("#toast").is_hidden()
            record("meaningful successful restore toast four seconds");c.close()
            c,p=open_page(browser,origin);p.evaluate("localStorage.setItem(KEY,'{corrupt')");p.reload()
            assert p.evaluate("storageLocked() && recoveryRaw==='{corrupt'")
            assert "Proyek sebelumnya dibuka otomatis" not in p.locator("#toast").inner_text()
            p.evaluate("requestNewProject()");assert p.evaluate("localStorage.getItem(KEY)==='{corrupt'")
            record("corrupt restore protects bytes and suppresses success toast");c.close()
            browser.close()
        server.shutdown()
    assert not r["page_errors"],r["page_errors"]
    r["status"]="PASS"
except Exception:
    r["error"]=traceback.format_exc()
finally:
    (OUT/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2));print(json.dumps({"summary":r},ensure_ascii=False),flush=True)
if r["status"]!="PASS":raise SystemExit(1)
