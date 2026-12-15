"""FR-import: actual browser JSON file import, baseline reproduction and candidate check.
Only benign synthetic scene scripts; no external requests, user data, or hostile payload.
"""
import argparse,functools,hashlib,http.server,json,pathlib,ssl,subprocess,threading,traceback
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument("--mode",choices=["baseline","candidate"],required=True);p.add_argument("--root",default=".");p.add_argument("--out",required=True);a=p.parse_args()
root=pathlib.Path(a.root).resolve();out=pathlib.Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
r={"mode":a.mode,"tested_sha":subprocess.check_output(["git","-C",str(root),"rev-parse","HEAD"],text=True).strip(),"source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),"rows":[],"page_errors":[],"status":"FAIL"}
def save():(out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
def record(name,status="PASS",**data):r["rows"].append({"name":name,"status":status,**data});save()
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
        def on_dialog(d):
            dialogs.append(d.message)
            if accept[0]:d.accept()
            else:d.dismiss()
        page.on("dialog",on_dialog);page.on("download",lambda d:downloads.append(d.suggested_filename))
        page.add_init_script("""window.qaImportMarkers=[];addEventListener('message',e=>{if(e.data?.fcImportQA==='executed'&&typeof e.data.scene==='number')window.qaImportMarkers.push(e.data.scene)})""")
        if a.mode=="candidate":
            # Seed the legacy value using the native methods before the host script runs.
            # Keep a per-document spy through startup, imports, saves and reloads.
            page.on("console",lambda msg:pref_ops.append(msg.text) if msg.text.startswith("QA legacy preference access:") else None)
            page.add_init_script("""(()=>{if(window!==window.top)return;const k='framecraft-auto-batch-download',g=Storage.prototype.getItem,s=Storage.prototype.setItem,d=Storage.prototype.removeItem;
              if(g.call(localStorage,k)===null)s.call(localStorage,k,'true');
              window.qaPref={ops:[],get:()=>g.call(localStorage,k),seed:v=>s.call(localStorage,k,v)};
              const track=op=>{qaPref.ops.push(op);console.warn('QA legacy preference access:'+op);};
              Storage.prototype.getItem=function(key){if(key===k)track('get');return g.call(this,key)};
              Storage.prototype.setItem=function(key,v){if(key===k)track('set');return s.call(this,key,v)};
              Storage.prototype.removeItem=function(key){if(key===k)track('remove');return d.call(this,key)};
            })()""")
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load");assert page.evaluate("isSecureContext")
        if a.mode=="candidate":
            assert page.evaluate("qaPref.ops.length===0&&qaPref.get()==='true'&&!document.getElementById('autoBatchDownload')")
        def fixture(name,kind="expanded"):
            obj=page.evaluate("""({name,kind})=>{const p=freshProject();p.name=name;p.creative.mode='off';p.storyMode='off';p.storyboardImported=kind==='storyboard';p.ratio='9:16';
                const raw=n=>'<!doctype html><html><head></head><body><canvas></canvas><scr'+'ipt>parent.postMessage({fcImportQA:"executed",scene:'+n+'},"*");window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};window.renderAt(0);</scr'+'ipt></body></html>';
                p.scenes=[1,2].map(n=>({...makeScene(n),duration:2,code:kind==='expanded'?raw(n):''}));
                if(kind==='compact'){const shared='<!doctype html><html><head><meta name="framecraft-batch" content="1,2"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=(n,t,size)=>{if(!window.qaSent){window.qaSent=true;parent.postMessage({fcImportQA:"executed",scene:n},"*")}const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</scr'+'ipt></body></html>';p.sharedStorageVersion=1;p.sharedSources=[shared];p.scenes=p.scenes.map((s,i)=>({...s,sharedCode:{index:0,scene:i+1}}));}
                return p;}""",{"name":name,"kind":kind})
            return obj
        def state():
            return page.evaluate("""()=>({step:uxStep,mounted:frame!==null,iframeCount:document.querySelectorAll('#stage iframe').length,playing,markers:window.qaImportMarkers.slice(),exporting:exportController!==null,source:project.scenes.map(s=>s.code)})""")
        def do_import(obj,confirm=True,valid=True):
            accept[0]=confirm;page.evaluate("window.qaImportMarkers=[]")
            before=len(dialogs);page.locator("#importFile").set_input_files({"name":"synthetic-qa.json","mimeType":"application/json","buffer":json.dumps(obj,ensure_ascii=False).encode()})
            page.wait_for_function("document.getElementById('importFile').value===''")
            if valid and confirm:page.wait_for_function("name=>project.name===name",arg=obj["name"])
            if valid:assert len(dialogs)==before+1
            else:assert len(dialogs)==before
            page.wait_for_timeout(350)
            return state()
        for kind in ["expanded","compact"]:
            obj=fixture("FR-import "+kind,kind)
            expected=page.evaluate("p=>normalize(p).scenes.map(s=>s.code)",obj)
            st=do_import(obj)
            assert st["step"]==5 and not st["playing"] and not st["exporting"] and st["source"]==expected
            assert not downloads
            assert page.evaluate("p=>JSON.stringify(normalize(JSON.parse(localStorage.getItem(KEY))))===JSON.stringify(normalize(p))",obj)
            if a.mode=="baseline":
                page.wait_for_function("window.qaImportMarkers.length>0",timeout=5000);st=state()
                assert st["mounted"] and st["iframeCount"]==1 and st["markers"]==[1],st
                record(kind+" import auto-execution reproduction","REPRODUCED_FAIL",observed={k:v for k,v in st.items() if k!="source"})
            else:
                assert not st["mounted"] and not st["iframeCount"] and not st["markers"],st
                record(kind+" import remains inert, destination and storage preserved",observed={k:v for k,v in st.items() if k!="source"})
                # Passive page navigation must not bypass import deferral.
                page.evaluate("goStep(0);goStep(5)");page.wait_for_timeout(350);st=state()
                assert st["step"]==5 and not st["mounted"] and not st["markers"],st
                record(kind+" passive Video re-entry stays inert")
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&ready",timeout=10000)
                assert page.evaluate("playing && frame!==null")
                page.locator("#stopBtn").click()
                assert page.evaluate("!playing && frame===null")
                record(kind+" deliberate Play scene renders and Stop works")
            page.evaluate("goStep(0)")
        if a.mode=="candidate":
            for kind in ["expanded","compact"]:
                for action in ["select","seek","render"]:
                    obj=fixture("Explicit "+action+" "+kind,kind)
                    st=do_import(obj)
                    assert not st["mounted"] and not st["markers"],st
                    if action=="select":
                        page.locator("#timeline .clip").nth(1).click()
                        expected_scene=2
                    elif action=="seek":
                        # Dispatch the same input event as the native range control.
                        page.locator("#seek").evaluate("(e)=>{e.value='2.5';e.dispatchEvent(new Event('input',{bubbles:true}))}")
                        expected_scene=2
                    else:
                        # Legacy render button is hidden in this UX; exercise its handler only.
                        page.evaluate("document.getElementById('renderBtn').click()")
                        expected_scene=1
                    page.wait_for_function("n=>window.qaImportMarkers.includes(n)&&ready",arg=expected_scene,timeout=10000)
                    assert page.evaluate("!playing && frame!==null && !deferImportedPreview")
                    assert page.evaluate("frameIndex") == expected_scene-1
                    if action=="seek":assert abs(page.evaluate("globalTime")-2.5)<0.01
                    record(kind+" explicit "+action+" starts expected scene",interaction="visible timeline click" if action=="select" else "DOM input event" if action=="seek" else "hidden legacy button handler")
                    page.locator("#stopBtn").click()
                obj=fixture("Reload "+kind,kind)
                st=do_import(obj)
                assert not st["mounted"] and not st["markers"]
                before=page.evaluate("JSON.stringify(project)")
                page.reload(wait_until="load")
                page.wait_for_timeout(350)
                st=state()
                assert st["step"]==0 and not st["mounted"] and not st["markers"] and not st["playing"],st
                assert page.evaluate("JSON.stringify(project)")==before
                record(kind+" reload starts on Project without automatic execution")
                # FC-024: restored projects are unreviewed on each new page load.
                page.evaluate("goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert st["step"]==5 and not st["mounted"] and not st["markers"] and not st["playing"],st
                page.evaluate("goStep(0);goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert not st["mounted"] and not st["markers"],st
                record(kind+" post-reload passive navigation stays inert")
                page.locator("#scenePlayBtn").click()
                page.wait_for_function("window.qaImportMarkers.includes(1)&&ready",timeout=10000)
                assert page.evaluate("playing && frame!==null")
                page.locator("#stopBtn").click()
                record(kind+" deliberate Play after reload works")
                page.reload(wait_until="load");page.wait_for_timeout(350)
                assert page.evaluate("uxStep===0 && frame===null && deferImportedPreview")
                page.evaluate("goStep(5)");page.wait_for_timeout(500)
                st=state()
                assert not st["mounted"] and not st["markers"],st
                record(kind+" subsequent reload resets session preview permission")
                page.evaluate("goStep(0)")
        # Cancel and malformed import must preserve memory and existing localStorage bytes.
        before=page.evaluate("JSON.stringify(project)");stored=page.evaluate("localStorage.getItem(KEY)")
        do_import(fixture("Cancelled"),confirm=False)
        assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored
        assert not state()["markers"] and not state()["mounted"]
        record("cancelled import preserves project and storage")
        invalid=fixture("Invalid");invalid["scenes"]=[None]
        do_import(invalid,valid=False)
        assert page.evaluate("JSON.stringify(project)")==before and page.evaluate("localStorage.getItem(KEY)")==stored
        assert page.locator("#toast").inner_text().startswith("Impor gagal:")
        assert not state()["markers"] and not state()["mounted"]
        record("invalid import preserves project and storage")
        st=do_import(fixture("Storyboard only","storyboard"))
        assert st["step"] in (2,3) and not st["mounted"] and not st["markers"]
        record("storyboard-only routes to Storyboard")
        st=do_import(fixture("Empty project","empty"))
        assert st["step"]==0 and not st["mounted"] and not st["markers"]
        record("empty project routes to Project")
        if a.mode=="candidate":
            # Both legacy values must be inert at startup, batch completion and manual export.
            for legacy in ("true","false"):
                assert page.evaluate("qaPref.ops.length===0")
                page.evaluate("v=>qaPref.seed(v)",legacy);page.reload(wait_until="load")
                assert page.evaluate("v=>qaPref.get()===v&&qaPref.ops.length===0&&!document.getElementById('autoBatchDownload')",legacy)
                obj=fixture("Explicit batch","empty");obj["scenes"]=obj["scenes"][:1];obj["scenes"][0]["duration"]=3
                do_import(obj)
                # Seed a synthetic, valid locked storyboard (not a real external AI response).
                # Keep requireStyleReady enabled; the original fixture had not established this prerequisite.
                page.evaluate("""()=>{project.storyboardImported=true;C().styleProfile='livingtoon-classic@2';C().styleNeedsStoryboard=false;lockAuto({...rawSettings(),styleProfile:'livingtoon-classic@2'});C().storyboardSignature=storyboardSnapshot();requireStyleReady();goStep(4);if(document.getElementById('autoBatchDownload'))throw Error('Removed auto-export control returned');document.getElementById('videoResolution').value='854';}""")
                batch='<!doctype html><html><head><meta name="framecraft-batch" content="1"></head><body><canvas></canvas><script>window.renderScene=(n,t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;const g=c.getContext("2d");g.fillStyle="#456789";g.fillRect(0,0,c.width,c.height)};</script></body></html>'
                before_downloads=len(downloads)
                page.evaluate("""()=>{window.qaAutomaticCalls=0;const original=runVideoExport;runVideoExport=(...args)=>{qaAutomaticCalls++;return original(...args);};}""")
                page.evaluate("raw=>importBatch(raw,batchIndex,targetSignature(...bounds()))",batch)
                page.wait_for_function("uxStep===5&&frame!==null&&ready&&playing",timeout=15000)
                assert page.evaluate("project.scenes[0].code.includes('renderScene')&&mode==='batch'&&exportController===null")
                record("explicit batch import preflight and preview-first autoplay preserved",legacy=legacy)
                # Observe the original imported batch naturally complete before Stop can clear any queue.
                page.wait_for_function("!playing&&globalTime>=total()-0.01",timeout=15000)
                page.wait_for_timeout(500)
                assert len(downloads)==before_downloads and page.evaluate("qaAutomaticCalls===0&&exportController===null&&readyVideoURL===null")
                page.locator("#stopBtn").click()
                assert page.evaluate("!playing&&frame===null")
                assert page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v",legacy)
                record("R1 completed batch no automatic export or obsolete preference access",legacy=legacy)
                # Actual manual UI export, not a stubbed encoder. Inspect the browser-decoded output.
                page.evaluate("$('videoFormat').value='webm';$('videoEngine').value='webcodecs';$('videoFPS').value='24';updateVideoSummary()")
                with page.expect_download(timeout=120000) as info:page.locator("#downloadVideoBtn").click()
                d=info.value;path=out/("manual-"+legacy+".webm");d.save_as(path)
                assert path.stat().st_size>0 and path.read_bytes()[:4]==bytes.fromhex("1a45dfa3")
                page.wait_for_function("exportController===null&&readyVideoURL!==null",timeout=15000)
                meta=page.evaluate("""async()=>{const v=document.createElement('video');v.muted=true;v.preload='auto';try{const loaded=new Promise((ok,no)=>{v.onloadeddata=ok;v.onerror=()=>no(Error('manual decode failed'));});v.src=readyVideoURL;await boundedExport(loaded,null,15000,'manual decode timeout');const info={width:v.videoWidth,height:v.videoHeight,duration:v.duration};const seek=new Promise((ok,no)=>{v.onseeked=ok;v.onerror=()=>no(Error('manual seek failed'));});v.currentTime=2.5;await boundedExport(seek,null,10000,'manual seek timeout');return {...info,seek:v.currentTime};}finally{v.removeAttribute('src');v.load();}}""")
                assert meta["width"]==480 and meta["height"]==854 and abs(meta["duration"]-3)<=.05 and abs(meta["seek"]-2.5)<.05,meta
                assert len(downloads)==before_downloads+1 and page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v",legacy)
                record("R1 actual manual WebM download and decode/seek",legacy=legacy,bytes=path.stat().st_size,metadata=meta)
                page.reload(wait_until="load")
                assert page.evaluate("v=>qaPref.ops.length===0&&qaPref.get()===v&&!document.getElementById('autoBatchDownload')",legacy)
                record("R1 legacy preference byte-identical after reload",legacy=legacy)
        if a.mode=="candidate":
            # Real Chromium media element: both static sources, manual pause, reduced motion and release.
            q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            q.goto(page.url,wait_until="load");q.bring_to_front()
            q.evaluate("goStep(0);C().styleProfile='livingtoon-classic@2';renderStyleGallery();showStylePreview('livingtoon-classic@2')")
            q.wait_for_function("stylePreviewVideo.readyState>=2&&!stylePreviewVideo.paused",timeout=15000)
            assert q.evaluate("stylePreviewVideo.muted&&stylePreviewVideo.loop&&stylePreviewVideo.controls&&stylePreviewVideo.playsInline&&stylePreviewVideo.videoWidth>0&&stylePreviewVideo.getAttribute('src')===classicPreviewVideo")
            q.evaluate("stylePreviewVideo.pause()");q.wait_for_function("stylePreviewManualPause")
            q.evaluate("renderStyleGallery()");q.wait_for_timeout(250)
            assert q.evaluate("stylePreviewVideo.paused&&stylePreviewVideo.getAttribute('src')===classicPreviewVideo")
            record("R3 real classic media decode and manual pause survives gallery refresh")
            q.emulate_media(reduced_motion="reduce")
            q.evaluate("showStylePreview('livingtoon-cinematic@2')")
            q.wait_for_function("stylePreviewVideo.readyState>=1&&stylePreviewVideo.videoWidth>0",timeout=15000)
            assert q.evaluate("stylePreviewVideo.paused&&stylePreviewVideo.getAttribute('src')===cinematicPreviewVideo&&document.querySelectorAll('video').length>=1")
            q.evaluate("stylePreviewVideo.play()");q.wait_for_function("!stylePreviewVideo.paused&&stylePreviewVideo.readyState>=2")
            # Chromium can retain currentSrc as last selected URL after load() with no source.
            # Prove the actual resource state is HAVE_NOTHING/NETWORK_EMPTY, not a string heuristic.
            released="stylePreviewVideo.paused&&!stylePreviewVideo.hasAttribute('src')&&stylePreviewVideo.readyState===HTMLMediaElement.HAVE_NOTHING&&stylePreviewVideo.networkState===HTMLMediaElement.NETWORK_EMPTY&&stylePreviewWrap.hidden"
            q.evaluate("goStep(2,false)")
            q.wait_for_function("uxStep!==0&&("+released+")")
            record("R3 step leave releases actual media resource",resource=q.evaluate("({ready:stylePreviewVideo.readyState,network:stylePreviewVideo.networkState,hasSource:stylePreviewVideo.hasAttribute('src'),paused:stylePreviewVideo.paused,currentSrcRetained:!!stylePreviewVideo.currentSrc})"))
            q.evaluate("goStep(0,false);showStylePreview('livingtoon-classic@2');stylePreviewVideo.play()")
            q.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));}""")
            q.wait_for_function(released)
            q.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}""")
            assert q.evaluate("stylePreviewVideo.paused")
            q.evaluate("window.dispatchEvent(new PageTransitionEvent('pagehide'));showStylePreview('livingtoon-classic@2')")
            q.wait_for_function(released)
            q.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow'));showStylePreview('livingtoon-classic@2');setExportBusy(true);showStylePreview('livingtoon-cinematic@2')")
            q.wait_for_function(released)
            q.evaluate("setExportBusy(false)")
            record("R3 reduced motion/manual controls and release on step/hidden/pagehide/export",visibility="injected hidden property/event",pagehide="synthetic event",export="actual busy hook")
            # Additional R3: rapid source switches, actual decoded track metadata,
            # responsive keyboard focus, real navigation/history restoration.
            seen_requests=[];q.on("request",lambda req:seen_requests.append(req.url))
            q.emulate_media(reduced_motion="reduce")
            for width in (360,390):
                q.set_viewport_size({"width":width,"height":800})
                q.evaluate("goStep(0,false);C().styleProfile='livingtoon-classic@2';renderStyleGallery()")
                q.locator("#sfCards button").filter(has_text="LivingToon Classic").first.focus()
                assert q.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
                q.evaluate("""()=>{for(let i=0;i<12;i++)showStylePreview(i%2?'livingtoon-classic@2':'livingtoon-cinematic@2');showStylePreview('livingtoon-cinematic@2');}""")
                q.wait_for_function("stylePreviewVideo.readyState>=1&&stylePreviewVideo.videoWidth>0")
                assert q.evaluate("stylePreviewVideo.paused&&stylePreviewVideo.muted&&stylePreviewVideo.getAttribute('src')===cinematicPreviewVideo&&stylePreviewWrap.querySelectorAll('video').length===1")
                record("R3 rapid source switching and mobile keyboard focus",viewport=width)
            for style_id in ("livingtoon-classic@2","livingtoon-cinematic@2"):
                q.evaluate("id=>showStylePreview(id)",style_id)
                q.wait_for_function("stylePreviewVideo.readyState>=2")
                tracks=q.evaluate("""()=>{const s=stylePreviewVideo.captureStream();const result={audio:s.getAudioTracks().length,video:s.getVideoTracks().length,muted:stylePreviewVideo.muted};s.getTracks().forEach(t=>t.stop());return result;}""")
                assert tracks["video"]==1 and tracks["muted"],tracks
                record("R3 actual preview media track inspection",style=style_id,tracks=tracks)
            q.evaluate("window.qaHistoryPersisted=null;addEventListener('pageshow',e=>qaHistoryPersisted=e.persisted);stylePreviewVideo.play()")
            q.wait_for_function("!stylePreviewVideo.paused")
            q.goto("about:blank")
            q.go_back(wait_until="load")
            q.wait_for_function("typeof stylePreviewVideo!=='undefined'&&stylePreviewVideo.paused")
            assert q.evaluate("stylePreviewVideo.muted")
            assert all(url.startswith(("https://127.0.0.1:","data:","blob:","about:")) for url in seen_requests)
            record("R3 real navigation/history return remains paused; no external preview request",bfcache=q.evaluate("window.qaHistoryPersisted===true"),requests=len(seen_requests))
            q.close()
            # Real secure Chromium clipboard with granted permission and an actual click.
            q=c.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)))
            q.goto(page.url,wait_until="load");q.bring_to_front()
            c.grant_permissions(["clipboard-read","clipboard-write"],origin=f"https://127.0.0.1:{server.server_port}")
            q.evaluate("""async()=>{window.qaClip=[];await navigator.clipboard.writeText('QA granted');const b=document.createElement('button');b.id='qaClipBtn';b.textContent='QA clipboard';b.onclick=()=>pasteAction('QA',raw=>qaClip.push(raw));document.body.prepend(b);}""")
            q.locator("#qaClipBtn").click();q.wait_for_function("qaClip.length===1")
            assert q.evaluate("qaClip[0]==='QA granted'&&!clipReading")
            record("R2 secure Chromium real granted clipboard, actual click, single handler")
            # A hung permission API cannot delay the read: it must never be called.
            q.evaluate("""()=>{window.qaReads=0;window.qaQueries=0;Object.defineProperty(navigator.permissions,'query',{configurable:true,value:()=>{qaQueries++;return new Promise(()=>{})}});Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>{qaReads++;return 'direct QA';}});}""")
            q.locator("#qaClipBtn").click();q.wait_for_function("qaClip.length===2")
            assert q.evaluate("qaQueries===0&&qaReads===1&&qaClip[1]==='direct QA'")
            record("R52-QA03 immediate read despite hung permission API; zero permission queries")
            q.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>{qaReads++;return new Promise(r=>window.qaReadResolve=r)}});}""")
            q.locator("#qaClipBtn").click();q.wait_for_function("clipReading&&typeof qaReadResolve==='function'")
            q.evaluate("pasteAction('QA duplicate',raw=>qaClip.push(raw))")
            q.wait_for_function("!clipReading&&$('clipboardDialog').open",timeout=6000)
            assert q.evaluate("qaReads===2&&qaQueries===0&&qaClip.length===2")
            q.evaluate("qaReadResolve('late QA')");q.wait_for_timeout(150)
            assert q.evaluate("qaClip.length===2")
            q.evaluate("""()=>{const d=new DataTransfer();d.setData('text/plain','QA manual');for(let i=0;i<2;i++)$('nativePasteTarget').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));}""")
            q.wait_for_function("qaClip.length===3&&!$('clipboardDialog').open")
            assert q.evaluate("qaClip[2]==='QA manual'&&qaReads===2")
            record("R2 hung direct read deadline/double click/late result/manual single commit",transport="injected read, real Chromium timer and paste events")
            q.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>{qaReads++;return Promise.reject(new DOMException('QA denied','NotAllowedError'))}});}""")
            q.locator("#qaClipBtn").click();q.wait_for_function("$('clipboardDialog').open&&!clipReading")
            assert q.evaluate("qaReads===3&&qaClip.length===3&&$('clipStatus').textContent.includes('ditolak')")
            q.evaluate("""()=>{const d=new DataTransfer();d.setData('text/plain','QA denied manual');$('nativePasteTarget').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));}""")
            q.wait_for_function("qaClip.length===4&&!$('clipboardDialog').open")
            assert q.evaluate("qaClip[3]==='QA denied manual'&&qaQueries===0")
            record("R2 actual read denial fallback/manual single commit",transport="injected NotAllowedError")
            q.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(r=>window.qaReadResolve=r)});}""")
            q.locator("#qaClipBtn").click();q.wait_for_function("clipReading")
            q.evaluate("closeClip();qaReadResolve('late read')");q.wait_for_timeout(150)
            assert q.evaluate("qaClip.length===4&&!clipReading&&!$('clipboardDialog').open")
            record("R2 close invalidates delayed read, no duplicate or reopened dialog")
            q.close()
            # Isolated real browser context for valid P1/P2/P3 fixtures and exact
            # before/after mutation/write checks; no external AI or payload logging.
            cc=b.new_context(ignore_https_errors=True,accept_downloads=True)
            q=cc.new_page();q.on("pageerror",lambda e:r["page_errors"].append(str(e)));q.on("dialog",lambda d:d.accept())
            q.goto(page.url);q.bring_to_front()
            q.evaluate("""()=>{window.confirm=()=>true;window.qaWrites=0;const native=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===KEY)qaWrites++;return native.call(this,k,v)};
              Object.defineProperty(navigator.clipboard,'writeText',{configurable:true,value:async()=>{}});
              window.qaSetup=mode=>{const p=freshProject();p.name='QA bound';p.ratio='9:16';p.contentType='Motivasi';p.palette='Pastel soft';p.creative={...p.creative,brief:'Synthetic narrative',mode,language:'Indonesia',targetDuration:'60',sceneMode:'Manual',fixedCount:5,template:'Storytelling',character:'Tanpa karakter',creativeTempo:'Normal / balanced',creativeTransition:'Hard cut',cta:'Tanpa CTA',visualQuality:'Simple & Clean',animationEnergy:'Balanced',styleProfile:'motion-graphics@1'};p.storyMode='story';p.storyText='Synthetic narration';replace(normalize(p));goStep(0,false);};
              window.qaIdeas=()=>{const settings=resolveConcrete(rawSettings(),'QA');return JSON.stringify({schemaVersion:'ideas-1.0',ideas:Array.from({length:Number(C().ideaCount)},(_,i)=>({id:'i'+i,title:'Idea '+i,hook:'Question',synopsis:'Synopsis',narrative:'Narrative',visualDirection:'Visual',ending:'End',cta:'',creativeSettings:settings,attention:{hookType:'question',curiosity:'question',payoff:'answer',shareReason:'insight'},verificationNotes:[]}))});};
              window.qaStoryboard=()=>JSON.stringify({title:project.name,creativeSettings:resolveConcrete(rawSettings(),'QA'),storyBible:Object.fromEntries(Object.keys(bibleKeys).map(k=>[k,'QA'])),attentionPlan:{hook:'Question',payoff:'Answer',shareReason:'Insight',cta:''},scenes:Array.from({length:5},(_,i)=>({id:i+1,title:'QA '+i,duration:12,role:'Beat',narration:'Narrative',visual:'Visual',motion:'Motion',camera:'Frame',tempo:'Normal / balanced',transition:'Hard cut',startState:'Start',endState:'End',attentionRole:'Beat',focalPoint:'Focus',beatPurpose:'Beat',visualChange:'Change'}))});
              window.qaBatch=()=>{const [a,z]=bounds();return '<!doctype html><html><head><meta name="framecraft-batch" content="'+Array.from({length:z-a},(_,i)=>a+i+1).join(',')+'"></head><body><canvas></canvas><scr'+'ipt>window.renderScene=(n,t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||100;c.height=size?.height||100;c.getContext("2d").fillRect(0,0,c.width,c.height)};</scr'+'ipt></body></html>';};
            }""")
            def prepare(kind):
                if kind=="P1":
                    q.evaluate("qaSetup('ai');copyIdeas()");q.wait_for_function("uxStep===1&&projectIO===0")
                    return q.evaluate("qaIdeas()"),"pasteIdeas"
                q.evaluate("qaSetup('manual');copyStory()");q.wait_for_function("uxStep===2&&projectIO===0")
                if kind=="P2":return q.evaluate("qaStoryboard()"),"pasteStoryboard"
                q.evaluate("importStoryboardDirect(qaStoryboard());goStep(4,false);$('copyBatch').click()")
                q.wait_for_function("projectIO===0")
                return q.evaluate("qaBatch()"),"pasteBatch"
            def start_read(btn):
                q.evaluate("""btn=>{window.qaReadResolve=null;Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:()=>new Promise(r=>window.qaReadResolve=r)});$(btn).click();}""",btn)
                q.wait_for_function("clipReading&&typeof qaReadResolve==='function'")
            def snap():
                q.evaluate("save();clearTimeout(saveTimer);saveTimer=null;qaWrites=0")
                return q.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep,batchIndex])")
            for kind,change in [("P1","C().brief='changed';creativeChanged();C().brief='Synthetic narrative';creativeChanged()"),("P2","replace(normalize(JSON.parse(JSON.stringify(project))));goStep(2,false)"),("P2","goStep(0,false);goStep(2,false)"),("P3","setBatch(1);setBatch(0)")]:
                raw,btn=prepare(kind);start_read(btn);q.evaluate(change)
                before=snap();q.evaluate("raw=>qaReadResolve(raw)",raw)
                q.wait_for_function("!clipReading&&projectIO===0")
                assert q.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep,batchIndex])")==before
                assert q.evaluate("qaWrites===0&&!$('clipboardDialog').open&&$('toast').textContent.includes('Tempel ditolak')")
                record("R52-QA03 valid "+kind+" stale context rejects without mutation/write",change=change.split(";")[0])
            raw,btn=prepare("P2")
            # Stale fallback cannot be rebound by retry or native paste.
            q.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>''});$('pasteStoryboard').click();}""")
            q.wait_for_function("$('clipboardDialog').open")
            q.evaluate("C().brief='changed fallback';creativeChanged()")
            before=snap()
            q.evaluate("""()=>{const d=new DataTransfer();d.setData('text/plain','ignored');$('nativePasteTarget').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));}""")
            assert q.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep,batchIndex])")==before
            assert q.evaluate("qaWrites===0&&!$('clipboardDialog').open")
            record("R52-QA03 stale native fallback rejects without mutation or rebind")
            # Positive real production handlers, with actual parser and commit.
            for kind in ("P1","P2","P3"):
                raw,btn=prepare(kind)
                q.evaluate("""([raw,btn])=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw});$(btn).click();}""",[raw,btn])
                if kind=="P1":q.wait_for_function("C().ideas.length===Number(C().ideaCount)&&projectIO===0")
                elif kind=="P2":q.wait_for_function("project.storyboardImported&&uxStep===3&&projectIO===0")
                else:
                    try:q.wait_for_function("project.scenes[0].code.includes('renderScene')&&uxStep===5&&projectIO===0",timeout=30000)
                    except Exception as e:raise AssertionError(q.evaluate("""()=>({step:uxStep,code:!!project.scenes[0].code,io:projectIO,preflight:!!preflight,clipApplying,clipReading,dialog:$('clipboardDialog').open,batchStatus:$('batchStatus').textContent,clipStatus:$('clipStatus').textContent,toast:$('toast').textContent})""")) from e
                q.evaluate("pause();destroyFrame()")
                record("R52-QA03 valid current "+kind+" actual parser/commit succeeds")
            # Native fallback P3 closes its modal for actual async preflight, while
            # the same immutable context survives until the validated batch commit.
            raw,btn=prepare("P3")
            q.evaluate("""()=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>''});$('pasteBatch').click();}""")
            q.wait_for_function("$('clipboardDialog').open")
            q.evaluate("""raw=>{const d=new DataTransfer();d.setData('text/plain',raw);$('nativePasteTarget').dispatchEvent(new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true}));}""",raw)
            q.wait_for_function("project.scenes[0].code.includes('renderScene')&&uxStep===5&&projectIO===0",timeout=30000)
            assert q.evaluate("!$('clipboardDialog').open&&!clipApplying&&!clipReading")
            q.evaluate("pause();destroyFrame()")
            record("R52-QA03 native P3 fallback handoff preserves guard through actual preflight")
            # Keep the real captureSession; defer its first capture result so a
            # settings ABA occurs after preflight has accepted the payload.
            raw,btn=prepare("P3")
            q.evaluate("""()=>{window.qaCaptureOriginal=captureSession;window.qaGateResolve=null;let first=true;
              captureSession=(...args)=>{const session=qaCaptureOriginal(...args),native=session.capture;
                session.capture=async(...a)=>{const bitmap=await native(...a);if(first){first=false;await new Promise(r=>qaGateResolve=r);}return bitmap;};return session;};
            }""")
            q.evaluate("""([raw,btn])=>{Object.defineProperty(navigator.clipboard,'readText',{configurable:true,value:async()=>raw});$(btn).click();}""",[raw,btn])
            q.wait_for_function("preflight!==null&&typeof qaGateResolve==='function'&&clipApplying",timeout=15000)
            q.evaluate("C().brief='temporary preflight';creativeChanged();C().brief='Synthetic narrative';creativeChanged()")
            before=snap()
            q.evaluate("qaGateResolve()")
            q.wait_for_function("preflight===null&&projectIO===0&&!clipApplying",timeout=30000)
            q.evaluate("()=>{captureSession=qaCaptureOriginal;}")
            assert q.evaluate("JSON.stringify([project,localStorage.getItem(KEY),frameToken,uxStep,batchIndex])")==before
            assert q.evaluate("qaWrites===0&&!project.scenes[0].code&&$('batchStatus').textContent.includes('berubah')")
            record("R52-QA03 P3 settings ABA during actual preflight blocks final commit/write")
            cc.close()
        # Baseline never downloads; candidate allows exactly the two deliberate manual exports.
        assert len(downloads)==(2 if a.mode=="candidate" else 0) and not r["page_errors"] and not pref_ops,(downloads,r["page_errors"],pref_ops)
        r["status"]="PASS" if a.mode=="candidate" else "BASELINE_DEFECT_REPRODUCED"
        c.close();b.close()
except Exception:r["error"]=traceback.format_exc()
finally:save();print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"] not in ("PASS","BASELINE_DEFECT_REPRODUCED"):raise SystemExit(1)
