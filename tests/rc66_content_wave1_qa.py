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
        # VO P0: actual host in Chromium, synthetic text only; paid path must remain inert.
        page.set_viewport_size({"width":1280,"height":800})
        page.evaluate(setup,{"type":"Motivasi","t":60,"mode":"manual","auto":False})
        original="  Aku mulai.  Tidak ada klaim baru!\nNama Raka tetap Raka. [literal]  42 langkah. Selesai.  "
        page.locator("#storyText").fill(original)
        assert page.evaluate("voMode()==='exact'&&!voTagsEnabled()")
        assert page.evaluate("voScript()")==original
        assert page.evaluate("!promptStoryboard().includes('narrationTagged')")
        page.locator("#creativeStart").click()
        page.wait_for_function("uxStep===3&&project.storyboardImported")
        assert page.evaluate("project.scenes.map(s=>s.narration).join('')")==original
        assert page.evaluate("total()===60&&project.scenes.length===5&&currentAutoLock()&&frame===null&&!playing")
        assert page.evaluate("project.scenes.every(s=>!('narrationTagged' in s)&&!s.code)")
        record("VO P0 direct exact storyboard no JSON paste, exact source and timing")
        page.evaluate("goStep(0,false)")
        page.locator("#voMode").select_option("polish")
        draft="Aku mulai dengan tenang. Tidak ada klaim baru. Raka tetap Raka; 42 langkah. Selesai."
        page.locator("#voPolishDraft").fill(draft)
        page.locator("#voCancel").click()
        assert page.evaluate("voMode()==='exact'&&voAccepted()===null&&voScript()")==original
        page.locator("#voMode").select_option("polish")
        page.locator("#voPolishDraft").fill(draft)
        page.locator("#voAccept").click()
        assert page.evaluate("project.storyText")==original and page.evaluate("voScript()")==draft
        assert page.evaluate("staleStoryboard()")
        page.locator("#creativeStart").click()
        page.wait_for_function("uxStep===3&&project.storyboardImported&&!staleStoryboard()")
        assert page.evaluate("project.scenes.map(s=>s.narration).join('')")==draft
        page.evaluate("save()")
        page.reload()
        assert page.evaluate("project.storyText")==original and page.evaluate("voAccepted()")==draft and page.evaluate("voScript()")==draft
        record("VO P0 explicit polish accept/cancel, original preserved, durable roundtrip")
        page.locator("#storyText").fill(original+" Baru.")
        assert page.evaluate("voAccepted()===null&&staleStoryboard()")
        assert page.evaluate("(()=>{try{voScript();return false}catch(e){return true}})()")
        page.locator("#voMode").select_option("exact")
        assert page.evaluate("voScript()")==original+" Baru."
        record("VO P0 stale polish unavailable after source edit")
        page.locator("#storyText").fill(original)
        page.locator("#voEmotionTags").check()
        assert page.evaluate("promptStoryboard().includes('narrationTagged')")
        assert page.evaluate("""()=>{let s='[literal] Raka tidak berubah.';return voTagValid(s,'[softly] '+s)&&!voTagValid(s,'[softly] [warmly] [pause] [firmly] '+s)&&!voTagValid(s,'[unknown] '+s)&&!voTagValid(s,'[softly] Raka berubah.')&&!voTagValid(s,s)}""")
        page.evaluate("""()=>{let d=voLocalStoryboard(),n=d.scenes[0].narration;d.scenes[0].narrationTagged=n.replace(/\\S/,m=>'[softly] '+m);d.scenes[1].narrationTagged='[softly] altered';let p=readStoryboard(JSON.stringify(d));if(!p.scenes[0].narrationTagged||p.scenes[1].narrationTagged||p.voInvalidTags!==1)throw Error('P2 tag validation');}""")
        page.locator("#creativeStart").click()
        page.wait_for_function("uxStep===3&&!staleStoryboard()")
        tag=page.evaluate("(()=>{let s=project.scenes[0].narration;return s.replace(/\\S/,m=>'[softly] '+m)})()")
        page.evaluate("v=>{$('voSceneTagText').value=v;$('voSaveSceneTag').click()}",tag)
        assert page.evaluate("project.scenes[0].narrationTagged")==tag
        assert page.evaluate("voTaggedScript().includes('[softly]')&& !batchPrompt().includes('[softly]')")
        page.evaluate("save()");page.reload()
        assert page.evaluate("project.scenes[0].narrationTagged")==tag and page.evaluate("voTaggedScript().includes('[softly]')")
        page.evaluate("project.scenes[0].narration+=' changed';")
        assert page.evaluate("(()=>{try{voTaggedScript();return false}catch(e){return true}})()")
        page.locator("#voEmotionTags").uncheck()
        assert page.evaluate("!voTagsEnabled()&&!promptStoryboard().includes('narrationTagged')")
        record("VO P0 #99 default OFF, validated tags, max3, literal brackets, roundtrip, stale and P3 exclusion")
        # Actual UI clean copy and TXT download use accepted script, not derivative.
        page.locator("#storyText").fill(original)
        page.evaluate("""()=>{window.qaVOCopy='';Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async t=>{qaVOCopy=t;}});}""")
        page.locator("#voCopyScript").click();page.wait_for_function("qaVOCopy.length>0")
        assert page.evaluate("qaVOCopy")==original
        with page.expect_download() as d:page.locator("#voDownloadScript").click()
        file=out/"vo-clean.txt";d.value.save_as(file);assert file.read_bytes()==original.encode("utf-8")
        page.locator("#voPaid summary").click()
        for sel in ("#voApi","#voModel","#voQuote","#voConsent","#voGenerate"):assert page.locator(sel).is_disabled()
        assert page.evaluate("$('voApi').value===''&&$('voModel').options.length===1")
        assert page.evaluate("Object.keys(localStorage).every(k=>!/^vo/i.test(k))")
        record("VO P0 vendor-neutral clean copy/TXT and fail-closed paid controls")
        for width,height in [(360,800),(390,844)]:
            page.set_viewport_size({"width":width,"height":height})
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
            page.locator("#voCopyScript").focus()
            assert page.locator("#voCopyScript").evaluate("e=>e===document.activeElement")
            record("VO P0 compact keyboard/mobile viewport "+str(width))
        # VO54-F01/F02: real host paste/commit handlers, synthetic valid response;
        # clipboard transport is controlled, no external provider or OS clipboard claim.
        page.evaluate(setup,{"type":"Motivasi","t":60,"mode":"manual","auto":False})
        source="Raka tidak mundur. 42 langkah. Nama Raka tetap Raka. Selesai."
        page.locator("#storyText").fill(source)
        page.evaluate("""()=>{window.qaVOWrites=0;const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)qaVOWrites++;return original.call(this,k,v)};Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async t=>{window.qaVOPrompt=t;}});}""")
        def p2copy():
            page.evaluate("goStep(0,false)")
            page.locator("#voExternalStoryboard").click()
            page.wait_for_function("voP2!==null && uxStep===2")
            return page.evaluate("JSON.stringify({...voLocalStoryboard(),voRequestId:voP2.id})")
        def p2snap():
            page.evaluate("save();clearTimeout(saveTimer);saveTimer=null;qaVOWrites=0")
            return page.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep])")
        def reject(raw,expected):
            before=p2snap()
            page.evaluate("""raw=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw});$('pasteStoryboard').click();}""",raw)
            page.wait_for_function("$('clipboardDialog').open")
            assert expected in page.locator("#clipStatus").inner_text()
            page.locator("#clipClose").click()
            assert page.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep])")==before
            assert page.evaluate("qaVOWrites===0")
        for mode in ("exact","polish"):
            page.evaluate("goStep(0,false)")
            page.locator("#voMode").select_option(mode)
            if mode=="polish":
                page.locator("#voPolishDraft").fill(source)
                page.locator("#voAccept").click()
            raw=p2copy()
            for before,after in [("42","99"),("Raka","Budi"),("tidak ",""),("Raka tidak","tidak Raka")]:
                data=json.loads(raw)
                for scene in data["scenes"]:
                    if before in scene["narration"]:
                        scene["narration"]=scene["narration"].replace(before,after,1);break
                else:
                    # Negation/reorder may straddle a boundary: use a guaranteed mutation.
                    data["scenes"][0]["narration"]="Diubah "+data["scenes"][0]["narration"]
                reject(json.dumps(data),"naskah berbeda")
            # Exact accepted words with only segmentation whitespace changes.
            data=json.loads(raw)
            for scene in data["scenes"]:scene["narration"]=" "+scene["narration"].strip()+" "
            page.evaluate("""raw=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw});$('pasteStoryboard').click();}""",json.dumps(data))
            page.wait_for_function("uxStep===3&&voP2===null")
            assert page.evaluate("voComparable(project.scenes.map(s=>s.narration).join(' '))===voComparable(voScript())")
            record("VO54-F01 actual P2 "+mode+" rejection without writes/scene mutation; valid segmentation accepted")
        page.evaluate("goStep(0,false)")
        page.locator("#voMode").select_option("exact")
        old=p2copy()
        page.evaluate("goStep(0,false)")
        page.locator("#voEmotionTags").check();page.locator("#voEmotionTags").uncheck()
        page.evaluate("goStep(2,false)")
        reject(old,"request P2 sudah tidak berlaku")
        new=p2copy()
        reject(old,"ID request P2 tidak cocok")
        assert json.loads(new)["voRequestId"]!=json.loads(old)["voRequestId"]
        page.evaluate("goStep(0,false)")
        page.locator("#storyText").fill(source+" sementara")
        page.locator("#storyText").fill(source)
        page.evaluate("goStep(2,false)")
        reject(new,"request P2 sudah tidak berlaku")
        # Delayed read retains the request captured at click; a newer copied prompt cannot rebind it.
        raw=p2copy()
        page.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(resolve=>window.qaVOResolve=resolve)});$('pasteStoryboard').click();}""")
        page.wait_for_function("clipReading&&typeof qaVOResolve==='function'")
        page.evaluate("goStep(0,false)");page.locator("#voEmotionTags").check()
        page.evaluate("goStep(2,false)")
        before=p2snap()
        page.evaluate("raw=>qaVOResolve(raw)",raw)
        page.wait_for_function("$('clipboardDialog').open")
        assert "request P2 sudah tidak berlaku" in page.locator("#clipStatus").inner_text()
        page.locator("#clipClose").click()
        assert page.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep])")==before
        assert page.evaluate("qaVOWrites===0")
        record("VO54-F02 actual delayed P2 paste, toggle ABA/source ABA and mismatched echoed ID rejected")
        # A replacement/reset invalidates the old request even with identical source/settings.
        raw=p2copy()
        page.evaluate("replace(normalize(JSON.parse(JSON.stringify(project))));goStep(2,false)")
        reject(raw,"request P2 sudah tidak berlaku")
        raw=p2copy()
        page.evaluate("requestNewProject();goStep(2,false)")
        reject(raw,"request P2 sudah tidak berlaku")
        record("VO54-F02 same-value replacement and committed Project Baru invalidate request")
        # F03 expanded and compact real project backup file roundtrip, source preserved.
        page.evaluate(setup,{"type":"Motivasi","t":60,"mode":"manual","auto":False})
        page.locator("#storyText").fill(source)
        page.locator("#voMode").select_option("polish")
        polished="Raka tidak mundur. 42 langkah. Nama Raka tetap Raka. Akhir."
        page.locator("#voPolishDraft").fill(polished);page.locator("#voAccept").click()
        page.locator("#voEmotionTags").check();page.locator("#creativeStart").click()
        page.wait_for_function("uxStep===3&&project.storyboardImported")
        page.evaluate("""()=>{const n=project.scenes[0].narration;project.scenes[0].narrationTagged='[softly] '+n;save();}""")
        for kind in ("expanded","compact"):
            if kind=="compact":
                page.evaluate("""()=>{const html='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body></body></html>';project.scenes[0].code=html.replace('</body>',sharedAdapter(1)+'</body>');save();}""")
                assert page.evaluate("JSON.parse(localStorage.getItem(KEY)).sharedStorageVersion===1")
            expected=page.evaluate("JSON.stringify([project.storyText,voAccepted(),project.scenes[0].narrationTagged])")
            # Existing actual backup download is expanded; compact variant also exercises
            # actual file input with the exact durable compact bytes.
            with page.expect_download() as d:page.evaluate("$('exportBtn').click()")
            path=out/("vo-project-"+kind+".json");d.value.save_as(path)
            assert json.loads(path.read_text())["creative"]["custom"]["voPolished"]==polished
            if kind=="compact":
                path=out/"vo-project-compact-raw.json";path.write_text(page.evaluate("localStorage.getItem(KEY)"),encoding="utf-8")
            page.locator("#importFile").set_input_files(str(path))
            page.wait_for_function("projectIO===0 && $('importFile').value===''")
            assert page.evaluate("!storageLocked()&&frame===null&&!playing")
            assert page.evaluate("JSON.stringify([project.storyText,voAccepted(),project.scenes[0].narrationTagged])")==expected
            page.reload()
            assert page.evaluate("!storageLocked()&&frame===null&&!playing")
            assert page.evaluate("JSON.stringify([project.storyText,voAccepted(),project.scenes[0].narrationTagged])")==expected
            record("VO54-F03 actual "+kind+" backup file roundtrip and reload")
        # Quota failure: accepted revision stays in RAM; old raw untouched, status honest,
        # actual expanded backup recovers the unsaved revision on a fresh browser context.
        page.evaluate("goStep(0,false)")
        durable=page.evaluate("localStorage.getItem(KEY)")
        page.evaluate("""()=>{const orig=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)throw new DOMException('QA quota','QuotaExceededError');return orig.call(this,k,v)};}""")
        changed=polished+" Baru."
        page.locator("#voPolishDraft").fill(changed);page.locator("#voAccept").click()
        page.wait_for_function("storageLocked()")
        assert page.evaluate("voAccepted()")==changed and page.evaluate("localStorage.getItem(KEY)")==durable
        assert "Tersimpan lokal" not in page.locator("#saveState").inner_text()
        with page.expect_download() as d:page.evaluate("$('exportBtn').click()")
        path=out/"vo-quota-recovery.json";d.value.save_as(path)
        fresh=browser.new_context(accept_downloads=True);q=fresh.new_page()
        q.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        q.goto(f"http://127.0.0.1:{server.server_port}/index.html");q.on("dialog",lambda d:d.accept())
        q.locator("#importFile").set_input_files(str(path))
        q.wait_for_function("projectIO===0 && $('importFile').value===''")
        assert q.evaluate("voAccepted()")==changed and q.evaluate("!storageLocked()")
        q.reload();assert q.evaluate("voAccepted()")==changed
        fresh.close()
        record("VO54-F03 quota failure keeps prior raw; RAM revision recovered through actual backup/reimport")
        # Incompatible imported metadata never gets normalized destructively; recover
        # byte-exact startup raw through the integrated Cycle98 recovery UI.
        for kind in ("array","mode","tags","pair","oversize","tag-type","tag-size"):
            ctx=browser.new_context(accept_downloads=True);q=ctx.new_page()
            q.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            url=f"http://127.0.0.1:{server.server_port}/index.html";q.goto(url)
            bad=q.evaluate("""kind=>{const p=normalize(freshProject());p.name='Protected VO raw';const c=p.creative.custom;
              if(kind==='array')p.creative.custom=[];
              if(kind==='mode')c.voNarrationMode='bad';
              if(kind==='tags')c.voEmotionTags='true';
              if(kind==='pair')c.voPolished='missing source';
              if(kind==='oversize'){c.voPolished='x'.repeat(40001);c.voPolishSource='source';}
              if(kind==='tag-type')p.scenes[0].narrationTagged={bad:true};
              if(kind==='tag-size')p.scenes[0].narrationTagged='x'.repeat(41025);
              return JSON.stringify(p);}""",kind)
            path=out/("vo-malformed-"+kind+".json");path.write_text(bad,encoding="utf-8")
            before=q.evaluate("JSON.stringify([project,localStorage.getItem(KEY)])")
            q.locator("#importFile").set_input_files(str(path))
            q.wait_for_function("projectIO===0 && $('importFile').value===''")
            assert q.evaluate("JSON.stringify([project,localStorage.getItem(KEY)])")==before
            assert "Impor gagal" in q.locator("#toast").inner_text()
            # Seed separate tab to prevent pagehide from replacing test bytes.
            q.evaluate("raw=>localStorage.setItem(KEY,raw)",bad)
            next_page=ctx.new_page();next_page.on("pageerror",lambda e:r["page_errors"].append(str(e)));next_page.goto(url)
            assert next_page.evaluate("raw=>recoveryRaw===raw&&storageLocked()&&localStorage.getItem(KEY)===raw",bad)
            next_page.evaluate("save();scheduleSave();requestNewProject();window.dispatchEvent(new Event('pagehide'))")
            assert next_page.evaluate("localStorage.getItem(KEY)")==bad
            with next_page.expect_download() as d:next_page.evaluate("recoverBtn.click()")
            recovered=out/("vo-recovered-"+kind+".json");d.value.save_as(recovered)
            assert recovered.read_bytes()==bad.encode("utf-8")
            ctx.close()
            record("VO54-F03 incompatible "+kind+" import rejected and exact raw recovery")
        assert page.evaluate("""()=>!voTagValid('[softly] kata','[softly] [softly] kata')&&!voTagValid('[softly] kata','[warmly] [softly] kata')&&voTagValid('[literal] kata','[softly] [literal] kata')&&voTagValid('  日本語  kata','  [softly] 日本語  kata')&&voTagValid('kata','[softly] [warmly] [pause] kata')&&!voTagValid('kata','[softly] [warmly] [pause] [firmly] kata')""")
        record("VO54-F04 conservative unambiguous grammar, literal marker fail-closed")
        # F05: actual full-copy UI handler; isolated context, synthetic scenes only.
        # Clipboard transport is mocked; TXT is an actual browser download.
        ctx=browser.new_context(accept_downloads=True,viewport={"width":1280,"height":800});q=ctx.new_page()
        q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.on("dialog",lambda d:d.accept())
        q.goto(f"http://127.0.0.1:{server.server_port}/index.html")
        q.evaluate("""()=>{window.qaF05Copies=[];window.qaF05Audit=[];window.qaF05Writes=0;
          Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async text=>qaF05Copies.push(text)});
          const warn=console.warn.bind(console),write=Storage.prototype.setItem;
          console.warn=(...args)=>{if(args[0]==='VO54-F05 full tagged-script copy rejected')qaF05Audit.push(structuredClone(args));warn(...args)};
          Storage.prototype.setItem=function(k,v){if(k===KEY)qaF05Writes++;return write.call(this,k,v);};
        }""")
        def f05_prepare(parts,tagged_index=1):
            q.evaluate(setup,{"type":"Motivasi","t":60,"mode":"manual","auto":False})
            source="".join(parts)
            q.locator("#storyText").fill(source);q.locator("#voEmotionTags").check()
            # Explicit valid segmentation, through the existing production parser/commit.
            q.evaluate("""parts=>{const d=voLocalStoryboard();d.scenes.forEach((s,i)=>s.narration=parts[i]);importStoryboardDirect(JSON.stringify(d));}""",parts)
            assert q.evaluate("project.storyboardImported&&!staleStoryboard()&&voTagsEnabled()")
            assert q.evaluate("project.scenes.map(s=>s.narration)")==parts
            if tagged_index is not None:
                q.evaluate("""i=>{selected=i;sceneFields();const s=current();$('voSceneTagText').value=s.narration.replace(/\\S/,m=>'[warmly] '+m);$('voSaveSceneTag').click();}""",tagged_index)
                assert q.evaluate("i=>voTagValid(project.scenes[i].narration,project.scenes[i].narrationTagged)",tagged_index)
            q.evaluate("goStep(0,false);save();clearTimeout(saveTimer);saveTimer=null;qaF05Writes=0;qaF05Copies=[];qaF05Audit=[]")
            return source
        def f05_snapshot():
            return q.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep,selected])")
        def f05_reject(expected):
            before=f05_snapshot()
            q.locator("#voCopyTagged").click()
            q.wait_for_function("$('toast').textContent.includes('Salin narasi bertag ditolak')")
            msg=q.locator("#toast").inner_text()
            for item in expected:
                assert "Scene "+str(item["scene"])+": "+", ".join(item["markers"]) in msg,msg
            assert "Salin naskah" in msg and "Unduh TXT" in msg
            assert q.evaluate("qaF05Copies")==[]
            audit=q.evaluate("qaF05Audit")
            assert audit==[["VO54-F05 full tagged-script copy rejected",expected]],audit
            assert f05_snapshot()==before and q.evaluate("qaF05Writes===0")
            return audit[0][1]
        for index in (0,2,4):
            parts=["Awal naskah. ","Lanjut dengan tenang. ","Bagian tengah. ","Bagian berikut. ","Akhir naskah."]
            parts[index]="[softly] "+parts[index]
            source=f05_prepare(parts)
            audit=f05_reject([{"scene":index+1,"markers":["[softly]"]}])
            # Clean copy must preserve the original literal, not strip/interpret it.
            q.locator("#voCopyScript").click();q.wait_for_function("qaF05Copies.length===1")
            assert q.evaluate("qaF05Copies[0]")==source
            assert q.evaluate("project.scenes.map(s=>s.narration).join('')")==source
            assert q.evaluate("voTagValid(project.scenes[1].narration,project.scenes[1].narrationTagged)")
            record("VO54-F05 canonical literal in "+("first" if index==0 else "middle" if index==2 else "last")+" untagged scene blocks full copy",audit=audit)
        parts=["[softly] [warmly] Awal. ","Lanjut tenang. ","[long pause] Tengah. ","Bagian keempat. ","[softly] [softly] Akhir."]
        source=f05_prepare(parts)
        audit=f05_reject([{"scene":1,"markers":["[softly]","[warmly]"]},{"scene":3,"markers":["[long pause]"]},{"scene":5,"markers":["[softly]"]}])
        # Only scene ordinal and allowlist labels are exposed; no scene title or script.
        assert all(set(item)=={"scene","markers"} for item in audit)
        with q.expect_download() as d:q.locator("#voDownloadScript").click()
        path=out/"vo-f05-clean.txt";d.value.save_as(path)
        assert path.read_bytes()==source.encode("utf-8")
        assert q.evaluate("qaF05Writes===0")
        record("VO54-F05 all offending scenes audited with deduplicated allowlist only; clean TXT byte exact",audit=audit)
        # Supported literal without any derivative also receives the explicit reason.
        source=f05_prepare(parts,None)
        f05_reject([{"scene":1,"markers":["[softly]","[warmly]"]},{"scene":3,"markers":["[long pause]"]},{"scene":5,"markers":["[softly]"]}])
        record("VO54-F05 supported canonical literal rejected even with no derivative")
        # Normal mixed scene output remains byte-identical; unknown brackets are not
        # allowlisted markers and retain the old behavior.
        parts=["[literal] Awal naskah. ","Lanjut dengan tenang. ","Bagian tengah. ","Bagian berikut. ","Akhir naskah."]
        source=f05_prepare(parts)
        before=f05_snapshot()
        q.locator("#voCopyTagged").click();q.wait_for_function("qaF05Copies.length===1")
        assert q.evaluate("qaF05Copies[0]")==parts[0]+"[warmly] "+parts[1]+"".join(parts[2:])
        assert q.evaluate("qaF05Audit.length===0&&qaF05Writes===0") and f05_snapshot()==before
        # Existing scene review-copy button still delegates to clean script.
        q.evaluate("goStep(3,false);$('voReviewCopy').click()");q.wait_for_function("qaF05Copies.length===2")
        assert q.evaluate("qaF05Copies[1]")==source
        record("VO54-F05 valid mixed tagged/untagged with unknown literal and unchanged scene review copy")
        # Stale source, reordered canonical scenes and reset retain the earlier guards.
        q.evaluate("goStep(0,false)")
        q.locator("#storyText").fill(source+" Baru.")
        q.evaluate("qaF05Copies=[];qaF05Audit=[]")
        q.locator("#voCopyTagged").click()
        assert "storyboard terbaru" in q.locator("#toast").inner_text()
        assert q.evaluate("qaF05Copies.length===0&&qaF05Audit.length===0")
        source=f05_prepare(parts)
        q.evaluate("project.scenes.reverse();save();clearTimeout(saveTimer);saveTimer=null;qaF05Writes=0")
        before=f05_snapshot()
        q.locator("#voCopyTagged").click()
        assert "Naskah scene tidak lagi sesuai" in q.locator("#toast").inner_text()
        assert q.evaluate("qaF05Copies.length===0&&qaF05Audit.length===0&&qaF05Writes===0") and f05_snapshot()==before
        q.evaluate("requestNewProject()")
        assert q.evaluate("!project.storyboardImported&&!voTagsEnabled()&&project.scenes.every(s=>!s.narrationTagged)")
        assert q.evaluate("(()=>{try{voTaggedScript();return false}catch(e){return true}})()")
        assert q.evaluate("qaF05Copies.length===0&&qaF05Audit.length===0")
        record("VO54-F05 stale source/reorder/reset guards remain fail-closed")
        # F05-R1 protocol #204: exercise the actual local build and real bound
        # external P2 paste; do not inject committed scene narration.
        q.evaluate("""()=>{window.qaR1Calls=[];window.qaR1Storage=[];window.qaR1Fallback=0;window.qaR1Downloads=0;
          const copy=copyAction,dl=download,exec=document.execCommand;
          copyAction=function(...args){qaR1Calls.push(args);return copy.apply(this,args)};
          download=function(...args){qaR1Downloads++;return dl.apply(this,args)};
          document.execCommand=function(...args){if(args[0]==='copy')qaR1Fallback++;return exec.apply(this,args)};
          for(const k of ['setItem','removeItem','clear']){const fn=Storage.prototype[k];Storage.prototype[k]=function(...args){qaR1Storage.push(k);return fn.apply(this,args)}}
        }""")
        def r1_reset():
            q.evaluate("save();clearTimeout(saveTimer);saveTimer=null;qaF05Writes=0;qaF05Copies=[];qaF05Audit=[];qaR1Calls=[];qaR1Storage=[];qaR1Fallback=0;qaR1Downloads=0")
        def r1_snapshot():
            return q.evaluate("""JSON.stringify([project,projectEpoch,voContextEpoch,frameToken,uxStep,selected,...[localStorage,sessionStorage].map(s=>Object.keys(s).sort().map(k=>[k,s.getItem(k)]))])""")
        def r1_prepare(parts,source=None,tag=None,local=False):
            source="".join(parts) if source is None else source
            q.evaluate(setup.replace("fixedCount:5","fixedCount:"+str(len(parts))),{"type":"Motivasi","t":8,"mode":"manual","auto":False})
            q.locator("#storyText").fill(source);q.locator("#voEmotionTags").check()
            assert q.evaluate("voScript()")==source
            if local:
                assert q.evaluate("voLocalStoryboard().scenes.map(s=>s.narration)")==parts
                q.locator("#creativeStart").click()
            else:
                q.locator("#voExternalStoryboard").click()
                q.wait_for_function("voP2!==null&&uxStep===2&&projectIO===0")
                raw=q.evaluate("""parts=>{const d=voLocalStoryboard();d.voRequestId=voP2.id;d.scenes.forEach((s,i)=>s.narration=parts[i]);const raw=JSON.stringify(d);readStoryboard(raw);return raw;}""",parts)
                q.evaluate("""raw=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw});$('pasteStoryboard').click()}""",raw)
            q.wait_for_function("project.storyboardImported&&uxStep===3&&projectIO===0")
            assert q.evaluate("project.scenes.map(s=>s.narration)")==parts
            assert q.evaluate("!staleStoryboard()&&voTagsEnabled()&&voScript()") == source
            if tag is not None:
                i,derivative=tag
                q.evaluate("""([i,t])=>{selected=i;sceneFields();$('voSceneTagText').value=t;$('voSaveSceneTag').click()}""",[i,derivative])
                assert q.evaluate("i=>voTagValid(project.scenes[i].narration,project.scenes[i].narrationTagged)",i)
                assert q.evaluate("i=>project.scenes[i].narrationTagged",i)==derivative
            q.evaluate("goStep(0,false)")
            r1_reset()
            return source
        def r1_check(name,parts,source=None,tag=None,expected=None,allowed=None,local=False):
            source=r1_prepare(parts,source,tag,local)
            before=r1_snapshot()
            q.locator("#voCopyTagged").click()
            if expected is not None:
                q.wait_for_function("$('toast').textContent.includes('Salin narasi bertag ditolak')")
                assert q.evaluate("qaF05Audit")==[["VO54-F05 full tagged-script copy rejected",expected]]
                msg=q.locator("#toast").inner_text()
                assert "Salin naskah" in msg and "Unduh TXT" in msg
                for item in expected:assert "Scene "+str(item["scene"])+": "+", ".join(item["markers"]) in msg
                assert q.evaluate("qaR1Calls.length===0&&qaF05Copies.length===0")
            else:
                q.wait_for_function("qaF05Copies.length===1&&projectIO===0")
                assert q.evaluate("qaR1Calls.map(x=>x[0])")==[allowed]
                assert q.evaluate("qaF05Copies")==[allowed] and q.evaluate("qaF05Audit")==[]
            q.wait_for_timeout(100)
            assert q.evaluate("qaR1Storage.length===0&&qaR1Fallback===0&&qaR1Downloads===0&&qaF05Writes===0")
            assert r1_snapshot()==before
            assert "QA_PRIVATE_SENTINEL" not in json.dumps(q.evaluate("qaF05Audit"))
            # Separate clean transport and actual downloaded bytes, not rejection counts.
            q.evaluate("qaR1Calls=[];qaF05Copies=[]")
            q.locator("#voCopyScript").click();q.wait_for_function("qaF05Copies.length===1&&projectIO===0")
            assert q.evaluate("qaF05Copies")==[source] and q.evaluate("qaR1Calls.map(x=>x[0])")==[source]
            with q.expect_download() as d:q.locator("#voDownloadScript").click()
            path=out/("vo-r1-"+name+".txt");d.value.save_as(path)
            assert path.read_bytes()==source.encode("utf-8")
            assert q.evaluate("qaR1Storage.length===0&&qaR1Fallback===0&&qaR1Downloads===1&&qaF05Writes===0")
            assert r1_snapshot()==before
            record("VO54-F05-R1 "+name,audit=expected or [],clean_sha256=hashlib.sha256(path.read_bytes()).hexdigest())
        def hit(scene,*markers):return {"scene":scene,"markers":list(markers)}
        r1_check("01-first",["[softly] kata ","Lanjut"],tag=(1,"[warmly] Lanjut"),expected=[hit(1,"[softly]")])
        r1_check("02-middle",["Awal ","[softly] Tengah ","Akhir"],tag=(2,"[warmly] Akhir"),expected=[hit(2,"[softly]")])
        r1_check("03-last",["Awal ","Lanjut ","[softly] Akhir"],tag=(1,"[warmly] Lanjut "),expected=[hit(3,"[softly]")])
        split=["Awal [long ","pause] lanjut"]
        split_tag=(1,"pause] [warmly] lanjut")
        r1_check("04-local-split",split,tag=split_tag,expected=[hit("1–2","[long pause]")],local=True)
        r1_check("05-external-split",split,tag=split_tag,expected=[hit("1–2","[long pause]")])
        r1_check("06-three-scenes",["[long ","pause] ","Lanjut"],tag=(2,"[warmly] Lanjut"),expected=[hit("1–2","[long pause]")])
        r1_check("07-source-only",["Awal [long","pause] lanjut"],source="Awal [long pause] lanjut",tag=split_tag,expected=[hit("1–2","[long pause]")])
        r1_check("08-multi",["[softly] [warmly] Awal ","Lanjut ","[long ","pause] [softly] Akhir QA_PRIVATE_SENTINEL"],tag=(1,"[firmly] Lanjut "),expected=[hit(1,"[softly]","[warmly]"),hit("3–4","[long pause]"),hit(4,"[softly]")])
        r1_check("09-no-tag-first",["[softly] kata ","Lanjut"],expected=[hit(1,"[softly]")])
        r1_check("09-no-tag-split",split,expected=[hit("1–2","[long pause]")])
        r1_check("10-valid-mixed",["Awal ","Lanjut ","Akhir"],tag=(1,"[warmly] Lanjut "),allowed="Awal [warmly] Lanjut Akhir")
        r1_check("11-unknown",["[literal] Awal ","Lanjut"],tag=(1,"[warmly] Lanjut"),allowed="[literal] Awal [warmly] Lanjut")
        r1_check("11-unknown-split",["[literal ","note] Awal ","Lanjut"],tag=(2,"[warmly] Lanjut"),allowed="[literal note] Awal [warmly] Lanjut")
        r1_check("12-newline",["Awal","Lanjut","Akhir"],source="Awal Lanjut Akhir",tag=(1,"[warmly] Lanjut"),allowed="Awal\n[warmly] Lanjut\nAkhir")
        # R1-13 supplement the existing actual stale/reorder/reset regression above.
        # QA210-E01: independently fixed source oracle per post-transition state;
        # separate rejected tagged action, clean copy and actual browser TXT evidence.
        r1_reasons={
            "stale":"Buat storyboard terbaru dan aktifkan tags emosi terlebih dahulu.",
            "reorder":"Naskah scene tidak lagi sesuai sumber yang disetujui. Buat storyboard terbaru.",
            "reset":"Buat storyboard terbaru dan aktifkan tags emosi terlebih dahulu.",
            "off":"Buat storyboard terbaru dan aktifkan tags emosi terlebih dahulu.",
            "invalid":"Tag tidak sesuai naskah scene terbaru. Perbaiki atau hapus tag.",
            "no-derivative":"Belum ada tag emosi yang valid.",
        }
        r1_download_events=[]
        q.on("download",lambda d:r1_download_events.append(d.suggested_filename))
        for scenario in ("stale","reorder","reset","off","invalid","no-derivative"):
            parts=["Awal ","Lanjut"]
            source=r1_prepare(parts,tag=None if scenario=="no-derivative" else (1,"[warmly] Lanjut"))
            assert source=="Awal Lanjut"
            if scenario=="stale":q.locator("#storyText").fill("Awal Lanjut Baru")
            if scenario=="reorder":q.evaluate("project.scenes.reverse()")
            if scenario=="reset":q.evaluate("requestNewProject()")
            if scenario=="off":q.locator("#voEmotionTags").uncheck()
            if scenario=="invalid":q.evaluate("project.scenes[1].narrationTagged='[warmly] unrelated'")
            # Verify the intended transition, not an unrelated stale/hidden failure.
            if scenario=="stale":assert q.evaluate("staleStoryboard()&&project.storyText==='Awal Lanjut Baru'")
            if scenario=="reorder":assert q.evaluate("!staleStoryboard()&&project.scenes.map(s=>s.narration)")==parts[::-1]
            if scenario=="reset":assert q.evaluate("!project.storyboardImported&&!project.storyText&&project.scenes.every(s=>!s.narration&&!s.narrationTagged)&&!voTagsEnabled()")
            if scenario=="off":assert q.evaluate("project.storyboardImported&&!voTagsEnabled()")
            if scenario=="invalid":assert q.evaluate("!staleStoryboard()&&voTagsEnabled()&&!voTagValid(project.scenes[1].narration,project.scenes[1].narrationTagged)")
            if scenario=="no-derivative":assert q.evaluate("!staleStoryboard()&&voTagsEnabled()&&project.scenes.every(s=>!s.narrationTagged)")
            expected_source=None if scenario=="reset" else ("Awal Lanjut Baru" if scenario=="stale" else "Awal Lanjut")
            if expected_source is not None:assert q.evaluate("voScript()")==expected_source
            r1_reset();before=r1_snapshot();r1_download_events.clear()
            q.evaluate("$('toast').textContent=''")
            if scenario in ("reset","off"):
                assert not q.locator("#voCopyTagged").is_visible()
                q.evaluate("$('voCopyTagged').click()")
            else:q.locator("#voCopyTagged").click()
            q.wait_for_timeout(100)
            assert q.locator("#toast").inner_text()==r1_reasons[scenario]
            assert q.locator("#toast").get_attribute("data-kind")=="error"
            assert q.evaluate("qaR1Calls.length===0&&qaF05Copies.length===0&&qaF05Audit.length===0&&qaR1Storage.length===0&&qaR1Fallback===0&&qaR1Downloads===0")
            assert q.evaluate("qaF05Writes===0&&projectIO===0")
            assert not r1_download_events
            assert r1_snapshot()==before
            # Separate action windows: do not reset storage/audit counters or
            # snapshot after a clean action (which could hide a mutation).
            q.evaluate("qaR1Calls=[];qaF05Copies=[];$('toast').textContent=''")
            if scenario=="reset":
                clean_reason="Isi naskah 1–40.000 karakter."
                assert q.evaluate("C().mode==='ai'&&!project.storyText&&project.scenes.every(s=>!s.narration)")
                for control in ("voCopyScript","voDownloadScript"):
                    q.evaluate("$('toast').textContent=''")
                    if q.locator("#"+control).is_visible():q.locator("#"+control).click()
                    else:q.evaluate("id=>$(id).click()",control)
                    q.wait_for_timeout(100)
                    assert q.locator("#toast").inner_text()==clean_reason
                    assert q.locator("#toast").get_attribute("data-kind")=="error"
                    assert q.evaluate("qaR1Calls.length===0&&qaF05Copies.length===0&&qaR1Fallback===0&&qaR1Downloads===0&&qaR1Storage.length===0&&qaF05Writes===0&&qaF05Audit.length===0&&projectIO===0")
                    assert not r1_download_events and r1_snapshot()==before
                record("VO54-F05-R1 13-"+scenario,guard_reason=r1_reasons[scenario],clean_copy="REJECT",clean_txt="REJECT",clean_reason=clean_reason,clipboard_writes=0,download_events=0,storage_writes=0,project_unchanged=True)
            else:
                q.locator("#voCopyScript").click()
                q.wait_for_function("qaF05Copies.length===1&&projectIO===0")
                q.wait_for_timeout(100)
                assert q.evaluate("qaR1Calls")==[[expected_source,"Salin naskah"]]
                assert q.evaluate("qaF05Copies")==[expected_source]
                assert q.evaluate("qaR1Storage.length===0&&qaF05Writes===0&&qaR1Fallback===0&&qaR1Downloads===0&&qaF05Audit.length===0")
                assert not r1_download_events and r1_snapshot()==before
                with q.expect_download() as d:q.locator("#voDownloadScript").click()
                path=out/("vo-r1-13-"+scenario+".txt");d.value.save_as(path)
                actual=path.read_bytes();expected=expected_source.encode("utf-8")
                assert actual==expected
                q.wait_for_timeout(100)
                assert q.evaluate("qaR1Calls")==[[expected_source,"Salin naskah"]] and q.evaluate("qaF05Copies")==[expected_source]
                assert q.evaluate("qaR1Storage.length===0&&qaF05Writes===0&&qaR1Fallback===0&&qaR1Downloads===1&&qaF05Audit.length===0&&projectIO===0")
                assert len(r1_download_events)==1 and r1_snapshot()==before
                record("VO54-F05-R1 13-"+scenario,guard_reason=r1_reasons[scenario],clean_copy="PASS",clean_txt="PASS",clean_sha256=hashlib.sha256(actual).hexdigest(),expected_sha256=hashlib.sha256(expected).hexdigest(),clean_bytes=len(actual),clipboard_writes=1,download_events=1,storage_writes=0,project_unchanged=True)
        markers=q.evaluate("Array.from(VO_TAGS)")
        assert markers==["reflective","softly","warmly","firmly","excited","calm","sad","curious","whisper","sigh","laugh","pause","long pause"]
        for marker in markers:
            label="["+marker+"]"
            r1_check("14-"+marker.replace(" ","-"),["  日本語 "+label+" "+label+" ","Lanjut  "],tag=(1,"[warmly] Lanjut  "),expected=[hit(1,label)])
        ctx.close()
        assert not r["page_errors"],r["page_errors"]
        browser.close()
    server.shutdown()
    r["status"]="PASS"
except Exception:r["error"]=traceback.format_exc()
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
    print(json.dumps(r,ensure_ascii=False))
if r["status"]!="PASS":raise SystemExit(1)
