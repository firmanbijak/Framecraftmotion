"""SFX R0 isolated QA. Synthetic audio/video only. ffprobe/ffmpeg independent QA decoders, never encoders/muxers."""
import array,hashlib,http.server,json,math,os,pathlib,platform,subprocess,sys,threading,time,traceback,functools
import psutil
from playwright.sync_api import sync_playwright
BASE="1d6a2b784115e2e7a8c0921623da447289e15507"
OUT=pathlib.Path("evidence/sfx-r0");OUT.mkdir(parents=True,exist_ok=True)
R={"base":BASE,"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"platform":platform.platform(),"channel":os.environ.get("R0_BROWSER","chromium"),"rows":[],"page_errors":[]}
def run(*args):return subprocess.check_output(args,stderr=subprocess.PIPE)
def ffprobe(path):return json.loads(run("ffprobe","-v","error","-show_streams","-show_format","-show_packets","-of","json",str(path)))
def decode_audio(path): 
    a=array.array("f");a.frombytes(run("ffmpeg","-v","error","-xerror","-i",str(path),"-map","0:a:0","-ac","1","-ar","48000","-f","f32le","-"))
    if sys.byteorder!="little":a.byteswap()
    return a
def record(**x):R["rows"].append(x);print(json.dumps({"case":x}),flush=True)
def peak_positions(a,frames):
    positions=[]
    for f in frames:
        target=f*2000;lo=max(0,target-4800);hi=min(len(a),target+4800)
        # Matched 1kHz burst onset via 48-sample RMS, not packet timestamps.
        pos=None
        for i in range(lo,hi-48,24):
            if sum(x*x for x in a[i:i+48])/48>.12:pos=i;break
        if pos is None:raise AssertionError("missing transient "+str(f))
        positions.append(pos)
    return positions
def calibrate(a,frames):
    # Estimate true sample displacement using correlation against the exact
    # synthetic chirp. Coarse-to-fine search independent of container timestamps.
    ref=[.65*math.sin(2*math.pi*(500*z/48000+25000*(z/48000)**2))*min(1,z/48,(1200-z)/96) for z in range(1200)]
    energy=sum(x*x for x in ref)
    offsets=[];scores=[]
    for f in frames:
        start=f*2000;limit=min(4096,len(a)-start-1200)
        assert limit>=0
        def score(d):
            win=a[start+d:start+d+1200];den=math.sqrt(energy*sum(x*x for x in win))
            return sum(x*y for x,y in zip(win,ref))/den if den else 0
        coarse=max(range(0,limit+1,8),key=score)
        best=max(range(max(0,coarse-8),min(limit,coarse+8)+1),key=score)
        offsets.append(best);scores.append(score(best))
    delay=sorted(offsets)[len(offsets)//2]
    assert min(scores)>.7 and max(offsets)-min(offsets)<=24,(offsets,scores)
    return delay,offsets,scores
def validate(path,sec,enc,mux,play,format):
    p=ffprobe(path);streams=p["streams"];assert len(streams)==2,streams
    v=next(s for s in streams if s["codec_type"]=="video");a=next(s for s in streams if s["codec_type"]=="audio")
    assert (v["codec_name"],a["codec_name"])==(("h264","aac") if format=="mp4" else ("vp8","opus"))
    assert ("mp4" if format=="mp4" else "webm") in p["format"]["format_name"]
    assert int(a["sample_rate"])==48000 and a["channels"]==1 and (v["width"],v["height"])==(480,854)
    pts={}
    for stream in (v,a):
        packets=[x for x in p["packets"] if x["stream_index"]==stream["index"]]
        times=[float(x["pts_time"]) for x in packets];assert all(y>x for x,y in zip(times,times[1:]))
        pts[stream["codec_type"]]={"count":len(times),"first":times[0],"last":times[-1],"last_duration":packets[-1].get("duration_time"),"side_data_first":packets[0].get("side_data_list",[]),"side_data_last":packets[-1].get("side_data_list",[]),"time_base":stream["time_base"]}
        if stream is v:assert len(times)==sec*24 and max(abs(t-i/24) for i,t in enumerate(times))<=.0011
    audio=decode_audio(path);assert audio and all(math.isfinite(x) for x in audio)
    positions=peak_positions(audio,enc["frames"]);errors=[(x-f*2000)/48 for f,x in zip(enc["frames"],positions)]
    # Independent video decode of every frame to 1x1 gray. No input-rate conversion.
    pixels=run("ffmpeg","-v","error","-xerror","-i",str(path),"-map","0:v:0","-vf","scale=1:1,format=gray","-fps_mode","passthrough","-f","rawvideo","-")
    flashes=[i for i,x in enumerate(pixels) if x>=220]
    extent=abs(len(audio)/48000-sec);max_error=max(abs(x) for x in errors)
    assert len(pixels)==sec*24 and flashes==enc["frames"],(len(pixels),flashes,enc["frames"])
    assert max_error<=20,(positions,errors)
    assert extent<=1/24 and abs(float(p["format"]["duration"])-sec)<=1/24,(len(audio),p["format"]["duration"])
    assert play["advanced"]>0 and abs(play["duration"]-sec)<=1/24 and all(abs(x["target"]-x["actual"])<=.05 for x in play["seek"]),play
    return {"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"container":p["format"]["format_name"],"codecs":[v["codec_name"],a["codec_name"]],"pts":pts,"decodedAudioSamples":len(audio),"decodedVideoFrames":len(pixels),"flashFrames":flashes,"targetSamples":[f*2000 for f in flashes],"decodedOnsets":positions,"syncErrorMs":errors,"maxSyncMs":max_error,"audioExtentErrorMs":extent*1000,"peakLinear":max(abs(x) for x in audio),"playback":play,"mux":mux}
def rss():
    try:return sum(p.memory_info().rss for p in [psutil.Process()]+psutil.Process().children(recursive=True) if p.is_running())
    except (psutil.Error,OSError):return 0
def monitor(stop,stats):
    while not stop.wait(.05):
        stats.append(rss())
def save(page,name):
    with page.expect_download(timeout=30000) as d:page.evaluate("saveBlob()")
    path=OUT/name;d.value.save_as(path);return path
def main():
    assert subprocess.check_output(["git","rev-parse",BASE+":index.html"],text=True).strip()=="54c4a52b8c3c92f5b1b0d19ec8d3cff526a9aebe"
    assert subprocess.check_output(["git","rev-parse","HEAD:index.html"],text=True).strip()=="54c4a52b8c3c92f5b1b0d19ec8d3cff526a9aebe"
    R["index_blob"]="54c4a52b8c3c92f5b1b0d19ec8d3cff526a9aebe"
    root=pathlib.Path("tests/sfx_r0")
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            b=pw.chromium.launch(channel=R["channel"],args=["--autoplay-policy=no-user-gesture-required"])
            R["browser"]=b.version
            page=b.new_page(accept_downloads=True);page.on("pageerror",lambda e:R["page_errors"].append(str(e)))
            page.goto(f"http://127.0.0.1:{server.server_port}/index.html");page.set_default_timeout(30000)
            R["capability"]=page.evaluate("capabilities()");print(json.dumps({"capability":R["capability"],"browser":b.version,"platform":R["platform"]}),flush=True)
            # Negative control: cannot mux an absent/incomplete encode.
            assert page.evaluate("async()=>{try{await mux();return false}catch(e){return true}}")
            record(case="missing-track/no encoded input",status="PASS")
            for fmt in ("mp4","webm"):
                caps=R["capability"]["formats"][fmt]
                if not caps["audio"]["supported"] or not caps["video"]["supported"]:
                    record(case="unsupported native capability",format=fmt,status="FAIL_UNSUPPORTED",capabilities=caps)
                    continue
                try:
                    cancelled=page.evaluate("f=>encode(f,9,false,5)",fmt)
                    cs=page.evaluate("()=>({active:state.active,closed:state.closed,noBlob:state.buffer===null,noEncode:last===null})")
                    assert cancelled["status"]=="CANCELLED" and cs=={"active":False,"closed":2,"noBlob":True,"noEncode":True},(cancelled,cs)
                    record(case="cancel during encode; both encoders closed; no partial blob",format=fmt,status="PASS",cancelled=cancelled,cleanup=cs)
                    delay=0
                    # Independent untrimmed calibration per encoder and runner.
                    enc=page.evaluate("f=>encode(f,1,false)",fmt);assert enc["status"]=="ENCODED",enc
                    rawmux=page.evaluate("()=>mux(0,false)")
                    path=save(page,f"{fmt}-calibration-untrimmed.{fmt}")
                    aa=decode_audio(path);delay,offsets,scores=calibrate(aa,enc["frames"])
                    assert 0<=delay< (4096 if fmt=="mp4" else 960),(offsets,delay)
                    record(case="independent untrimmed calibration",format=fmt,status="MEASURED",estimatedPrimingSamples=delay,offsetSamples=offsets,correlations=scores,decodedSamples=len(aa),mux=rawmux)
                    page.evaluate("clear()")
                    for sec in (1,9,30,60,90):
                        stop=threading.Event();stats=[rss()];th=threading.Thread(target=monitor,args=(stop,stats),daemon=True);th.start();start=time.monotonic()
                        try:
                            enc=page.evaluate("([f,s])=>encode(f,s,s>=9)",[fmt,sec]);assert enc["status"]=="ENCODED",enc
                            mux=page.evaluate("d=>mux(d,true)",delay)
                            path=save(page,f"{fmt}-{sec}s.{fmt}")
                            playback=page.evaluate("s=>playback(s)",sec)
                            evidence=validate(path,sec,enc,mux,playback,fmt)
                            record(case="native browser encode+browser mux+independent decode",format=fmt,seconds=sec,status="PASS",encode=enc,**evidence,processTreeRSSBaseline=stats[0],processTreeRSSPeak=max(stats),processTreeRSSDelta=max(stats)-stats[0],elapsedSeconds=time.monotonic()-start)
                        except Exception as e:
                            record(case="native browser encode+browser mux+independent decode",format=fmt,seconds=sec,status="FAIL",error=str(e),trace=traceback.format_exc())
                        finally:stop.set();th.join();page.evaluate("clear()")
                except Exception as e:record(case="format setup/calibration/cancellation",format=fmt,status="FAIL",error=str(e),trace=traceback.format_exc());page.evaluate("clear()")
            b.close()
    finally:server.shutdown()
try:main()
except Exception as e:R["error"]=traceback.format_exc()
finally:
    R["status"]="PASS" if not R.get("error") and not R["page_errors"] and all(any(x.get("format")==f and x.get("seconds")==s and x["status"]=="PASS" for x in R["rows"]) for f in ("mp4","webm") for s in (1,9,30,60,90)) and not any(x["status"].startswith("FAIL") for x in R["rows"]) else "FAIL"
    (OUT/"result.json").write_text(json.dumps(R,indent=2));print(json.dumps({"summary":R}),flush=True)
if R["status"]!="PASS":raise SystemExit(1)
