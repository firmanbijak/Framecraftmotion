"""FC-020/021: isolated HTTPS browser QA; synthetic data and loopback only."""
import functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback
from playwright.sync_api import sync_playwright

root=pathlib.Path(".").resolve()
out=root/"evidence"/"sandbox";out.mkdir(parents=True,exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
   "source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),
   "rows":[],"page_errors":[],"canary_requests":[],"status":"FAIL"}
def record(name,status="PASS",**data):
    r["rows"].append({"name":name,"status":status,**data})
def save():
    (out/"result.json").write_text(json.dumps(r,indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/qa-canary/"):
            r["canary_requests"].append(self.path)
            self.send_response(200);self.send_header("Content-Type","text/plain")
            self.send_header("Cache-Control","no-store");self.end_headers()
            self.wfile.write(b"synthetic canary")
        else:super().do_GET()
try:
    assert hashlib.sha256(subprocess.check_output(["git","show","HEAD:index.html"])).hexdigest()==r["source_sha256"]
    cert=out/"cert.pem";key=out/"key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    origin=f"https://127.0.0.1:{server.server_port}"
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chromium");r["browser"]=b.version
        c=b.new_context(ignore_https_errors=True)
        page=c.new_page();page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        page.goto(origin+"/index.html",wait_until="load")
        assert page.evaluate("isSecureContext")
        assert page.evaluate("async u=>(await fetch(u)).ok",origin+"/qa-canary/positive")
        assert "/qa-canary/positive" in r["canary_requests"]
        record("loopback positive control")
        page.evaluate("""()=>{window.qaSandbox=[];window.qaHostMarker='synthetic';localStorage.setItem('qa-host-marker','synthetic');
          addEventListener('message',e=>{if(e.data?.qaSandbox===true)window.qaSandbox.push({origin:e.origin,data:e.data})})}""")
        code="""<!doctype html><html><body><canvas></canvas><script>
        window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size?.width||64;c.height=size?.height||64;c.getContext('2d').fillRect(0,0,c.width,c.height)};
        const result={};for(const [k,fn] of Object.entries({
          parentRead:()=>parent.qaHostMarker, parentWrite:()=>{parent.qaHostMarker='changed'},
          storage:()=>localStorage.getItem('qa-host-marker'), parentDOM:()=>parent.document.body
        })){try{fn();result[k]='ALLOWED'}catch(e){result[k]=e.name}}
        Promise.allSettled([fetch(ORIGIN+'/qa-canary/fetch'),new Promise(resolve=>{let i=new Image();i.onload=()=>resolve('loaded');i.onerror=()=>resolve('blocked');i.src=ORIGIN+'/qa-canary/image';})]).then(v=>parent.postMessage({qaSandbox:true,result,resources:v.map(x=>({status:x.status,value:x.value}))},'*'));
        </script></body></html>""".replace("ORIGIN",json.dumps(origin))
        page.evaluate("""code=>{let p=freshProject();p.scenes[0].code=code;replace(p);goStep(5);loadScene(0,0)}""",code)
        page.wait_for_function("ready && window.qaSandbox.length>0",timeout=10000)
        observed=page.evaluate("window.qaSandbox[0]")
        assert observed["origin"]=="null",observed
        assert all(v=="SecurityError" for v in observed["data"]["result"].values()),observed
        assert page.evaluate("qaHostMarker==='synthetic' && localStorage.getItem('qa-host-marker')==='synthetic'")
        record("opaque origin and parent/storage isolation",observed=observed)
        resources=observed["data"]["resources"]
        # Rejected promises may serialize an undefined value as null or omit it.
        assert isinstance(resources,list) and len(resources)==2,observed
        assert resources[0].get("status")=="rejected" and resources[0].get("value") is None,observed
        assert resources[1].get("status")=="fulfilled" and resources[1].get("value")=="blocked",observed
        page.wait_for_timeout(300)
        assert not any(p in r["canary_requests"] for p in ["/qa-canary/fetch","/qa-canary/image"]),r["canary_requests"]
        record("ordinary fetch/image loopback blocked")
        assert page.evaluate("frame.getAttribute('sandbox')==='allow-scripts'")
        record("actual preview sandbox attribute")
        before=page.evaluate("({ready,sceneError,token:frameToken})")
        page.evaluate("""()=>{for(const data of [null,{framecraft:true,token:frameToken,kind:'error',message:'synthetic wrong source'}]){
          window.dispatchEvent(new MessageEvent('message',{source:window,data}))}
          window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,data:{framecraft:true,token:frameToken-1,kind:'error',message:'synthetic stale'}}));
          window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,data:{framecraft:true,token:frameToken,kind:'unknown'}}))}""")
        assert page.evaluate("({ready,sceneError,token:frameToken})")==before
        record("preview wrong source, stale token and unknown kind ignored",method="synthetic host MessageEvent")
        page.evaluate("destroyFrame()")
        assert page.evaluate("frame===null && !ready && !document.querySelector('#stage iframe')")
        record("preview teardown")
        # Capture uses the production bridge. Stale request messages originate in
        # the synthetic scene; legitimate capture must still succeed.
        capcode="""<!doctype html><html><body><canvas></canvas><script>
        window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size.width;c.height=size.height;c.getContext('2d').fillRect(0,0,c.width,c.height)};
        addEventListener('message',e=>{if(e.source===parent&&e.data?.kind==='capture'){
          parent.postMessage({framecraft:true,token:e.data.token,kind:'capture-error',requestId:e.data.requestId-1,message:'synthetic stale'},'*');
          parent.postMessage({framecraft:true,token:'wrong',kind:'capture-error',requestId:e.data.requestId,message:'synthetic wrong token'},'*');
        }});
        </script></body></html>"""
        result=page.evaluate("""async code=>{const n=document.querySelectorAll('iframe').length;let s=captureSession(code,64,64);try{
          let x=await s.capture(0);let result={width:x.width,height:x.height};x.close();
          let y=await s.capture(0.5);result.second=y.width===64&&y.height===64;y.close();return result
          }finally{s.close();if(document.querySelectorAll('iframe').length!==n)throw Error('capture iframe leak')}}""",capcode)
        assert result=={"width":64,"height":64,"second":True},result
        record("capture positive control, stale request and wrong token ignored, teardown",observed=result)
        result=page.evaluate("""async code=>{let controller=new AbortController(),n=document.querySelectorAll('iframe').length;
          let s=captureSession(code,64,64,controller.signal);controller.abort();let rejected=false;
          try{await s.capture(0)}catch(e){rejected=true}finally{s.close()}
          return {rejected,clean:document.querySelectorAll('iframe').length===n}}""",capcode)
        assert result=={"rejected":True,"clean":True},result
        record("capture cancellation and recovery",observed=result)
        # A second normal session after cancellation proves recovery.
        assert page.evaluate("""async code=>{let s=captureSession(code,64,64);try{let b=await s.capture(0);let ok=b.width===64;b.close();return ok}finally{s.close()}}""",capcode)
        record("fresh capture after cancellation")
        # Fixture holds bitmap creation pending until the host aborts or a bounded
        # fallback expires. Production bridge and captureSession remain unchanged.
        pendingcode="""<!doctype html><html><body><canvas></canvas><script>
        window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size.width;c.height=size.height;c.getContext('2d').fillRect(0,0,c.width,c.height)};
        const nativeBitmap=window.createImageBitmap.bind(window);
        window.createImageBitmap=async (...args)=>{
          parent.postMessage({qaPendingBitmap:true},'*');
          await new Promise(resolve=>setTimeout(resolve,2500));
          return nativeBitmap(...args);
        };
        </script></body></html>"""
        active=page.evaluate("""async code=>{
          const controller=new AbortController(),n=document.querySelectorAll('iframe').length;
          let session=captureSession(code,64,64,controller.signal);
          const target=Array.from(document.querySelectorAll('iframe')).at(-1).contentWindow;
          let posted=false,settled=false,errorName=null,clean=false,expired=false;
          const listener=e=>{
            if(e.source!==target||e.data?.qaPendingBitmap!==true||settled)return;
            posted=true;controller.abort();
          };
          window.addEventListener('message',listener);
          const timeout=setTimeout(()=>{expired=true;controller.abort()},4000);
          try{
            try{let bitmap=await session.capture(0);bitmap.close()}
            catch(e){errorName=e.name}
            settled=true;
            clean=document.querySelectorAll('iframe').length===n;
            return {posted,errorName,clean,expired};
          }finally{
            clearTimeout(timeout);window.removeEventListener('message',listener);session.close();
          }
        }""",pendingcode)
        assert active=={"posted":True,"errorName":"AbortError","clean":True,"expired":False},active
        record("active capture cancellation after request receipt",observed=active)
        assert page.evaluate("""async code=>{let s=captureSession(code,64,64);try{let b=await s.capture(0);let ok=b.width===64;b.close();return ok}finally{s.close()}}""",capcode)
        record("recovery after active cancellation")
        # Exercise bitmap dimension rejection through the real capture bridge.
        # The synthetic scene substitutes a small wrong-sized bitmap, never large allocation.
        wrongsize=capcode.replace("window.renderAt=", """const nativeBitmap=window.createImageBitmap.bind(window);
        window.createImageBitmap=async ()=>{
          const small=document.createElement('canvas');small.width=32;small.height=32;
          const ctx=small.getContext('2d');ctx.fillStyle='#345678';ctx.fillRect(0,0,32,32);
          const bitmap=await nativeBitmap(small);
          parent.postMessage({qaBitmapCreated:true,width:bitmap.width,height:bitmap.height},'*');
          return bitmap;
        };
        window.renderAt=""",1)
        dimensions=page.evaluate("""async code=>{
          const n=document.querySelectorAll('iframe').length;
          let session=null,target=null,error=null,accepted=false,created=null,received=null;
          // Register before captureSession installs its production message handler.
          const listener=e=>{
            if(!target||e.source!==target)return;
            if(e.data?.qaBitmapCreated===true)created={width:e.data.width,height:e.data.height};
            if(e.data?.framecraft===true&&e.data.kind==='captured'){
              const bitmap=e.data.bitmap;
              received={isImageBitmap:bitmap instanceof ImageBitmap,width:bitmap?.width??null,height:bitmap?.height??null};
            }
          };
          window.addEventListener('message',listener);
          try{
            session=captureSession(code,64,64);
            target=Array.from(document.querySelectorAll('iframe')).at(-1).contentWindow;
            let bitmap=await session.capture(0);accepted=true;bitmap.close()
          }
          catch(e){error=e.message}
          finally{window.removeEventListener('message',listener);session?.close()}
          return {error,accepted,created,received,clean:document.querySelectorAll('iframe').length===n};
        }""",wrongsize)
        assert dimensions=={"error":"Frame tidak valid","accepted":False,"created":{"width":32,"height":32},"received":{"isImageBitmap":True,"width":32,"height":32},"clean":True},dimensions
        record("wrong-sized bitmap rejected",observed=dimensions)
        assert page.evaluate("""async code=>{let s=captureSession(code,64,64);try{let b=await s.capture(0);let ok=b.width===64&&b.height===64;b.close();return ok}finally{s.close()}}""",capcode)
        record("fresh capture after bitmap rejection")
        # Observe navigation in a disposable preview, using only a local synthetic canary.
        # Record any successful self-navigation as an explicit nonpassing finding.
        navcode="""<!doctype html><html><body><canvas></canvas><script>
        window.renderAt=()=>{};
        let outcome='attempted';
        try{window.top.location.href=TOP_URL}catch(e){outcome=e.name}
        parent.postMessage({qaNav:true,outcome},'*');
        setTimeout(()=>{window.location.href=SELF_URL},100);
        </script></body></html>""".replace("TOP_URL",json.dumps(origin+"/qa-canary/top-navigation")).replace("SELF_URL",json.dumps(origin+"/qa-canary/self-navigation"))
        navpage=c.new_page()
        navpage.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        navpage.goto(origin+"/index.html",wait_until="load")
        navpage.evaluate("""()=>{window.qaNavEvents=[];addEventListener('message',e=>{
          if(e.source===frame?.contentWindow&&e.data?.qaNav===true)qaNavEvents.push(e.data.outcome)
        })}""")
        navpage.evaluate("""code=>{let p=freshProject();p.scenes[0].code=code;replace(p);goStep(5);loadScene(0,0)}""",navcode)
        navpage.wait_for_timeout(1500)
        requests=[p for p in r["canary_requests"] if p in ("/qa-canary/top-navigation","/qa-canary/self-navigation")]
        host_intact=navpage.url==origin+"/index.html"
        outcomes=navpage.evaluate("window.qaNavEvents") if host_intact else []
        navpage.close()
        record("top navigation containment","PASS" if host_intact and outcomes==["SecurityError"] and "/qa-canary/top-navigation" not in requests else "FAIL",host_intact=host_intact,outcomes=outcomes,requests=requests)
        record("self navigation loopback containment","PASS" if "/qa-canary/self-navigation" not in requests and outcomes==["SecurityError"] else "FAIL",requests=requests,outcomes=outcomes)
        assert all(row["status"]=="PASS" for row in r["rows"]),r["rows"][-2:]
        assert not r["page_errors"],r["page_errors"]
        r["status"]="SCOPED_PASS"
        r["not_tested"]=["same-frame bridge impersonation with matching request","other bitmap rejection boundaries","CPU starvation","physical devices","other browser engines","production hosting"]
        c.close();b.close()
except Exception:r["error"]=traceback.format_exc()
finally:save();print(json.dumps(r),flush=True)
if r["status"]!="SCOPED_PASS":raise SystemExit(1)
