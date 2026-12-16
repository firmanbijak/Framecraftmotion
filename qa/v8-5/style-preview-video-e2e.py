#!/usr/bin/env python3
"""Real local Indonesian SpeechSynthesis + Web Audio loopback and NO-NOSE canvas frames."""
import array
import base64
import json
import math
import os
import subprocess
import threading
import time
import traceback
import wave
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "style-preview-evidence"
OUT.mkdir(exist_ok=True)
PULSE_SOURCE = os.environ.get("FC_QA_PULSE_SOURCE", "default")
INIT = r"""
(() => {
  const audit = {events:[], lifecycle:[], presented:null, phase:'idle', suppressSpeech:false, suppressSfx:false, playEpochMs:null};
  const video = () => document.querySelector('.sf-video-wrap video');
  const connectGain=GainNode.prototype.connect;
  GainNode.prototype.connect=function(destination,...args){
    const result=connectGain.call(this,destination,...args);
    if(this.context&&destination===this.context.destination&&!window.__fcPreviewAudioTap){
      const tap=this.context.createMediaStreamDestination();
      connectGain.call(this,tap);
      const silent=this.context.createOscillator(),zero=this.context.createGain();
      zero.gain.value=0;silent.connect(zero);zero.connect(tap);silent.start();
      window.__fcPreviewAudioSilence=silent;
      window.__fcPreviewAudioTap=tap.stream;
    }
    return result;
  };
  const synth = window.speechSynthesis;
  if (synth) {
    const speak = synth.speak.bind(synth);
    const cancel = synth.cancel.bind(synth);
    const pause = synth.pause.bind(synth);
    const resume = synth.resume.bind(synth);
    synth.speak = function(u) {
      audit.lifecycle.push('speak');
      if (audit.suppressSpeech) { audit.lifecycle.push('speech-suppressed'); return; }
      const v = video();
      const row = {kind:'speech',label:u.text,dispatchTime:v ? v.currentTime : 0,
        phase:audit.phase,frame:audit.presented};
      u.addEventListener('start', () => {
        const current = video();
        row.time = current ? current.currentTime : row.dispatchTime;
        row.frame = audit.presented === null ? row.time : audit.presented;
        row.acousticStart = true;
        audit.events.push(row);
      });
      u.addEventListener('end', () => audit.lifecycle.push('speech-end:'+u.text));
      u.addEventListener('error', () => audit.lifecycle.push('speech-error:'+u.text));
      return speak(u);
    };
    synth.cancel = function(){audit.lifecycle.push('cancel');return cancel();};
    synth.pause = function(){audit.lifecycle.push('pause');return pause();};
    synth.resume = function(){audit.lifecycle.push('resume');return resume();};
  }
  const scheduled = new WeakMap();
  const set = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function(value,time) {
    const result = set.call(this,value,time);
    scheduled.set(this,value);
    return result;
  };
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function(...args) {
    const frequency = scheduled.get(this.frequency);
    const name = {220:'step',330:'turn',480:'whoosh',310:'box',980:'sparkle'}[frequency];
    if (name && audit.suppressSfx) { audit.lifecycle.push('sfx-suppressed:'+name); return; }
    const result = start.apply(this,args);
    const v = video();
    if (name && v && !v.paused) {
      audit.events.push({kind:'sfx',label:name,time:v.currentTime,
        frame:audit.presented === null ? v.currentTime : audit.presented,
        phase:audit.phase,frequency});
    }
    return result;
  };
  Object.defineProperty(window,'__previewAudit',{value:audit});
})();
"""
EXPECTED = {
    "Classic": [(.62,"speech","Eh, ada paket!"),(1.72,"sfx","step"),
                (3.05,"sfx","box"),(4.22,"speech","Sudah kuambil!"),(6.35,"sfx","sparkle")],
    "Cinematic": [(.58,"speech","Ada suara!"),(1.55,"sfx","turn"),
                  (3.25,"sfx","whoosh"),(5.35,"speech","Siapa di sana?"),(6.95,"sfx","sparkle")],
}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def capture_playback(page,name,phase):
    pulse_path=OUT/(name+"_"+phase.replace("+","_")+"_speech_loopback.wav")
    webm_path=OUT/(name+"_"+phase.replace("+","_")+"_sfx_web_audio.webm")
    web_wav_path=webm_path.with_suffix(".wav")
    command=["ffmpeg","-nostdin","-hide_banner","-loglevel","error","-y",
             "-f","pulse","-i",PULSE_SOURCE,"-t","9.4","-ac","1","-ar","48000",
             "-c:a","pcm_s16le",str(pulse_path)]
    process=subprocess.Popen(command,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    time.sleep(.30)  # allow ffmpeg to open PulseAudio before the video clock starts
    capture_started=time.time()
    page.evaluate("""phase=>{
      const stream=window.__fcPreviewAudioTap;
      if(!stream)throw Error('Web Audio master output tap missing');
      const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
      const recorder=new MediaRecorder(stream,{mimeType:mime});
      const chunks=[];
      recorder.addEventListener('dataavailable',event=>{if(event.data&&event.data.size)chunks.push(event.data);});
      const capture={recorder,chunks,mime,startEpochMs:null,playEpochMs:null};
      window.__fcAudioCapture=capture;
      const a=window.__previewAudit,v=document.querySelector('.sf-video-wrap video');
      a.phase=phase;a.events.length=0;a.lifecycle.length=0;a.playEpochMs=null;
      v.addEventListener('play',()=>{
        const now=performance.timeOrigin+performance.now();
        capture.startEpochMs=now;capture.playEpochMs=now;a.playEpochMs=now;
        recorder.start(50);
      },{once:true});
    }""",phase)
    page.locator("#sfPause").click()
    page.wait_for_function("window.__previewAudit.playEpochMs !== null",timeout=5000)
    play_epoch=page.evaluate("window.__previewAudit.playEpochMs")
    pulse_offset=play_epoch/1000-capture_started
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime > 7.3",timeout=20000)
    page.locator("#sfPause").click()
    recorded=page.evaluate("""async()=>{
      const capture=window.__fcAudioCapture;
      if(!capture)throw Error('Web Audio MediaRecorder session missing');
      if(capture.recorder.state!=='inactive'){
        await new Promise(resolve=>{
          capture.recorder.addEventListener('stop',resolve,{once:true});
          capture.recorder.stop();
        });
      }
      if(capture.playEpochMs===null||capture.startEpochMs===null)throw Error('video/audio capture clock missing');
      const blob=new Blob(capture.chunks,{type:capture.mime});
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary='';
      for(let i=0;i<bytes.length;i+=0x8000)
        binary+=String.fromCharCode(...bytes.subarray(i,Math.min(bytes.length,i+0x8000)));
      return {base64:btoa(binary),offset:(capture.playEpochMs-capture.startEpochMs)/1000,mime:capture.mime};
    }""")
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill()
        raise RuntimeError("PulseAudio loopback recorder timed out")
    if process.returncode:
        raise RuntimeError("ffmpeg PulseAudio capture failed: "+process.stderr.read().decode("utf-8","replace")[-3000:])
    if not pulse_path.exists() or pulse_path.stat().st_size<4096:
        raise AssertionError("SpeechSynthesis loopback WAV is missing or silent")
    webm_path.write_bytes(base64.b64decode(recorded["base64"]))
    if not webm_path.exists() or webm_path.stat().st_size<2048:
        raise AssertionError("Web Audio MediaRecorder output is missing or silent")
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(webm_path),
                    "-ac","1","-ar","48000","-c:a","pcm_s16le",str(web_wav_path)],check=True)
    if not web_wav_path.exists() or web_wav_path.stat().st_size<4096:
        raise AssertionError("decoded Web Audio SFX WAV is missing")
    with wave.open(str(web_wav_path),"rb") as wf:
        web_duration=wf.getnframes()/wf.getframerate()
    if web_duration<7.0:
        raise AssertionError(("Web Audio capture did not preserve silent gaps / video duration",web_duration))
    return pulse_path,pulse_offset,web_wav_path,recorded["offset"]

def audio_windows(path,expected,offset,only_sfx=False):
    with wave.open(str(path),"rb") as wf:
        rate=wf.getframerate()
        if wf.getsampwidth()!=2:
            raise AssertionError("loopback WAV must be signed 16-bit PCM")
        samples=array.array("h")
        samples.frombytes(wf.readframes(wf.getnframes()))
        if os.sys.byteorder=="big":
            samples.byteswap()
    block=max(1,int(rate*.01))
    duration=len(samples)/rate
    rows=[]
    for cue_index,(cue,kind,label) in enumerate(expected):
        if only_sfx and kind!="sfx":
            continue
        max_span=.42 if kind=="sfx" else 1.20
        later=[x[0] for x in expected[cue_index+1:] if x[0]>cue]
        if later:
            max_span=min(max_span,max(.20,later[0]-cue-.12))
        left=max(0,int((offset+cue-.12)*rate))
        right=min(len(samples),int((offset+cue+max_span)*rate))
        peaks=[]
        for start in range(left,right,block):
            chunk=samples[start:min(right,start+block)]
            if not chunk:
                continue
            rms=math.sqrt(sum(x*x for x in chunk)/len(chunk))/32768
            peaks.append((rms,start/rate))
        peak=max((x[0] for x in peaks),default=0)
        active=[i for i,(value,_) in enumerate(peaks) if value>.0025]
        groups=[]
        for i in active:
            if not groups or i-groups[-1][-1]>8:
                groups.append([i])
            else:
                groups[-1].append(i)
        assert peak>.003 and groups,(path.name,label,"no audible waveform near cue",peak,duration)
        group=max(groups,key=lambda g:sum(peaks[i][0] for i in g))
        onset=peaks[group[0]][1]-offset
        acoustic_end=peaks[group[-1]][1]+block/rate-offset
        onset_delta=(onset-cue)*1000
        acoustic_duration=acoustic_end-onset
        assert abs(onset_delta)<=100,(path.name,label,"waveform onset outside +/-100ms sync window",onset,cue,onset_delta)
        if kind=="sfx":
            assert .06<=acoustic_duration<=.40,(path.name,label,"SFX acoustic duration outside expected envelope",acoustic_duration)
        else:
            assert .15<=acoustic_duration<=1.45,(path.name,label,"speech acoustic duration outside expected envelope",acoustic_duration)
        rows.append({"label":label,"kind":kind,"cue_seconds":cue,
                     "waveform_onset_video_seconds":round(onset,3),
                     "waveform_offset_video_seconds":round(acoustic_end,3),
                     "onset_delta_ms":round(onset_delta,1),
                     "acoustic_duration_ms":round(acoustic_duration*1000,1),
                     "peak_rms":round(peak,5),"recording":path.name})
    return rows

def capture_overlay_sheet(page,name,expected):
    samples=[]
    for cue,kind,label in expected:
        samples.extend([(max(0,cue-.25),kind,label+" before"),(cue,kind,label),
                        (min(8.9,cue+.25),kind,label+" after")])
    exact={"Cinematic":[.86,.89,1.14,1.55,1.60,1.65],"Classic":[.38,.63,.88,1.46,1.71,1.96]}
    samples.extend([(t,"NO NOSE","QA exact sample "+str(t)+"s") for t in exact[name]])
    data=page.evaluate("""async rows=>{
      const v=document.querySelector('.sf-video-wrap video');
      const overlay=document.querySelector('.sf-no-nose-overlay');
      if(!overlay)throw Error('NO NOSE overlay canvas missing');
      const os=getComputedStyle(overlay),vs=getComputedStyle(v);
      if(os.display==='none'||os.visibility==='hidden'||Number(os.opacity)<=0||vs.opacity!=='0')throw Error('visible NO-NOSE canvas / hidden clock video contract failed');
      const w=150,h=267,caption=24,c=document.createElement('canvas');
      c.width=3*w;c.height=rows.length*(h+caption);
      const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
      for(let i=0;i<rows.length;i++){
        const t=rows[i][0];
        const done=new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
        v.currentTime=t;await done;
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
        const x=(i%3)*w,y=Math.floor(i/3)*(h+caption);
        g.drawImage(overlay,x,y,w,h);
        g.fillStyle='#111';g.font='12px sans-serif';
        g.fillText(t.toFixed(2)+'s · '+rows[i][1],x+3,y+h+16);
      }
      return c.toDataURL('image/jpeg',.86).split(',')[1];
    }""",samples)
    path=OUT/(name+".jpg")
    path.write_bytes(base64.b64decode(data))
    return path

def run(page,name,expected):
    gallery=page.locator(".sf-gallery")
    if not gallery.is_visible():
        page.locator(".sf-open").click()
    enable=page.locator("#sfEnable")
    if enable.is_visible():
        enable.click()
    card=page.locator("#sfCards button").filter(has_text="LivingToon "+name)
    assert card.count()==1,(name,card.count())
    card.click()
    v=page.locator(".sf-video-wrap video")
    v.wait_for(state="attached")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').readyState>=2")
    page.wait_for_function("""(()=>{
      const v=document.querySelector('.sf-video-wrap video'),c=document.querySelector('.sf-no-nose-overlay');
      if(!v||!c)return false;
      const cs=getComputedStyle(c),vs=getComputedStyle(v);
      return c.width>0&&c.height>0&&cs.display!=='none'&&cs.visibility!=='hidden'&&Number(cs.opacity)>0&&vs.opacity==='0';
    })()""",timeout=5000)
    overlay=capture_overlay_sheet(page,name,expected)
    try:
        page.wait_for_function("speechSynthesis.getVoices().some(v=>v&&v.localService===true&&/^id(?:-|$)/i.test(v.lang||''))",timeout=15000)
    except Exception as exc:
        available=page.evaluate("speechSynthesis.getVoices().map(v=>({name:v.name,lang:v.lang,localService:v.localService}))")
        raise AssertionError("real local Indonesian SpeechSynthesis voice unavailable; available browser voices="+json.dumps(available,ensure_ascii=False)) from exc
    voices=page.evaluate("speechSynthesis.getVoices().filter(v=>v&&v.localService===true&&/^id(?:-|$)/i.test(v.lang||'')).map(v=>({name:v.name,lang:v.lang,localService:v.localService}))")
    assert voices,"real local Indonesian voice is unavailable; no mock or embedded voice-pack fallback is allowed"
    page.wait_for_function("document.getElementById('sfAudioStatus').textContent.includes('SYNCED')",timeout=10000)
    status=page.locator("#sfAudioStatus").text_content() or ""
    assert "SYNCED" in status,status

    # Unlock the app's native Web Audio graph before recording; no preview cue is reached here.
    page.locator("#sfPause").click()
    page.wait_for_function("window.__fcPreviewAudioTap !== undefined && document.querySelector('.sf-video-wrap video').currentTime>.12",timeout=5000)
    page.locator("#sfPause").click()
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video');
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=0;await done;
    }""")
    page.evaluate("""()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.events.length=0;a.lifecycle.length=0;a.presented=null;a.phase='voice+SFX';
      a.suppressSpeech=false;a.suppressSfx=false;
      if(!v.requestVideoFrameCallback)throw Error('video frame callback unavailable');
      const frame=(_,m)=>{a.presented=m.mediaTime;v.requestVideoFrameCallback(frame);};
      v.requestVideoFrameCallback(frame);
    }""")

    pulse_path,pulse_offset,sfx_path,sfx_offset=capture_playback(page,name,"voice+SFX")
    rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='voice+SFX')")
    rows.sort(key=lambda x:x.get("time",0))
    assert len(rows)==len(expected),(name,rows)
    speech_index=0
    for row,(cue,kind,label) in zip(rows,expected):
        assert (row["kind"],row["label"])==(kind,label),(name,row)
        assert row.get("frame") is not None,row
        row["cue"]=cue
        row["frame_delta_ms"]=round((row["frame"]-cue)*1000,1)
        row["dispatch_delta_ms"]=round((row["time"]-cue)*1000,1)
        if kind=="speech":
            # The first utterance is dispatched 280ms early; its recorded acoustic onset is gated below.
            if speech_index==0:
                assert -400<=row["dispatch_delta_ms"]<=-150,(name,row)
            else:
                assert abs(row["dispatch_delta_ms"])<=100,(name,row)
            speech_index+=1
            assert row.get("acousticStart") is True,row
        else:
            assert abs(row["frame_delta_ms"])<=100,(name,row)
            assert abs(row["dispatch_delta_ms"])<=100,(name,row)

    expected_speech=[x for x in expected if x[1]=="speech"]
    expected_sfx=[x for x in expected if x[1]=="sfx"]
    speech_audio=audio_windows(pulse_path,expected_speech,pulse_offset)
    sfx_audio=audio_windows(sfx_path,expected_sfx,sfx_offset,only_sfx=True)

    # Mute/seek: muted cues are not replayed after unmute; backward seek re-arms future cues.
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='muted';a.events.length=0;v.muted=true;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click()
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime>1.0")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.evaluate("document.querySelector('.sf-video-wrap video').muted=false")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime>1.3")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.locator("#sfPause").click()
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='seek';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click()
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=8000)
    page.locator("#sfPause").click()
    assert "pause" in page.evaluate("window.__previewAudit.lifecycle")
    page.locator("#sfPause").click()
    assert "resume" in page.evaluate("window.__previewAudit.lifecycle")
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='loop';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=v.duration-.45;await done;
    }""")
    assert "cancel" in page.evaluate("window.__previewAudit.lifecycle")
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=10000)
    loop=page.evaluate("window.__previewAudit.events")
    assert loop[0]["label"]==expected[0][2],loop
    page.locator("#sfPause").click()
    return {"voice":voices,"status":status,"events":rows,
            "speech_waveform":speech_audio,"sfx_waveform":sfx_audio,
            "recordings":[pulse_path.name,sfx_path.name],
            "capture":"same playback: PulseAudio local SpeechSynthesis + Web Audio master MediaRecorder tap",
            "visual_overlay":overlay.name}

def main():
    sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    result={"tested_sha":sha,"speech":"real local Indonesian SpeechSynthesis output recorded from PulseAudio loopback",
            "sfx":"native Web Audio SFX master output recorded from a MediaRecorder tap",
            "visual":"NO-NOSE canvas overlay captured at every cue before/at/after",
            "no_nose":"HUMAN_REVIEW_REQUIRED","demos":{}}
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required","--enable-speech-dispatcher"])
            page=browser.new_page(viewport={"width":1360,"height":900})
            page.add_init_script(INIT)
            page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            failures=[]
            for name,expected in EXPECTED.items():
                try:
                    result["demos"][name]=run(page,name,expected)
                except Exception as exc:
                    failures.append({"demo":name,"error":repr(exc),"traceback":traceback.format_exc()})
                    if (OUT/(name+".jpg")).exists():
                        result["demos"][name]={"visual_overlay":name+".jpg","status":"VISUAL_CAPTURED_AUDIO_FAILED"}
                    print("PREVIEW_DEMO_FAILURE="+json.dumps(failures[-1],ensure_ascii=False),flush=True)
                    page.close()
                    page=browser.new_page(viewport={"width":1360,"height":900})
                    page.add_init_script(INIT)
                    page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            browser.close()
        result["failures"]=failures
        assert not failures,failures
        result["status"]="PASS_REAL_LOCAL_AUDIO_AND_NO_NOSE_OVERLAY_REVIEW_REQUIRED"
    finally:
        server.shutdown()
        (OUT/"timing.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
        print("PREVIEW_RESULT="+json.dumps(result,ensure_ascii=False),flush=True)

if __name__=="__main__":
    main()
