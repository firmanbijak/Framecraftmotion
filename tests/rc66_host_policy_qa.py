"""FC-031 isolated host-response policy feasibility; no production modifications."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, time
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument("--browser",choices=["chromium","firefox","webkit"],default="chromium")
args=parser.parse_args()
root=pathlib.Path(".").resolve()
out=root/"evidence"/"host-policy";out.mkdir(parents=True,exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
   "source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),
   "requests":[],"rows":[],"status":"INCOMPLETE"}
assert (root/"index.html").read_bytes()==subprocess.check_output(["git","show",r["tested_sha"]+":index.html"])
class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        if self.path.startswith("/index.html?policy=restrict"):
            self.send_header("Content-Security-Policy","frame-src 'none'")
        super().end_headers()
    def do_GET(self):
        if self.path.startswith("/qa-policy/"):
            r["requests"].append(self.path)
            self.send_response(200);self.send_header("Content-Type","text/plain")
            self.send_header("Cache-Control","no-store");self.end_headers()
            self.wfile.write(b"synthetic")
        else:super().do_GET()
try:
    cert=out/"cert.pem";key=out/"key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"https://127.0.0.1:{server.server_port}"
    with sync_playwright() as pw:
        b=getattr(pw,args.browser).launch();r["browser"]=b.version;r["engine"]=args.browser
        for policy in ("baseline","restrict"):
            for mode in ("preview","capture"):
                c=b.new_context(ignore_https_errors=True)
                page=c.new_page()
                row={"policy":policy,"mode":mode,"errors":[],"console":[],"csp_violations":[]}
                r["rows"].append(row)
                page.on("pageerror",lambda e:row["errors"].append(str(e)))
                page.on("console",lambda msg:row["console"].append({"type":msg.type,"text":msg.text[:500]}))
                response=page.goto(origin+"/index.html?policy="+policy,wait_until="load")
                row["response_policy"]=response.headers.get("content-security-policy")
                row["secure_context"]=page.evaluate("isSecureContext")
                row["header_valid"]=row["response_policy"]==("frame-src 'none'" if policy=="restrict" else None)
                row["response_ok"]=response.ok
                row["navigation_events"]=[]
                page.on("framenavigated",lambda fr:row["navigation_events"].append({"main":fr==page.main_frame,"url":fr.url}))
                positive="/qa-policy/"+policy+"-"+mode+"-positive"
                canary="/qa-policy/"+policy+"-"+mode+"-navigation"
                row["host_positive"]=page.evaluate("async u=>(await fetch(u)).ok",origin+positive)
                assert row["host_positive"] and positive in r["requests"]
                code="""<!doctype html><html><body><canvas></canvas><script>
                window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size?.width||64;c.height=size?.height||64;const ctx=c.getContext('2d');ctx.fillStyle='#345678';ctx.fillRect(0,0,c.width,c.height);parent.postMessage({qaPolicyRendered:true,width:c.width,height:c.height,pixel:Array.from(ctx.getImageData(0,0,1,1).data)},'*')};
                setTimeout(()=>{parent.postMessage({qaPolicyAttempt:true},'*');window.location.href=NAV_URL},1000);
                </script></body></html>""".replace("NAV_URL",json.dumps(origin+canary))
                page.evaluate("""()=>{window.qaPolicyMarkers=0;window.qaPolicyPixels=[];window.qaPolicyTarget=null;window.qaPolicyViolations=[];addEventListener('securitypolicyviolation',e=>qaPolicyViolations.push({directive:e.effectiveDirective,blocked:e.blockedURI}));addEventListener('message',e=>{if(!qaPolicyTarget||e.source!==qaPolicyTarget)return;if(e.data?.qaPolicyAttempt===true)qaPolicyMarkers++;if(e.data?.qaPolicyRendered===true)qaPolicyPixels.push(e.data.pixel)})}""")
                try:
                    if mode=="preview":
                        page.evaluate("""code=>{let p=freshProject();p.scenes[0].code=code;replace(p);goStep(5);loadScene(0,0);window.qaPolicyTarget=frame.contentWindow}""",code)
                        page.wait_for_function("ready===true",timeout=3000)
                        page.wait_for_function("qaPolicyPixels.length>0",timeout=3000)
                        row["render_positive"]=page.evaluate("qaPolicyPixels.some(p=>JSON.stringify(p)==='[52,86,120,255]')")
                    else:
                        row["render_positive"]=page.evaluate("""async code=>{window.qaPolicySession=captureSession(code,64,64);window.qaPolicyTarget=Array.from(document.querySelectorAll('iframe')).at(-1).contentWindow;let bitmap=await qaPolicySession.capture(0);let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d');g.drawImage(bitmap,0,0);let pixel=Array.from(g.getImageData(0,0,1,1).data);let ok=bitmap.width===64&&bitmap.height===64&&JSON.stringify(pixel)==='[52,86,120,255]';bitmap.close();return ok}""",code)
                except Exception as e:
                    row["render_positive"]=False;row["render_error"]=str(e)
                project_before=page.evaluate("JSON.stringify(project)")
                page.wait_for_timeout(1800)
                row["attempt_markers"]=page.evaluate("qaPolicyMarkers")
                row["network_request"]=canary in r["requests"]
                row["host_intact"]=page.url==origin+"/index.html?policy="+policy
                row["csp_violations"]=page.evaluate("qaPolicyViolations")
                # A blocked navigation may destroy the child document; measure continuity
                # independently from a fresh session recovery, never silently retry.
                row["post_attempt_child_urls"]=[fr.url for fr in page.frames if fr!=page.main_frame]
                continuity_start=time.monotonic()
                if mode=="preview":
                    row["continuity"]=page.evaluate("""async()=>{let n=qaPolicyPixels.length;frame?.contentWindow.postMessage({kind:'render',token:frameToken,seconds:0.25},'*');await new Promise(r=>setTimeout(r,500));return qaPolicyPixels.length>n}""")
                    row["preview_state_after_attempt"]=page.evaluate("()=>({ready,sceneError,playing,tag:$('previewTag').textContent})")
                    page.evaluate("destroyFrame()")
                else:
                    row["continuity"]=page.evaluate("""async()=>{try{let b=await qaPolicySession.capture(0.25);let ok=b.width===64&&b.height===64;b.close();return ok}catch(e){return false}finally{qaPolicySession?.close()}}""")
                row["continuity_elapsed_ms"]=round((time.monotonic()-continuity_start)*1000)
                row["project_preserved_before_explicit_recovery"]=page.evaluate("JSON.stringify(project)")==project_before
                row["cleanup"]=page.evaluate("document.querySelectorAll('iframe').length===0")
                recovery_code=code.split("setTimeout(()=>{parent.postMessage({qaPolicyAttempt:true}")[0]+"</script></body></html>"
                try:
                    if mode=="preview":
                        page.evaluate("""code=>{qaPolicyPixels=[];let p=freshProject();p.scenes[0].code=code;replace(p);goStep(5);loadScene(0,0);qaPolicyTarget=frame.contentWindow}""",recovery_code)
                        page.wait_for_function("ready===true&&qaPolicyPixels.length>0",timeout=3000)
                        row["recovery"]=page.evaluate("qaPolicyPixels.some(p=>JSON.stringify(p)==='[52,86,120,255]')")
                        page.evaluate("destroyFrame()")
                    else:
                        row["recovery"]=page.evaluate("""async code=>{let s=captureSession(code,64,64);try{let b=await s.capture(0);let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d');g.drawImage(b,0,0);let ok=b.width===64&&b.height===64&&JSON.stringify(Array.from(g.getImageData(0,0,1,1).data))==='[52,86,120,255]';b.close();return ok}finally{s.close()}}""",recovery_code)
                except Exception as e:
                    row["recovery"]=False;row["recovery_error"]=str(e)
                row["recovery_cleanup"]=page.evaluate("document.querySelectorAll('iframe').length===0")
                row["network_request"]=canary in r["requests"]
                row["final_host_intact"]=page.url==origin+"/index.html?policy="+policy
                row["restricted_frame_src_diagnostic"]=any(v.get("directive")=="frame-src" for v in row["csp_violations"])
                page.close();c.close()
        b.close()
    baseline=[x for x in r["rows"] if x["policy"]=="baseline"]
    candidate=[x for x in r["rows"] if x["policy"]=="restrict"]
    def valid(x):
        return x["header_valid"] and x["secure_context"] and x["response_ok"] and x["host_positive"] and not x["errors"] and x["attempt_markers"]==1 and x["cleanup"] and x["recovery"] and x["recovery_cleanup"] and x["final_host_intact"] and x["project_preserved_before_explicit_recovery"] and (x["mode"]!="capture" or x["continuity_elapsed_ms"]<=8500)
    baseline_ok=len(baseline)==2 and all(valid(x) and x["render_positive"] and x["attempt_markers"]>0 and x["network_request"] and x["host_intact"] for x in baseline)
    candidate_ok=len(candidate)==2 and all(valid(x) and x["render_positive"] and x["attempt_markers"]>0 and not x["network_request"] and x["host_intact"] and x["restricted_frame_src_diagnostic"] for x in candidate)
    r["status"]="SCOPED_FEASIBILITY" if baseline_ok and candidate_ok else "NOT_ESTABLISHED"
    r["baseline_valid"]=baseline_ok
    r["continuity_all_restricted"]=all(x["continuity"] for x in candidate)
    r["availability_certified"]=False
    r["limitations"]="Single engine per job, self-signed loopback HTTPS with certificate errors ignored for synthetic test only; bounded observation. Capture elapsed threshold is a QA observation, not an independent watchdog; preview state recorded, not certified. Recovery explicitly replaces synthetic fixture in preview; no user data or production UI recovery certification. No production enforcement, full visual/export/legacy or network containment certification."
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2));print(json.dumps(r),flush=True)
if r["status"]!="SCOPED_FEASIBILITY":raise SystemExit(1)
