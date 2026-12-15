"""Rolling visual regression and Cinematic export through public UI only."""
import argparse, functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback
from fractions import Fraction
from PIL import Image
from playwright.sync_api import sync_playwright
from rc66_ui_harness import (
    fresh_project, import_project, project_snapshot, go_step,
    capture_clipboard_write, set_clipboard_read, configure_export, scene_html,
    project_storage_key
)

parser=argparse.ArgumentParser()
parser.add_argument("--mode",choices=["visual","webcodecs"],required=True)
parser.add_argument("--format",choices=["mp4","webm"],default="webm")
parser.add_argument("--browser",choices=["chromium","chrome"],default="chromium")
parser.add_argument("--root",default=".")
parser.add_argument("--out",default="evidence")
args=parser.parse_args()
repo_root=pathlib.Path.cwd()
root=pathlib.Path(args.root).resolve()
out=pathlib.Path(args.out).resolve()
out.mkdir(parents=True,exist_ok=True)
fixtures=repo_root/"tests"/"fixtures"
gold=json.loads((fixtures/"rc66-visual-golden.json").read_text())
oracle=json.loads((repo_root/"tests"/"rc66_visual_oracle.js").read_text())
result={
    "tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
    "source_sha256":hashlib.sha256((root/"index.html").read_bytes()).hexdigest(),
    "mode":args.mode,"format":args.format,"cases":[],"requests":[],"page_errors":[],"status":"NOT TESTED"
}
def save():
    (out/"result.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
def record(name,**data):
    result["cases"].append({"name":name,"status":"PASS",**data})
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,fmt,*values):
        result["requests"].append(fmt%values)
        super().log_message(fmt,*values)

def visual_storyboard_payload(profile):
    style="Cinematic 2D" if profile=="livingtoon-cinematic@2" else "Flat vector"
    scenes=[]
    for i in range(1,4):
        scenes.append({
            "id":i,"title":"Visual beat "+str(i),"duration":3,
            "role":"Beat","narration":"Synthetic narration "+str(i),
            "visual":"Synthetic visual beat "+str(i),"motion":"Purposeful movement",
            "camera":"Framing","tempo":"Normal / balanced","transition":"Hard cut",
            "startState":"Start","endState":"End","attentionRole":"Progress",
            "focalPoint":"Subject","beatPurpose":"Advance the visual story",
            "screenText":"","visualChange":"Visible change","openLoop":"","payoffRef":""
        })
    return json.dumps({
        "title":"Visual public UI storyboard",
        "creativeSettings":{
            "contentType":"Motivasi","language":"Indonesia","style":style,
            "template":"Storytelling","character":"Tanpa karakter",
            "brandColors":"Pastel soft","tempo":"Normal / balanced",
            "transition":"Hard cut","cta":"Tanpa CTA",
            "visualQuality":"Simple & Clean","animationEnergy":"Balanced",
            "styleProfile":profile
        },
        "storyBible":{},
        "attentionPlan":{
            "hook":"A clear opening image","openQuestion":"What changes next?",
            "payoff":"The visual resolves","shareReason":"A clear visual payoff",
            "cta":"","loopIntent":"","verificationNotes":[]
        },
        "scenes":scenes
    },ensure_ascii=False)

def lock_style_with_public_storyboard(page,kind,transitions):
    profile,display_name={
        "cinematic":("livingtoon-cinematic@2","LivingToon Cinematic"),
        "classic":("livingtoon-classic@2","LivingToon Classic")
    }[kind]
    go_step(page,0)
    if not page.locator("#sfCards").is_visible():
        page.locator("button.sf-open").click()
    page.get_by_role("button",name="Pilih "+display_name,exact=True).click()
    page.locator("#sfApply").click()
    assert project_snapshot(page)["creative"]["styleProfile"]==profile
    page.locator("#sfClose").click()
    # Issue a genuine P2 prompt so the app accepts the following clipboard paste.
    capture_clipboard_write(page)
    page.locator("#creativeStart").click()
    page.wait_for_function(
        "window.qaClipboardWrite.includes('attentionPlan')",
        timeout=15000
    )
    set_clipboard_read(page,visual_storyboard_payload(profile))
    page.locator("#pasteStoryboard").click()
    page.wait_for_function(
        "document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:')",
        timeout=15000
    )
    for i,transition in enumerate(transitions):
        page.locator("#sceneList .scene").nth(i).click()
        page.locator("#transition").select_option(transition)
    snapshot=project_snapshot(page)
    assert snapshot["creative"]["styleProfile"]==profile
    assert [scene["transition"] for scene in snapshot["scenes"]]==transitions

def import_batch(page,kind):
    raw=(fixtures/("rc66-"+kind+"-batch.html")).read_text().strip()
    project=fresh_project(
        page,"Visual public UI "+kind,3,3,
        story_mode="story",story_text="Synthetic visual narrative with three scene beats.",
        creative_mode="manual",storyboard_imported=True
    )
    transitions=["Hard cut","Fade to black","Wipe left"]
    for scene,transition in zip(project["scenes"],transitions):
        scene["transition"]=transition
        scene["description"]="Synthetic "+kind+" visual beat"
    import_project(page,project)
    lock_style_with_public_storyboard(page,kind,transitions)
    go_step(page,4)
    page.locator("#copyBatch").click()
    page.wait_for_timeout(200)
    if page.locator("#clipboardDialog").evaluate("(dialog)=>dialog.open"):
        page.locator("#clipClose").click()
    initial_status=page.locator("#batchStatus").inner_text()
    set_clipboard_read(page,raw)
    page.locator("#pasteBatch").click()
    try:
        page.wait_for_function(
            """initial=>document.getElementById('clipboardDialog').open ||
            document.getElementById('batchStatus').textContent.trim()!==initial""",
            arg=initial_status,
            timeout=5000
        )
    except Exception as error:
        raise AssertionError({
            "batchStatus": page.locator("#batchStatus").inner_text(),
            "clipboardDialog": page.locator("#clipboardDialog").evaluate("(dialog)=>dialog.open")
        }) from error
    if page.locator("#clipboardDialog").evaluate("(dialog)=>dialog.open"):
        page.locator("#nativePasteTarget").fill(raw)
    page.wait_for_function(
        """()=>{const text=document.getElementById('batchStatus').textContent.trim();
        return text.includes('3 scene berhasil diimpor') || /gagal|error|timeout|tidak valid|dibatalkan/i.test(text)}""",
        timeout=60000
    )
    status=page.locator("#batchStatus").inner_text()
    assert "3 scene berhasil diimpor" in status, status
    page.locator("#stopBtn").click()
    snapshot=project_snapshot(page)
    assert len(snapshot["scenes"])==3,snapshot
    storage_key=project_storage_key(page)
    page.wait_for_function(
        """key=>{try{const raw=JSON.parse(localStorage.getItem(key));return raw?.sharedStorageVersion===1;}catch(_){return false;}}""",
        arg=storage_key,timeout=10000
    )
    packed=page.evaluate("key=>JSON.parse(localStorage.getItem(key))",storage_key)
    assert packed.get("sharedSources") and len(packed["sharedSources"])==1,packed
    assert all(scene.get("sharedCode") for scene in packed["scenes"]),packed
    return snapshot

def export_ui(page,target,engine,resolution,fps=24):
    configure_export(page,engine,args.format,resolution,str(fps))
    before=project_snapshot(page)
    with page.expect_download(timeout=600000) as download:
        page.locator("#downloadVideoBtn").click()
        page.wait_for_function(
            "()=>document.getElementById('videoStatus').textContent.toLowerCase().includes('selesai')",
            timeout=600000
        )
    download.value.save_as(target)
    assert project_snapshot(page)==before,"export mutated project"
    assert page.locator("#videoDownloadFallback").is_visible()
    return page.locator("#videoStatus").inner_text()

def luma_values(path):
    with Image.open(path) as image:
        thumb=image.convert("RGB").resize((8,12),Image.Resampling.BOX)
        return [round(.2126*r+.7152*g+.0722*b) for r,g,b in thumb.getdata()]

def sample_frame(video,index,path,timestamp=None):
    if timestamp is None:
        vf="select=eq(n\\,"+str(index)+")"
        command=["ffmpeg","-v","error","-i",str(video),"-vf",vf,"-vsync","0","-frames:v","1",str(path)]
    else:
        command=["ffmpeg","-v","error","-i",str(video),"-ss",str(timestamp),"-frames:v","1",str(path)]
    subprocess.run(command,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    if not path.exists() or path.stat().st_size==0:
        raise AssertionError("decoded frame missing: "+str(index))
    return luma_values(path)

def mae(left,right):
    assert len(left)==len(right)
    return sum(abs(a-b) for a,b in zip(left,right))/len(left)

try:
    assert hashlib.sha256(subprocess.check_output(["git","show",result["tested_sha"]+":index.html"])).hexdigest()==result["source_sha256"]
    if args.mode=="webcodecs":
        expected={"index.html","QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json"}
        entries={path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}
        assert entries==expected,entries
        assert all((root/name).is_file() and not (root/name).is_symlink() for name in expected)
        manifest=json.loads((root/"QA-PACKAGE-MANIFEST.json").read_text())
        assert manifest["purpose"]=="internal_qa" and manifest["distribution_approved"] is False
        assert manifest["dependencies"]==[] and set(manifest["files"])==expected and len(manifest["files"])==3
        assert manifest["index_sha256"]==result["source_sha256"]
        assert "DO NOT DEPLOY OR DISTRIBUTE" in (root/"QA-ONLY-NOT-FOR-DISTRIBUTION.txt").read_text()
        assert not any(term in (root/"index.html").read_text().lower() for term in ("ffmpeg","encodewasm","fcwasm","fcsegmentpolicy","wasmverified"))
        result["native_package"]={"files":sorted(entries),"manifest":manifest}

    cert=out/"cert.pem";key=out/"key.pem"
    subprocess.run([
        "openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1",
        "-subj","/CN=localhost","-addext","subjectAltName=DNS:localhost,IP:127.0.0.1",
        "-keyout",str(key),"-out",str(cert)
    ],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    server=http.server.ThreadingHTTPServer(
        ("127.0.0.1",0),functools.partial(Handler,directory=str(repo_root))
    )
    context=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert,key)
    key.unlink();cert.unlink()
    server.socket=context.wrap_socket(server.socket,server_side=True)
    threading.Thread(target=server.serve_forever,daemon=True).start()

    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=args.browser)
        result["browser"]=browser.version
        page=browser.new_page(ignore_https_errors=True,accept_downloads=True)
        page.on("pageerror",lambda error:result["page_errors"].append(str(error)))
        page.goto("https://127.0.0.1:"+str(server.server_port)+"/index.html",wait_until="load")
        result["capabilities"]=page.evaluate("()=>fcAuditCapabilities()")
        assert result["capabilities"]["secureContext"]

        if args.mode=="visual":
            for kind in ("cinematic","classic"):
                import_batch(page,kind)
                samples=[]
                for resolution,dimensions in (("854",(480,854)),("1920",(1080,1920))):
                    target=out/(kind+"-"+resolution+".webm")
                    status=export_ui(page,target,"webcodecs",resolution)
                    assert "WebCodecs" in status and "selesai" in status,status
                    probe=json.loads(subprocess.check_output([
                        "ffprobe","-v","error","-select_streams","v:0",
                        "-show_streams","-show_format","-of","json",str(target)
                    ],text=True))
                    stream=probe["streams"][0]
                    assert (stream["width"],stream["height"])==dimensions,stream
                    assert stream["codec_name"] in ("vp8","vp9"),stream
                    duration=float(probe["format"]["duration"])
                    assert 8.5<=duration<=9.5,duration
                    for i,seconds in enumerate((1.5,4.5,7.5)):
                        image_path=out/(kind+"-"+resolution+"-scene-"+str(i+1)+".png")
                        actual=sample_frame(target,i, image_path, timestamp=seconds)
                        reference=gold[kind]["midpoint_luma"][i]
                        error=mae(reference,actual)
                        assert error<=12,{"kind":kind,"resolution":resolution,"scene":i+1,"mae":error}
                        samples.append({"kind":kind,"resolution":resolution,"scene":i+1,"mae":error})
                    subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(target),"-f","null","-"],check=True)
                    record(kind+" "+resolution+" real UI export, decode, dimensions and three golden midpoint frames",
                           dimensions=dimensions,codec=stream["codec_name"],duration=duration)
                # Repeat the same UI export at the reference resolution and compare decoded midpoint pixels.
                repeat=out/(kind+"-repeat-854.webm")
                export_ui(page,repeat,"webcodecs","854")
                for i,seconds in enumerate((1.5,4.5,7.5)):
                    first=sample_frame(out/(kind+"-854.webm"),i,out/(kind+"-first-"+str(i)+".png"),timestamp=seconds)
                    second=sample_frame(repeat,i,out/(kind+"-repeat-"+str(i)+".png"),timestamp=seconds)
                    error=mae(first,second)
                    assert error<=5,{"kind":kind,"scene":i+1,"repeat_mae":error}
                record(kind+" deterministic repeated public UI render",samples=samples)

            # A stateful scene is rendered repeatedly by the actual preview controls.
            stateful=fresh_project(page,"Stateful UI preview",1,2,[scene_html(stateful=True)])
            import_project(page,stateful)
            page.locator("#scenePlayBtn").click()
            page.wait_for_function("document.querySelectorAll('#stage iframe').length===1",timeout=10000)
            frame=page.frame_locator("#stage iframe")
            frame.locator("canvas").wait_for(state="visible",timeout=10000)
            first=frame.locator("canvas").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(1,1,1,1).data)")
            page.wait_for_timeout(120)
            second=frame.locator("canvas").evaluate("(c)=>Array.from(c.getContext('2d').getImageData(1,1,1,1).data)")
            assert first!=second,{"first":first,"second":second}
            page.locator("#stopBtn").click()
            page.wait_for_function("document.querySelectorAll('#stage iframe').length===0",timeout=10000)
            record("stateful scene updates through visible preview lifecycle",first=first,second=second)

            for profile in ("livingtoon-classic@1","livingtoon-cinematic@1"):
                fixture=fresh_project(
                    page,"Style profile UI "+profile,1,2,
                    story_mode="story",story_text="Synthetic style profile continuity story."
                )
                fixture["creative"]["styleProfile"]=profile
                fixture["creative"]["character"]="Manusia"
                import_project(page,fixture)
                go_step(page,2)
                capture_clipboard_write(page)
                page.locator("#copyStoryboard").click()
                page.wait_for_function("window.qaClipboardWrite.length>0",timeout=15000)
                prompt=page.evaluate("()=>window.qaClipboardWrite")
                assert profile in prompt,{"profile":profile,"prompt":prompt[:1200]}
                assert project_snapshot(page)["creative"]["styleProfile"]==profile
                record("versioned style profile survives public import and prompt generation",profile=profile)

        else:
            import_batch(page,"cinematic")
            snapshot=project_snapshot(page)
            transitions=[scene["transition"] for scene in snapshot["scenes"]]
            assert transitions==["Hard cut","Fade to black","Wipe left"],transitions
            target=out/("cinematic-9s."+args.format)
            status=export_ui(page,target,"webcodecs","854")
            assert "selesai" in status and "WebCodecs" in status and "MediaRecorder" not in status,status
            probe_raw=subprocess.check_output([
                "ffprobe","-v","error","-select_streams","v:0","-show_streams",
                "-show_frames","-show_format","-of","json",str(target)
            ],text=True)
            (out/"media.ffprobe.json").write_text(probe_raw)
            media=json.loads(probe_raw)
            stream=media["streams"][0]
            pts=[float(frame["best_effort_timestamp_time"]) for frame in media["frames"]]
            duration=float(media["format"]["duration"])
            max_error=max(abs(value-index/24) for index,value in enumerate(pts))
            assert (stream["width"],stream["height"])==(480,854)
            assert len(pts)==216 and abs(duration-9)<=.006
            assert all(right>left for left,right in zip(pts,pts[1:]))
            assert max_error<=.0021,max_error
            assert abs(float(Fraction(stream["avg_frame_rate"]))-24)<.05
            assert stream["codec_name"] in (("h264",) if args.format=="mp4" else ("vp8","vp9"))
            subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(target),"-f","null","-"],check=True)

            midpoint_errors=[]
            for scene_index,frame_index in enumerate(oracle["scene_midpoints"]):
                image_path=out/("midpoint-"+str(frame_index)+".png")
                actual=sample_frame(target,frame_index,image_path)
                reference=gold["cinematic"]["midpoint_luma"][scene_index]
                error=mae(reference,actual)
                assert error<=12,{"scene":scene_index+1,"mae":error}
                midpoint_errors.append(error)
            boundary_frames={}
            for frame_index in oracle["transition_probe_frames"]:
                path=out/("transition-"+str(frame_index)+".png")
                boundary_frames[frame_index]=sample_frame(target,frame_index,path)
            assert boundary_frames[71]!=boundary_frames[72]
            assert boundary_frames[72]!=boundary_frames[79]
            assert boundary_frames[143]!=boundary_frames[144]
            assert boundary_frames[144]!=boundary_frames[151]
            record("WebCodecs UI export preserves transition boundaries and golden scene midpoints",
                   midpoint_mae=midpoint_errors,frames=len(pts),duration=duration,max_pts_error=max_error)

            playback=page.evaluate("""async()=>{
              const video=document.createElement('video');video.muted=true;video.preload='auto';
              try{
                await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('decode timeout')),20000);
                  video.onloadeddata=()=>{clearTimeout(timer);resolve()};video.onerror=()=>{clearTimeout(timer);reject(Error('decode error'))};
                  video.src=document.getElementById('videoDownloadFallback').href;});
                await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('seek timeout')),15000);
                  video.onseeked=()=>{clearTimeout(timer);resolve()};video.onerror=()=>{clearTimeout(timer);reject(Error('seek error'))};
                  video.currentTime=8.1;});
                return {width:video.videoWidth,height:video.videoHeight,duration:video.duration,seek:video.currentTime};
              }finally{video.removeAttribute('src');video.load();}
            }""")
            assert (playback["width"],playback["height"])==(480,854) and abs(playback["duration"]-9)<=.006
            if args.format=="webm":
                assert not any("ffmpeg" in request.lower() or ".wasm" in request.lower() or "/vendor/" in request.lower() for request in result["requests"])
                assert page.evaluate("()=>typeof window.FFmpegWASM==='undefined'&&typeof encodeWasm==='undefined'&&typeof fcLoadWrapper==='undefined'")
                result["native_runtime_exclusion"]=True
            result["media"]={"frames":len(pts),"duration":duration,"width":480,"height":854,
                             "codec":stream["codec_name"],"max_pts_error":max_error,
                             "sha256":hashlib.sha256(target.read_bytes()).hexdigest()}
        assert not result["page_errors"],result["page_errors"]
        result["status"]="PASS"
        browser.close()
    server.shutdown()
except Exception:
    result["status"]="FAIL"
    result["error"]=traceback.format_exc()
finally:
    save()
    print(json.dumps(result,ensure_ascii=False),flush=True)
if result["status"]!="PASS":
    raise SystemExit(1)
