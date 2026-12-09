"""FC-031 isolated host-response policy feasibility; no production modifications."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser()
parser.add_argument("--browser",choices=["chromium","firefox","webkit"],default="chromium")
args=parser.parse_args()
root=pathlib.Path(".").resolve()
out=root/"evidence"/"host-policy";out.mkdir(parents=True,exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
   "source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),
   "requests":[],"rows":[],"status":"INCOMPLETE"}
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
                row={"policy":policy,"mode":mode,"errors":[]}
                r["rows"].append(row)
                page.on("pageerror",lambda e:row["errors"].append(str(e)))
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
                page.evaluate("""()=>{window.qaPolicyMarkers=0;window.qaPolicyPixels=[];addEventListener('message',e=>{if(!Array.from(document.querySelectorAll('iframe')).some(f=>f.contentWindow===e.source))return;if(e.data?.qaPolicyAttempt===true)qaPolicyMarkers++;if(e.data?.qaPolicyRendered===true)qaPolicyPixels.push(e.data.pixel)})}""")
                try:
                    if mode=="preview":
                        page.evaluate("""code=>{let p=freshProject();p.scenes[0].code=code;replace(p);goStep(5);loadScene(0,0)}""",code)
                        page.wait_for_function("ready===true",timeout=3000)
                        page.wait_for_function("qaPolicyPixels.length>0",timeout=3000)
                        row["render_positive"]=page.evaluate("qaPolicyPixels.some(p=>JSON.stringify(p)==='[52,86,120,255]')")
                    else:
                        row["render_positive"]=page.evaluate("""async code=>{window.qaPolicySession=captureSession(code,64,64);let bitmap=await qaPolicySession.capture(0);let c=document.createElement('canvas');c.width=c.height=64;let g=c.getContext('2d');g.drawImage(bitmap,0,0);let pixel=Array.from(g.getImageData(0,0,1,1).data);let ok=bitmap.width===64&&bitmap.height===64&&JSON.stringify(pixel)==='[52,86,120,255]';bitmap.close();return ok}""",code)
                except Exception as e:
                    row["render_positive"]=False;row["render_error"]=str(e)
                page.wait_for_timeout(1800)
                row["attempt_markers"]=page.evaluate("qaPolicyMarkers")
                row["network_request"]=canary in r["requests"]
                row["host_intact"]=page.url==origin+"/index.html?policy="+policy
                page.close();c.close()
        b.close()
    baseline=[x for x in r["rows"] if x["policy"]=="baseline"]
    candidate=[x for x in r["rows"] if x["policy"]=="restrict"]
    def valid(x):
        return x["header_valid"] and x["secure_context"] and x["response_ok"] and x["host_positive"] and not x["errors"] and x["attempt_markers"]==1
    baseline_ok=len(baseline)==2 and all(valid(x) and x["render_positive"] and x["attempt_markers"]>0 and x["network_request"] and x["host_intact"] for x in baseline)
    candidate_ok=len(candidate)==2 and all(valid(x) and x["render_positive"] and x["attempt_markers"]>0 and not x["network_request"] and x["host_intact"] for x in candidate)
    r["status"]="SCOPED_FEASIBILITY" if baseline_ok and candidate_ok else "NOT_ESTABLISHED"
    r["baseline_valid"]=baseline_ok
    r["limitations"]="Single engine per job, self-signed loopback HTTPS with certificate errors ignored for synthetic test only; bounded observation. No production enforcement, full visual/export/legacy or network containment certification."
finally:
    (out/"result.json").write_text(json.dumps(r,indent=2));print(json.dumps(r),flush=True)
if r["status"]!="SCOPED_FEASIBILITY":raise SystemExit(1)
