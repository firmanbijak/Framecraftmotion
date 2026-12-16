"""Cycle98 public-UI regression: storyboard affordance, durable reset and conflict guards."""
import hashlib, http.server, io, json, pathlib, subprocess, tarfile, tempfile, threading, traceback
from functools import partial
from playwright.sync_api import sync_playwright

BASE="1d6a2b784115e2e7a8c0921623da447289e15507"
KEY="framecraft-v45-creative"
OUT=pathlib.Path("evidence/cycle98")
OUT.mkdir(parents=True,exist_ok=True)
result={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
        "base":BASE,"cases":[],"page_errors":[],"status":"FAIL"}

def record(name,**data):
    row={"name":name,"status":"PASS",**data}
    result["cases"].append(row)
    print(json.dumps({"case":row},ensure_ascii=False),flush=True)

def materialize_snapshot(destination,sha):
    paths=["index.html"]
    for directory in ("js","v8"):
        check=subprocess.run(["git","cat-file","-e",f"{sha}:{directory}"],capture_output=True)
        if check.returncode==0:
            paths.append(directory)
    archive=subprocess.check_output(["git","archive","--format=tar",sha,*paths])
    with tarfile.open(fileobj=io.BytesIO(archive),mode="r:") as bundle:
        bundle.extractall(destination)

def contrast(a,b):
    def lum(color):
        import re
        rgb=[float(x) for x in re.findall(r"[\d.]+",color)[:3]]
        vals=[x/255 for x in rgb]
        vals=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in vals]
        return sum(w*x for w,x in zip((.2126,.7152,.0722),vals))
    x,y=sorted((lum(a),lum(b)))
    return (y+.05)/(x+.05)

def style(page,selector):
    return page.locator(selector).evaluate("""e=>{
      const s=getComputedStyle(e),r=e.getBoundingClientRect();
      return {bg:s.backgroundColor,color:s.color,border:s.borderTopColor,shadow:s.boxShadow,
        transform:s.transform,height:r.height,disabled:e.disabled};
    }""")

def go_step(page,index):
    button=page.locator("#stepNav button").nth(index)
    button.focus()
    button.press("Enter")
    page.wait_for_function(
        "i=>[...document.querySelectorAll('#stepNav button')].findIndex(x=>x.getAttribute('aria-current')==='step')===i",
        arg=index,timeout=5000)

def prepare_storyboard(page):
    page.locator("#narrativeMode").select_option("manual")
    page.locator("#storyText").wait_for(state="visible")
    page.locator("#storyText").fill("Storyboard QA: sebuah karakter menemukan cahaya, menoleh, lalu melangkah maju.")
    go_step(page,2)
    # makeStoryboard/storyboardOutput are intentionally hidden legacy controls;
    # the public copy affordance remains visible in the storyboard workflow.
    button=page.locator("#copyStoryboard")
    assert button.is_visible() and button.is_enabled()
    return button

def install_storage_probe(page):
    page.add_init_script("""(()=>{
      const key='framecraft-v45-creative',native=Storage.prototype.setItem;
      window.qaWrites=[];
      Storage.prototype.setItem=function(k,v){
        if(k===key)window.qaWrites.push(v);
        return native.call(this,k,v);
      };
    })();""")

def raw_project(page):
    return page.evaluate("localStorage.getItem('framecraft-v45-creative')")

def stored_name(page):
    return page.evaluate("""()=>{
      const raw=localStorage.getItem('framecraft-v45-creative');
      if(!raw)return null;
      try{return JSON.parse(raw).name||null}catch(_){return null}
    }""")

def make_active(page,name="QA active"):
    go_step(page,0)
    page.locator("#creativeBrief").fill(name)
    page.wait_for_function(
        "name=>{try{return JSON.parse(localStorage.getItem('framecraft-v45-creative')||'{}').creative.brief===name}catch(_){return false}}",
        arg=name,timeout=10000)
    page.evaluate("window.qaWrites.length=0")
    return raw_project(page)

def reset_via_ui(page,answers):
    dialogs=[]
    downloads=[]
    def on_dialog(dialog):
        dialogs.append(dialog.message)
        answer=answers[len(dialogs)-1] if len(dialogs)<=len(answers) else False
        if answer:dialog.accept()
        else:dialog.dismiss()
    page.on("dialog",on_dialog)
    page.on("download",lambda item:downloads.append(item.suggested_filename))
    page.locator("#newProjectBtn").click()
    page.wait_for_timeout(250)
    page.remove_listener("dialog",on_dialog)
    return dialogs,downloads

def close_style_gallery(page):
    close=page.locator("#sfClose")
    if close.count() and close.is_visible():
        close.click()
        page.wait_for_function("document.querySelector('.sf-gallery').hidden",timeout=5000)

def launch_page(browser,origin,path,viewport=(1280,800),probe=False):
    context=browser.new_context(viewport={"width":viewport[0],"height":viewport[1]},accept_downloads=True)
    page=context.new_page()
    page.on("pageerror",lambda error:result["page_errors"].append(str(error)))
    if probe:install_storage_probe(page)
    page.goto(origin+"/"+path+"/index.html",wait_until="load")
    page.locator("#stepNav button").first.wait_for()
    if probe:
        # Style Studio opens as a modal picker for active-style projects.
        # Close it via its visible close control before testing project reset UI.
        close_style_gallery(page)
    return context,page

try:
    with tempfile.TemporaryDirectory() as temporary:
        root=pathlib.Path(temporary)
        (root/"before").mkdir()
        (root/"after").mkdir()
        materialize_snapshot(root/"before",BASE)
        materialize_snapshot(root/"after",result["tested_sha"])
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),partial(http.server.SimpleHTTPRequestHandler,directory=temporary))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(channel="chromium")
            result["browser"]=browser.version

            # Same public UI workflow and viewport on baseline and candidate.
            for width,height in ((1280,800),(1440,900),(360,800),(390,844)):
                metrics={}
                for tag in ("before","after"):
                    context,page=launch_page(browser,origin,tag,(width,height))
                    button=prepare_storyboard(page)
                    measured=style(page,"#copyStoryboard")
                    measured["contrast"]=contrast(measured["color"],measured["bg"])
                    measured["classes"]=button.get_attribute("class")
                    assert measured["contrast"]>=4.5,measured
                    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),measured
                    page.screenshot(path=str(OUT/f"{tag}-{width}-storyboard.png"),animations="disabled")
                    metrics[tag]=measured
                    if tag=="after":
                        assert "primary" in measured["classes"].split() and measured["bg"]=="rgb(169, 154, 248)",measured
                        button.hover()
                        page.wait_for_timeout(200)
                        hover=style(page,"#copyStoryboard")
                        assert hover["transform"]=="matrix(1, 0, 0, 1, 0, -2)",hover
                        page.mouse.down()
                        page.wait_for_timeout(250)  # let the 120–180ms press transition settle
                        pressed=style(page,"#copyStoryboard")
                        page.mouse.up()
                        assert pressed["transform"] in ("matrix(1, 0, 0, 1, 0, 0)","none"),pressed
                    context.close()
                assert "primary" not in metrics["before"]["classes"].split()
                assert metrics["before"]["bg"]!=metrics["after"]["bg"],metrics
                record(f"public storyboard copy contrast/hover/responsive {width}x{height}",**metrics)

            # Blank reset: no confirmation or download, one durable write.
            context,page=launch_page(browser,origin,"after",probe=True)
            page.locator("#newProjectBtn").wait_for(state="visible")
            assert page.locator("#newProjectBtn").bounding_box()["height"]>=44
            go_step(page,1)
            assert page.locator("#newProjectBtn").is_hidden()
            page.locator("#stepNav button").nth(0).click()
            assert page.locator("#newProjectBtn").is_visible()
            page.evaluate("window.qaWrites.length=0")
            dialogs,downloads=reset_via_ui(page,[True,True])
            assert not dialogs and not downloads
            assert stored_name(page)=="Proyek baru" and page.evaluate("qaWrites.length===1")
            page.reload(wait_until="load")
            assert page.locator("#projectName").input_value()=="Proyek baru"
            record("blank reset through visible button: one write, no confirmation/download, reload restored")
            context.close()

            # Meaningful project: first-confirm cancellation preserves exact bytes.
            for answers,label,expected_downloads in (
                ([False],"cancel first backup consent",0),
                ([True,False],"cancel final reset consent",1),
                ([True,True],"commit reset after both consents",1),
            ):
                context,page=launch_page(browser,origin,"after",probe=True)
                before=make_active(page)
                dialogs,downloads=reset_via_ui(page,answers)
                assert len(dialogs)==len(answers),(dialogs,answers)
                assert len(downloads)==expected_downloads,(downloads,expected_downloads)
                if answers==[True,True]:
                    page.wait_for_function("document.getElementById('projectName').value==='Proyek baru'")
                    assert stored_name(page)=="Proyek baru" and page.evaluate("qaWrites.length===1")
                else:
                    assert page.locator("#creativeBrief").input_value()==label.replace("cancel first backup consent","QA active").replace("cancel final reset consent","QA active")
                    assert raw_project(page)==before and page.evaluate("qaWrites.length===0")
                record(label,dialogs=len(dialogs),downloads=downloads,writes=page.evaluate("qaWrites.length"))
                context.close()

            # Backup download failure must abort before any durable reset write.
            context,page=launch_page(browser,origin,"after",probe=True)
            before=make_active(page,"Download failure")
            page.evaluate("""()=>{
              const native=HTMLAnchorElement.prototype.click;
              HTMLAnchorElement.prototype.click=function(){
                if((this.download||'').endsWith('-backup.json'))throw new Error('QA simulated backup download failure');
                return native.call(this);
              };
            }""")
            dialogs,downloads=reset_via_ui(page,[True])
            assert len(dialogs)==1 and not downloads
            assert raw_project(page)==before and page.evaluate("qaWrites.length===0")
            assert page.locator("#creativeBrief").input_value()=="Download failure"
            assert "gagal" in page.locator("#toast").inner_text().lower()
            record("backup download failure preserves old project and storage")
            context.close()

            # A quota failure at the single commit point must restore the old view
            # and never write a rollback value over the original bytes.
            context,page=launch_page(browser,origin,"after",probe=True)
            before=make_active(page,"Quota failure")
            page.evaluate("""()=>{
              const native=Storage.prototype.setItem;window.qaQuotaAttempts=0;
              Storage.prototype.setItem=function(k,v){
                if(k==='framecraft-v45-creative'){
                  window.qaQuotaAttempts++;
                  throw new DOMException('QA quota failure','QuotaExceededError');
                }
                return native.call(this,k,v);
              };
            }""")
            dialogs,downloads=reset_via_ui(page,[True,True])
            assert len(dialogs)==2 and len(downloads)==1,(dialogs,downloads)
            assert raw_project(page)==before
            assert page.evaluate("qaQuotaAttempts===1")
            assert page.locator("#creativeBrief").input_value()=="Quota failure"
            assert page.locator("#newProjectBtn").is_visible()
            assert "gagal" in page.locator("#toast").inner_text().lower()
            record("quota failure at reset commit restores old project without rollback write",
                   dialogs=len(dialogs),downloads=downloads,quota_attempts=page.evaluate("qaQuotaAttempts"))
            context.close()

            # Corrupt raw backup remains byte-identical; reset fails closed.
            context,page=launch_page(browser,origin,"after",probe=True)
            page.evaluate("localStorage.setItem('framecraft-v45-creative','{corrupt')")
            page.reload(wait_until="load")
            close_style_gallery(page)
            page.evaluate("window.qaWrites.length=0")
            corrupt=raw_project(page)
            page.locator("#newProjectBtn").click()
            page.wait_for_function("!document.getElementById('toast').hidden")
            assert raw_project(page)==corrupt and page.evaluate("qaWrites.length===0")
            assert "Backup" in page.locator("#toast").inner_text() or "lokal" in page.locator("#toast").inner_text().lower()
            record("corrupt restore is protected; visible reset cannot overwrite raw bytes")
            context.close()

            # Two real same-origin tabs: remote write blocks stale reset.
            context,page=launch_page(browser,origin,"after",probe=True)
            make_active(page,"Local A")
            other=context.new_page()
            other.on("pageerror",lambda error:result["page_errors"].append(str(error)))
            other.goto(origin+"/after/index.html",wait_until="load")
            close_style_gallery(other)
            other.locator("#creativeBrief").fill("Remote B")
            other.wait_for_function("JSON.parse(localStorage.getItem('framecraft-v45-creative')||'{}').creative.brief==='Remote B'")
            remote=raw_project(other)
            page.wait_for_function("document.getElementById('saveState').textContent.toLowerCase().includes('konflik')",timeout=10000)
            page.evaluate("window.qaWrites.length=0")
            page.locator("#newProjectBtn").click()
            page.wait_for_function("!document.getElementById('toast').hidden")
            assert raw_project(page)==remote
            assert page.evaluate("JSON.parse(localStorage.getItem('framecraft-v45-creative')||'{}').creative.brief==='Remote B'")
            assert page.evaluate("qaWrites.length===0")
            record("two-tab conflict blocks stale project reset without overwriting remote bytes")
            context.close()

            browser.close()
        server.shutdown()
    assert not result["page_errors"],result["page_errors"]
    result["status"]="PASS"
except Exception:
    result["error"]=traceback.format_exc()
finally:
    (OUT/"result.json").write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps({"summary":result},ensure_ascii=False),flush=True)
if result["status"]!="PASS":
    raise SystemExit(1)
