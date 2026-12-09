"""Full export button tests on exact merged RC66 checkout. Real encoders; labelled fault injection only for fallback."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, time, traceback
from fractions import Fraction
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument("--engine",choices=["wasm","webcodecs"],required=True)
p.add_argument("--format",choices=["mp4","webm"],required=True)
p.add_argument("--browser",choices=["chromium","chrome"],required=True)
p.add_argument("--expected-sha",required=True)
p.add_argument("--root",default="runtime")
p.add_argument("--out",required=True)
a=p.parse_args()
root=pathlib.Path(a.root).resolve()
out=pathlib.Path(a.out).resolve()
out.mkdir(parents=True,exist_ok=True)
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"engine":a.engine,"format":a.format,"cases":[],"http_requests":[],"page_errors":[],"console":[],"status":"NOT TESTED"}
def save(): (out/"result.json").write_text(json.dumps(r,ensure_ascii=False,indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".wasm":"application/wasm",".js":"text/javascript"}
    def log_message(self,fmt,*args):
        r["http_requests"].append(fmt%args)
        super().log_message(fmt,*args)
def probe(path,w,h,fps,n,fmt):
    raw=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_frames","-show_format","-of","json",str(path)],text=True)
    path.with_suffix(path.suffix+".ffprobe.json").write_text(raw)
    x=json.loads(raw);s=x["streams"][0]
    pts=[float(f["best_effort_timestamp_time"]) for f in x["frames"]]
    d=float(x["format"]["duration"])
    rates={k:s.get(k) for k in ("avg_frame_rate","r_frame_rate")}
    result={"width":s["width"],"height":s["height"],"frames":len(pts),"duration":d,"rates":rates,"codec":s["codec_name"],"sha256":sha(path)}
    assert (s["width"],s["height"])==(w,h),result
    assert len(pts)==n and abs(d-n/fps)<=.006,result
    assert any(abs(float(Fraction(v))-fps)<.05 for v in rates.values() if v and v not in ("0/0","0/1","N/A")),rates
    assert all(y>x for x,y in zip(pts,pts[1:])),"nonmonotonic PTS"
    result["max_pts_error_s"]=max(abs(t-i/fps) for i,t in enumerate(pts))
    assert result["max_pts_error_s"]<=.0021,result
    assert s["codec_name"] in (("h264",) if fmt=="mp4" else ("vp8","vp9")),result
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-f","null","-"],check=True)
    return result
def seed(page,seconds,scene_count):
    # Explicit synthetic fixture setup, not an external AI/paste test.
    page.evaluate("""({seconds,sceneCount})=>{
      pause();destroyFrame();
      project.name='RC66 QA fixture';project.ratio='9:16';
      project.scenes=Array.from({length:sceneCount},(_,i)=>({...makeScene(i+1),name:'QA scene '+(i+1),duration:seconds/sceneCount,transition:'Hard cut',code:demoCode(i%2+1)}));
      selected=0;globalTime=0;updateLists();goStep(5);clearTimeout(saveTimer);save();
    }""",{"seconds":seconds,"sceneCount":scene_count})
def settings(page,engine,fmt,edge,fps):
    for key,val in {"videoScope":"all","videoEngine":engine,"videoFormat":fmt,"videoResolution":str(edge),"videoFPS":str(fps)}.items():
        page.locator("#"+key).select_option(val)
    return page.evaluate("""()=>Object.fromEntries(['videoScope','videoEngine','videoFormat','videoResolution','videoFPS'].map(id=>[id,document.getElementById(id).value]))""")
def download_after(page,downloads,start):
    limit=time.monotonic()+6
    while len(downloads)==start and time.monotonic()<limit: page.wait_for_timeout(100)
    assert len(downloads)==start+1,("expected one download",len(downloads)-start)
    return downloads[-1]
def run_case(page,downloads,name,engine,fmt,edge,fps,seconds,scene_count,expected,inject=False,redownload=False):
    rec={"name":name,"status":"NOT TESTED","target":{"engine":engine,"format":fmt,"long_edge":edge,"fps":fps,"seconds":seconds,"scenes":scene_count},"fault_injection":inject}
    r["cases"].append(rec)
    try:
        seed(page,seconds,scene_count)
        chosen=settings(page,engine,fmt,edge,fps)
        before=page.evaluate("JSON.stringify(project)")
        w,h=page.evaluate("x=>{const s=outputSize(project.ratio,x);return [s.width,s.height]}",edge)
        n=round(seconds*fps)
        if inject:
            # Fail the first WebCodecs export intentionally; real WASM must generate the downloaded file.
            page.evaluate("""()=>{window.qaOriginalEncodeExact=encodeExact;window.qaInjectedCalls=0;encodeExact=async (...args)=>{window.qaInjectedCalls++;throw Error('QA injected WebCodecs runtime failure');};}""")
        start=len(downloads);begin=time.monotonic()
        try:
            page.locator("#downloadVideoBtn").click()
            page.wait_for_function("exportController===null",timeout=900000)
        finally:
            if inject:
                rec["injected_calls"]=page.evaluate("window.qaInjectedCalls")
                page.evaluate("()=>{encodeExact=window.qaOriginalEncodeExact;delete window.qaOriginalEncodeExact;}")
        rec["elapsed_s"]=round(time.monotonic()-begin,3)
        rec["ui_status"]=page.locator("#videoStatus").inner_text()
        assert "selesai" in rec["ui_status"] and expected in rec["ui_status"] and "MediaRecorder" not in rec["ui_status"],rec["ui_status"]
        if inject: assert rec["injected_calls"]==1
        assert page.evaluate("JSON.stringify(project)")==before,"project changed"
        assert page.evaluate("""()=>Object.fromEntries(['videoScope','videoEngine','videoFormat','videoResolution','videoFPS'].map(id=>[id,document.getElementById(id).value]))""")==chosen,"settings changed"
        assert page.locator("#videoDownloadFallback").is_visible(),"fallback download missing"
        d=download_after(page,downloads,start);target=out/(name+"."+fmt);d.save_as(target)
        rec["media"]=probe(target,w,h,fps,n,fmt)
        # Browser decode/seek the actual UI-produced blob.
        rec["playback"]=page.evaluate("""async ({w,h,seconds})=>{
          const v=document.createElement('video');v.muted=true;v.preload='auto';
          try{await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('decode timeout')),20000);v.onloadeddata=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('decode error'))};v.src=document.getElementById('videoDownloadFallback').href;});
            if(v.videoWidth!==w||v.videoHeight!==h||Math.abs(v.duration-seconds)>.006)throw Error('browser metadata mismatch '+v.duration);
            await new Promise((resolve,reject)=>{let t=setTimeout(()=>reject(Error('seek timeout')),15000);v.onseeked=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('seek error'))};v.currentTime=seconds*.9;});
            return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,seek:v.currentTime};
          }finally{v.removeAttribute('src');v.load();}
        }""",{"w":w,"h":h,"seconds":seconds})
        if redownload:
            st=len(downloads);page.locator("#videoDownloadFallback").click()
            duplicate=out/(name+"-redownload."+fmt);download_after(page,downloads,st).save_as(duplicate)
            assert sha(duplicate)==sha(target),"fallback download bytes differ"
            rec["redownload_sha256"]=sha(duplicate)
        rec["status"]="PASS"
    except Exception:
        rec["status"]="FAIL";rec["error"]=traceback.format_exc()
        try: page.screenshot(path=str(out/(name+"-failure.png")))
        except Exception: pass
    finally:
        save()
        print(json.dumps({"case":rec},ensure_ascii=False),flush=True)
try:
    assert r["tested_sha"]==a.expected_sha,r["tested_sha"]
    r["source_sha256"]=sha(root/"index.html")
    expected=subprocess.check_output(["git","show",a.expected_sha+":index.html"])
    assert hashlib.sha256(expected).hexdigest()==r["source_sha256"]
    r["vendor_sha256"]={str(f.relative_to(root)):sha(f) for f in sorted((root/"vendor"/"ffmpeg").rglob("*")) if f.is_file()}
    assert (root/"vendor"/"ffmpeg"/"ffmpeg-core.wasm").read_bytes()[:4]==b"\0asm"
    key=out/"local-key.pem";cert=out/"local-cert.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key)
    key.unlink();cert.unlink();server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser);r["browser"]=browser.version
        page=browser.new_page(ignore_https_errors=True,accept_downloads=True,viewport={"width":1366,"height":768})
        downloads=[]
        page.on("download",lambda d:downloads.append(d))
        page.on("console",lambda m:r["console"].append({"type":m.type,"text":m.text}))
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        r["capabilities"]=page.evaluate("fcAuditCapabilities()")
        assert r["capabilities"]["secureContext"] and r["capabilities"]["protocol"]=="https:"
        expected="FFmpeg.wasm" if a.engine=="wasm" else "WebCodecs"
        run_case(page,downloads,"ui-high-1080p-9s",a.engine,a.format,1920,24,9,3,expected,redownload=True)
        run_case(page,downloads,"ui-long-720p-30s",a.engine,a.format,1280,30,30,3,expected)
        if a.format=="webm":
            if a.engine=="webcodecs":
                run_case(page,downloads,"ui-auto-primary", "auto","webm",854,24,1,1,"WebCodecs")
            else:
                run_case(page,downloads,"ui-auto-fallback-injected", "auto","webm",854,24,1,1,"FFmpeg.wasm",inject=True)
                # Mobile viewport emulation only, no physical hardware claim.
                page.set_viewport_size({"width":390,"height":844})
                rec={"name":"mobile-layout-emulation","status":"NOT TESTED"}
                r["cases"].append(rec)
                rec["layout"]=page.evaluate("()=>({viewport:innerWidth,document:document.documentElement.scrollWidth,profile:fcDeviceProfile()})")
                rec["status"]="PASS" if rec["layout"]["document"]<=rec["layout"]["viewport"]+1 else "FAIL"
                page.screenshot(path=str(out/"mobile-viewport.png"))
        assert not r["page_errors"],r["page_errors"]
        if a.engine=="wasm":
            assert any("GET /vendor/ffmpeg/ffmpeg-core.wasm" in s and "200" in s for s in r["http_requests"])
        r["status"]="PASS" if all(c["status"]=="PASS" for c in r["cases"]) else "FAIL"
        browser.close()
except Exception:
    r["status"]="FAIL";r["error"]=traceback.format_exc()
finally:
    save()
    print(json.dumps({"summary":r},ensure_ascii=False),flush=True)
if r["status"]!="PASS": raise SystemExit(1)
