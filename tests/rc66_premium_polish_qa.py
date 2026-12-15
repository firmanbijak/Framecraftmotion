"""Host CSS-only before/after audit. Synthetic local project, no external AI or production deployment."""
import functools,hashlib,http.server,json,pathlib,re,subprocess,tempfile,threading,traceback
from PIL import Image,ImageDraw
from playwright.sync_api import sync_playwright

BASE="a4c7cd2cc5490be53a2c1cc8df1039254a9aa037"
ROOT=pathlib.Path.cwd()
OUT=ROOT/"evidence"/"premium-polish"
OUT.mkdir(parents=True,exist_ok=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
git=lambda *args:subprocess.check_output(["git",*args])
old=(ROOT/".qa-baseline"/"index.html").read_bytes()
new=(ROOT/"index.html").read_bytes()
r={"tested_sha":git("rev-parse","HEAD").decode().strip(),"base":BASE,"source_sha256":sha(new),"baseline_sha256":sha(old),"rows":[],"page_errors":[],"status":"FAIL"}
def record(name,**kw):
    r["rows"].append({"name":name,"status":"PASS",**kw})
def pair(a,b,target):
    with Image.open(a) as ia,Image.open(b) as ib:
        result=Image.new("RGB",(ia.width+ib.width+12,max(ia.height,ib.height)+30),"#101116")
        result.paste(ia.convert("RGB"),(0,30));result.paste(ib.convert("RGB"),(ia.width+12,30))
        draw=ImageDraw.Draw(result);draw.text((8,8),"BEFORE | same source without polish",fill="#F4F4F6");draw.text((ia.width+20,8),"AFTER | current candidate with polish",fill="#A99AF8")
        result.save(target)
def rgb(c):
    a=[float(v) for v in re.findall(r"[\d.]+",c)];assert len(a)>=3,c
    return a[:3]
def lum(c):
    return sum(w*(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4) for w,x in zip((.2126,.7152,.0722),[v/255 for v in rgb(c)]))
def contrast(a,b):
    x,y=sorted((lum(a),lum(b)));return (y+.05)/(x+.05)
def style(loc):
    return loc.evaluate("""e=>{let s=getComputedStyle(e);return {color:s.color,bg:s.backgroundColor,border:s.borderTopColor,shadow:s.boxShadow,transform:s.transform,outline:s.outlineStyle,outlineColor:s.outlineColor,outlineWidth:s.outlineWidth,transition:s.transitionDuration,height:e.getBoundingClientRect().height,focus:e.matches(':focus-visible')}}""")

def import_project(page, project, filename="qa-project.json"):
    payload=json.dumps(project,ensure_ascii=False).encode("utf-8")
    page.locator("#importFile").set_input_files({"name":filename,"mimeType":"application/json","buffer":payload})
    page.wait_for_function("(name)=>window.project && window.project.name===name",arg=project["name"],timeout=15000)

RATIOS=["16:9","9:16","1:1","4:3","21:9"]
def shape(loc,pseudo):
    return loc.evaluate("""(e,p)=>{const s=getComputedStyle(e,p);return {w:parseFloat(s.width),h:parseFloat(s.height),content:s.content,border:s.borderTopStyle,box:s.boxSizing}}""",pseudo)
def check_shape(x,value):
    a,b=map(int,value.split(":"))
    assert x["content"] not in ("none","normal") and x["border"]=="solid" and x["box"]=="border-box",x
    assert abs(x["w"]/x["h"]-a/b)<0.02,(value,x)
def ratio_qa(pw,origin):
    # The pinned Chromium exercises progressive fallback; installed Chrome exercises actual styled picker.
    for channel in ("chromium","chrome"):
        browser=pw.chromium.launch(channel=channel)
        for width,height in [(1440,900),(1280,800),(390,844),(360,800)]:
            context=browser.new_context(viewport={"width":width,"height":height},device_scale_factor=1,has_touch=width<=390,is_mobile=width<=390)
            page=context.new_page();page.on("pageerror",lambda e:r["page_errors"].append(str(e)));page.on("dialog",lambda d:d.accept())
            page.goto(origin+"/after/index.html",wait_until="load")
            field=page.locator("#ratio");label=page.locator('label[for="ratio"]')
            assert field.is_visible() and field.is_enabled()
            assert field.evaluate("e=>[...e.options].map(o=>o.value)")==RATIOS
            assert field.evaluate("e=>[...e.options].map(o=>o.textContent)")==RATIOS
            support=page.evaluate("CSS.supports('appearance','base-select') && CSS.supports('selector(::picker(select))')")
            assert page.evaluate("CSS.supports('selector(.field:has(>#ratio option:checked))')")
            if channel=="chrome":assert support,"Chrome runner must exercise modern picker"
            field.scroll_into_view_if_needed()
            def state(value):
                assert field.input_value()==value
                assert page.evaluate("project.ratio")==value
                assert page.locator("#stage").evaluate("e=>e.style.aspectRatio").replace(" ","")==value.replace(":","/")
                check_shape(shape(label,"::after"),value)
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            for i,value in enumerate(RATIOS):
                field.select_option(value);state(value)
                if support:
                    check_shape(shape(field.locator("option").nth(i),"::before"),value)
            # Browser-native open popup and real pointer selection for every option.
            if support:
                close_gallery=page.locator("#sfClose")
                if close_gallery.count() and close_gallery.is_visible():close_gallery.click()
                for i,value in enumerate(RATIOS):
                    field.click()
                    page.wait_for_function("document.getElementById('ratio').matches(':open')")
                    options=field.locator("option")
                    assert options.count()==5
                    for j,v in enumerate(RATIOS):
                        check_shape(shape(options.nth(j),"::before"),v)
                        assert options.nth(j).bounding_box()["height"]>=44
                    if i==0:page.screenshot(path=str(OUT/f"ratio-{channel}-{width}x{height}-picker.png"),animations="disabled")
                    options.nth(i).click()
                    page.wait_for_function("!document.getElementById('ratio').matches(':open')")
                    state(value)
            # Existing native keyboard behavior and actual input event propagation.
            field.select_option("16:9");field.focus()
            if support:
                field.press("Space");page.wait_for_function("document.getElementById('ratio').matches(':open')")
                page.keyboard.press("ArrowDown");page.keyboard.press("Enter")
                page.wait_for_function("!document.getElementById('ratio').matches(':open')")
            else:
                field.press("ArrowDown")
            state("9:16")
            assert field.evaluate("e=>e.matches(':focus-visible')"),"keyboard focus absent"
            page.wait_for_timeout(700)
            page.reload(wait_until="load");state("9:16")
            # Project-to-select sync (used by restore/import) must update the shape without JS additions.
            ratio_project=page.evaluate("""()=>{const p=freshProject();p.ratio="4:3";return p;}""")
            import_project(page,ratio_project,"ratio-restore.json");state("4:3")
            field.scroll_into_view_if_needed()
            page.screenshot(path=str(OUT/f"ratio-{channel}-{width}x{height}-selected.png"),animations="disabled")
            record(f"ratio {channel} {width}x{height}: five values, native keyboard, reload, selected shape",browser=browser.version,modern_picker=support,all_five_option_icons=support,ratios=RATIOS)
            context.close()
        browser.close()

try:
    assert git("-C",".qa-baseline","rev-parse","HEAD").decode().strip()==BASE
    assert git("show","HEAD:index.html")==new
    pattern=rb'\n<style id="fc-premium-host-polish">[\s\S]*?</style>\n'
    polished=(ROOT/".qa-polished"/"index.html").read_bytes()
    assert git("-C",".qa-polished","rev-parse","HEAD").decode().strip()=="d1b86acbd017f538b6035fae243131a0f517be0c"
    def strip_polish(source):
        head,sep,tail=source.partition(b"</head>")
        assert sep and len(re.findall(pattern,head))==1
        return re.sub(pattern,b"",head,count=1)+sep+tail,re.search(pattern,head).group()
    historical,approved=strip_polish(polished)
    assert historical==old,"historical CSS-only oracle failed"
    old,css=strip_polish(new)
    assert css==approved,"approved host CSS changed"
    assert not re.search(rb'url\s*\(|@import|@font-face',css,re.I)
    r["comparison_source_sha256"]=sha(old)
    r["comparison_mode"]="same current candidate with approved CSS removed; original polish oracle preserved separately"
    record("historical CSS-only proof and current approved CSS exact; compare same candidate with/without polish",css_bytes=len(css))
    with tempfile.TemporaryDirectory() as td:
        root=pathlib.Path(td)
        for label,content in (("before",old),("after",new)):
            (root/label).mkdir();(root/label/"index.html").write_bytes(content)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=td))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel="chromium");r["browser"]=browser.version
            for w,h in [(1440,900),(1280,800),(390,844),(360,800)]:
                states={}
                for label in ("before","after"):
                    c=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=1,has_touch=w<=390,is_mobile=w<=390)
                    page=c.new_page();page.on("pageerror",lambda e:r["page_errors"].append(str(e)));page.on("dialog",lambda d:d.accept())
                    page.goto(f"{origin}/{label}/index.html",wait_until="load")
                    fixture=page.evaluate("""()=>{const p=freshProject();p.name='Premium UI QA';p.ratio='9:16';p.creative.mode='ai';p.storyMode='story';p.storyboardImported=true;p.storyText='';const template=p.scenes[0];p.scenes=[1,2,3].map(n=>({...template,id:'qa-'+n,name:['Lentera pertama','Perjalanan malam','Cahaya pulang'][n-1],description:'Synthetic design QA scene '+n,duration:3,code:'<!doctype html><html><head><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%}</style></head><body><canvas></canvas><scr'+'ipt>window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||innerWidth;c.height=size?.height||innerHeight;const g=c.getContext("2d");g.fillStyle="#213650";g.fillRect(0,0,c.width,c.height);g.fillStyle="#e9b34d";g.fillRect(c.width/4,c.height/4,c.width/2,c.height/2)};window.renderAt(0);</scr'+'ipt></body></html>'}));return p;}""")
                    import_project(page,fixture,"premium-ui.json")
                    rows=[]
                    for step in range(6):
                        page.evaluate("n=>goStep(n,false)",step)
                        page.evaluate("window.scrollTo(0,0)")
                        page.wait_for_timeout(120)
                        data=page.evaluate("""()=>({step:[...document.querySelectorAll("#stepNav button")].findIndex(b=>b.classList.contains("active")),viewport:innerWidth,docWidth:document.documentElement.scrollWidth,controls:[...document.querySelectorAll('button,summary,input,select,textarea,a[href]')].map(e=>[e.tagName,e.id,e.getAttribute('class')||'',e.tagName==='BUTTON'||e.tagName==='SUMMARY'?e.textContent.trim():'',!!e.disabled,e.getClientRects().length>0]),nav:document.querySelectorAll('#stepNav button').length,stage:[...document.querySelectorAll("#stepNav button")].findIndex(b=>b.classList.contains("active"))===5?[document.getElementById('stage').clientWidth,document.getElementById('stage').clientHeight]:null})""")
                        if label=="after":
                            assert data["docWidth"]<=data["viewport"]+1,(w,step,data["docWidth"],data["viewport"])
                        rows.append(data)
                        page.screenshot(path=str(OUT/f"{w}x{h}-{label}-step{step}.png"),full_page=True,animations="disabled",timeout=30000)
                    # Explicit render of the same synthetic scene; compare actual canvas bytes and stage size.
                    page.evaluate("goStep(5,false)")
                    page.locator("#playBtn").click()
                    page.wait_for_selector("#stage iframe",timeout=10000)
                    iframe=page.frame_locator("#stage iframe")
                    pixels=iframe.locator("canvas").evaluate("c=>({w:c.width,h:c.height,png:c.toDataURL()})")
                    stage=page.locator("#stage").bounding_box()
                    assert stage and stage["width"]>0 and stage["height"]>0
                    page.locator("#stage").screenshot(path=str(OUT/f"{w}x{h}-{label}-preview.png"),animations="disabled")
                    page.locator("#videoExport").scroll_into_view_if_needed()
                    page.screenshot(path=str(OUT/f"{w}x{h}-{label}-export.png"),animations="disabled")
                    page.evaluate("goStep(0,false);window.scrollTo(0,0)")
                    # The active Style Studio picker is a fixed modal layer. Close it through
                    # its visible control before measuring the underlying setup button hover.
                    close_gallery=page.locator("#sfClose")
                    if close_gallery.count() and close_gallery.is_visible():close_gallery.click()
                    primary=page.locator(".page-setup button.primary:visible").first
                    secondary=page.locator(".project-menu summary")
                    assert primary.count()==1
                    primary.scroll_into_view_if_needed()
                    plain=style(primary);sec=style(secondary)
                    primary.hover();page.wait_for_timeout(200);hover=style(primary)
                    box=primary.bounding_box();page.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2);page.mouse.down();page.wait_for_timeout(200);pressed=style(primary)
                    page.mouse.move(1,1);page.mouse.up();page.wait_for_timeout(200)
                    page.keyboard.press("Tab");primary.focus();focus=style(primary)
                    page.screenshot(path=str(OUT/f"{w}x{h}-{label}-focus.png"),animations="disabled")
                    disabled=style(page.locator("#uxBack"))
                    if label=="after":
                        assert contrast(plain["color"],plain["bg"])>=4.5
                        assert contrast(sec["color"],sec["bg"])>=4.5
                        assert contrast(sec["border"],"rgb(25,27,35)")>=3
                        assert plain["shadow"]!="none" and sec["shadow"]!="none"
                        assert hover["transform"]!="none" and hover["transform"]!=plain["transform"],hover
                        assert pressed["transform"]!=hover["transform"],pressed
                        assert focus["focus"] and focus["outline"]=="solid" and float(focus["outlineWidth"].replace("px",""))>=2,focus
                        assert contrast(focus["outlineColor"],"rgb(25,27,35)")>=3
                        assert disabled["shadow"]=="none" and disabled["bg"]!=sec["bg"]
                        if w<=390:assert plain["height"]>=44 and sec["height"]>=44
                    page.evaluate("document.getElementById('clipboardDialog').showModal()")
                    page.screenshot(path=str(OUT/f"{w}x{h}-{label}-dialog.png"),animations="disabled")
                    page.evaluate("document.getElementById('clipboardDialog').close()")
                    page.emulate_media(reduced_motion="reduce");primary.hover();page.wait_for_timeout(200)
                    reduced=style(primary)
                    if label=="after":assert reduced["transform"]=="none" and reduced["transition"]=="0s",reduced
                    states[label]={"steps":rows,"preview":{"w":pixels["w"],"h":pixels["h"],"sha256":sha(pixels["png"].encode()),"stage":[stage["width"],stage["height"]]},"primary":plain,"secondary":sec,"focus":focus,"hover":hover,"pressed":pressed,"disabled":disabled,"reduced":reduced}
                    c.close()
                a,b=states["before"],states["after"]
                assert [x["step"] for x in a["steps"]]==[x["step"] for x in b["steps"]]
                assert [x["controls"] for x in a["steps"]]==[x["controls"] for x in b["steps"]],"control inventory/visibility changed"
                assert a["preview"]==b["preview"],(w,a["preview"],b["preview"])
                for suffix in [f"step{i}" for i in range(6)]+["preview","export","focus","dialog"]:
                    pair(OUT/f"{w}x{h}-before-{suffix}.png",OUT/f"{w}x{h}-after-{suffix}.png",OUT/f"{w}x{h}-compare-{suffix}.png")
                record(f"{w}x{h} layout, same controls, preview pixels/geometry, accessible button states",before=a,after=b)
            browser.close()
            ratio_qa(pw,origin)
        server.shutdown()
    assert not r["page_errors"],r["page_errors"]
    r["status"]="PASS"
except Exception:
    r["error"]=traceback.format_exc()
finally:
    (OUT/"result.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
    # Compact log summary; detailed per-viewport inventories are in the artifact.
    print(json.dumps({**r,"rows":[{k:v for k,v in row.items() if k not in ("before","after")} for row in r["rows"]]},ensure_ascii=False))
if r["status"]!="PASS":raise SystemExit(1)
