"""Rolling visual regression and real non-hard-cut Cinematic export. No renderer/encoder substitute."""
import argparse,base64,functools,hashlib,http.server,json,pathlib,ssl,subprocess,threading,traceback
from fractions import Fraction
from PIL import Image
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser()
p.add_argument("--mode",choices=["visual","wasm","webcodecs"],required=True)
p.add_argument("--format",choices=["mp4","webm"],default="webm")
p.add_argument("--browser",choices=["chromium","chrome"],default="chromium")
p.add_argument("--root",default=".")
p.add_argument("--out",default="evidence")
a=p.parse_args()
repo=pathlib.Path.cwd();root=pathlib.Path(a.root).resolve();out=pathlib.Path(a.out).resolve();out.mkdir(parents=True,exist_ok=True)
fixtures=repo/"tests"/"fixtures";gold=json.loads((fixtures/"rc66-visual-golden.json").read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"source_sha256":sha(root/"index.html"),"mode":a.mode,"format":a.format,"cases":[],"requests":[],"page_errors":[],"status":"NOT TESTED"}
def save():(out/"result.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
def write_png(path,data):path.write_bytes(base64.b64decode(data.split(",",1)[1]))
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".wasm":"application/wasm",".js":"text/javascript"}
    def log_message(self,fmt,*args):r["requests"].append(fmt%args);super().log_message(fmt,*args)
try:
    assert hashlib.sha256(subprocess.check_output(["git","show",r["tested_sha"]+":index.html"])).hexdigest()==r["source_sha256"]
    if a.mode=="wasm":
        # Historical checkout only; retain the original vendor-specific oracle.
        assert (root/"vendor"/"ffmpeg"/"ffmpeg-core.wasm").read_bytes()[:4]==b"\0asm"
    elif a.mode=="webcodecs":
        expected={"index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json"}
        entries={p.relative_to(root).as_posix() for p in root.rglob("*")}
        assert entries==expected,entries
        assert all((root/name).is_file() and not (root/name).is_symlink() for name in expected)
        manifest=json.loads((root/"QA-PACKAGE-MANIFEST.json").read_text())
        assert manifest["purpose"]=="internal_qa" and manifest["distribution_approved"] is False
        assert manifest["dependencies"]==[] and set(manifest["files"])==expected and len(manifest["files"])==3
        assert manifest["index_sha256"]==r["source_sha256"]
        assert "DO NOT DEPLOY OR DISTRIBUTE" in (root/"QA-ONLY-NOT-FOR-DISTRIBUTION.txt").read_text()
        assert not any(term in (root/"index.html").read_text().lower() for term in ("ffmpeg","encodewasm","fcwasm","fcsegmentpolicy","wasmverified"))
        r["native_package"]={"files":sorted(entries),"manifest":manifest,"sha256":{name:sha(root/name) for name in sorted(entries)}}
    cert=out/"cert.pem";key=out/"key.pem"
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key);key.unlink();cert.unlink();server.socket=ctx.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser);r["browser"]=browser.version
        page=browser.new_page(ignore_https_errors=True,accept_downloads=True)
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        page.goto(f"https://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        r["capabilities"]=page.evaluate("fcAuditCapabilities()");assert r["capabilities"]["secureContext"]
        if a.mode=="visual":
            r["oracle"]=page.evaluate((repo/"tests"/"rc66_visual_oracle.js").read_text())
            for category,items in r["oracle"].items():assert all(x["status"]=="PASS" for x in items),(category,items)
            for kind in ["cinematic","classic"]:
                raw=(fixtures/("rc66-"+kind+"-batch.html")).read_text().strip()
                codes=page.evaluate("(raw)=>Array.from(parseSharedHTMLBatch(raw,0,3).values())",raw)
                assert len(codes)==3
                for i,code in enumerate(codes):
                    for w,h in [(480,854),(1080,1920)]:
                        obj=page.evaluate("""async ({code,w,h})=>{
                          const s=captureSession(code,w,h);const grab=async(session,t)=>{const bm=await session.capture(t);try{const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(bm,0,0);return c.toDataURL('image/png');}finally{bm.close()}};
                          try{const mid=await grab(s,1.5),start=await grab(s,0),end=await grab(s,2.9583333333),repeat=await grab(s,1.5);const fresh=captureSession(code,w,h);try{const again=await grab(fresh,1.5);const image=new Image();image.src=mid;await image.decode();const c=document.createElement('canvas');c.width=8;c.height=12;const g=c.getContext('2d');g.drawImage(image,0,0,8,12);const d=g.getImageData(0,0,8,12).data;return {mid,identical:mid===repeat&&mid===again,changes:mid!==start||mid!==end,width:image.width,height:image.height,luma:Array.from({length:96},(_,i)=>Math.round(.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2]))};}finally{fresh.close()}}finally{s.close()}
                        }""",{"code":code,"w":w,"h":h})
                        file=out/f"{kind}-{i+1}-{w}.png";write_png(file,obj["mid"])
                        with Image.open(file) as image:
                            thumb=image.convert("RGB").resize((8,12),Image.Resampling.BOX)
                            luma=[round(.2126*x+.7152*y+.0722*z) for x,y,z in thumb.get_flattened_data()]
                        ref=gold[kind]["midpoint_luma"][i]
                        assert len(ref)==len(luma)==96
                        mae=sum(abs(x-y) for x,y in zip(ref,luma))/96
                        rec={"kind":kind,"scene":i+1,"width":w,"height":h,"repeatable":obj["identical"],"changes":obj["changes"],"golden_luma_mae":mae}
                        rec["status"]="PASS" if obj["identical"] and obj["changes"] and (obj["width"],obj["height"])==(w,h) and mae<=12 else "FAIL"
                        rec["sha256"]=sha(file);rec["oracle_method"]="Pillow BOX";r["cases"].append(rec);save()
            assert len(r["cases"])==12 and all(x["status"]=="PASS" for x in r["cases"]),r["cases"]
        else:
            raw=(fixtures/"rc66-cinematic-batch.html").read_text().strip()
            # Fixed expectations, never derived solely from outputSize.
            codes=page.evaluate("(raw)=>Array.from(parseSharedHTMLBatch(raw,0,3).values())",raw)
            page.evaluate("""codes=>{pause();destroyFrame();project.name='Cinematic non-hard-cut QA';project.ratio='9:16';project.scenes=codes.map((code,i)=>({...makeScene(i+1),duration:3,transition:['Hard cut','Fade to black','Wipe left'][i],code}));selected=0;globalTime=0;updateLists();goStep(5);clearTimeout(saveTimer);save();}""",codes)
            for k,v in {"videoScope":"all","videoEngine":a.mode,"videoFormat":a.format,"videoResolution":"854","videoFPS":"24"}.items():page.locator("#"+k).select_option(v)
            before=page.evaluate("JSON.stringify(project)")
            indices=[0,36,71,72,79,108,143,144,151,180,215]
            # Independently render reference frames through the compositor, not from downloaded video.
            refs=page.evaluate("""async indices=>{const a=[];let n=0;for await(const f of projectFrames(project.scenes,{width:480,height:854,fps:24})){if(indices.includes(f.index))a.push({index:f.index,scene:f.sceneIndex,timestamp:f.timestamp,png:f.canvas.toDataURL('image/png')});n++;}return {count:n,frames:a};}""",indices)
            assert refs["count"]==216 and [x["index"] for x in refs["frames"]]==indices
            for x in refs["frames"]:
                assert x["scene"]==x["index"]//72 and x["timestamp"]==round(x["index"]*1e6/24)
                write_png(out/f"reference-{x['index']:03d}.png",x["png"])
            with page.expect_download(timeout=600000) as dl:
                page.locator("#downloadVideoBtn").click()
                page.wait_for_function("exportController===null",timeout=600000)
            target=out/("cinematic-9s."+a.format);dl.value.save_as(target)
            r["ui_status"]=page.locator("#videoStatus").inner_text()
            assert "selesai" in r["ui_status"] and ("FFmpeg.wasm" if a.mode=="wasm" else "WebCodecs") in r["ui_status"] and "MediaRecorder" not in r["ui_status"]
            assert page.evaluate("JSON.stringify(project)")==before
            assert page.locator("#videoDownloadFallback").is_visible()
            rawprobe=subprocess.check_output(["ffprobe","-v","error","-select_streams","v:0","-show_streams","-show_frames","-show_format","-of","json",str(target)],text=True)
            (out/"media.ffprobe.json").write_text(rawprobe);m=json.loads(rawprobe);s=m["streams"][0];pts=[float(x["best_effort_timestamp_time"]) for x in m["frames"]]
            duration=float(m["format"]["duration"]);err=max(abs(t-i/24) for i,t in enumerate(pts))
            assert (s["width"],s["height"])==(480,854) and len(pts)==216 and abs(duration-9)<=.006 and err<=.0021
            assert all(y>x for x,y in zip(pts,pts[1:])) and abs(float(Fraction(s["avg_frame_rate"]))-24)<.05
            assert s["codec_name"] in (("h264",) if a.format=="mp4" else ("vp8","vp9"))
            subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(target),"-f","null","-"],check=True)
            # Compare 11 decoded frames with independent pre-encode reference at matching indices.
            # 48x86 RGB MAE <= 10/255 allows lossy codec differences; not aesthetic certification.
            def pixels(path,filter):
                return subprocess.check_output(["ffmpeg","-v","error","-i",str(path),"-vf",filter,"-frames:v","1","-f","rawvideo","-pix_fmt","rgb24","-"],stderr=subprocess.PIPE)
            for idx in indices:
                actual=pixels(target,f"select=eq(n\\,{idx}),scale=48:86:flags=area")
                expected=pixels(out/f"reference-{idx:03d}.png","scale=48:86:flags=area")
                assert len(actual)==len(expected)==48*86*3
                mae=sum(abs(x-y) for x,y in zip(actual,expected))/len(actual)
                r["cases"].append({"index":idx,"rgb_mae":mae,"status":"PASS" if mae<=10 else "FAIL"})
            assert all(x["status"]=="PASS" for x in r["cases"]),r["cases"]
            r["playback"]=page.evaluate("""async()=>{const v=document.createElement('video');v.muted=true;v.preload='auto';try{await new Promise((res,rej)=>{let t=setTimeout(()=>rej(Error('decode timeout')),20000);v.onloadeddata=()=>{clearTimeout(t);res()};v.onerror=()=>{clearTimeout(t);rej(Error('decode error'))};v.src=document.getElementById('videoDownloadFallback').href;});await new Promise((res,rej)=>{let t=setTimeout(()=>rej(Error('seek timeout')),15000);v.onseeked=()=>{clearTimeout(t);res()};v.onerror=()=>{clearTimeout(t);rej(Error('seek error'))};v.currentTime=8.1;});return {width:v.videoWidth,height:v.videoHeight,duration:v.duration,seek:v.currentTime};}finally{v.removeAttribute('src');v.load()}}""")
            assert (r["playback"]["width"],r["playback"]["height"])==(480,854) and abs(r["playback"]["duration"]-9)<=.006
            if a.mode=="wasm":assert any("GET /vendor/ffmpeg/ffmpeg-core.wasm" in x and "200" in x for x in r["requests"])
            elif a.mode=="webcodecs":
                assert not any("ffmpeg" in x.lower() or ".wasm" in x.lower() or "/vendor/" in x.lower() for x in r["requests"]),r["requests"]
                assert page.evaluate("typeof window.FFmpegWASM===\'undefined\' && typeof encodeWasm===\'undefined\' && typeof fcLoadWrapper===\'undefined\'")
                r["native_runtime_exclusion"]=True
            r["media"]={"frames":len(pts),"duration":duration,"width":480,"height":854,"codec":s["codec_name"],"max_pts_error":err,"sha256":sha(target)}
        assert not r["page_errors"],r["page_errors"]
        r["status"]="PASS";browser.close()
except Exception:
    r["status"]="FAIL";r["error"]=traceback.format_exc()
finally:
    save();print(json.dumps(r,ensure_ascii=False),flush=True)
if r["status"]!="PASS":raise SystemExit(1)
