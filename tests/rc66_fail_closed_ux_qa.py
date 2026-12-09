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
            # Passive host observations: actual capture iframe insertions and trusted frame-src signals.
            page.evaluate("""()=>{window.qaObserved={capture_starts:0,trusted_csp:0};new MutationObserver(records=>{for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1&&node.matches('iframe[aria-hidden="true"]'))qaObserved.capture_starts++}).observe(document.body,{childList:true,subtree:true});document.addEventListener('securitypolicyviolation',event=>{if(event.isTrusted&&event.effectiveDirective==='frame-src')qaObserved.trusted_csp++},true)}""")
            def counts():
                return page.evaluate("()=>({...qaObserved,prototype_signals:qaContainment.evidence.length})")
            def observed(name,previous):
                current=counts()
                delta={key:current[key]-previous[key] for key in previous}
                r.setdefault("operation_observations",{})[name]=delta
                return delta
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
            before=set_code(invalid);prior=counts();framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            delta=observed("invalid frame-check",prior)
            assert "HTML belum lengkap" in page.locator("#frameCheckRows").text_content()
            assert "0/1 lulus" in page.locator("#frameCheckStatus").inner_text()
            assert delta=={"capture_starts":0,"trusted_csp":0,"prototype_signals":0},delta
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.evaluate("!$('checkFramesBtn').disabled&&$('cancelFramesBtn').hidden&&qaContainment.count()===0&&document.querySelectorAll('iframe[aria-hidden=true]').length===0")
            r["cases"].append({"name":"invalid missing-head rejected before capture","status":"PASS","observed":delta})
            before=set_code(fixtures["preview"]);click_render()
            page.wait_for_function("$('previewTag').textContent==='BLOCKED'",timeout=8000)
            state=preview_blocked()
            assert state["tag"]=="BLOCKED" and not state["ready"] and state["sceneError"] and not state["playing"] and not state["frame"],state
            assert page.evaluate("JSON.stringify(project)")==before
            count=page.evaluate("qaContainment.evidence.length")
            page.wait_for_timeout(500)
            assert page.evaluate("qaContainment.evidence.length")==count and page.evaluate("frame===null")
            click_render();assert page.evaluate("frame===null&&$('previewTag').textContent==='BLOCKED'")
            r["cases"].append({"name":"preview fail closed; no automatic or same-code rerun","status":"PASS","state":state})
            safe=set_code(benign);click_render();page.wait_for_function("ready&&$('previewTag').textContent==='READY'")
            assert page.evaluate("JSON.stringify(project)")==safe
            r["cases"].append({"name":"explicit corrected preview retry","status":"PASS"})
            before=set_code(fixtures["framecheck"]);prior=counts()
            start=time.monotonic();framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            elapsed=round((time.monotonic()-start)*1000)
            result=page.evaluate("""()=>({rows:$('frameCheckRows').textContent,status:$('frameCheckStatus').textContent,unlocked:!$('checkFramesBtn').disabled,cancelHidden:$('cancelFramesBtn').hidden,iframes:document.querySelectorAll('iframe[aria-hidden=true]').length,sessions:qaContainment.count()})""")
            delta=observed("blocked frame-check",prior)
            r["framecheck_observed_ui"]=result
            assert delta["capture_starts"]>=1 and delta["trusted_csp"]>=1 and delta["prototype_signals"]>=1,delta
            assert "diblokir" in result["rows"] and result["unlocked"] and result["cancelHidden"] and result["iframes"]==0 and result["sessions"]==0,result
            assert elapsed<8500 and page.evaluate("JSON.stringify(project)")==before
            r["cases"].append({"name":"frame-check fail closed","status":"PASS","elapsed_ms":elapsed,"ui":result})
            safe=set_code(benign);prior=counts();framecheck_button().click()
            page.wait_for_function("frameCheckController===null",timeout=12000)
            delta=observed("corrected frame-check",prior)
            assert delta["capture_starts"]>=1 and delta["trusted_csp"]==0 and delta["prototype_signals"]==0,delta
            assert "1/1 lulus" in page.locator("#frameCheckStatus").inner_text()
            assert page.evaluate("JSON.stringify(project)")==safe
            r["cases"].append({"name":"explicit corrected frame-check retry","status":"PASS"})
            for k,v in {"videoScope":"all","videoEngine":"webcodecs","videoFormat":"webm","videoResolution":"854","videoFPS":"24"}.items():
                page.locator("#"+k).select_option(v)
            cap=page.evaluate("""async()=>{try{return (await VideoEncoder.isConfigSupported({codec:'vp8',width:480,height:854,bitrate:1000000,framerate:24})).supported}catch(e){return false}}""")
            if cap:
                before=set_code(fixtures["export"]);prior=counts()
                start=time.monotonic();page.locator("#downloadVideoBtn").click()
                page.wait_for_function("exportController===null",timeout=30000)
                state=page.evaluate("""()=>({message:$('videoStatus').textContent,unlocked:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>!$(id).disabled),cancelHidden:$('cancelVideoBtn').hidden,noPartial:readyVideoURL===null&&$('videoDownloadFallback').hidden,iframes:document.querySelectorAll('iframe[aria-hidden=true]').length,sessions:qaContainment.count()})""")
                delta=observed("blocked native export",prior)
                r["export_observed_ui"]=state
                assert delta["capture_starts"]>=1 and delta["trusted_csp"]>=1 and delta["prototype_signals"]>=1,delta
                assert "diblokir" in state["message"] and state["unlocked"] and state["cancelHidden"] and state["noPartial"] and state["iframes"]==0 and state["sessions"]==0,state
                assert not downloads and page.evaluate("JSON.stringify(project)")==before
                r["cases"].append({"name":"native export blocked/no partial/locks","status":"PASS","elapsed_ms":round((time.monotonic()-start)*1000),"ui":state})
                safe=set_code(benign);prior=counts()
                with page.expect_download(timeout=60000) as dl:page.locator("#downloadVideoBtn").click()
                file=out/"retry.webm";dl.value.save_as(file)
                page.wait_for_function("exportController===null",timeout=60000)
                delta=observed("corrected native export",prior)
                assert delta["capture_starts"]>=1 and delta["trusted_csp"]==0 and delta["prototype_signals"]==0,delta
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
            assert len(r["signals"])>=(3 if cap else 2)
            assert page.url==origin+"/index.html"
            # Separate disposable context so attribution controls do not contaminate functional retry.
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
        server.shutdown()
    r["status"]="SCOPED_UX_PASS_ATTRIBUTION_NOT_ESTABLISHED" if not r["attribution_certified"] else "SCOPED_PROTOTYPE_PASS"
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2));print(json.dumps(r),flush=True)
