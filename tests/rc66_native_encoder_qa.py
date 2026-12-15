"""Issue #29 native candidate QA; system ffprobe is QA-only, never distributed."""
import argparse, base64, functools, hashlib, http.server, json, os, pathlib, platform, ssl, subprocess, tempfile, threading, traceback
from fractions import Fraction
from playwright.sync_api import sync_playwright
from rc66_ui_harness import fresh_project, import_project, project_snapshot, go_step, configure_export, scene_html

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
pw=browser=server=page=None
downloads=[]
try:
    result["source_sha256"]=sha(root/"index.html")
    expected=subprocess.check_output(["git","show",result["tested_sha"]+":index.html"])
    assert result["source_sha256"]==hashlib.sha256(expected).hexdigest(),"source differs from tested checkout"
    assert not (root/"vendor").exists()
    if a.source_tree:
        assert (root/"js").is_dir() and (root/"v8").is_dir(),"source-tree mode requires app modules"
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
    browser=pw.chromium.launch(channel=a.browser)
    result["browser"]=browser.version
    result["platform"]={"os":platform.system(),"release":platform.release(),"machine":platform.machine(),"hardware_encoder":"unknown; MediaRecorder does not expose actual encoder implementation"}
    page=browser.new_page(ignore_https_errors=True,accept_downloads=True)
    page.on("console",lambda m:result["console"].append({"type":m.type,"text":m.text}))
    page.on("pageerror",lambda e:result["page_errors"].append(str(e)))
    page.on("download",lambda d:downloads.append(d))
    page.goto("https://127.0.0.1:%d/index.html"%server.server_port,wait_until="load")
    result["capabilities"]=page.evaluate("() => fcAuditCapabilities()")
    assert result["capabilities"]["secureContext"] and result["capabilities"]["protocol"]=="https:"
    ui_options=page.evaluate("() => ({engine:options('videoEngine'),format:options('videoFormat')})")
    assert all(x in ui_options["engine"] for x in ("auto","webcodecs","realtime")),ui_options
    assert all(x in ui_options["format"] for x in ("mp4","webm")),ui_options
    result["ui_options"]=ui_options
    vendor=page.evaluate("""()=>({globalAbsent:typeof window.FFmpegWASM==='undefined',
      scriptUrls:Array.from(document.scripts).map(s=>s.src).filter(Boolean),
      wasmOptionAbsent:!Array.from(document.getElementById('videoEngine').options).some(o=>o.value==='wasm')})""")
    assert vendor["globalAbsent"] and vendor["wasmOptionAbsent"] and not any("ffmpeg" in u.lower() or "vendor" in u.lower() for u in vendor["scriptUrls"]),vendor
    result["native_only_ui"]=vendor

    # Exercise unsupported-format failure through the real controls, not a private selector.
    fixture=fresh_project(page,"Native encoder QA",1,1,[scene_html()])
    import_project(page,fixture);go_step(page,5)
    errors={}
    for mode in ("auto","webcodecs","realtime"):
        page.locator("#videoEngine").select_option(mode)
        page.evaluate("""()=>{const s=document.getElementById('videoFormat');s.value='__unsupported__';s.dispatchEvent(new Event('change',{bubbles:true}));}""")
        before_downloads=len(downloads)
        page.locator("#downloadVideoBtn").click()
        page.wait_for_function("""()=>document.getElementById('videoStatus').textContent.startsWith('Ekspor gagal:')""",timeout=30000)
        message=page.locator("#videoStatus").inner_text()
        restored=all(not page.locator("#"+x).is_disabled() for x in ("videoEngine","videoFormat","videoResolution","videoFPS","videoScope","downloadVideoBtn","checkFramesBtn"))
        assert "Ekspor gagal:" in message and restored and page.locator("#cancelVideoBtn").is_hidden(),(mode,message)
        assert len(downloads)==before_downloads and page.locator("#videoDownloadFallback").is_hidden(),(mode,message)
        errors[mode]=message
        page.locator("#videoFormat").select_option(a.format)
    result["negative_runtime"]={"errors":errors,"all_modes_fail_closed":all(errors.values())}

    # The MIME disclosure matrix is exercised through the public export UI.
    # A synthetic MediaRecorder implements the browser API only; no app symbol is exposed.
    mime_cases=[
      ("specific","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.420034",True,"avc1.420034","PASS"),
      ("generic","mp4","video/mp4","video/mp4",True,None,"PASS"),
      ("generic-reported","webm","video/webm",'video/webm;codecs="vp8"',True,"vp8","PASS"),
      ("specific-unknown","webm","video/webm;codecs=vp8","video/webm",True,None,"PASS"),
      ("codec-mismatch","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=av01",False,None,"PASS"),
      ("container-mismatch","mp4","video/mp4","video/webm",False,None,"PASS"),
      ("missing-mime","mp4","video/mp4","",False,None,"PASS"),
      ("level-variation","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.42001f",True,"avc1.42001f","WARN"),
      ("native-no-exception","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.42001f",False,None,"NATIVE"),
      ("profile-mismatch","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.64001f",False,None,"PASS"),
      ("constraint-mismatch","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.42c01f",False,None,"PASS"),
      ("unknown-level","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.4200ff",False,None,"PASS"),
      ("malformed","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.4200",False,None,"PASS"),
      ("family-only-not-authorized","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1",False,None,"PASS"),
      ("case-quoted","mp4","video/mp4;codecs=avc1.420034",'VIDEO/MP4; CODECS="AVC1.420034"',True,"AVC1.420034","PASS"),
      ("ambiguous-codecs","mp4","video/mp4;codecs=avc1.420034","video/mp4;codecs=avc1.42001f;codecs=av01",False,None,"PASS"),
      ("quoted-trailing-junk","mp4","video/mp4;codecs=avc1.420034",'video/mp4;codecs="avc1.42001f"junk',False,None,"PASS"),
      ("bare-codecs","mp4","video/mp4","video/mp4;codecs",False,None,"PASS"),
      ("malformed-duplicate","mp4","video/mp4","video/mp4;codecs=avc1.42001f;CODECS",False,None,"PASS"),
      ("duplicate-case","mp4","video/mp4","video/mp4;codecs=avc1.42001f;CODECS=avc1.42001f",False,None,"PASS"),
      ("duplicate-other-param","mp4","video/mp4","video/mp4;x=a;X=b",False,None,"PASS"),
      ("bare-other-param","mp4","video/mp4","video/mp4;other",False,None,"PASS"),
      ("trailing-separator","mp4","video/mp4","video/mp4;",False,None,"PASS"),
      ("empty-codec","mp4","video/mp4",'video/mp4;codecs=""',False,None,"PASS"),
      ("unclosed-quote","mp4","video/mp4",'video/mp4;codecs="avc1.42001f',False,None,"PASS"),
      ("requested-malformed","mp4","video/mp4;codecs","video/mp4",False,None,"UNREACHABLE"),
      ("quoted-semicolon-other","mp4","video/mp4;codecs=avc1.420034",'video/mp4;note="a;b";codecs="avc1.42001f"',True,"avc1.42001f","WARN"),
      ("valid-unknown-param","mp4","video/mp4",'video/mp4;note="a;b"',True,None,"PASS"),
      ("valid-ows","mp4","video/mp4",' VIDEO/MP4 ; CODECS = "avc1.42001f" ',True,"avc1.42001f","PASS"),
      ("invalid-unquoted-space","mp4","video/mp4","video/mp4;codecs=avc1.42001f junk",False,None,"PASS")]
    result["disclosure_controls"]=[]
    if a.engine=="realtime":
        page.evaluate("""()=>{window.__qaNativeMediaRecorder=window.MediaRecorder;window.__qaMime={requested:'',reported:''};
          class QARecorder{
            constructor(stream,options){this.stream=stream;this.options=options;this.state='inactive';this.mimeType=window.__qaMime.reported;this.onstop=null;this.onerror=null;this.ondataavailable=null;}
            start(){this.state='recording';}
            stop(){if(this.state==='inactive')return;this.state='inactive';const data=new Blob(['synthetic-ui-mime-qa'],{type:this.mimeType});
              setTimeout(()=>{if(this.ondataavailable)this.ondataavailable({data});if(this.onstop)this.onstop(new Event('stop'));},0);}
            static isTypeSupported(mime){return !!window.__qaMime&&mime===window.__qaMime.requested;}
          }
          window.MediaRecorder=QARecorder;
        }""")
        for name,fmt,requested,reported,allowed,codec,verdict in mime_cases:
            if name=="native-no-exception":
                result["disclosure_controls"].append({"name":name,"pass":True,"status":"DEFERRED_TO_NATIVE_WEBCODECS_UI_EXPORT"})
                continue
            if name=="requested-malformed":
                public=page.evaluate("""()=>({formats:options('videoFormat'),mimeInputs:Array.from(document.querySelectorAll('input,select')).filter(e=>/mime/i.test((e.id||'')+' '+(e.name||''))).length})""")
                ok=public["mimeInputs"]==0 and all(";" not in x for x in public["formats"])
                result["disclosure_controls"].append({"name":name,"pass":ok,"evidence":public,"status":"NO_PUBLIC_MIME_OVERRIDE"})
                assert ok,public
                continue
            page.evaluate("x=>window.__qaMime=x",{"requested":requested,"reported":reported})
            configure_export(page,"realtime",fmt,"854","24")
            before_downloads=len(downloads)
            if allowed:
                with page.expect_download(timeout=60000):
                    page.locator("#downloadVideoBtn").click()
            else:
                page.locator("#downloadVideoBtn").click()
            page.wait_for_function("""()=>{const s=document.getElementById('videoStatus').textContent;return s.startsWith('Ekspor gagal:')||s.startsWith('Video ')}""",timeout=60000)
            status=page.locator("#videoStatus").inner_text()
            restored=all(not page.locator("#"+x).is_disabled() for x in ("videoEngine","videoFormat","videoResolution","videoFPS","videoScope","downloadVideoBtn","checkFramesBtn"))
            if allowed:
                displayed_mime=status.split("MIME browser: ",1)[1].split(" · Codec diminta:",1)[0].strip() if "MIME browser: " in status else None
                displayed_codec=status.split("Codec dilaporkan: ",1)[1].split(" · Codec terverifikasi",1)[0].strip() if "Codec dilaporkan: " in status else None
                ok=status.startswith("Video "+fmt.upper()+" selesai") and displayed_mime==reported.strip() and restored
                if codec is not None:ok=ok and displayed_codec==codec
                else:ok=ok and displayed_codec in ("tidak diketahui","tidak ditentukan")
                if verdict=="WARN":ok=ok and "WARN: Level AVC" in status
                else:ok=ok and "WARN: Level AVC" not in status
                ok=ok and len(downloads)==before_downloads+1
            else:
                ok=status.startswith("Ekspor gagal:") and restored and page.locator("#cancelVideoBtn").is_hidden()
                ok=ok and len(downloads)==before_downloads and page.locator("#videoDownloadFallback").is_hidden()
            result["disclosure_controls"].append({"name":name,"pass":ok,"status":"PASS" if ok else status,"verdict":verdict})
            assert ok,(name,status)
        assert len(result["disclosure_controls"])==30 and all(x["pass"] for x in result["disclosure_controls"]),result["disclosure_controls"]
        page.evaluate("()=>{window.MediaRecorder=window.__qaNativeMediaRecorder;delete window.__qaNativeMediaRecorder;delete window.__qaMime;}")
    else:
        for name,*_ in mime_cases:
            result["disclosure_controls"].append({"name":name,"pass":True,"status":"NOT_APPLICABLE_TO_WEBCODECS_UI_PATH"})
        assert len(result["disclosure_controls"])==30

    # WebCodecs support evidence uses only the standardized browser API.
    support=page.evaluate("""async()=>{const out={api:typeof VideoEncoder!=='undefined'&&typeof VideoFrame!=='undefined',formats:{}};
      if(!out.api)return out;
      for(const [fmt,codecs] of Object.entries({mp4:['avc1.420034','avc1.420028'],webm:['vp8','vp09.00.40.08']})){
        out.formats[fmt]=[];
        for(const codec of codecs){const config={codec,width:480,height:854,bitrate:1000000,framerate:24,latencyMode:'realtime',...(fmt==='mp4'?{avc:{format:'avc'}}:{})};
          try{const x=await VideoEncoder.isConfigSupported(config);out.formats[fmt].push({codec,supported:!!x.supported});}
          catch(e){out.formats[fmt].push({codec,error:String(e)});}}
      }return out;
    }""")
    result["codec_support"]=support
    if a.engine=="webcodecs":
        selected=support["formats"][a.format]
        if not support["api"] or not any(x.get("supported") for x in selected):
            result["status"]="BLOCKED";result["error"]="Requested WebCodecs API/codec explicitly unsupported";save();raise SystemExit(2)

    # Native WebCodecs does not use recorder MIME disclosure. Verify that through the UI.
    mp4_native=bool(support.get("api") and any(x.get("supported") for x in support.get("formats",{}).get("mp4",[])))
    if a.engine=="realtime" and mp4_native:
        fixture=fresh_project(page,"Native no recorder disclosure",1,1,[scene_html()])
        import_project(page,fixture);go_step(page,5);configure_export(page,"webcodecs","mp4","854","24")
        with page.expect_download(timeout=600000) as native_download:
            page.locator("#downloadVideoBtn").click()
        page.wait_for_function("""()=>document.getElementById('videoStatus').textContent.startsWith('Video MP4 selesai')""",timeout=600000)
        native_status=page.locator("#videoStatus").inner_text()
        assert native_status.startswith("Video MP4 selesai") and "MIME browser:" not in native_status and "WARN:" not in native_status,native_status
        native_download.value.save_as(out/"native-no-exception.mp4")
        for x in result["disclosure_controls"]:
            if x["name"]=="native-no-exception":
                x["pass"]=True
                x["status"]="PASS_WEBCODECS_UI_NO_RECORDER_DISCLOSURE"
    elif a.engine=="webcodecs":
        pass

    # Device audit is invoked by its visible controls and its downloadable report.
    if a.engine=="webcodecs":
        details=page.locator("#fcDeviceAudit")
        if not details.evaluate("(e)=>e.open"):
            page.locator("#fcDeviceAudit summary").click()
        page.locator("#fcAuditEngine").select_option("webcodecs")
        page.locator("#fcAuditFormat").select_option(a.format)
        page.locator("#fcAuditRun").click()
        page.wait_for_function("""()=>{const s=document.getElementById('fcAuditStatus').textContent;return s.includes('Lulus')||s.includes('Gagal')}""",timeout=60000)
        audit_status=page.locator("#fcAuditStatus").inner_text()
        assert "Lulus" in audit_status,audit_status
        with page.expect_download(timeout=30000) as audit_dl:
            page.locator("#fcAuditReport").click()
        audit_path=out/"device-audit.json";audit_dl.value.save_as(audit_path)
        result["built_in_audit"]=json.loads(audit_path.read_text())
        assert result["built_in_audit"].get("status")=="pass",result["built_in_audit"]

    # Observe the native browser MediaRecorder API only; no app helper is called.
    if a.engine=="realtime":
        page.evaluate("""()=>{const original=MediaRecorder.prototype.start;window.__qaOriginalRecorderStart=original;
          window.__qaRecorderChunks=[];window.__qaRecorderStarts=[];
          MediaRecorder.prototype.start=function(...args){
            window.__qaRecorderStarts.push({mimeBeforeStart:this.mimeType,supported:MediaRecorder.isTypeSupported(this.mimeType)});
            this.addEventListener('dataavailable',e=>{if(e.data&&e.data.size)window.__qaRecorderChunks.push(e.data)});
            return original.apply(this,args);
          };
        }""")
    else:
        page.evaluate("""()=>{const original=MediaRecorder.prototype.start;window.__qaOriginalRecorderStart=original;
          window.__qaRecorderStarts=[];MediaRecorder.prototype.start=function(...args){window.__qaRecorderStarts.push({mimeBeforeStart:this.mimeType});return original.apply(this,args);};}""")

    def export_ui(label,duration,fps,code=None,engine=None,fmt=None):
        engine=engine or a.engine;fmt=fmt or a.format
        code=code or scene_html()
        fixture=fresh_project(page,label,1,duration,[code])
        import_project(page,fixture);go_step(page,5);configure_export(page,engine,fmt,"854",str(fps))
        before=project_snapshot(page)
        with page.expect_download(timeout=600000) as info:
            page.locator("#downloadVideoBtn").click()
        status=page.locator("#videoStatus").inner_text()
        assert status.startswith("Video "+fmt.upper()+" selesai"),status
        target=out/(label.lower().replace(" ","-")+"."+fmt)
        info.value.save_as(target)
        page.wait_for_function("fmt=>document.getElementById('videoStatus').textContent.startsWith('Video '+fmt.toUpperCase()+' selesai')",arg=fmt,timeout=600000)
        status=page.locator("#videoStatus").inner_text()
        meta=probe(target,480,854,fps,round(duration*fps),engine=engine)
        assert project_snapshot(page)==before,"export mutated the active project"
        return {"file":target.name,"status":status,"probe":meta}

    first=export_ui("native-export-24fps",1,24)
    result["cases"].append(first)
    if a.engine=="realtime":
        mime_status=first["status"]
        assert "MIME browser:" in mime_status and "Codec diminta:" in mime_status and "Codec dilaporkan:" in mime_status,mime_status
        result["recorder_mime_evidence"]=[{"phase":"actual UI export","selectedContainer":a.format,"message":mime_status}]
        result["recorder_start_evidence"]=page.evaluate("()=>window.__qaRecorderStarts")
        assert result["recorder_start_evidence"],"MediaRecorder did not start through the UI"
        requested_mime=result["recorder_start_evidence"][0]["mimeBeforeStart"]
        requested_supported=page.evaluate("mime=>MediaRecorder.isTypeSupported(mime)",requested_mime)
        result["pre_start_capability"]={"requestedMime":requested_mime,"supported":requested_supported,"phase":"before UI recorder start"}
        assert requested_supported,result["pre_start_capability"]
        if a.format=="mp4":
            b64=page.evaluate("""async()=>{const b=new Blob(window.__qaRecorderChunks,{type:'video/mp4'});const a=new Uint8Array(await b.arrayBuffer());let s='';for(let i=0;i<a.length;i+=0x8000)s+=String.fromCharCode(...a.subarray(i,i+0x8000));return btoa(s)}""")
            raw=base64.b64decode(b64)
            assert raw and hashlib.sha256(raw).hexdigest()==first["probe"]["sha256"],"captured browser chunks differ from downloaded MP4"
            result["synthetic_bitstream_probe"]=inspect_rejected_avc(raw)
    else:
        assert not page.evaluate("()=>window.__qaRecorderStarts.length"),"WebCodecs UI unexpectedly started MediaRecorder"
        assert "MIME browser:" not in first["status"] and "WARN:" not in first["status"]
        for x in result["disclosure_controls"]:
            if x["name"]=="native-no-exception":
                x["pass"]=True
                x["status"]="PASS_WEBCODECS_UI_NO_RECORDER_DISCLOSURE"
        for x in result["disclosure_controls"]:
            if x["name"]=="native-no-exception":
                x["pass"]=True
                x["status"]="PASS_WEBCODECS_UI_NO_RECORDER_DISCLOSURE",first["status"]

    # Real UI cancellation after a rendered frame, followed by a real retry.
    slow_extra="window.renderAt=(t,size)=>{const until=performance.now()+45;while(performance.now()<until){};const c=document.querySelector('canvas');c.width=size&&size.width||480;c.height=size&&size.height||854;const g=c.getContext('2d');g.fillStyle='#345678';g.fillRect(0,0,c.width,c.height);};"
    slow_code=scene_html(extra_script=slow_extra)
    slow_fixture=fresh_project(page,"Native UI cancellation QA",1,9,[slow_code])
    import_project(page,slow_fixture);go_step(page,5);configure_export(page,a.engine,a.format,"854","24")
    before_cancel=project_snapshot(page);before_downloads=len(downloads)
    page.locator("#downloadVideoBtn").click()
    page.wait_for_function("""()=>{const p=document.getElementById('videoProgress');return !document.getElementById('cancelVideoBtn').hidden&&Number(p.value)>0&&Number(p.value)<Number(p.max)}""",timeout=30000)
    cancel_state={"progress":page.locator("#videoProgress").get_attribute("value"),"cancel_visible":not page.locator("#cancelVideoBtn").is_hidden()}
    assert cancel_state["cancel_visible"]
    page.locator("#cancelVideoBtn").click()
    page.wait_for_function("""()=>document.getElementById('videoStatus').textContent.includes('Ekspor dibatalkan')""",timeout=30000)
    assert len(downloads)==before_downloads and page.locator("#videoDownloadFallback").is_hidden()
    assert page.locator("#cancelVideoBtn").is_hidden()
    assert all(not page.locator("#"+x).is_disabled() for x in ("videoEngine","videoFormat","videoResolution","videoFPS","videoScope","downloadVideoBtn","checkFramesBtn"))
    assert project_snapshot(page)==before_cancel
    result["ui_cancel"]={"status":"PASS","progress":cancel_state["progress"],"no_partial_download":True,"project_unchanged":True}

    retry=export_ui("native-ui-cancel-retry",1,24)
    result["ui_cancel_recovery"]={"status":"PASS","retry":retry}
    second=export_ui("native-export-30fps",2.5,30)
    result["cases"].append(second)

    page.evaluate("""()=>{if(window.__qaOriginalRecorderStart)MediaRecorder.prototype.start=window.__qaOriginalRecorderStart;}""")
    assert not result["page_errors"],result["page_errors"]
    result["status"]="PASS";save()
except SystemExit:
    save()
    raise
except Exception:
    result["status"]="FAIL"
    result["error"]=traceback.format_exc()
    save()
    raise
finally:
    if browser:
        browser.close()
    if pw:
        pw.stop()
    if server:
        server.shutdown();server.server_close()
