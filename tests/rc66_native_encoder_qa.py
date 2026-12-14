"""Issue #29 native candidate QA; system ffprobe is QA-only, never distributed."""
import argparse, base64, functools, hashlib, http.server, json, os, pathlib, platform, ssl, subprocess, tempfile, threading, traceback
from fractions import Fraction
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser()
p.add_argument("--engine",choices=["webcodecs","realtime"],required=True)
p.add_argument("--format",choices=["mp4","webm"],required=True)
p.add_argument("--root",default="runtime")
p.add_argument("--out",default="evidence")
p.add_argument("--browser",choices=["chromium","chrome"],default="chromium")
p.add_argument("--source-tree",action="store_true",help="serve the full checked-out app tree instead of the three-file QA-only archive")
a=p.parse_args()
root=pathlib.Path(a.root).resolve()
out=pathlib.Path(a.out).resolve()
out.mkdir(parents=True,exist_ok=True)
result={"engine":a.engine,"format":a.format,"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":None,"cases":[],"http_requests":[],"console":[],"page_errors":[],"status":"NOT TESTED"}
def sha(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def save(): (out/"result.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,fmt,*args):
        result["http_requests"].append(fmt%args)
        super().log_message(fmt,*args)
def probe(path,w,h,fps,count,engine=None):
    engine=engine or a.engine
    raw=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_frames","-show_format","-of","json",str(path)],text=True)
    path.with_suffix(path.suffix+".ffprobe.json").write_text(raw)
    x=json.loads(raw); s=x["streams"][0]
    pts=[float(f["best_effort_timestamp_time"]) for f in x["frames"]]
    duration=float(x["format"]["duration"])
    fps_values={k:s.get(k) for k in ("avg_frame_rate","r_frame_rate")}
    rates=[float(Fraction(v)) for v in fps_values.values() if v and v not in ("0/0","0/1","N/A")]
    assert (s["width"],s["height"])==(w,h),(s["width"],s["height"])
    assert pts and duration>0 and all(y>=x for x,y in zip(pts,pts[1:])),(duration,pts)
    max_error=max(abs(t-i/fps) for i,t in enumerate(pts))
    if engine=="webcodecs":
        assert len(pts)==count,(len(pts),count)
        assert abs(duration-count/fps)<=.006,(duration,count/fps)
        assert rates and any(abs(r-fps)<.05 for r in rates),fps_values
        assert all(pts[i]>pts[i-1] for i in range(1,count)),"nonmonotonic PTS"
        assert max_error<=.0021,("PTS drift",max_error)
    names=x["format"]["format_name"].split(",")
    assert ("mp4" if a.format=="mp4" else "webm") in names,names
    assert s["codec_name"] in (("h264",) if a.format=="mp4" else ("vp8","vp9")),s["codec_name"]
    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-f","null","-"],check=True)
    return {"frames":len(pts),"target_frames":count,"target_duration":count/fps,"duration":duration,"container":names,"timing_mode":"exact" if engine=="webcodecs" else "realtime_observed","fps_metadata":fps_values,"max_pts_error_s":max_error,"codec":s["codec_name"],"profile":s.get("profile"),"level":s.get("level"),"sha256":sha(path)}
def inspect_rejected_avc(raw):
    # Synthetic recorder chunks only; no browser download, no project write,
    # no media retained in evidence artifacts. Parse decoder configuration and SPS.
    with tempfile.TemporaryDirectory(prefix="native-avc-qa-") as tmp:
        sample=pathlib.Path(tmp)/"synthetic.mp4"
        sample.write_bytes(raw)
        data=json.loads(subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_data","-of","json",str(sample)],text=True))
        stream=data["streams"][0]
        assert stream["codec_name"]=="h264",stream["codec_name"]
        extradata=b"".join(bytes.fromhex(line.split(":",1)[1].strip().split("  ",1)[0]) for line in stream["extradata"].splitlines() if ":" in line)
        assert len(extradata)>=7 and extradata[0]==1,"Expected AVCDecoderConfigurationRecord"
        pos=6
        sps=[]
        for _ in range(extradata[5]&31):
            assert pos+2<=len(extradata)
            size=int.from_bytes(extradata[pos:pos+2],"big");pos+=2
            nal=extradata[pos:pos+size];pos+=size
            assert size>=4 and len(nal)==size and nal[0]&31==7,"Invalid SPS NAL"
            sps.append({"profile_idc":nal[1],"constraint_byte":nal[2],"level_idc":nal[3],"sha256":hashlib.sha256(nal).hexdigest()})
        assert sps,"No SPS in AVC config"
        subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(sample),"-f","null","-"],check=True)
        return {"codec":stream["codec_name"],"codec_tag":stream.get("codec_tag_string"),"profile":stream.get("profile"),"level":stream.get("level"),"width":stream["width"],"height":stream["height"],"avcC":{"profile_idc":extradata[1],"constraint_byte":extradata[2],"level_idc":extradata[3]},"sps":sps,"bytes":len(raw),"sha256":hashlib.sha256(raw).hexdigest(),"independent_decode":"PASS","retention":"temporary synthetic bytes deleted; not a published export"}
pw=browser=None
try:
    result["source_sha256"]=sha(root/"index.html")
    expected=subprocess.check_output(["git","show",result["tested_sha"]+":index.html"])
    assert result["source_sha256"]==hashlib.sha256(expected).hexdigest(),"source differs from tested checkout"
    assert not (root/"vendor").exists()
    if a.source_tree:
        assert (root/"js").is_dir() and (root/"v8").is_dir(), "source-tree mode requires the app JS modules"
        result["package_mode"]="source_tree"
        result["source_tree_file_count"]=sum(1 for f in root.rglob("*") if f.is_file())
    else:
        result["package_files"]=sorted(str(f.relative_to(root)) for f in root.rglob("*") if f.is_file())
        assert result["package_files"]==["QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json","index.html"]
        result["package_mode"]="qa_only_package"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(out/"qa-key.pem"),"-out",str(out/"qa-cert.pem")],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(out/"qa-cert.pem",out/"qa-key.pem")
    (out/"qa-key.pem").unlink();(out/"qa-cert.pem").unlink()
    server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    pw=sync_playwright().start()
    try:
        browser=pw.chromium.launch(channel=a.browser)
        result["browser"]=browser.version
        result["platform"]={"os":platform.system(),"release":platform.release(),"machine":platform.machine(),"hardware_encoder":"unknown; MediaRecorder does not expose actual encoder implementation"}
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
        result["negative_runtime"]=page.evaluate("""async()=>{
          const field=document.getElementById('videoEngine'),original=field.value;
          const errors={};
          try{
            for(const mode of ['auto','webcodecs','realtime']){
              field.value=mode;
              try{await chooseVideoPath('unsupported-format',480,854,24,1000000);errors[mode]=null}
              catch(e){errors[mode]=e.message}
            }
            return {errors,loaderAbsent:typeof fcLoadWrapper==='undefined',vendorEncoderAbsent:typeof encodeWasm==='undefined',
              vendorOptionAbsent:!Array.from(field.options).some(o=>o.value==='wasm'),vendorGlobalAbsent:typeof window.FFmpegWASM==='undefined'};
          }finally{field.value=original}
        }""")
        result["disclosure_controls"]=page.evaluate("""()=>{const cases=[
          ['specific',{format:'mp4',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.420034',true,'avc1.420034'],
          ['generic',{format:'mp4',mime:'video/mp4'},'video/mp4',true,null],
          ['generic-reported',{format:'webm',mime:'video/webm'},'video/webm;codecs="vp8"',true,'vp8'],
          ['specific-unknown',{format:'webm',mime:'video/webm;codecs=vp8'},'video/webm',true,null],
          ['codec-mismatch',{format:'mp4',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=av01',false,null],
          ['container-mismatch',{format:'mp4',mime:'video/mp4'},'video/webm',false,null],
          ['missing-mime',{format:'mp4',mime:'video/mp4'},'',false,null],
          ['level-variation',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.42001f',true,'avc1.42001f','WARN'],
          ['native-no-exception',{format:'mp4',method:'WebCodecs',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.42001f',false,null],
          ['profile-mismatch',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.64001f',false,null],
          ['constraint-mismatch',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.42c01f',false,null],
          ['unknown-level',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.4200ff',false,null],
          ['malformed',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.4200',false,null],
          ['family-only-not-authorized',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1',false,null],
          ['case-quoted',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'VIDEO/MP4; CODECS="AVC1.420034"',true,'AVC1.420034'],
          ['ambiguous-codecs',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs=avc1.42001f;codecs=av01',false,null],
          ['quoted-trailing-junk',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;codecs="avc1.42001f"junk',false,null],
          ['bare-codecs',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs',false,null],
          ['malformed-duplicate',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs=avc1.42001f;CODECS',false,null],
          ['duplicate-case',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs=avc1.42001f;CODECS=avc1.42001f',false,null],
          ['duplicate-other-param',{format:'mp4',mime:'video/mp4'},'video/mp4;x=a;X=b',false,null],
          ['bare-other-param',{format:'mp4',mime:'video/mp4'},'video/mp4;other',false,null],
          ['trailing-separator',{format:'mp4',mime:'video/mp4'},'video/mp4;',false,null],
          ['empty-codec',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs=""',false,null],
          ['unclosed-quote',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs="avc1.42001f',false,null],
          ['requested-malformed',{format:'mp4',mime:'video/mp4;codecs'},'video/mp4',false,null],
          ['quoted-semicolon-other',{format:'mp4',method:'MediaRecorder',mime:'video/mp4;codecs=avc1.420034'},'video/mp4;note="a;b";codecs="avc1.42001f"',true,'avc1.42001f','WARN'],
          ['valid-unknown-param',{format:'mp4',mime:'video/mp4'},'video/mp4;note="a;b"',true,null],
          ['valid-ows',{format:'mp4',mime:'video/mp4'},' VIDEO/MP4 ; CODECS = "avc1.42001f" ',true,'avc1.42001f'],
          ['invalid-unquoted-space',{format:'mp4',mime:'video/mp4'},'video/mp4;codecs=avc1.42001f junk',false,null]];
          return cases.map(([name,path,mime,allowed,codec,verdict="PASS"])=>{try{let d=fcRecorderDisclosure(path,mime);return {name,pass:allowed&&d.reportedCodec===codec&&d.verifiedCodec===null&&d.reportedMime===mime&&d.verdict===verdict,verdict:d.verdict,classification:d.classification}}catch(e){return {name,pass:!allowed,error:e.message}}})}""")
        assert len(result["disclosure_controls"])==30 and all(x["pass"] for x in result["disclosure_controls"]),result["disclosure_controls"]
        negative=result["negative_runtime"]
        assert all(negative[k] for k in ("loaderAbsent","vendorEncoderAbsent","vendorOptionAbsent","vendorGlobalAbsent")),negative
        assert all(negative["errors"].get(mode) for mode in ("auto","webcodecs","realtime")),negative
        path=page.evaluate("async x=>await chooseVideoPath(x,480,854,24,1000000)",a.format)
        expected="MediaRecorder" if a.engine=="realtime" else "WebCodecs"
        assert path["method"]==expected and path["format"]==a.format,path
        if a.engine=="webcodecs":
            page.evaluate("fcRunDeviceAudit()")
            result["built_in_audit"]=page.evaluate("fcAuditResult")
            assert result["built_in_audit"]["status"]=="pass",result["built_in_audit"]
        assert page.evaluate("exportController===null")
        if a.engine=="realtime":
            # Observe exact arguments of the production validator without changing its decision.
            # Synthetic QA project only; no application telemetry or user data.
            result["recorder_mime_evidence"]=[]
            def collect_mime(m):
                prefix="QA_RECORDER_MIME "
                if m.text.startswith(prefix):
                    result["recorder_mime_evidence"].append(json.loads(m.text[len(prefix):]))
                    save()
            page.on("console",collect_mime)
            page.evaluate("""()=>{const original=fcRecorderDisclosure;
              window.qaRecorderPhase='UI attempt';
              fcRecorderDisclosure=function(path,reportedMime){
                const evidence={phase:window.qaRecorderPhase,selectedContainer:path.format,requestedMime:path.mime,reportedMime,
                  requestedSupported:MediaRecorder.isTypeSupported(path.mime),reportedSupported:MediaRecorder.isTypeSupported(reportedMime)};
                console.log('QA_RECORDER_MIME '+JSON.stringify(evidence));
                return original(path,reportedMime);
              };
            }""")
            page.evaluate("""()=>{pause();destroyFrame();project.name='Recorder MIME evidence QA';project.ratio='9:16';project.scenes=[{...makeScene(1),duration:1,transition:'Hard cut',code:demoCode(1)}];selected=0;globalTime=0;updateLists();goStep(5);clearTimeout(saveTimer);save();}""")
            for k,v in {"videoScope":"all","videoEngine":"realtime","videoFormat":a.format,"videoResolution":"854","videoFPS":"24"}.items():
                page.locator("#"+k).select_option(v)
            before=page.evaluate("JSON.stringify(project)")
            observed=[]
            def collect_download(d): observed.append(d)
            page.on("download",collect_download)
            if a.format=="mp4":
                # Observe actual dataavailable chunks before the production guard.
                # Do not modify the requested MIME, recording, validation or output path.
                result["pre_start_capability"]=page.evaluate("""async fmt=>{const p=await chooseVideoPath(fmt,480,854,24,1000000);return {requestedMime:p.mime,supported:MediaRecorder.isTypeSupported(p.mime),phase:'before UI start'}}""",a.format)
                page.evaluate("""()=>{const original=MediaRecorder.prototype.start;
                    window.qaRejectedChunks=[];window.qaRecorderStarts=[];
                    MediaRecorder.prototype.start=function(...args){
                      qaRecorderStarts.push({mimeBeforeStart:this.mimeType,supported:MediaRecorder.isTypeSupported(this.mimeType)});
                      this.addEventListener('dataavailable',e=>{if(e.data.size)qaRejectedChunks.push(e.data)});
                      return original.apply(this,args)
                    };
                    window.qaRestoreRecorderStart=()=>{MediaRecorder.prototype.start=original};
                }""")
            def snapshot():
                return page.evaluate("""()=>({message:$('videoStatus').textContent,controlsRestored:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>!$(id).disabled),cancelHidden:$('cancelVideoBtn').hidden,noPartial:readyVideoURL===null&&$('videoDownloadFallback').hidden&&!$('videoDownloadFallback').hasAttribute('href'),captureFrames:document.querySelectorAll('iframe[aria-hidden=true]').length})""")
            def await_download():
                for _ in range(100):
                    if observed: return observed[-1]
                    page.wait_for_timeout(100)
                raise AssertionError("Expected completed UI download missing")
            page.locator("#downloadVideoBtn").click()
            page.wait_for_function("exportController===null",timeout=60000)
            state=snapshot()
            if a.format=="mp4":
                page.evaluate("qaRestoreRecorderStart()")
                result["recorder_start_evidence"]=page.evaluate("qaRecorderStarts")
                try:
                    encoded=page.evaluate("""async()=>{const parts=qaRejectedChunks;window.qaRejectedChunks=[];const bytes=new Uint8Array(await new Blob(parts).arrayBuffer());if(!bytes.length||bytes.length>16*1024*1024)throw Error('Synthetic evidence size invalid');let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(binary)}""")
                    result["synthetic_bitstream_probe"]=inspect_rejected_avc(base64.b64decode(encoded,validate=True))
                    del encoded
                except Exception:
                    result["synthetic_bitstream_probe"]={"status":"NOT_ESTABLISHED","error":traceback.format_exc()}
                save()
            attempt=result["recorder_ui_attempt"]={"state":state,"projectUnchanged":page.evaluate("JSON.stringify(project)")==before}
            assert result["recorder_mime_evidence"],"No pre-validation MIME observation"
            assert state["controlsRestored"] and state["cancelHidden"] and state["captureFrames"]==0 and attempt["projectUnchanged"],attempt
            if "Ekspor gagal:" in state["message"]:
                primary=state["message"]
                result["primary_application_error"]=primary
                page.wait_for_timeout(300)
                attempt["downloads"]=len(observed)
                assert state["noPartial"] and not observed,attempt
                # No automatic downgrade: the tester explicitly chooses the precise encoder.
                page.locator("#videoEngine").select_option("webcodecs")
                page.evaluate("window.qaRecorderPhase='explicit native retry'")
                retry=result["explicit_native_retry"]={"status":"NOT TESTED"}
                try:
                    page.locator("#downloadVideoBtn").click()
                    page.wait_for_function("exportController===null",timeout=60000)
                    retry["state"]=snapshot()
                    retry["projectUnchanged"]=page.evaluate("JSON.stringify(project)")==before
                    assert "selesai" in retry["state"]["message"] and "WebCodecs" in retry["state"]["message"],retry
                    assert retry["state"]["controlsRestored"] and retry["state"]["cancelHidden"] and retry["state"]["captureFrames"]==0 and retry["projectUnchanged"],retry
                    target=out/f"explicit-native-retry.{a.format}"
                    await_download().save_as(target)
                    assert len(observed)==1
                    retry["independent_probe"]=probe(target,480,854,24,24,engine="webcodecs")
                    retry["status"]="PASS"
                except Exception:
                    retry["status"]="FAIL";retry["error"]=traceback.format_exc()
                finally:
                    save()
                raise AssertionError(primary)
            assert "selesai" in state["message"] and "MediaRecorder" in state["message"],attempt
            if a.format=="mp4": assert result["synthetic_bitstream_probe"].get("independent_decode")=="PASS",result["synthetic_bitstream_probe"]
            target=out/f"recorder-ui-initial.{a.format}"
            await_download().save_as(target)
            attempt["independent_probe"]=probe(target,480,854,24,24)
            if a.format=="mp4":
                evidence=result["recorder_mime_evidence"][-1]
                bitstream=result["synthetic_bitstream_probe"]
                assert bitstream["sha256"]==attempt["independent_probe"]["sha256"],"recorded chunks differ from downloaded MP4"
                assert bitstream["level"]==attempt["independent_probe"]["level"] and bitstream["profile"]==attempt["independent_probe"]["profile"],bitstream
                if evidence["requestedMime"].lower()!=evidence["reportedMime"].lower():
                    assert "WARN: Level AVC" in state["message"],state
                    token=evidence["reportedMime"].split("=")[-1].strip('"').lower()
                    assert token.startswith("avc1.") and int(token[-2:],16)==bitstream["level"],bitstream
                    assert all(x["level_idc"]==bitstream["level"] for x in bitstream["sps"]),bitstream
                attempt["browser_mime"]=evidence
            attempt["status"]="PASS"
            # Real UI/recorder with synthetic MIME metadata only. Never alter actual bytes.
            # Each malformed input must fail closed; a later normal export tests recovery.
            result["synthetic_ui_mismatch_cases"]=[]
            for label,invalid_mime in [
                ("substitution","video/mp4;codecs=av01" if a.format=="mp4" else "video/mp4;codecs=avc1.42001f"),
                ("quoted-trailing-junk",'video/'+a.format+';codecs="'+("avc1.42001f" if a.format=="mp4" else "vp8")+'"junk'),
                ("bare-codecs","video/"+a.format+";codecs")]:
                observed.clear()
                page.evaluate("""mime=>{window.qaOriginalDisclosure=fcRecorderDisclosure;fcRecorderDisclosure=(path,reported)=>qaOriginalDisclosure(path,mime)}""",invalid_mime)
                try:
                    page.locator("#downloadVideoBtn").click()
                    page.wait_for_function("exportController===null",timeout=60000)
                    rejected=snapshot()
                    page.wait_for_timeout(300)
                    assert "Ekspor gagal:" in rejected["message"] and rejected["noPartial"] and rejected["controlsRestored"] and rejected["cancelHidden"] and rejected["captureFrames"]==0 and not observed,rejected
                    assert page.evaluate("JSON.stringify(project)")==before
                    result["synthetic_ui_mismatch_cases"].append({"name":label,"status":"PASS","state":rejected,"downloads":len(observed),"projectUnchanged":True})
                finally:
                    page.evaluate("fcRecorderDisclosure=qaOriginalDisclosure;delete window.qaOriginalDisclosure")
            result["synthetic_ui_mismatch"]={"status":"PASS","cases":len(result["synthetic_ui_mismatch_cases"])}
            page.remove_listener("download",collect_download)
            page.evaluate("window.qaRecorderPhase='direct and subsequent UI tests'")
        # Use actual export functions, actual renderer, actual browser download. No mock/native bridge.
        js=r"""async ({engine,format,fps,seconds,width,height,cancel})=>{
          const controller=new AbortController(),signal=controller.signal;
          const opts={width,height,fps,bitrate:1000000,signal,sceneOffset:0};
          const scenes=[{code:demoCode(1),duration:seconds,transition:'None'}];
          const path=await chooseVideoPath(format,width,height,fps,opts.bitrate);
          if(path.method!==(engine==='realtime'?'MediaRecorder':'WebCodecs')||path.format!==format)throw Error('unexpected path');
          let started=performance.now(),progressCount=0;
          const progress=(i,n,m)=>{progressCount++;if(cancel&&i>=1)controller.abort();};
          let blob;
          try{blob=await (engine==='realtime'?encodeRealtime:encodeExact)(scenes,opts,path,progress);}
          catch(e){if(cancel&&signal.aborted&&e.name==='AbortError'&&progressCount>=1)return {cancelled:true,error:String(e),name:e.name,progressCount};throw e;}
          if(cancel)throw Error('cancel returned a blob');
          const v=document.createElement('video'),url=URL.createObjectURL(blob);
          v.muted=true;v.preload='auto';
          try {
            await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('decode timeout')),15000);v.onloadeddata=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('decode error'))};v.src=url;});
            if(v.videoWidth!==width||v.videoHeight!==height||!Number.isFinite(v.duration)||v.duration<=0||(engine==='webcodecs'&&Math.abs(v.duration-seconds)>.006))throw Error('browser metadata mismatch '+v.duration);
            await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('seek timeout')),10000);v.onseeked=()=>{clearTimeout(t);resolve()};v.onerror=()=>{clearTimeout(t);reject(Error('seek error'))};v.currentTime=Math.min(seconds,v.duration)*.9;});
            const a=document.createElement('a');a.href=url;a.download='sample.'+format;a.click();
            return {method:path.method,codec:path.codec||null,bytes:blob.size,duration:v.duration,seek:v.currentTime,elapsed_ms:performance.now()-started,mime:blob.type,recordedMilliseconds:opts.recordedMilliseconds||null,disclosure:opts.recorderDisclosure||null};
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
            assert record["browser"]["mime"]=="video/"+a.format
            record["independent_probe"]=probe(target,480,854,fps,round(fps*seconds))
            if a.engine=="realtime":
                d=record["browser"]["disclosure"]
                assert d["reportedMime"].split(";")[0].strip().lower()=="video/"+a.format and d["verifiedCodec"] is None,d
                assert d["verdict"] in ("PASS","WARN"),d
                if d["verdict"]=="WARN":
                    assert a.format=="mp4" and d["classification"]=="AVC_LEVEL_VARIATION" and int(d["reportedCodec"][-2:],16)==record["independent_probe"]["level"],d
                codec=d["reportedCodec"]
                if codec:
                    family=codec.lower().split(".")[0]
                    assert family in ({"h264","avc1","avc3"} if record["independent_probe"]["codec"]=="h264" else {"vp8","vp08"} if record["independent_probe"]["codec"]=="vp8" else {"vp9","vp09"}),d
            record["status"]="PASS";save()
        assert page.evaluate("JSON.stringify(project)")==before,"project changed"
        # Exercise actual Studio buttons and export ownership, not just encoder calls.
        page.evaluate("""()=>{pause();destroyFrame();project.name='Native UI cancellation QA';project.ratio='9:16';project.scenes=[{...makeScene(1),duration:9,transition:'Hard cut',code:demoCode(1)}];selected=0;globalTime=0;updateLists();goStep(5);clearTimeout(saveTimer);save();}""")
        for k,v in {"videoScope":"all","videoEngine":a.engine,"videoFormat":a.format,"videoResolution":"854","videoFPS":"24"}.items():
            page.locator("#"+k).select_option(v)
        ui_before=page.evaluate("JSON.stringify(project)")
        ui_downloads=[]
        page.on("download",lambda d:ui_downloads.append(d.suggested_filename))
        ui=result["ui_cancel_recovery"]={"status":"NOT TESTED"}
        page.locator("#downloadVideoBtn").click()
        page.wait_for_function("""()=>exportController!==null&&Number($('videoProgress').value)>=1&&Number($('videoProgress').value)<Number($('videoProgress').max)""",timeout=30000)
        ui["active"]=page.evaluate("""()=>({progress:Number($('videoProgress').value),total:Number($('videoProgress').max),busy:!!exportController,locked:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>$(id).disabled),cancelVisible:!$('cancelVideoBtn').hidden})""")
        assert ui["active"]["busy"] and ui["active"]["locked"] and ui["active"]["cancelVisible"],ui
        page.locator("#cancelVideoBtn").click()
        page.wait_for_function("exportController===null",timeout=30000)
        ui["cancelled"]=page.evaluate("""()=>({message:$('videoStatus').textContent,controlsRestored:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>!$(id).disabled),cancelHidden:$('cancelVideoBtn').hidden,noPartial:readyVideoURL===null&&$('videoDownloadFallback').hidden&&!$('videoDownloadFallback').hasAttribute('href'),captureFrames:document.querySelectorAll('iframe[aria-hidden=true]').length})""")
        assert "Ekspor dibatalkan" in ui["cancelled"]["message"],ui
        assert ui["cancelled"]["controlsRestored"] and ui["cancelled"]["cancelHidden"] and ui["cancelled"]["noPartial"] and ui["cancelled"]["captureFrames"]==0,ui
        assert not ui_downloads and page.evaluate("JSON.stringify(project)")==ui_before,ui
        with page.expect_download(timeout=600000) as dl:
            page.locator("#downloadVideoBtn").click()
            page.wait_for_function("exportController===null",timeout=600000)
        ui_target=out/f"ui-recovery-{a.engine}.{a.format}"
        dl.value.save_as(ui_target)
        ui["retry"]=page.evaluate("""async()=>({message:$('videoStatus').textContent,mime:(await (await fetch(readyVideoURL)).blob()).type,controlsRestored:['videoEngine','videoFormat','videoResolution','videoFPS','videoScope','downloadVideoBtn','checkFramesBtn'].every(id=>!$(id).disabled),cancelHidden:$('cancelVideoBtn').hidden,captureFrames:document.querySelectorAll('iframe[aria-hidden=true]').length,fallbackVisible:!$('videoDownloadFallback').hidden})""")
        assert "selesai" in ui["retry"]["message"] and expected in ui["retry"]["message"],ui
        assert ui["retry"]["mime"]=="video/"+a.format and ui["retry"]["controlsRestored"] and ui["retry"]["cancelHidden"] and ui["retry"]["captureFrames"]==0 and ui["retry"]["fallbackVisible"],ui
        assert len(ui_downloads)==1 and page.evaluate("JSON.stringify(project)")==ui_before,ui
        ui["independent_probe"]=probe(ui_target,480,854,24,216)
        if a.engine=="realtime":
            message=ui["retry"]["message"]
            assert "MIME browser: video/"+a.format in message and "Codec diminta: " in message and "Codec dilaporkan: " in message and "Codec terverifikasi independen: belum tersedia" in message and "Waktu rekam " in message,message
            reported=message.split("Codec dilaporkan: ",1)[1].split(" · ",1)[0]
            if reported!="tidak diketahui":
                family=reported.lower().split(".")[0]
                actual=ui["independent_probe"]["codec"]
                assert family in ({"h264","avc1","avc3"} if actual=="h264" else {"vp8","vp08"} if actual=="vp8" else {"vp9","vp09"}),message
            ui["reported_codec"]=reported
        ui["status"]="PASS";save()
        if a.source_tree:
            missing_app_resources=[x for x in result["http_requests"] if " 404 " in x and ("/js/" in x or "/v8/" in x)]
            assert not missing_app_resources,("missing app resources",missing_app_resources)
        assert not result["page_errors"],result["page_errors"]
        assert not any("vendor/" in x.lower() or "ffmpeg" in x.lower() for x in result["http_requests"]),result["http_requests"]
        result["status"]="PASS"
        print(json.dumps(result,ensure_ascii=False,default=str),flush=True)
    finally:
        # Preserve the primary application/test exception even if Playwright cleanup fails.
        active_error=__import__("sys").exc_info()[1]
        if active_error is not None:
            result["primary_exception"]="".join(traceback.format_exception(type(active_error),active_error,active_error.__traceback__))
        for name,cleanup in [("browser.close",lambda:browser.close() if browser else None),("playwright.stop",lambda:pw.stop() if pw else None)]:
            try: cleanup()
            except Exception:
                result.setdefault("cleanup_errors",[]).append({"phase":name,"error":traceback.format_exc()})
        if active_error is None and result.get("cleanup_errors"):
            raise RuntimeError("QA cleanup failed; see secondary diagnostics")
except SystemExit: raise
except Exception:
    result["status"]="FAIL";result["error"]=traceback.format_exc()
    raise
finally:
    save()
    if result["status"]!="PASS": print(json.dumps(result,ensure_ascii=False,default=str),flush=True)
