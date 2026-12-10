"""Wave1: actual browser prompt, option, import and backup regression. Synthetic AI fixtures only."""
import functools,hashlib,http.server,json,pathlib,subprocess,threading,traceback
from playwright.sync_api import sync_playwright
root=pathlib.Path.cwd()
out=root/"evidence"/"content-wave1";out.mkdir(parents=True,exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def record(name,**kw):r["rows"].append({"name":name,"status":"PASS",**kw})
LEGACY=["Otomatis (diatur AI)","Motivasi","Fakta Unik","Tips Praktis","Cerita Kisah","Pain-Gain","Pembandingan Dua Hal","Edukasi","Iklan Produk","Promosi Bisnis","Brand Awareness","Konten Viral","Explainer","Dokumenter","Hiburan & Komedi","Custom","Short film / storytelling","Social media / Reels / TikTok","YouTube explainer","Educational animation","Product advertisement","Brand / logo reveal","Infographic / data visualization","Music visualizer","Game / simulation","Background loop","Custom / sesuai deskripsi"]
TYPES={"Bikin Penasaran":[5,10,50,15,10],"Tebak & Jawab":[5,15,35,15,20],"Hitung Mundur & Ranking":[5,10,50,15,10],"Bongkar Mitos":[5,10,45,15,15]}
try:
    assert subprocess.check_output(["git","show","HEAD:index.html"])==(root/"index.html").read_bytes()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chromium");r["browser"]=browser.version
        c=browser.new_context(viewport={"width":1440,"height":900});page=c.new_page()
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)));page.on("dialog",lambda d:d.accept())
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        all_values=page.evaluate("options('contentType')")
        assert all_values==LEGACY+list(TYPES)
        for v in all_values:
            data=page.evaluate("""v=>{let p=freshProject();p.contentType=v;replace(p);let a=parseProjectRaw(serializeProject(project));let old={...p};delete old.creative;let b=normalize(old);return {selected:$('contentType').value,backup:a.contentType,legacy:b.contentType,visible:[...$('contentType').options].filter(o=>!o.hidden).map(o=>o.value)}}""",v)
            assert data["selected"]==data["backup"]==data["legacy"]==v,data
            assert data["visible"]==[x for x in all_values if x in LEGACY[:16] or x in TYPES or x==v],data
            record("roundtrip and stable visibility "+v)
        # Reorder the four new options in the DOM, then restore order; visibility is keyed by value.
        assert page.evaluate("""()=>{let sel=$('contentType'),o=[...sel.options].find(x=>x.value==='Bongkar Mitos'),next=o.nextSibling;sel.prepend(o);refreshCreative();let good=!o.hidden;sel.append(o);refreshCreative();return good;}""")
        record("visibility independent of option position")
        setup="""({type,t,mode,auto})=>{let p=freshProject();p.name='Wave1 synthetic QA';p.ratio='9:16';p.contentType=auto?'Otomatis (diatur AI)':type;p.palette='Pastel soft';p.creative={...p.creative,brief:'Synthetic visual puzzle about five paper bridges',mode,language:'Indonesia',targetDuration:String(t),sceneMode:'Manual',fixedCount:5,template:'Storytelling',character:'Tanpa karakter',creativeTempo:'Normal / balanced',creativeTransition:'Hard cut',cta:'Tanpa CTA',visualQuality:'Simple & Clean',animationEnergy:'Balanced',styleProfile:'motion-graphics@1'};p.storyMode=mode==='off'?'off':'story';if(mode==='manual')p.storyText='Synthetic source narrative with evidence and complete payoff.';replace(p);goStep(0,false);}"""
        for typ,weights in TYPES.items():
            for sec in (60,90):
                for auto in (False,True):
                    page.evaluate(setup,{"type":typ,"t":sec,"mode":"ai","auto":auto})
                    if not auto:page.locator("#contentType").select_option(typ)
                    x=page.evaluate("""({type,t,auto})=>{const check=(a,m)=>{if(!a)throw Error(m)};let p1=ideaPrompt();let raw=rawSettings();let settings=resolveConcrete({...raw,contentType:auto?type:'Motivasi',language:'English',cta:'Follow akun'},'QA');check(settings.contentType===type&&settings.language==='Indonesia'&&settings.cta==='Tanpa CTA'&&settings.styleProfile==='motion-graphics@1','manual lock');check(allowedAuto('contentType').includes(type),'Auto missing');let beats=wave1Timing(type,t);let ideas=Array.from({length:3},(_,i)=>({id:'qa-'+i,title:'Idea '+i,hook:'Question',synopsis:'Synthetic synopsis',narrative:'Synthetic source with complete payoff',visualDirection:'Visuals',ending:'Payoff',cta:'',creativeSettings:settings,attention:{hookType:'question',curiosity:'challenge',payoff:'answer',shareReason:'meaningful insight'},verificationNotes:[]}));importIdeas(JSON.stringify({schemaVersion:'ideas-1.0',ideas}));document.querySelector('#ideaCards button').click();project.storyText=C().draft;project.storyMode='story';let p2=promptStoryboard();let sb={title:project.name,creativeSettings:settings,storyBible:Object.fromEntries(Object.keys(bibleKeys).map(k=>[k,'QA guidance'])),attentionPlan:{hook:'Question',openQuestion:'Question',payoff:'Answer',shareReason:'Insight',cta:'',loopIntent:'',verificationNotes:[]},scenes:beats.map((b,i)=>({id:i+1,title:b.name,duration:b.ms/1000,role:b.name,narration:'Narrative',visual:'Synthetic visual',motion:'Movement',camera:'Framing',tempo:'Normal / balanced',transition:'Hard cut',startState:'Start',endState:'End',attentionRole:b.name,focalPoint:'Subject',beatPurpose:'Progress',screenText:'',visualChange:'Change',openLoop:'',payoffRef:''}))};let bad=structuredClone(sb);bad.scenes[0].duration+=.001;let rejected=false;try{readStoryboard(JSON.stringify(bad))}catch(e){rejected=true}check(rejected,'duration accepted');bad=structuredClone(sb);bad.attentionPlan.cta='Follow';rejected=false;try{readStoryboard(JSON.stringify(bad))}catch(e){rejected=true}check(rejected,'CTA accepted');importStoryboardDirect(JSON.stringify(sb));check(project.storyboardImported&&currentAutoLock(),'storyboard lock');let p3=batchPrompt();let before=serializeProject(project);let restored=parseProjectRaw(before);check(restored.contentType===project.contentType&&restored.creative.effective.contentType===type,'backup lock');check(Math.round(total()*1000)===t*1000,'total');let oldSignature=storyboardSnapshot();$('contentType').value='Motivasi';$('contentType').dispatchEvent(new Event('input',{bubbles:true}));check(staleStoryboard()&&oldSignature!==storyboardSnapshot()&&!currentAutoLock(),'stale invalidation');return {p1,p2,p3,beats,settings};}""",{"type":typ,"t":sec,"auto":auto})
                    assert sum(v["ms"] for v in x["beats"])==sec*1000
                    assert [v["ms"] for v in x["beats"]]==[round(sum(weights[:i+1])*sec*1000/90)-round(sum(weights[:i])*sec*1000/90) for i in range(5)]
                    assert "WAVE 1 CONTENT CONTRACT" in x["p1"] and "WAVE 1 CONTENT CONTRACT" in x["p2"]
                    assert typ+":" in x["p1"] and typ+":" in x["p2"] and "CONTENT CONTRACT (context only;" in x["p3"]
                    assert "STORYBOARD BEAT BUDGET ("+str(sec)+"s total" in x["p2"]
                    assert "No CTA, including hidden engagement prompts." in x["p2"]
                    assert "EXACT RESPONSE SCHEMA" in x["p1"] and '"schemaVersion": "ideas-1.0"' in x["p1"] and '"attentionPlan"' in x["p2"] and "Framecraft shared batch 1.0" in x["p3"]
                    (out/f"{list(TYPES).index(typ)}-{sec}-{'auto' if auto else 'manual-type'}.json").write_text(json.dumps(x,ensure_ascii=False,indent=2))
                    record(f"{typ} {sec}s {'Auto' if auto else 'explicit'} P1/P2/P3, imported storyboard, manual locks, backup, stale",beats=x["beats"])
                # Manual narrative and narration-off unresolved Auto both use the same conditional catalog.
                for mode in ("manual","off"):
                    page.evaluate(setup,{"type":typ,"t":sec,"mode":mode,"auto":True})
                    p2=page.evaluate("promptStoryboard()")
                    assert all(k+":" in p2 for k in TYPES)
                    assert ("No spoken narration; narration fields empty." in p2)==(mode=="off")
                    record(f"{typ} {sec}s unresolved Auto {mode} prompt")
        for width,height in [(1440,900),(1280,800),(390,844),(360,800)]:
            page.set_viewport_size({"width":width,"height":height})
            page.evaluate(setup,{"type":"Bikin Penasaran","t":60,"mode":"ai","auto":False})
            for typ in TYPES:
                page.locator("#contentType").select_option(typ)
                assert page.evaluate("project.contentType")==typ
                assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            page.locator("#contentType").scroll_into_view_if_needed()
            page.screenshot(path=str(out/f"options-{width}.png"))
            record(f"{width}x{height} four selectable types, no document overflow")
        assert not r["page_errors"],r["page_errors"]
        browser.close()
    server.shutdown()
    r["status"]="PASS"
except Exception:r["error"]=traceback.format_exc()
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
    print(json.dumps(r,ensure_ascii=False))
if r["status"]!="PASS":raise SystemExit(1)
