"""Actual browser encoder smoke test; no encoder substitution. Run after vendor setup."""
import argparse, functools, hashlib, http.server, json, os, pathlib, ssl, subprocess, threading, traceback
from fractions import Fraction
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("--engine",choices=["wasm","webcodecs"],required=True)
p.add_argument("--format",choices=["mp4","webm"],required=True)
p.add_argument("--root",default="runtime")
p.add_argument("--out",default="evidence")
p.add_argument("--browser",choices=["chromium","chrome"],default="chromium")
a=p.parse_args()
root=pathlib.Path(a.root).resolve()
out=pathlib.Path(a.out).resolve()
out.mkdir(parents=True,exist_ok=True)
result={"engine":a.engine,"format":a.format,"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":None,"cases":[],"http_requests":[],"console":[],"page_errors":[],"status":"NOT TESTED"}
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def save(): (out/"result.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".wasm":"application/wasm",".js":"text/javascript"}
    def log_message(self,fmt,*args):
        result["http_requests"].append(fmt%args)
        super().log_message(fmt,*args)
def probe(path,w,h,fps,count):
    raw=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_frames","-show_format","-of","json",str(path)],text=True)
    path.with_suffix(path.suffix+".ffprobe.json").write_text(raw)
    x=json.loads(raw); s=x["streams"][0]
    pts=[float(f["best_effort_timestamp_time"]) for f in x["frames"]]
    duration=float(x["format"]["duration"])
    fps_values={k:s.get(k) for k in ("avg_frame_rate","r_frame_rate")}
    rates=[float(Fraction(v)) for v in fps_values.values() if v and v not in ("0/0","0/1","N/A")]
    assert (s["width"],s["height"])==(w,h),(s["width"],s["height"])
    assert len(pts)==count,(len(pts),count)
    assert abs(duration-count/fps)<=.006,(duration,count/fps)
    assert rates and any(abs(r-fps)<.05 for r in rates),fps_values
    assert all(pts[i]>pts[i-1] for i in range(1,count)),"nonmonotonic PTS"
    max_error=max(abs(t-i/fps) for i,t in enumerate(pts))
    assert max_error<=.0021,("PTS drift",max_error)
    assert s["codec_name"] in (("h264",) if a.format=="mp4" else ("vp8","vp9")),s["codec_name"]
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-f","null","-"],check=True)
    return {"frames":count,"duration":duration,"fps_metadata":fps_values,"max_pts_error_s":max_error,"codec":s["codec_name"],"sha256":sha(path)}
try:
    result["source_sha256"]=sha(root/"index.html")
    expected=subprocess.check_output(["git","show",result["tested_sha"]+":index.html"])
    assert result["source_sha256"]==hashlib.sha256(expected).hexdigest(),"source differs from tested checkout"
    vendor=root/"vendor"/"ffmpeg"
    result["vendor_sha256"]={str(f.relative_to(root)):sha(f) for f in sorted(vendor.rglob("*")) if f.is_file()}
    assert (vendor/"ffmpeg-core.wasm").read_bytes()[:4]==b"\0asm","missing/invalid vendor"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(out/"qa-key.pem"),"-out",str(out/"qa-cert.pem")],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(out/"qa-cert.pem",out/"qa-key.pem")
    (out/"qa-key.pem").unlink();(out/"qa-cert.pem").unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser)
        result["browser"]=browser.version
        # Trust bypass ONLY for self-signed local test certificate; no public deployment.
        page=browser.new_page(ignore_https_errors=True,accept_downloads=True)
        page.on("console",lambda m:result["console"].append({"type":m.type,"text":m.text}))
        page.on("pageerror",lambda e:result["page_errors"].append(str(e)))
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        result["capabilities"]=page.evaluate("fcAuditCapabilities()")
        assert result["capabilities"]["secureContext"] and result["capabilities"]["protocol"]=="https:"
        page.evaluate("goStep(5)")
        before=page.evaluate("JSON.stringify(project)")
        page.evaluate("(x)=>{document.getElementById('fcAuditEngine').value=x.engine;document.getElementById('fcAuditFormat').value=x.format;document.getElementById('videoEngine').value=x.engine;}",{"engine":a.engine,"format":a.format})
        # Explicit API support evidence: unexpected exceptions are failures, not capability blockers.
        if a.engine=="webcodecs":
            result["codec_support"]=page.evaluate("""async fmt=>{
                if(typeof VideoEncoder==='undefined'||typeof VideoFrame==='undefined')return {api:false,configs:[]};
                const configs=[];
                for(const c of candidates.filter(c=>c.format===fmt)){
                    const config={codec:c.codec,width:480,height:854,bitrate:1000000,framerate:24,latencyMode:'realtime',...(fmt==='mp4'?{avc:{format:'avc'}}:{})};
                    try{configs.push({codec:c.codec,supported:(await VideoEncoder.isConfigSupported(config)).supported});}
                    catch(e){configs.push({codec:c.codec,error:String(e)});}
                }
                return {api:true,configs};
            }""",a.format)
            support=result["codec_support"]
            if not support["api"] or (support["configs"] and all(c.get("supported") is False for c in support["configs"])):
                result["status"]="BLOCKED";result["error"]="Requested WebCodecs API or codec explicitly unsupported";save();raise SystemExit(2)
        path=page.evaluate("async x=>await chooseVideoPath(x,480,854,24,1000000)",a.format)
        expected="FFmpeg.wasm" if a.engine=="wasm" else "WebCodecs"
        assert path["method"]==expected and path["format"]==a.format,path
        page.evaluate("fcRunDeviceAudit()")
        result["built_in_audit"]=page.evaluate("fcAuditResult")
        assert result["built_in_audit"]["status"]=="pass",result["built_in_audit"]
        if a.engine=="wasm":
            assert result["built_in_audit"]["wasmVerification"]["count"]==24
            assert result["built_in_audit"]["wasmVerification"]["probeExit"] in (0,-1)
            # Pure gate regression: positive control and fail-closed cases (no encoder mocking).
            result["probe_guard"]=page.evaluate("""()=>{
                const good={streams:[{nb_read_frames:'24',width:480,height:854}],format:{duration:'1.000'}};
                const tests=[['zero',0,[],good,true],['sentinel',-1,[],good,true],['positive',1,[],good,false],['other-negative',-2,[],good,false],['stderr',-1,['error'],good,false],['empty',-1,[],{},false],['count',-1,[],{...good,streams:[{...good.streams[0],nb_read_frames:'23'}]},false],['dimensions',-1,[],{...good,streams:[{...good.streams[0],width:482}]},false],['duration',-1,[],{...good,format:{duration:'1.020'}},false]];
                return tests.map(([name,rc,errors,meta,expected])=>{let accepted;try{fcValidateWasmProbe(rc,errors,meta,24,480,854,24);accepted=true;}catch{accepted=false;}return {name,expected,accepted,pass:expected===accepted};});
            }""")
            assert all(x["pass"] for x in result["probe_guard"])
        assert page.evaluate("exportController===null")
        # Use actual export functions, actual renderer, actual browser download. No mock/native bridge.
        js=r"""async ({engine,format,fps,seconds,width,height,cancel})=>{
          const controller=new AbortController(),signal=controller.signal;
          const opts={width,height,fps,bitrate:1000000,signal,sceneOffset:0};
          const scenes=[{code:demoCode(1),duration:seconds,transition:'None'}];
          const path=await chooseVideoPath(format,width,height,fps,opts.bitrate);
          if(path.method!==(engine==='wasm'?'FFmpeg.wasm':'WebCodecs')||path.format!==format)throw Error('unexpected path');
          let started=performance.now(),progressCount=0;
          const progress=(i,n,m)=>{progressCount++;if(cancel&&i>=1)controller.abort();};
          let blob;
          try{blob=await (engine==='wasm'?encodeWasm:encodeExact)(scenes,opts,path,progress);}
          catch(e){if(cancel&&signal.aborted&&e.name==='AbortError'&&progressCount>=1)return {cancelled:true,error:String(e),name:e.name,progressCount};throw e;}
          if(cancel)throw Error('cancel returned a blob');
          const v=document.createElement('video'),url=URL.createObjectURL(blob);
          v.muted=true;v.preload='auto';
          try {
            await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('decode timeout')),15000);v.onloadeddata=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('decode error'))};v.src=url;});
            if(v.videoWidth!==width||v.videoHeight!==height||Math.abs(v.duration-seconds)>.006)throw Error('browser metadata mismatch '+v.duration);
            await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('seek timeout')),10000);v.onseeked=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('seek error'))};v.currentTime=seconds*.9;});
            const a=document.createElement('a');a.href=url;a.download='sample.'+format;a.click();
            return {method:path.method,codec:path.codec||null,bytes:blob.size,duration:v.duration,seek:v.currentTime,elapsed_ms:performance.now()-started,verified:opts.wasmVerified||null};
          }finally{v.removeAttribute('src');v.load();setTimeout(()=>URL.revokeObjectURL(url),30000);}
        }"""
        opts={"engine":a.engine,"format":a.format,"width":480,"height":854}
        # Cancellation after the first real rendered frame, then retry with a longer non-integer segment.
        result["cancel"]=page.evaluate(js,{**opts,"fps":24,"seconds":1,"cancel":True})
        assert result["cancel"]["cancelled"]
        for fps,seconds in [(24,1),(30,2.5)]:
            record={"fps":fps,"seconds":seconds,"status":"NOT TESTED"};result["cases"].append(record)
            with page.expect_download(timeout=600000) as info:
                record["browser"]=page.evaluate(js,{**opts,"fps":fps,"seconds":seconds,"cancel":False})
            target=out/f"{a.engine}-{fps}fps-{seconds}s.{a.format}"
            info.value.save_as(target)
            record["independent_probe"]=probe(target,480,854,fps,round(fps*seconds))
            record["status"]="PASS";save()
        assert page.evaluate("JSON.stringify(project)")==before,"project changed"
        assert not result["page_errors"],result["page_errors"]
        if a.engine=="wasm":
            assert any("GET /vendor/ffmpeg/ffmpeg-core.wasm" in s and "200" in s for s in result["http_requests"]),"actual WASM fetch not observed"
        result["status"]="PASS"
        print(json.dumps(result,ensure_ascii=False,default=str),flush=True)
        browser.close()
except SystemExit: raise
except Exception:
    result["status"]="FAIL";result["error"]=traceback.format_exc()
    raise
finally:
    save()
    if result["status"]!="PASS": print(json.dumps(result,ensure_ascii=False,default=str),flush=True)
