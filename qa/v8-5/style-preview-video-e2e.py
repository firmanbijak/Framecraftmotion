#!/usr/bin/env python3
"""Record real offline Indonesian dialogue and SFX from the browser output."""
import array
import base64
import json
import math
import os
import subprocess
import threading
import time
import wave
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "style-preview-evidence"
OUT.mkdir(exist_ok=True)
INIT = r"""
(() => {
  const audit = {events:[], lifecycle:[], presented:null, phase:'idle', suppressSpeech:false};
  const video = () => document.querySelector('.sf-video-wrap video');
  if (window.AudioContext) {
    const resume = AudioContext.prototype.resume;
    const suspend = AudioContext.prototype.suspend;
    AudioContext.prototype.resume = function(...args) {
      audit.lifecycle.push('resume');
      return resume.apply(this,args);
    };
    AudioContext.prototype.suspend = function(...args) {
      audit.lifecycle.push('pause');
      return suspend.apply(this,args);
    };
  }
  const connectGain=GainNode.prototype.connect;
  GainNode.prototype.connect=function(destination,...args){
    const result=connectGain.call(this,destination,...args);
    if(this.context&&destination===this.context.destination&&!window.__fcPreviewAudioTap){
      const tap=this.context.createMediaStreamDestination();
      connectGain.call(this,tap);
      window.__fcPreviewAudioTap=tap.stream;
    }
    return result;
  };
  const mediaPlay=HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play=function(...args){
    const result=mediaPlay.apply(this,args);
    if(this.matches&&this.matches('.sf-video-wrap video'))audit.playStartPerf=performance.now();
    return result;
  };
  if (window.AudioBufferSourceNode) {
    const startBuffer = AudioBufferSourceNode.prototype.start;
    const stopBuffer = AudioBufferSourceNode.prototype.stop;
    AudioBufferSourceNode.prototype.start = function(...args) {
      const label=this.__fcPreviewSpeech;
      if(label) {
        if(audit.suppressSpeech) { audit.lifecycle.push('speech-suppressed:'+label); return; }
        const v=video();
        const result=startBuffer.apply(this,args);
        audit.events.push({kind:'speech',label,time:v?v.currentTime:0,
          frame:audit.presented===null?(v?v.currentTime:0):audit.presented,
          phase:audit.phase,acousticStart:true,duration:this.buffer?this.buffer.duration:null});
        return result;
      }
      return startBuffer.apply(this,args);
    };
    AudioBufferSourceNode.prototype.stop = function(...args) {
      if(this.__fcPreviewSpeech)audit.lifecycle.push('speech-stop');
      try{return stopBuffer.apply(this,args);}catch(_){return;}
    };
  }
  const scheduled = new WeakMap();
  const set = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function(value,time) {
    const result=set.call(this,value,time);scheduled.set(this,value);return result;
  };
  const startOscillator = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function(...args) {
    const result=startOscillator.apply(this,args);
    const frequency=scheduled.get(this.frequency);
    const name={125:'step',330:'turn',480:'whoosh',310:'box',980:'sparkle'}[frequency];
    const v=video();
    if(name&&v&&!v.paused)audit.events.push({kind:'sfx',label:name,time:v.currentTime,
      frame:audit.presented===null?v.currentTime:audit.presented,phase:audit.phase,frequency});
    return result;
  };
  Object.defineProperty(window,'__previewAudit',{value:audit});
})();
"""
EXPECTED = {
    "Classic": [(.62,"speech","Eh, ada paket!"),(1.72,"sfx","step"),
                (3.05,"sfx","box"),(4.22,"speech","Sudah kuambil!"),(6.35,"sfx","sparkle")],
    "Cinematic": [(.58,"speech","Ada suara!"),(.88,"sfx","turn"),
                  (3.25,"sfx","whoosh"),(5.35,"speech","Siapa di sana?"),(6.95,"sfx","sparkle")],
}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def capture_playback(page,name,phase):
    webm_path=OUT/(name+"_"+phase.replace("+","_")+".webm")
    wav_path=webm_path.with_suffix(".wav")
    page.evaluate("""phase=>{
      const stream=window.__fcPreviewAudioTap;
      if(!stream)throw Error('Web Audio output recording tap missing');
      const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
      const recorder=new MediaRecorder(stream,{mimeType:mime});
      const chunks=[];
      recorder.addEventListener('dataavailable',event=>{if(event.data&&event.data.size)chunks.push(event.data);});
      recorder.start(50);
      window.__fcAudioCapture={recorder,chunks,mime,startPerf:performance.now()};
      const a=window.__previewAudit;a.phase=phase;a.events.length=0;a.lifecycle.length=0;
    }""",phase)
    page.locator("#sfPause").click()
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime > 7.3",timeout=20000)
    page.locator("#sfPause").click()
    recorded=page.evaluate("""async()=>{
      const capture=window.__fcAudioCapture,a=window.__previewAudit;
      if(!capture)throw Error('audio recording session missing');
      if(capture.recorder.state!=='inactive'){
        await new Promise(resolve=>{
          capture.recorder.addEventListener('stop',resolve,{once:true});
          capture.recorder.stop();
        });
      }
      const blob=new Blob(capture.chunks,{type:capture.mime});
      const bytes=new Uint8Array(await blob.arrayBuffer());
      let binary='';
      for(let i=0;i<bytes.length;i+=0x8000)
        binary+=String.fromCharCode(...bytes.subarray(i,Math.min(bytes.length,i+0x8000)));
      return {base64:btoa(binary),offset:(a.playStartPerf-capture.startPerf)/1000,mime:capture.mime};
    }""")
    webm_path.write_bytes(base64.b64decode(recorded["base64"]))
    if not webm_path.exists() or webm_path.stat().st_size<2048:
        raise AssertionError("MediaRecorder audio output is missing or unexpectedly silent")
    subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(webm_path),
                    "-ac","1","-ar","48000","-c:a","pcm_s16le",str(wav_path)],check=True)
    if not wav_path.exists() or wav_path.stat().st_size<4096:
        raise AssertionError("decoded Web Audio recording is missing")
    return wav_path,recorded["offset"]

def audio_windows(path,expected,offset):
    with wave.open(str(path),"rb") as wf:
        rate=wf.getframerate()
        if wf.getsampwidth()!=2:raise AssertionError("loopback WAV must be signed 16-bit PCM")
        samples=array.array("h");samples.frombytes(wf.readframes(wf.getnframes()))
        if os.sys.byteorder=="big":samples.byteswap()
    block=max(1,int(rate*.025));duration=len(samples)/rate;rows=[]
    for cue,kind,label in expected:
        left=max(0,int((offset+cue-.08)*rate))
        right=min(len(samples),int((offset+cue+.48)*rate))
        peaks=[]
        for start in range(left,right,block):
            chunk=samples[start:min(right,start+block)]
            if chunk:
                rms=math.sqrt(sum(x*x for x in chunk)/len(chunk))/32768
                peaks.append((rms,start/rate))
        peak=max((x[0] for x in peaks),default=0)
        onset=next((t-offset for value,t in peaks if value>.0025),None)
        assert peak>.003,(path.name,label,"no audible waveform near cue",peak,duration)
        assert onset is not None and abs((onset-cue)*1000)<=380,(path.name,label,"waveform onset outside sync window",onset,cue)
        rows.append({"label":label,"kind":kind,"cue_seconds":cue,
                     "waveform_onset_video_seconds":round(onset,3),
                     "onset_delta_ms":round((onset-cue)*1000,1),
                     "peak_rms":round(peak,5),"recording":path.name})
    return rows

def capture_overlay_sheet(page,name,expected):
    samples=[]
    for cue,kind,label in expected:
        samples.extend([(max(0,cue-.25),kind,label+" before"),(cue,kind,label),
                        (min(8.9,cue+.25),kind,label+" after")])
    exact={"Cinematic":[.86,.89,1.14],"Classic":[.38,.63,.88,1.46,1.71,1.96]}
    samples.extend([(t,"NO NOSE","QA exact sample "+str(t)+"s") for t in exact[name]])
    data=page.evaluate("""async rows=>{
      const v=document.querySelector('.sf-video-wrap video');
      const overlay=document.querySelector('.sf-no-nose-overlay');
      if(!overlay)throw Error('NO NOSE overlay canvas missing');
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
    path=OUT/(name+".jpg");path.write_bytes(base64.b64decode(data));return path

def run(page,name,expected):
    gallery=page.locator(".sf-gallery")
    if not gallery.is_visible():page.locator(".sf-open").click()
    enable=page.locator("#sfEnable")
    if enable.is_visible():enable.click()
    card=page.locator("#sfCards button").filter(has_text="LivingToon "+name)
    assert card.count()==1,(name,card.count())
    card.click()
    v=page.locator(".sf-video-wrap video")
    v.wait_for(state="attached")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').readyState>=2")
    page.wait_for_function("document.getElementById('sfAudioStatus').textContent.includes('SYNCED')",timeout=15000)
    status=page.locator("#sfAudioStatus").text_content() or ""
    page.evaluate("""()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.events.length=0;a.lifecycle.length=0;a.presented=null;a.phase='voice+SFX';a.suppressSpeech=false;
      if(!v.requestVideoFrameCallback)throw Error('video frame callback unavailable');
      const frame=(_,m)=>{a.presented=m.mediaTime;v.requestVideoFrameCallback(frame);};
      v.requestVideoFrameCallback(frame);v.currentTime=0;
    }""")
    voice_path,voice_offset=capture_playback(page,name,"voice+SFX")
    rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='voice+SFX')")
    assert len(rows)==len(expected),(name,rows)
    for row,(cue,kind,label) in zip(rows,expected):
        assert (row["kind"],row["label"])==(kind,label),(name,row)
        assert row.get("frame") is not None,row
        row["cue"]=cue;row["delta_ms"]=round((row["time"]-cue)*1000,1)
        assert abs(row["delta_ms"])<=260,(name,row)
        if kind=="speech":assert row.get("acousticStart") is True,row
    voice_audio=audio_windows(voice_path,[x for x in expected if x[1]=="speech"],voice_offset)
    overlay=capture_overlay_sheet(page,name,expected)
    page.evaluate("""async()=>{
      window.__previewAudit.suppressSpeech=true;
      const v=document.querySelector('.sf-video-wrap video');
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=0;await done;
    }""")
    sfx_path,sfx_offset=capture_playback(page,name,"sfx-only")
    sfx_rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='sfx-only'&&x.kind==='sfx')")
    expected_sfx=[x for x in expected if x[1]=="sfx"]
    assert len(sfx_rows)==len(expected_sfx),(name,sfx_rows)
    for row,(cue,kind,label) in zip(sfx_rows,expected_sfx):
        assert row["label"]==label,(name,row)
        assert abs((row["time"]-cue)*1000)<=260,(name,row)
    sfx_audio=audio_windows(sfx_path,expected_sfx,sfx_offset)
    page.evaluate("window.__previewAudit.suppressSpeech=false")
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
      a.phase='resume';a.events.length=0;a.lifecycle.length=0;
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
    assert "speech-stop" in page.evaluate("window.__previewAudit.lifecycle")
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=10000)
    loop=page.evaluate("window.__previewAudit.events")
    assert loop[0]["label"]==expected[0][2],loop
    page.locator("#sfPause").click()
    return {"voice_pack":"embedded offline Indonesian eSpeak NG MP3, played through Web Audio",
            "status":status,"events":rows,"voice_waveform":voice_audio,
            "sfx_events":sfx_rows,"sfx_waveform":sfx_audio,"visual_overlay":overlay.name}

def main():
    sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    result={"tested_sha":sha,
            "speech":"embedded offline Indonesian voice pack recorded from actual browser audio output",
            "sfx":"real Web Audio output independently recorded through a MediaRecorder tap on the master output graph",
            "visual":"NO-NOSE canvas overlay captured at every cue before/at/after and exact QA timestamps",
            "no_nose":"HUMAN_REVIEW_REQUIRED","demos":{}}
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
            page=browser.new_page(viewport={"width":1360,"height":900})
            page.add_init_script(INIT)
            page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            failures=[]
            for name,expected in EXPECTED.items():
                try:
                    result["demos"][name]=run(page,name,expected)
                except Exception as exc:
                    failures.append({"demo":name,"error":repr(exc)})
                    print("PREVIEW_DEMO_FAILURE="+json.dumps(failures[-1],ensure_ascii=False),flush=True)
                    page.close()
                    page=browser.new_page(viewport={"width":1360,"height":900})
                    page.add_init_script(INIT)
                    page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            browser.close()
        result["failures"]=failures
        assert not failures,failures
        result["status"]="PASS_REAL_OFFLINE_DIALOGUE_AND_SFX_AUDIO_CAPTURE_NO_NOSE_REVIEW_REQUIRED"
    finally:
        server.shutdown()
        (OUT/"timing.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
        print("PREVIEW_RESULT="+json.dumps(result,ensure_ascii=False),flush=True)

if __name__=="__main__":
    main()
