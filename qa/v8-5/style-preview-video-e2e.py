#!/usr/bin/env python3
"""Real local Indonesian SpeechSynthesis + Web Audio loopback and NO-NOSE canvas frames."""
import array
import base64
import json
import math
import os
import re
import tempfile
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
  const audit={events:[],lifecycle:[],mouthFrames:[],presented:null,phase:'idle',suppressSpeech:false,suppressSfx:false,playEpochMs:null};
  const video=()=>document.querySelector('.sf-video-wrap video');
  const nativeEllipse=CanvasRenderingContext2D.prototype.ellipse;
  CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
    if(x===0&&y>-205&&y<-180&&rx>=8&&rx<=10&&ry>2&&ry<14){
      const v=video();if(v&&!v.paused)audit.mouthFrames.push({time:Number(v.currentTime.toFixed(3)),ry:Number(ry.toFixed(2)),phase:audit.phase});
    }
    return nativeEllipse.apply(this,[x,y,rx,ry,...args]);
  };
  const synth=window.speechSynthesis;
  if(synth){
    const speak=synth.speak.bind(synth),cancel=synth.cancel.bind(synth),pause=synth.pause.bind(synth),resume=synth.resume.bind(synth);
    synth.speak=function(u){
      audit.lifecycle.push('speak:'+u.text);
      if(audit.suppressSpeech){audit.lifecycle.push('speech-suppressed');queueMicrotask(()=>{if(typeof u.onend==='function')u.onend();});return;}
      const v=video(),row={kind:'speech',label:u.text,dispatchTime:v?v.currentTime:0,phase:audit.phase,frame:audit.presented};
      u.addEventListener('start',()=>{const current=video();row.time=current?current.currentTime:row.dispatchTime;row.frame=audit.presented===null?row.time:audit.presented;row.synthesisStart=true;audit.events.push(row);});
      u.addEventListener('end',()=>audit.lifecycle.push('speech-end:'+u.text));
      u.addEventListener('error',()=>audit.lifecycle.push('speech-error:'+u.text));
      return speak(u);
    };
    synth.cancel=function(){audit.lifecycle.push('cancel');return cancel();};
    synth.pause=function(){audit.lifecycle.push('pause');return pause();};
    synth.resume=function(){audit.lifecycle.push('resume');return resume();};
  }
  const scheduled=new WeakMap(),set=AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime=function(value,time){const result=set.call(this,value,time);scheduled.set(this,value);return result;};
  const gainConnect=GainNode.prototype.connect;
  GainNode.prototype.connect=function(destination,...args){
    if(this.context)window.__fcPreviewAudioContext=this.context;
    const result=gainConnect.apply(this,[destination,...args]);
    if(this.context&&destination===this.context.destination&&!window.__fcPreviewAudioTap){
      const tap=this.context.createMediaStreamDestination();gainConnect.call(this,tap);
      const silence=this.context.createOscillator(),zero=this.context.createGain();
      zero.gain.value=0;silence.connect(zero);zero.connect(tap);silence.start();
      window.__fcPreviewAudioTap=tap.stream;
    }
    return result;
  };
  const oscillatorConnect=OscillatorNode.prototype.connect;
  OscillatorNode.prototype.connect=function(destination,...args){
    if(audit.suppressSfx){const silent=this.context.createGain();silent.gain.value=0;return oscillatorConnect.call(this,silent);}
    return oscillatorConnect.apply(this,[destination,...args]);
  };
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(...args){
    const frequency=scheduled.get(this.frequency),name={220:'step',330:'turn',480:'whoosh',310:'box',980:'sparkle'}[frequency];
    const result=start.apply(this,args),v=video();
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
    "Cinematic": [(.58,"speech","Ada suara!"),(1.55,"sfx","turn"),
                  (3.25,"sfx","whoosh"),(5.35,"speech","Siapa di sana?"),(6.95,"sfx","sparkle")],
}

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def capture_playback(page,name,phase):
    pulse_path=OUT/(name+"_"+phase.replace("+","_")+"_loopback.wav")
    webm_path=OUT/(name+"_"+phase.replace("+","_")+"_sfx_web_audio.webm")
    web_wav_path=webm_path.with_suffix(".wav")
    command=["ffmpeg","-nostdin","-hide_banner","-loglevel","error","-y",
             "-f","pulse","-i",PULSE_SOURCE,"-t","9.4","-ac","1","-ar","48000",
             "-c:a","pcm_s16le",str(pulse_path)]
    process=subprocess.Popen(command,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
    capture_started=time.time()  # WAV t=0 is before the 300ms recorder warm-up.
    time.sleep(.30)
    page.evaluate("""async phase=>{
      const a=window.__previewAudit,v=document.querySelector('.sf-video-wrap video');
      if(!v)throw Error('preview video missing before audio capture');
      // Play once for one frame to create the real Style Studio AudioContext/master tap,
      // then pause and rewind before starting the measured recording.
      if(!window.__fcPreviewAudioTap){
        v.muted=false;v.volume=1;
        await v.play();
        await new Promise(resolve=>requestAnimationFrame(resolve));
        v.pause();
      }
      const stream=window.__fcPreviewAudioTap;
      if(!stream)throw Error('Web Audio master output tap missing after Play priming');
      const mime=MediaRecorder.isTypeSupported('audio/webm;codecs=opus')?'audio/webm;codecs=opus':'audio/webm';
      const recorder=new MediaRecorder(stream,{mimeType:mime}),chunks=[];
      recorder.addEventListener('dataavailable',event=>{if(event.data&&event.data.size)chunks.push(event.data);});
      const capture={recorder,chunks,mime,startEpochMs:null,playEpochMs:null};window.__fcAudioCapture=capture;
      v.pause();
      if(Math.abs(v.currentTime)>.0005){const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=0;await done;}
      v.muted=false;v.volume=1;
      a.phase=phase;a.events.length=0;a.lifecycle.length=0;a.mouthFrames.length=0;a.presented=null;a.playEpochMs=null;
      a.suppressSpeech=phase==='sfx-only';a.suppressSfx=phase==='speech-only';
      const frame=(_,m)=>{a.presented=m.mediaTime;if(!v.paused)v.requestVideoFrameCallback(frame);};
      v.addEventListener('play',()=>{
        const now=performance.timeOrigin+performance.now();
        capture.startEpochMs=now;capture.playEpochMs=now;a.playEpochMs=now;recorder.start(50);
        // Start frame tracking only after measured playback begins; a paused
        // priming frame must not consume the one-shot callback.
        if(v.requestVideoFrameCallback)v.requestVideoFrameCallback(frame);
      },{once:true});
    }""",phase)
    page.locator("#sfPause").click()
    page.wait_for_function("window.__previewAudit.playEpochMs!==null",timeout=5000)
    play_epoch=page.evaluate("window.__previewAudit.playEpochMs")
    pulse_offset=play_epoch/1000-capture_started
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime>7.3",timeout=20000)
    page.locator("#sfPause").click()
    recorded=page.evaluate("""async()=>{
      const capture=window.__fcAudioCapture;if(!capture)throw Error('Web Audio recorder missing');
      if(capture.recorder.state!=='inactive')await new Promise(resolve=>{capture.recorder.addEventListener('stop',resolve,{once:true});capture.recorder.stop();});
      if(capture.playEpochMs===null||capture.startEpochMs===null)throw Error('audio/video capture clock missing');
      const blob=new Blob(capture.chunks,{type:capture.mime}),bytes=new Uint8Array(await blob.arrayBuffer());let binary='';
      for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,Math.min(bytes.length,i+0x8000)));
      const ctx=window.__fcPreviewAudioContext;
      return {base64:btoa(binary),offset:(capture.playEpochMs-capture.startEpochMs)/1000,mime:capture.mime,mouthFrames:window.__previewAudit.mouthFrames.slice(),
        contextLatency:{baseLatency:ctx&&Number.isFinite(ctx.baseLatency)?ctx.baseLatency:null,outputLatency:ctx&&Number.isFinite(ctx.outputLatency)?ctx.outputLatency:null}};
    }""")
    try:process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        process.kill();raise RuntimeError("PulseAudio loopback recorder timed out")
    if process.returncode:raise RuntimeError("PulseAudio capture failed: "+process.stderr.read().decode("utf-8","replace")[-3000:])
    if not pulse_path.exists() or pulse_path.stat().st_size<4096:raise AssertionError("PulseAudio output missing/silent: "+phase)
    webm_path.write_bytes(base64.b64decode(recorded["base64"]))
    # The post-master Web Audio tap is intentionally silent in speech-only mode;
    # narration is verified from the independent PulseAudio system-loopback WAV.
    if phase!="speech-only":
        if not webm_path.exists() or webm_path.stat().st_size<2048:raise AssertionError("Web Audio tap recording missing/silent: "+phase)
        subprocess.run(["ffmpeg","-hide_banner","-loglevel","error","-y","-i",str(webm_path),"-ac","1","-ar","48000","-c:a","pcm_s16le",str(web_wav_path)],check=True)
        with wave.open(str(web_wav_path),"rb") as wf:web_duration=wf.getnframes()/wf.getframerate()
        if web_duration<7.0:raise AssertionError(("Web Audio tap did not preserve full preview duration",web_duration))
    else:
        web_wav_path=None
    page.evaluate("window.__previewAudit.suppressSpeech=false;window.__previewAudit.suppressSfx=false")
    return pulse_path,pulse_offset,web_wav_path,recorded["offset"],recorded["mouthFrames"],recorded["contextLatency"]

def audio_windows(path,expected,offset,only_sfx=False):
    with wave.open(str(path),"rb") as wf:
        rate=wf.getframerate()
        if wf.getsampwidth()!=2:raise AssertionError("loopback WAV must be signed 16-bit PCM")
        samples=array.array("h");samples.frombytes(wf.readframes(wf.getnframes()))
        if os.sys.byteorder=="big":samples.byteswap()
    block=max(1,int(rate*.01));rows=[]
    for cue_index,(cue,kind,label) in enumerate(expected):
        if only_sfx and kind!="sfx":continue
        max_span=.42 if kind=="sfx" else 1.20
        later=[x[0] for x in expected[cue_index+1:] if x[0]>cue]
        if later:max_span=min(max_span,max(.20,later[0]-cue-.12))
        left=max(0,int((offset+cue-.12)*rate));right=min(len(samples),int((offset+cue+max_span)*rate))
        peaks=[]
        for start in range(left,right,block):
            chunk=samples[start:min(right,start+block)]
            if chunk:
                rms=math.sqrt(sum(x*x for x in chunk)/len(chunk))/32768
                peaks.append((rms,start/rate))
        active=[i for i,(value,_) in enumerate(peaks) if value>.0025]
        groups=[];merge_gap=20 if kind=="speech" else 8
        for i in active:
            if not groups or i-groups[-1][-1]>merge_gap:groups.append([i])
            else:groups[-1].append(i)
        assert groups,(path.name,label,"no waveform near cue")
        group=groups[0]
        group_peak=max(peaks[i][0] for i in group)
        assert group_peak>.003,(path.name,label,"earliest waveform group too quiet",group_peak)
        onset=peaks[group[0]][1]-offset
        acoustic_end=peaks[group[-1]][1]+block/rate-offset
        onset_delta=(onset-cue)*1000;acoustic_duration=acoustic_end-onset
        assert abs(onset_delta)<=100,(path.name,label,"waveform onset outside +/-100ms",onset,cue,onset_delta)
        if kind=="sfx":assert .06-1e-9<=acoustic_duration<=.40+1e-9,(path.name,label,"SFX duration outside envelope",acoustic_duration)
        else:assert .15<=acoustic_duration<=1.45,(path.name,label,"speech duration outside envelope",acoustic_duration)
        rows.append({"label":label,"kind":kind,"cue_seconds":cue,"waveform_onset_video_seconds":round(onset,3),
                     "waveform_offset_video_seconds":round(acoustic_end,3),"onset_delta_ms":round(onset_delta,1),
                     "acoustic_duration_ms":round(acoustic_duration*1000,1),"peak_rms":round(group_peak,5),"recording":path.name})
    return rows

def preview_clock_frames(name):
    media=(ROOT/"js/style-media.js").read_text()
    variable=name.lower()+"PreviewVideo"
    match=re.search(rf"{variable}\s*=\s*[\"']data:video/webm;base64,([^\"']+)[\"']",media)
    if not match:raise AssertionError("embedded preview video clock missing: "+variable)
    with tempfile.TemporaryDirectory() as temp:
        video=Path(temp)/(name.lower()+".webm");video.write_bytes(base64.b64decode(match.group(1)))
        probe=subprocess.run(["ffprobe","-v","error","-select_streams","v:0","-show_entries","frame=best_effort_timestamp_time","-of","csv=p=0",str(video)],capture_output=True,text=True,check=True)
        pts=[]
        for line in probe.stdout.splitlines():
            try:pts.append(float(line.strip()))
            except ValueError:pass
    if not pts:raise AssertionError("ffprobe returned no decoded frame PTS for "+name)
    return pts

def capture_overlay_sheet(page,name,expected,frame_pts):
    samples=[(t,"FRAME","decoded frame "+str(i)) for i,t in enumerate(frame_pts)]
    for cue,kind,label in expected:samples.extend([(max(0,cue-.25),kind,label+" before"),(cue,kind,label),(min(8.9,cue+.25),kind,label+" after")])
    exact={"Cinematic":[.86,.89,1.14,1.55,1.60,1.65],"Classic":[.38,.63,.88,1.46,1.71,1.96]}
    samples.extend([(t,"NO NOSE","QA sample "+str(t)+"s") for t in exact[name]])
    unique={}
    for t,kind,label in samples:unique.setdefault(round(t,4),(t,kind,label))
    samples=sorted(unique.values(),key=lambda row:row[0])
    data=page.evaluate("""async rows=>{
      const v=document.querySelector('.sf-video-wrap video'),overlay=document.querySelector('.sf-no-nose-overlay');
      if(!overlay)throw Error('NO NOSE overlay canvas missing');
      const os=getComputedStyle(overlay),vs=getComputedStyle(v);
      if(os.display==='none'||os.visibility==='hidden'||Number(os.opacity)<=0||vs.opacity!=='0')throw Error('NO-NOSE overlay / hidden video contract failed');
      const w=150,h=267,caption=24,cols=3,chunkSize=36,sheets=[];
      for(let base=0;base<rows.length;base+=chunkSize){
        const chunk=rows.slice(base,base+chunkSize),c=document.createElement('canvas');
        c.width=cols*w;c.height=Math.ceil(chunk.length/cols)*(h+caption);
        const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
        for(let i=0;i<chunk.length;i++){
          const t=chunk[i][0];
          if(Math.abs(v.currentTime-t)>.0005){const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=t;await done;}
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
          const x=(i%cols)*w,y=Math.floor(i/cols)*(h+caption);
          g.drawImage(overlay,x,y,w,h);g.fillStyle='#111';g.font='12px sans-serif';g.fillText(t.toFixed(3)+'s · '+chunk[i][1],x+3,y+h+16);
        }
        sheets.push(c.toDataURL('image/jpeg',.88).split(',')[1]);
      }
      return sheets;
    }""",samples)
    paths=[]
    for index,data_url in enumerate(data):
        path=OUT/(name+"-frames-"+str(index+1).zfill(2)+".jpg");path.write_bytes(base64.b64decode(data_url));paths.append(path)
    return {"sheets":[p.name for p in paths],"decoded_clock_frames":len(frame_pts),"samples":len(samples)}
def run(page,name,expected):
    gallery=page.locator(".sf-gallery")
    if not gallery.is_visible():page.locator(".sf-open").click()
    enable=page.locator("#sfEnable")
    if enable.is_visible():enable.click()
    card=page.locator("#sfCards button").filter(has_text="LivingToon "+name)
    assert card.count()==1,(name,card.count())
    card.click()
    v=page.locator(".sf-video-wrap video")
    v.wait_for(state="attached");page.wait_for_function("document.querySelector('.sf-video-wrap video').readyState>=2")
    page.evaluate("()=>{const v=document.querySelector('.sf-video-wrap video');if(!v)throw Error('preview video missing before capture');v.pause();v.muted=true;v.volume=0;}")
    frame_pts=preview_clock_frames(name);overlay=capture_overlay_sheet(page,name,expected,frame_pts)
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video');v.muted=false;v.volume=1;
      if(Math.abs(v.currentTime)>.0005){const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=0;await done;}
    }""")
    page.evaluate("speechSynthesis.getVoices()")
    page.wait_for_function("speechSynthesis.getVoices().some(v=>v&&v.localService===true&&/^id(?:-|$)/i.test(v.lang||''))",timeout=15000)
    voices=page.evaluate("speechSynthesis.getVoices().filter(v=>v&&v.localService===true&&/^id(?:-|$)/i.test(v.lang||'')).map(v=>({name:v.name,lang:v.lang,localService:v.localService}))")
    assert voices,"real local Indonesian voice required; no mock, embedded or remote TTS"
    page.wait_for_function("document.getElementById('sfAudioStatus').textContent.includes('SYNCED')",timeout=15000)
    status=page.locator("#sfAudioStatus").text_content() or "";assert "SYNCED" in status,status

    combined_path,combined_offset,combined_web,combined_web_offset,combined_mouth,context_latency=capture_playback(page,name,"voice+SFX")
    rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='voice+SFX')");rows.sort(key=lambda x:x.get("time",0))
    if len(rows)!=len(expected):
        diagnostics=page.evaluate("""()=>{const v=document.querySelector('.sf-video-wrap video'),s=speechSynthesis,a=window.__previewAudit;return {
          lifecycle:a.lifecycle.slice(),speaking:s.speaking,pending:s.pending,paused:s.paused,
          localVoices:s.getVoices().filter(x=>x&&x.localService===true&&/^id(?:-|$)/i.test(x.lang||'')).length,
          documentHidden:document.hidden,
          video:{currentTime:v&&v.currentTime,paused:v&&v.paused,muted:v&&v.muted,volume:v&&v.volume},
          phase:a.phase,suppressSpeech:a.suppressSpeech,events:a.events.slice(),mouthFrames:a.mouthFrames.length
        }}""")
        raise AssertionError((name,rows,diagnostics))
    speech_index=0
    for row,(cue,kind,label) in zip(rows,expected):
        assert (row["kind"],row["label"])==(kind,label),(name,row)
        assert row.get("frame") is not None,row
        dispatch_at=cue
        if kind=="speech":
            dispatch_at=cue-.04
            speech_index+=1
        row["cue"]=cue;row["expected_dispatch_at"]=round(dispatch_at,3)
        if kind=="speech":
            row["dispatch_delta_ms"]=round((row["dispatchTime"]-dispatch_at)*1000,1)
            assert abs(row["dispatch_delta_ms"])<=100,(name,row)
        # Speech start/frame events are measured against the lead-in; actual acoustic onset is checked separately against the visible cue in WAV loopback.
        event_at=dispatch_at if kind=="speech" else cue
        row["expected_event_at"]=round(event_at,3)
        row["frame_event_delta_ms"]=round((row["frame"]-event_at)*1000,1)
        row["synthesis_event_delta_ms"]=round((row["time"]-event_at)*1000,1)
        assert abs(row["frame_event_delta_ms"])<=100,(name,row)
        assert abs(row["synthesis_event_delta_ms"])<=100,(name,row)
        if kind=="speech":assert row.get("synthesisStart") is True,row

    expected_speech=[x for x in expected if x[1]=="speech"]
    speech_path,speech_offset,speech_web,speech_web_offset,speech_mouth,_=capture_playback(page,name,"speech-only")
    speech_rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='speech-only'&&x.kind==='speech')")
    assert len(speech_rows)==len(expected_speech),(name,speech_rows)
    speech_audio=audio_windows(speech_path,expected_speech,speech_offset)
    combined_speech_audio=audio_windows(combined_path,expected_speech,combined_offset)
    mouth_sync=[]
    for (cue,kind,label),acoustic in zip(expected_speech,speech_audio):
        samples=[x for x in speech_mouth if x["phase"]=="speech-only" and cue-.15<=x["time"]<=cue+1.5]
        assert len(samples)>=3,(name,label,"rendered mouth samples missing",samples[:5])
        mouth_onset=min(x["time"] for x in samples)
        mouth_delta=(mouth_onset-acoustic["waveform_onset_video_seconds"])*1000
        pulse_range=max(x["ry"] for x in samples)-min(x["ry"] for x in samples)
        assert abs(mouth_delta)<=100,(name,label,"rendered mouth/audio onset outside +/-100ms",mouth_onset,acoustic,mouth_delta)
        assert pulse_range>=1.0,(name,label,"mouth aperture did not animate",pulse_range)
        mouth_sync.append({"label":label,"mouth_onset_video_seconds":round(mouth_onset,3),
                           "audio_onset_video_seconds":acoustic["waveform_onset_video_seconds"],
                           "mouth_audio_delta_ms":round(mouth_delta,1),"mouth_aperture_range_px":round(pulse_range,2),
                           "rendered_mouth_frames":len(samples)})

    expected_sfx=[x for x in expected if x[1]=="sfx"]
    sfx_path,sfx_offset,sfx_web,sfx_web_offset,sfx_mouth,_=capture_playback(page,name,"sfx-only")
    sfx_rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='sfx-only'&&x.kind==='sfx')")
    assert len(sfx_rows)==len(expected_sfx),(name,sfx_rows)
    sfx_audio=audio_windows(sfx_path,expected_sfx,sfx_offset,only_sfx=True)
    sfx_graph_audio=audio_windows(sfx_web,expected_sfx,sfx_web_offset,only_sfx=True)

    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;a.phase='muted';a.events.length=0;v.muted=true;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click();page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime>1.0")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.evaluate("document.querySelector('.sf-video-wrap video').muted=false")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime>1.3")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.locator("#sfPause").click()
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;a.phase='seek';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click();page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=8000)
    page.locator("#sfPause").click();assert "cancel" in page.evaluate("window.__previewAudit.lifecycle"),"pause must cancel speech, never synth.pause (wedges the local engine)"
    page.locator("#sfPause").click();assert any(x.startswith("speak:") for x in page.evaluate("window.__previewAudit.lifecycle")),"resume must replay the interrupted line"
    page.evaluate("""async()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;a.phase='loop';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=v.duration-.45;await done;
    }""")
    assert "cancel" in page.evaluate("window.__previewAudit.lifecycle")
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=10000)
    loop=page.evaluate("window.__previewAudit.events");assert loop[0]["label"]==expected[0][2],loop
    page.locator("#sfPause").click()
    return {"voice":voices,"status":status,"events":rows,"combined_recording":combined_path.name,
            "speech_only_recording":speech_path.name,"speech_waveform":speech_audio,
            "combined_speech_waveform":combined_speech_audio,"mouth_sync":mouth_sync,
            "mouth_frames_combined":len(combined_mouth),"mouth_frames_speech_only":len(speech_mouth),
            "sfx_only_recording":sfx_path.name,"sfx_waveform":sfx_audio,
            "pulse_capture_offsets_seconds":{"combined":round(combined_offset,4),"speech_only":round(speech_offset,4),"sfx_only":round(sfx_offset,4)},
            "sfx_graph_waveform_secondary":sfx_graph_audio,"visual_overlay":overlay,"audio_context_latency":context_latency,
            "decoded_clock_frames":len(frame_pts)}

def main():
    sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    result={"tested_sha":sha,"speech":"local Indonesian SpeechSynthesis output recorded from PulseAudio system loopback",
            "sfx":"Web Audio SFX separately recorded from PulseAudio system loopback; MediaRecorder graph capture is secondary",
            "visual":"NO-NOSE canvas captured at every decoded embedded preview frame PTS",
            "no_nose":"FULL_FRAME_INVENTORY_REQUIRES_HUMAN_REVIEW","demos":{}}
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=False,args=["--autoplay-policy=no-user-gesture-required","--enable-speech-dispatcher"],env={**os.environ,"PULSE_LATENCY_MSEC":"20"})
            page=browser.new_page(viewport={"width":1360,"height":900});page.add_init_script(INIT)
            page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            failures=[]
            for index,(name,expected) in enumerate(EXPECTED.items()):
                try:result["demos"][name]=run(page,name,expected)
                except Exception as exc:
                    failures.append({"demo":name,"error":repr(exc),"traceback":traceback.format_exc()})
                    sheets=[p.name for p in OUT.glob(name+"-frames-*.jpg")]
                    if sheets:result["demos"][name]={"visual_overlay":{"sheets":sheets},"status":"VISUAL_CAPTURED_AUDIO_FAILED"}
                    print("PREVIEW_DEMO_FAILURE="+json.dumps(failures[-1],ensure_ascii=False),flush=True)
                    if index<len(EXPECTED)-1:
                        page.close();page=browser.new_page(viewport={"width":1360,"height":900});page.add_init_script(INIT)
                        page.goto("http://127.0.0.1:"+str(server.server_port)+"/index.html")
            browser.close()
        result["failures"]=failures
        assert not failures,failures
        result["status"]="PASS_REAL_LOCAL_SPEECH_AND_SFX_LOOPBACK; FULL_FRAME_NO_NOSE_REVIEW_REQUIRED"
    finally:
        server.shutdown();(OUT/"timing.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
        print("PREVIEW_RESULT="+json.dumps(result,ensure_ascii=False),flush=True)

if __name__=="__main__":
    main()
