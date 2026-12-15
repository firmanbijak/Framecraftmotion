"""Issue #40 isolated prototype. Real host header, no interception, no production edits."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, tempfile, threading, time
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("--browser",choices=["chromium","firefox","webkit"],required=True)
a=p.parse_args()
root=pathlib.Path(".").resolve()
out=root/"evidence"/"fail-closed";out.mkdir(parents=True,exist_ok=True)
sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
source=(root/"index.html").read_bytes()
assert source==subprocess.check_output(["git","show",sha+":index.html"])
prototype=(root/"tests"/"fc031_fail_closed_prototype.js").read_bytes()
assert source.count(b"</script></body></html>")==1
candidate=source.replace(b"</script></body></html>",b"\n"+prototype+b"\n</script></body></html>")
r={"tested_sha":sha,"source_sha256":hashlib.sha256(source).hexdigest(),"prototype_sha256":hashlib.sha256(prototype).hexdigest(),"browser":a.browser,"cases":[],"requests":[],"errors":[],"status":"FAIL"}
class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path=="/index.html":
            self.send_response(200);self.send_header("Content-Type","text/html; charset=utf-8")
            self.send_header("Content-Security-Policy","frame-src 'none'")
            self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(candidate)
        elif self.path.startswith("/qa-canary/"):
            r["requests"].append(self.path);self.send_response(200);self.end_headers();self.wfile.write(b"synthetic")
        else:self.send_error(404)
    def log_message(self,*args):pass
try:
    with tempfile.TemporaryDirectory() as tmp:
        cert=pathlib.Path(tmp)/"cert.pem";key=pathlib.Path(tmp)/"key.pem"
        subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
        ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key)
        server.socket=ctx.wrap_socket(server.socket,server_side=True)
        threading.Thread(target=server.serve_forever,daemon=True).start()
        origin=f"https://127.0.0.1:{server.server_port}"
        benign="""<!doctype html><html><head><meta charset="utf-8"><title>FC031 synthetic QA</title></head><body><canvas></canvas><script>
        window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size?.width||480;c.height=size?.height||854;const g=c.getContext('2d');g.fillStyle='#345678';g.fillRect(0,0,c.width,c.height)};
        </script></body></html>"""
        def fixture(marker,delay=False):
            trigger="setTimeout(()=>{location.href=URL},500);" if delay else "const old=window.renderAt;window.renderAt=(t,s)=>{old(t,s);if(!window.qaOnce){window.qaOnce=true;location.href=URL}};"
            return benign.replace("</script>",trigger.replace("URL",json.dumps(origin+"/qa-canary/"+marker))+"</script>")
        invalid=benign.replace('<head><meta charset="utf-8"><title>FC031 synthetic QA</title></head>',"")
        concurrent_benign=benign.replace("</body>","<!-- distinct benign capture --></body>")
        fixtures={"benign":benign,"preview":fixture("preview",True),"framecheck":fixture("framecheck"),"export":fixture("export"),"concurrent":concurrent_benign,"missing-head":invalid}
        with sync_playwright() as pw:
            browser=getattr(pw,a.browser).launch();r["version"]=browser.version
            # WebKit-only lifecycle diagnostics. A closed target is not an unsupported codec.
            if a.browser=="webkit":
                r["webkit_diagnostic"]={"events":[],"phases":[]}
                def wk_event(label,kind,detail=None):
                    r["webkit_diagnostic"]["events"].append({"label":label,"kind":kind,"detail":detail,"monotonic_ms":round(time.monotonic()*1000)})
                def wk_watch(b,c,target,label):
                    b.on("disconnected",lambda *_:wk_event(label,"browser-disconnected"))
                    c.on("close",lambda *_:wk_event(label,"context-close"))
                    target.on("close",lambda *_:wk_event(label,"page-close"))
                    target.on("crash",lambda *_:wk_event(label,"page-crash"))
                    target.on("console",lambda msg:wk_event(label,"console-error",msg.text[:500]) if msg.type=="error" else None)
                    target.on("pageerror",lambda error:wk_event(label,"pageerror",str(error)))
                def wk_probe(target,b,label):
                    phase={"label":label,"connected_before":b.is_connected(),"page_closed_before":target.is_closed()}
                    r["webkit_diagnostic"]["phases"].append(phase)
                    start=time.monotonic()
                    try:
                        phase["preflight"]=target.evaluate("""()=>({secure:isSecureContext,visibility:document.visibilityState,encoder:typeof VideoEncoder,decoder:typeof VideoDecoder})""")
                        phase["result"]=target.evaluate("""async()=>{if(typeof VideoEncoder==='undefined')return {state:'api-absent',supported:false};if(typeof VideoEncoder.isConfigSupported!=='function')return {state:'method-absent',supported:false};let timer;try{return await Promise.race([VideoEncoder.isConfigSupported({codec:'vp8',width:480,height:854,bitrate:1000000,framerate:24}).then(v=>({state:'resolved',supported:v.supported===true})),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('QA capability probe timeout')),8000)})])}finally{clearTimeout(timer)}}""")
                        return phase["result"]["supported"]
                    except Exception as error:
                        phase["error_type"]=type(error).__name__;phase["error"]=str(error)
                        raise
                    finally:
                        phase["elapsed_ms"]=round((time.monotonic()-start)*1000)
                        phase["connected_after"]=b.is_connected();phase["page_closed_after"]=target.is_closed()
                # Separate browser process and clean application context: no preceding capture.
                # Failure is recorded, not used as a substitute for the original main probe.
                control=None
                try:
                    control=pw.webkit.launch()
                    cc=control.new_context(ignore_https_errors=True)
                    cp=cc.new_page();wk_watch(control,cc,cp,"fresh-process-control")
                    res=cp.goto(origin+"/index.html")
                    assert res.ok and res.headers.get("content-security-policy")=="frame-src 'none'"
                    wk_probe(cp,control,"fresh-process-control")
                except Exception as error:
                    r["webkit_diagnostic"]["control_error"]={"type":type(error).__name__,"message":str(error)}
                finally:
                    if control is not None:
                        wk_event("fresh-process-control","expected-close")
                        control.close()
            context=browser.new_context(ignore_https_errors=True,accept_downloads=True)
            page=context.new_page();page.on("pageerror",lambda e:r["errors"].append(str(e)))
            downloads=[];page.on("download",lambda d:downloads.append(d.suggested_filename))
            response=page.goto(origin+"/index.html")
            assert response.ok and response.headers.get("content-security-policy")=="frame-src 'none'"
            assert page.evaluate("isSecureContext")
            assert page.evaluate("async u=>(await fetch(u)).ok",origin+"/qa-canary/host-positive")
            # Call the actual app validators without mocking or executing fixture source.
            r["fixture_preflight"]=page.evaluate("""cases=>Object.entries(cases).map(([name,raw])=>{try{return {name,accepted:validateHTML(raw,1)===cleanCode(raw)}}catch(e){return {name,accepted:false,error:String(e.message)}}})""",fixtures)
            assert all(row["accepted"]==(row["name"]!="missing-head") for row in r["fixture_preflight"]),r["fixture_preflight"]
            assert "HTML belum lengkap" in next(row["error"] for row in r["fixture_preflight"] if row["name"]=="missing-head")
            # Diagnostic wrappers only in disposable test page; preserve arguments, results and errors.
            r["diagnostic_stream"]=[]
            r["fixture_sha256"]={name:hashlib.sha256(code.encode()).hexdigest() for name,code in fixtures.items()}
            assert len(set(r["fixture_sha256"].values()))==len(fixtures)
            def install_observers(target,label):
                def log(msg):
                    if msg.text.startswith("FC031_TRACE "):
                        r["diagnostic_stream"].append({"context":label,**json.loads(msg.text[len("FC031_TRACE "):])})
                target.on("console",log)
                target.evaluate("""cases=>{
                    const names=new Map(Object.entries(cases).map(([name,raw])=>[cleanCode(raw),name]));
                    window.qaObserved={capture_starts:0,trusted_csp:0};
                    const trace=(kind,extra={})=>console.debug('FC031_TRACE '+JSON.stringify({kind,at:performance.now(),...extra}));
                    window.qaSnapshot=()=>({scene:names.get(cleanCode(project.scenes[selected]?.code||''))||'other',preview:!!frame,previewFixture:names.get(cleanCode(frameCode||''))||null,blocked:qaContainment.blocked(),sessions:qaContainment.count(),signals:JSON.parse(JSON.stringify(qaContainment.evidence)),counts:{...qaObserved},frameCheckBusy:!!frameCheckController,exportBusy:!!exportController});
                    const append=Element.prototype.append;
                    Element.prototype.append=function(...nodes){
                        const captures=nodes.filter(node=>node instanceof Element&&node.matches('iframe[aria-hidden="true"]'));
                        const result=Reflect.apply(append,this,nodes);
                        for(const node of captures)trace('append-return',{parent:this.tagName,connected:node.isConnected,scene:qaSnapshot().scene});
                        return result;
                    };
                    const original=captureSession;
                    captureSession=function(...args){
                        const fixture=names.get(cleanCode(args[0]))||'other';
                        trace('capture-invoke',{fixture,width:args[1],height:args[2],snapshot:qaSnapshot()});
                        try{const session=Reflect.apply(original,this,args);trace('capture-return',{fixture,snapshot:qaSnapshot()});return session}
                        catch(error){trace('capture-throw',{fixture,message:String(error.message),snapshot:qaSnapshot()});throw error}
                    };
                    new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('iframe[aria-hidden="true"]')){qaObserved.capture_starts++;trace('observer-add',{connected:node.isConnected,parent:record.target.nodeName,scene:qaSnapshot().scene})}}).observe(document.body,{childList:true,subtree:true});
                    document.addEventListener('securitypolicyviolation',event=>{if(event.isTrusted&&event.effectiveDirective==='frame-src'){qaObserved.trusted_csp++;trace('trusted-csp',{directive:event.effectiveDirective,blockedURI:event.blockedURI,target:event.target?.nodeName,snapshot:qaSnapshot()})}},true);
                }""",fixtures)
            install_observers(page,"sequential")
            def counts():
                return page.evaluate("()=>({...qaObserved,prototype_signals:qaContainment.evidence.length})")
            def snapshot():
                return page.evaluate("qaSnapshot()")
            def snapshot_counts(state):
                return {**state["counts"],"prototype_signals":len(state["signals"])}
            def before_operation(name):
                state=snapshot()
                r.setdefault("operation_details",{})[name]={"before":state,"trace_start":len(r["diagnostic_stream"])}
                return snapshot_counts(state)
            def observed(name,previous):
                state=snapshot()
                current=snapshot_counts(state)
                delta={key:current[key]-previous[key] for key in previous}
                r.setdefault("operation_observations",{})[name]=delta
                r.setdefault("operation_details",{}).setdefault(name,{})["after"]=state
                return delta
            def require_capture_trace(name,fixture_name,blocked):
                detail=r["operation_details"][name]
                trace=r["diagnostic_stream"][detail["trace_start"]:]
                kinds=[x["kind"] for x in trace]
                signals=detail["after"]["signals"][len(detail["before"]["signals"]):]
                r.setdefault("capture_trace_checks",{})[name]={"kinds":kinds,"new_signals":signals}
                assert any(x["kind"]=="capture-invoke" and x.get("fixture")==fixture_name for x in trace)
                assert any(x["kind"]=="capture-return" and x.get("fixture")==fixture_name for x in trace)
                assert "append-return" in kinds and "observer-add" in kinds
                assert not any(x["kind"]=="capture-throw" and x.get("fixture")==fixture_name for x in trace)
                if blocked:
                    assert "trusted-csp" in kinds and any(x["captures"]>=1 and not x["preview"] for x in signals),signals
                else:
                    assert not signals and "trusted-csp" not in kinds

            # Real observer controls in an isolated page, no scene execution for the DOM controls.
            # Keep them separate from the actual operation counts.
            main_page=page
            controls=browser.new_context(ignore_https_errors=True)
            page=controls.new_page();page.on("pageerror",lambda e:r["errors"].append(str(e)))
            try:
                page.goto(origin+"/index.html")
                install_observers(page,"counter-controls")
                initial=counts()
                page.evaluate("""()=>{const f=document.createElement('iframe');f.setAttribute('aria-hidden','true');f.srcdoc='<!doctype html><p>QA</p>';document.body.append(f);f.remove()}""")
                page.wait_for_function("qaObserved.capture_starts===1")
                one=counts()
                page.evaluate("""()=>{const f=document.createElement('iframe');f.srcdoc='<!doctype html><p>QA</p>';document.body.append(f);f.remove()}""")
                page.wait_for_timeout(100)
                two=counts()
                r["counter_controls"]={"initial":initial,"marked_append_remove":one,"unmarked_append_remove":two}
                assert one["capture_starts"]-initial["capture_starts"]==1 and two==one and one["trusted_csp"]==initial["trusted_csp"] and one["prototype_signals"]==initial["prototype_signals"],r["counter_controls"]
                page.evaluate("""async code=>{const s=captureSession(validateHTML(code,1),64,64);try{const b=await s.capture(0);b.close()}finally{s.close()}}""",benign)
                page.wait_for_function("qaObserved.capture_starts===2")
                three=counts();r["counter_controls"]["actual_benign_capture"]=three
                assert three["capture_starts"]==2 and three["trusted_csp"]==two["trusted_csp"] and three["prototype_signals"]==two["prototype_signals"]
                assert page.evaluate("qaContainment.count()===0")
            finally:
                controls.close();page=main_page;page.bring_to_front()
            def set_code(code):
                page.evaluate("""code=>{pause();destroyFrame();project.name='FC031 synthetic';project.ratio='9:16';project.scenes=[{...makeScene(1),duration:3,transition:'Hard cut',code}];selected=0;globalTime=0;updateLists();goStep(5);clearTimeout(saveTimer);save();}""",code)
                return page.evaluate("JSON.stringify(project)")
            def click_render():
                # Existing app button handler; DOM click if the control belongs to another wizard page.
                page.evaluate("$('renderBtn').click()")
            def preview_blocked():
                return page.evaluate("""()=>({tag:$('previewTag').textContent,ready,sceneError,playing,frame:!!frame,message:$('renderStatus').textContent})""")
            def framecheck_button():
                panel=page.locator("#exportReadiness")
                summary=page.locator("#exportReadiness > summary")
                assert panel.count()==1 and summary.count()==1
                assert summary.is_visible() and summary.is_enabled()
                if not panel.evaluate("(el)=>el.open"):
                    summary.click()
                assert panel.evaluate("(el)=>el.open")
                button=page.locator("#checkFramesBtn")
                assert button.count()==1 and button.is_visible() and button.is_enabled()
                return button
            # Bounded navigation preflight on the full app before functional tests.
            set_code(benign)
            panel=page.locator("#exportReadiness")
            summary=page.locator("#exportReadiness > summary")
            assert not panel.evaluate("(el)=>el.open")
            assert panel.locator("summary").count()==2
            assert not page.locator("#checkFramesBtn").is_visible()
            framecheck_button()
            r["navigation_smoke"]={"status":"PASS","descendant_summaries":2,"direct_summaries":summary.count(),"opened":True,"button_visible_enabled":True}
            summary.click()
            assert not panel.evaluate("(el)=>el.open")
            # Keep historical malformed fixture as an actual UI negative, not containment evidence.
            before=set_code(invalid);prior=before_operation("invalid frame-check");framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            delta=observed("invalid frame-check",prior)
            assert "HTML belum lengkap" in page.locator("#frameCheckRows").text_content()
            assert "0/1 lulus" in page.locator("#frameCheckStatus").inner_text()
            assert delta=={"capture_starts":0,"trusted_csp":0,"prototype_signals":0},delta
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("!$('checkFramesBtn').disabled&&$('cancelFramesBtn').hidden&&qaContainment.count()===0&&document.querySelectorAll('iframe[aria-hidden=true]').length===0")
            r["cases"].append({"name":"invalid missing-head rejected before capture","status":"PASS","observed":delta})
            prior=before_operation("preview before fixture setup");before=set_code(fixtures["preview"]);observed("preview before fixture setup",prior);prior=before_operation("preview block");click_render()
            page.wait_for_function("$('previewTag').textContent==='BLOCKED'",timeout=8000)
            state=preview_blocked()
            assert state["tag"]=="BLOCKED" and not state["ready"] and state["sceneError"] and not state["playing"] and not state["frame"],state
            assert page.evaluate("JSON.stringify(project)")==before
            count=page.evaluate("qaContainment.evidence.length")
            page.wait_for_timeout(500)
            assert page.evaluate("qaContainment.evidence.length")==count and page.evaluate("frame===null")
            click_render();assert page.evaluate("frame===null&&$('previewTag').textContent==='BLOCKED'")
            observed("preview block",prior)
            r["cases"].append({"name":"preview fail closed; no automatic or same-code rerun","status":"PASS","state":state})
            safe=set_code(benign);click_render();page.wait_for_function("ready&&$('previewTag').textContent==='READY'")
            assert page.evaluate("JSON.stringify(project)")==safe
            r["cases"].append({"name":"explicit corrected preview retry","status":"PASS"})
            # Natural UI flow is intentionally retained as a separate quarantine rejection control.
            # It is not a capture containment pass.
            before=set_code(fixtures["framecheck"])
            page.wait_for_function("$('previewTag').textContent==='BLOCKED'",timeout=8000)
            natural_setup=snapshot()
            assert natural_setup["blocked"]>=2 and not natural_setup["preview"] and natural_setup["signals"][-1]["preview"] and natural_setup["signals"][-1]["captures"]==0
            prior=before_operation("natural auto-preview quarantine")
            framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            delta=observed("natural auto-preview quarantine",prior)
            natural_trace=r["diagnostic_stream"][r["operation_details"]["natural auto-preview quarantine"]["trace_start"]:]
            assert delta=={"capture_starts":0,"trusted_csp":0,"prototype_signals":0},delta
            assert any(x["kind"]=="capture-throw" and x.get("fixture")=="framecheck" for x in natural_trace)
            assert not any(x["kind"] in ("capture-return","append-return","observer-add") for x in natural_trace)
            assert "diblokir" in page.locator("#frameCheckRows").text_content()
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("!$('checkFramesBtn').disabled&&$('cancelFramesBtn').hidden&&qaContainment.count()===0&&document.querySelectorAll('iframe[aria-hidden=true]').length===0")
            r["natural_flow_signals"]=snapshot()["signals"]
            r["cases"].append({"name":"natural auto-preview quarantine rejects capture before start","status":"PASS","delta":delta})
            # New page/context: no inherited quarantine. No prototype resets or bypasses.
            context.close()
            context=browser.new_context(ignore_https_errors=True,accept_downloads=True)
            page=context.new_page();page.on("pageerror",lambda e:r["errors"].append(str(e)))
            downloads=[];page.on("download",lambda d:downloads.append(d.suggested_filename))
            response=page.goto(origin+"/index.html")
            assert response.ok and response.headers.get("content-security-policy")=="frame-src 'none'" and page.evaluate("isSecureContext")
            install_observers(page,"capture-only")
            if a.browser=="webkit":wk_watch(browser,context,page,"capture-only")
            set_code(benign)
            page.wait_for_function("ready&&!!frame&&$('previewTag').textContent==='READY'",timeout=8000)
            def set_capture_only(code,expected_blocked):
                # Benign stage5 already entered; do not call goStep/loadScene on the capture fixture.
                state=page.evaluate("""code=>{pause();destroyFrame();if(uxStep!==5)throw Error('Not in stage5');project.scenes[selected].code=code;updateLists();clearTimeout(saveTimer);save();return {project:JSON.stringify(project),snapshot:qaSnapshot()}}""",code)
                s=state["snapshot"]
                assert not s["preview"] and s["sessions"]==0 and s["blocked"]==expected_blocked and not s["frameCheckBusy"] and not s["exportBusy"],s
                page.wait_for_timeout(250)
                after=snapshot()
                assert after==s,(s,after)
                assert page.evaluate("uxStep===5&&frame===null&&document.querySelectorAll('iframe[aria-hidden=true]').length===0")
                return state["project"]
            before=set_capture_only(fixtures["framecheck"],0)
            prior=before_operation("blocked frame-check")
            start=time.monotonic();framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            elapsed=round((time.monotonic()-start)*1000)
            result=page.evaluate("""()=>({rows:$('frameCheckRows').textContent,status:$('frameCheckStatus').textContent,unlocked:!$('checkFramesBtn').disabled,cancelHidden:$('cancelFramesBtn').hidden,iframes:document.querySelectorAll('iframe[aria-hidden=true]').length,sessions:qaContainment.count()})""")
            delta=observed("blocked frame-check",prior)
            r["framecheck_observed_ui"]=result
            assert delta["capture_starts"]>=1 and delta["trusted_csp"]>=1 and delta["prototype_signals"]>=1,delta
            assert "diblokir" in result["rows"] and result["unlocked"] and result["cancelHidden"] and result["iframes"]==0 and result["sessions"]==0,result
            assert elapsed<8500 and page.evaluate("JSON.stringify(project)")==before
            require_capture_trace("blocked frame-check","framecheck",True)
            r["cases"].append({"name":"frame-check fail closed","status":"PASS","elapsed_ms":elapsed,"ui":result})
            safe=set_capture_only(benign,1);prior=before_operation("corrected frame-check");framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            delta=observed("corrected frame-check",prior)
            assert delta["capture_starts"]>=1 and delta["trusted_csp"]==0 and delta["prototype_signals"]==0,delta
            assert "1/1 lulus" in page.locator("#frameCheckStatus").inner_text()
            assert page.evaluate("JSON.stringify(project)")==safe
            require_capture_trace("corrected frame-check","benign",False)
            r["cases"].append({"name":"explicit corrected frame-check retry","status":"PASS"})
            for k,v in {"videoScope":"all","videoEngine":"webcodecs","videoFormat":"webm","videoResolution":"854","videoFPS":"24"}.items():
                if a.browser=="webkit":wk_event("capture-only","select-start",k)
                page.locator("#"+k).select_option(v)
                if a.browser=="webkit":wk_event("capture-only","select-end",k)
            if a.browser=="webkit":
                wk_event("capture-only","pre-probe")
                cap=wk_probe(page,browser,"post-capture-main")
            else:
                cap=page.evaluate("""async()=>{try{return (await VideoEncoder.isConfigSupported({codec:'vp8',width:480,height:854,bitrate:1000000,framerate:24})).supported}catch(e){return false}}""")
            if cap:
                before=set_capture_only(fixtures["export"],1);prior=before_operation("blocked native export")
                start=time.monotonic();page.locator("#downloadVideoBtn").click()
                page.wait_for_function("exportController===null",timeout=30000)
                state=page.evaluate("""()=>({message:$('videoStatus').textContent,unlocked:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>!$(id).disabled),cancelHidden:$('cancelVideoBtn').hidden,noPartial:readyVideoURL===null&&$('videoDownloadFallback').hidden,iframes:document.querySelectorAll('iframe[aria-hidden=true]').length,sessions:qaContainment.count()})""")
                delta=observed("blocked native export",prior)
                r["export_observed_ui"]=state
                assert delta["capture_starts"]>=1 and delta["trusted_csp"]>=1 and delta["prototype_signals"]>=1,delta
                assert "diblokir" in state["message"] and state["unlocked"] and state["cancelHidden"] and state["noPartial"] and state["iframes"]==0 and state["sessions"]==0,state
                assert not downloads and page.evaluate("JSON.stringify(project)")==before
                require_capture_trace("blocked native export","export",True)
                r["cases"].append({"name":"native export blocked/no partial/locks","status":"PASS","elapsed_ms":round((time.monotonic()-start)*1000),"ui":state})
                safe=set_capture_only(benign,2);prior=before_operation("corrected native export")
                with page.expect_download(timeout=60000) as dl:page.locator("#downloadVideoBtn").click()
                file=out/"retry.webm";dl.value.save_as(file)
                page.wait_for_function("exportController===null",timeout=60000)
                delta=observed("corrected native export",prior)
                assert delta["capture_starts"]>=1 and delta["trusted_csp"]==0 and delta["prototype_signals"]==0,delta
                require_capture_trace("corrected native export","benign",False)
                probe=json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-count_frames","-show_streams","-show_format","-of","json",str(file)],text=True))
                stream=probe["streams"][0]
                assert stream["codec_name"]=="vp8" and stream["width"]==480 and stream["height"]==854 and int(stream["nb_read_frames"])==72,stream
                subprocess.run(["ffmpeg","-v","error","-i",str(file),"-f","null","-"],check=True)
                assert page.evaluate("JSON.stringify(project)")==safe
                r["cases"].append({"name":"explicit corrected native export/independent decode","status":"PASS","codec":stream["codec_name"],"frames":stream["nb_read_frames"]})
                file.unlink()
            else:r["cases"].append({"name":"native WebM export","status":"NOT_TESTED","reason":"VP8 WebCodecs capability unavailable"})
            if a.browser=="chromium":assert cap,"Chromium VP8 positive control required"
            assert r["requests"]==["/qa-canary/host-positive"],r["requests"]
            assert not r["errors"],r["errors"]
            r["signals"]=page.evaluate("qaContainment.evidence")
            assert len(r["signals"])>=(2 if cap else 1) and len(r["natural_flow_signals"])>=2
            assert all(s["captures"]>=1 and not s["preview"] for s in r["signals"])
            assert page.url==origin+"/index.html"
            # Separate disposable context so attribution controls do not contaminate functional retry.
            if a.browser=="webkit":wk_event("capture-only","expected-close")
            context.close()
            context=browser.new_context(ignore_https_errors=True)
            page=context.new_page();page.on("pageerror",lambda e:r["errors"].append(str(e)))
            page.goto(origin+"/index.html")
            before=set_code(benign);click_render();page.wait_for_function("ready&&$('previewTag').textContent==='READY'")
            page.evaluate("""()=>{window.qaForged=new Event('securitypolicyviolation',{bubbles:true});Object.defineProperty(qaForged,'effectiveDirective',{value:'frame-src'});document.dispatchEvent(qaForged)}""")
            assert page.evaluate("!qaForged.isTrusted&&qaContainment.evidence.length===0&&ready&&!!frame&&qaContainment.blocked()===0")
            assert page.evaluate("JSON.stringify(project)")==before
            r["cases"].append({"name":"forged synthetic event ignored","status":"PASS"})
            # Independent host-created benign iframe is blocked by the actual response policy.
            # Its event cannot be reliably attributed to the active preview; record collateral shutdown as FAIL.
            page.evaluate("""url=>{const el=document.createElement('iframe');el.id='qaUnrelated';el.src=url;document.body.append(el)}""",origin+"/qa-canary/unrelated")
            page.wait_for_function("qaContainment.evidence.length===1",timeout=8000)
            collateral=page.evaluate("frame===null&&$('previewTag').textContent==='BLOCKED'")
            assert page.evaluate("JSON.stringify(project)")==before
            r["cases"].append({"name":"unrelated trusted CSP event attribution","status":"FAIL" if collateral else "PASS","collateral_preview_blocked":collateral,"signal":page.evaluate("qaContainment.evidence.at(-1)")})
            context.close()
            context=browser.new_context(ignore_https_errors=True)
            page=context.new_page();page.on("pageerror",lambda e:r["errors"].append(str(e)))
            page.goto(origin+"/index.html")
            before=set_code(benign);click_render();page.wait_for_function("ready&&$('previewTag').textContent==='READY'")
            # Direct harness session (not simultaneous public UI operations) with distinct synthetic source.
            page.evaluate("""code=>{window.qaOther=captureSession(code,64,64);window.qaOtherResult=qaOther.capture(0).then(b=>{b.close();return 'captured'},e=>String(e.message));}""",concurrent_benign)
            assert page.evaluate("qaOtherResult")=="captured"
            assert page.evaluate("qaContainment.count()===1&&!!frame")
            page.evaluate("""url=>{const el=document.createElement('iframe');el.src=url;document.body.append(el)}""",origin+"/qa-canary/concurrent-unrelated")
            page.wait_for_function("qaContainment.evidence.length===1",timeout=8000)
            concurrent=page.evaluate("""async()=>{let error=null;try{let b=await qaOther.capture(0);b.close()}catch(e){error=String(e.message)}return {previewBlocked:frame===null&&$('previewTag').textContent==='BLOCKED',captureClosed:!!error,error,sessions:qaContainment.count(),quarantined:qaContainment.blocked(),signal:qaContainment.evidence.at(-1)}}""")
            assert page.evaluate("JSON.stringify(project)")==before
            r["cases"].append({"name":"concurrent distinct-session attribution","status":"FAIL" if concurrent["previewBlocked"] or concurrent["captureClosed"] else "PASS","observed":concurrent})
            assert r["requests"]==["/qa-canary/host-positive"],r["requests"]
            assert not r["errors"],r["errors"]
            r["attribution_certified"]=not collateral and not concurrent["previewBlocked"] and not concurrent["captureClosed"]
            context.close();browser.close()
            if a.browser=="webkit":
                assert "control_error" not in r["webkit_diagnostic"],r["webkit_diagnostic"]
        server.shutdown()
    r["status"]="SCOPED_UX_PASS_ATTRIBUTION_NOT_ESTABLISHED" if not r["attribution_certified"] else "SCOPED_PROTOTYPE_PASS"
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2));print(json.dumps(r),flush=True)
