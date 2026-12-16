#!/usr/bin/env python3
"""Real Chromium video-clock and Web Audio evidence for Style Studio only.

Speech is a local test double: dispatch timing, NOT acoustic speech onset.
Frames are decoded from the shipped video; semantic/NO NOSE review remains human.
"""
import base64
import json
import subprocess
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "style-preview-evidence"
OUT.mkdir(exist_ok=True)
INIT = r"""
(() => {
  const audit = {events: [], lifecycle: [], presented: null, phase: 'idle'};
  const video = () => document.querySelector('.sf-video-wrap video');
  const add = (kind, label) => {
    const v = video();
    if (!v || v.paused || !v.getAttribute('src')) return;
    audit.events.push({kind, label, time: v.currentTime, frame: audit.presented,
      muted: v.muted, phase: audit.phase});
  };
  const voice = {name:'QA local Indonesian (mock)',lang:'id-ID',localService:true};
  class Utterance {constructor(text){this.text=text;}}
  Object.defineProperty(window,'SpeechSynthesisUtterance',{configurable:true,value:Utterance});
  Object.defineProperty(window,'speechSynthesis',{configurable:true,value:{
    getVoices:()=>[voice], addEventListener(){}, removeEventListener(){},
    speak(u){add('speech',u.text);audit.lifecycle.push('speak');},
    cancel(){audit.lifecycle.push('cancel');},
    pause(){audit.lifecycle.push('pause');},
    resume(){audit.lifecycle.push('resume');}
  }});
  const scheduled = new WeakMap();
  const set = AudioParam.prototype.setValueAtTime;
  AudioParam.prototype.setValueAtTime = function(value,time) {
    const result = set.call(this,value,time);
    scheduled.set(this,value);
    return result;
  };
  const start = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function(...args) {
    const result = start.apply(this,args);
    const frequency = scheduled.get(this.frequency);
    const name = {125:'step',480:'whoosh',310:'box',980:'sparkle'}[frequency];
    audit.lifecycle.push({oscillatorStart:true,frequency,observed:this.frequency.value,state:this.context.state});
    if(name) add('sfx',name);
    else if(video() && !video().paused) add('sfx','unidentified');
    return result;
  };
  Object.defineProperty(window,'__previewAudit',{value:audit});
})();
"""
EXPECTED = {
    "Classic": [(.62,"speech","Paketnya sudah siap!"),(1.72,"sfx","whoosh"),
                (3.05,"sfx","box"),(4.22,"speech","Terima kasih!"),(6.35,"sfx","sparkle")],
    "Cinematic": [(.58,"speech","Siap, berangkat!"),(1.70,"sfx","step"),
                  (3.25,"sfx","whoosh"),(5.35,"speech","Paket sampai!"),(6.95,"sfx","sparkle")],
}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def run(page, name, expected):
    gallery = page.locator(".sf-gallery")
    if not gallery.is_visible():
        page.locator(".sf-open").click()
    enable = page.locator("#sfEnable")
    if enable.is_visible():
        enable.click()
    card = page.locator("#sfCards button").filter(has_text="LivingToon "+name)
    assert card.count() == 1, (name, card.count())
    card.click()
    v = page.locator(".sf-video-wrap video")
    v.wait_for(state="visible")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').readyState >= 2")
    # Real decoded frames and presentation timestamps, no synthetic media clock.
    page.evaluate("""() => {
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.events.length=0;a.lifecycle.length=0;a.presented=null;a.phase='linear';
      if(!v.requestVideoFrameCallback)throw Error('video frame callback unavailable');
      const frame=(_,m)=>{a.presented=m.mediaTime;v.requestVideoFrameCallback(frame);};
      v.requestVideoFrameCallback(frame);
    }""")
    page.locator("#sfPause").click()
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime > 7.3",timeout=20000)
    page.locator("#sfPause").click()
    rows=page.evaluate("window.__previewAudit.events.filter(x=>x.phase==='linear')")
    print("PREVIEW_RAW_"+name+"="+json.dumps({"events":rows,"lifecycle":page.evaluate("window.__previewAudit.lifecycle")},ensure_ascii=False),flush=True)
    # Always capture expected cue frames, even if a dispatch is missing.
    samples=[]
    for cue,kind,label in expected:
        row=next((r for r in rows if (r["kind"],r["label"])==(kind,label)),None)
        samples.append({"kind":kind,"frame":row["frame"] if row and row["frame"] is not None else cue})
    # Sample actual decoded images immediately before/at/after cue. No visual
    # semantic assertion is inferred from clock agreement alone.
    sheet=page.evaluate("""async (rows)=>{
      const v=document.querySelector('.sf-video-wrap video');
      const c=document.createElement('canvas'),w=112,h=200;
      c.width=3*w;c.height=rows.length*(h+24);
      const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
      for(let i=0;i<rows.length;i++){
        for(let j=0;j<3;j++){
          const t=Math.max(0,Math.min(v.duration-.04,rows[i].frame+(j-1)*.25));
          const done=new Promise(resolve=>v.addEventListener('seeked',resolve,{once:true}));
          v.currentTime=t;await done;
          await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
          const x=j*w,y=i*(h+24);g.drawImage(v,x,y,w,h);
          g.fillStyle='#111';g.font='12px sans-serif';
          g.fillText(v.currentTime.toFixed(2)+'s '+(j===1?rows[i].kind:''),x+2,y+h+15);
        }
      }
      return c.toDataURL('image/jpeg',.72).split(',')[1];
    }""",samples)
    (OUT/(name+".jpg")).write_bytes(base64.b64decode(sheet))
    print("FRAME_SHEET_"+name+"="+str(OUT/(name+".jpg")),flush=True)
    assert len(rows)==len(expected), (name,rows)
    for row,(cue,kind,label) in zip(rows,expected):
        assert (row["kind"],row["label"])==(kind,label), (name,row)
        assert row["frame"] is not None, row
        assert not row["muted"], row
        row.update(cue=cue,dispatch_delta_ms=round((row["time"]-cue)*1000,1),
                   frame_delta_ms=round((row["frame"]-cue)*1000,1))
        assert 0 <= row["dispatch_delta_ms"] <= 180, row
        assert abs(row["frame_delta_ms"]) <= 220, row
    print("PREVIEW_TIMING_"+name+"="+json.dumps(rows,ensure_ascii=False),flush=True)
    # Real browser control behavior: seek before first cue, mute across first
    # cue, unmute without replay, pause mid-line and resume, then loop.
    page.evaluate("""async ()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='muted';a.events.length=0;v.muted=true;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));
      v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click()
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime > 1.0")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.evaluate("""()=>{const v=document.querySelector('.sf-video-wrap video');
      window.__previewAudit.phase='unmuted';v.muted=false;}""")
    page.wait_for_function("document.querySelector('.sf-video-wrap video').currentTime > 1.3")
    assert page.evaluate("window.__previewAudit.events.length")==0
    page.locator("#sfPause").click()
    page.evaluate("""async ()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='resume';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=.1;await done;
    }""")
    page.locator("#sfPause").click()
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')")
    page.locator("#sfPause").click()
    assert "pause" in page.evaluate("window.__previewAudit.lifecycle")
    page.locator("#sfPause").click()
    assert "resume" in page.evaluate("window.__previewAudit.lifecycle")
    # Seek while running; ensure current utterance is cancelled and next loop
    # can start the first line again. No late cue replay on the jump.
    page.evaluate("""async ()=>{
      const v=document.querySelector('.sf-video-wrap video'),a=window.__previewAudit;
      a.phase='loop';a.events.length=0;a.lifecycle.length=0;
      const done=new Promise(r=>v.addEventListener('seeked',r,{once:true}));v.currentTime=v.duration-.45;await done;
    }""")
    assert "cancel" in page.evaluate("window.__previewAudit.lifecycle")
    page.wait_for_function("window.__previewAudit.events.some(x=>x.kind==='speech')",timeout=10000)
    loop=page.evaluate("window.__previewAudit.events")
    assert loop[0]["label"]==expected[0][2], loop
    page.locator("#sfPause").click()
    return rows

def main():
    sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    result={"tested_sha":sha,"speech":"mock dispatch only; no acoustic onset proof",
            "sfx":"native Web Audio oscillator start","visual_semantics":"REVIEW_REQUIRED",
            "no_nose":"REVIEW_REQUIRED","demos":{}}
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(ROOT)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
            page=browser.new_page(viewport={"width":1360,"height":900})
            page.add_init_script(INIT)
            page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
            failures=[]
            for name,expected in EXPECTED.items():
                try:
                    result["demos"][name]=run(page,name,expected)
                except Exception as exc:
                    failures.append({"demo":name,"error":repr(exc)})
                    print("PREVIEW_DEMO_FAILURE="+json.dumps(failures[-1],ensure_ascii=False),flush=True)
                    # Reset the entire app so one failed clip cannot suppress evidence from the other.
                    page.close()
                    page=browser.new_page(viewport={"width":1360,"height":900})
                    page.add_init_script(INIT)
                    page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
            browser.close()
        result["failures"]=failures
        assert not failures, failures
        result["status"]="PASS_BROWSER_CLOCK_AND_LIFECYCLE"
    finally:
        server.shutdown()
        (OUT/"timing.json").write_text(json.dumps(result,indent=2,ensure_ascii=False))
        print("PREVIEW_RESULT="+json.dumps(result,ensure_ascii=False),flush=True)

if __name__=="__main__":
    main()
