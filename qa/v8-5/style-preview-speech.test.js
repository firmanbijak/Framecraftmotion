'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/style-gallery.js','utf8');
const start = source.indexOf("const stylePreviewWrap=document.createElement('div');");
const end = source.indexOf('function renderStylePreview(id,autoplay=true){', start);
const lifecycleStart = source.indexOf("document.addEventListener('visibilitychange',", end);
const lifecycleEnd = source.indexOf('\nconst stylePreviewStep=goStep;', lifecycleStart);
const lifecycleSection = lifecycleStart < 0 || lifecycleEnd < 0 ? '' : source.slice(lifecycleStart, lifecycleEnd);
const section = source.slice(start,end);
assert.ok(section.length > 0);
assert.ok(section.includes('sf-no-nose-overlay'),'visible preview must use the NO-NOSE canvas');
assert.ok(section.includes('drawNoNoseCharacter'),'all visible characters must use the no-nose renderer');
assert.ok(source.includes('id=\\\"sfSeek\\\"'),'preview must retain the accessible seek control');
assert.ok(lifecycleSection.includes("window.addEventListener('pagehide'"),'preview lifecycle listeners must be available to the test harness');
for (const path of ['index.html','dist/index.html']) {
 const html = fs.readFileSync(path,'utf8');
 assert.ok(html.includes(section), path+' must contain the exact synchronized preview source');
 assert.ok(html.includes("syncStylePreviewAudioStatus();"), path+' must invoke the dynamic local-audio status');
}
assert.ok(source.includes("SYNCED — narasi Indonesia lokal + SFX mengikuti gerakan demo."),"source must expose the truthful full-sync state");
assert.ok(source.includes("PARTIAL — SFX tersinkron; narasi menunggu suara Indonesia lokal di perangkat (tanpa TTS online)."),"source must expose the fail-closed no-local-voice state");
assert.ok(source.includes("PARTIAL — narasi Indonesia lokal tersedia; SFX Web Audio tidak tersedia di perangkat."),"source must report missing Web Audio honestly");
assert.ok(source.includes("INCOMPLETE / WARNING — narasi lokal dan SFX Web Audio tidak tersedia di perangkat."),"source must report when both local audio paths are unavailable");
function setup(voices=[],audioContext=true) {
 const nodes = new Map(), utterances = [], warmups = [], audioEvents = [], rafs = new Map();
 let rafId = 0;
 const speech = {active:null,cancels:0,pauses:0,resumes:0,paused:false,get speaking(){return !!this.active&&!this.paused;},get pending(){return false;},getVoices:()=>voices,speak(u){
  if(u.volume===0){warmups.push(u);this.active=u;this.paused=false;queueMicrotask(()=>{if(this.active===u)this.active=null;if(typeof u.onend==='function')u.onend();});return;}
  utterances.push(u);this.active=u;this.paused=false;if(typeof u.onstart==='function')u.onstart();
 },pause(){this.pauses++;this.paused=true;if(this.active&&typeof this.active.onpause==='function')this.active.onpause();},resume(){this.resumes++;this.paused=false;if(this.active&&typeof this.active.onresume==='function')this.active.onresume();},cancel(){this.cancels++;this.active=null;}};
 const param = () => ({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}});
 class FakeAudioContext {
  constructor(){this.state='suspended';this.currentTime=0;this.destination={};}
  createGain(){return {gain:param(),connect(){},disconnect(){}};}
  createOscillator(){return {frequency:param(),type:'sine',connect(){},disconnect(){},start(){audioEvents.push('sfx-start');},stop(){audioEvents.push('sfx-stop');if(this.onended)this.onended();}};}
  resume(){this.state='running';return Promise.resolve();}
  suspend(){this.state='suspended';return Promise.resolve();}
 }
 function element(){
  const attrs = new Map(), listeners = new Map();
  return {hidden:false,paused:true,readyState:4,muted:false,volume:1,currentTime:0,textContent:'',disabled:false,
   append(){},setAttribute(k,v){attrs.set(k,v);},getAttribute(k){return attrs.get(k)||null;},hasAttribute(k){return attrs.has(k);},removeAttribute(k){attrs.delete(k);},
   set src(v){attrs.set('src',v);},get src(){return attrs.get('src');},
   addEventListener(k,fn){if(!listeners.has(k))listeners.set(k,[]);listeners.get(k).push(fn);},
   emit(k){for(const fn of listeners.get(k)||[])fn();},
   play(){this.paused=false;this.emit('play');return Promise.resolve();},
   pause(){this.paused=true;this.emit('pause');},load(){this.currentTime=0;this.paused=true;this.emit('emptied');}
  };
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const windowListeners=new Map(),documentListeners=new Map();
 const listen=(store,name,fn)=>{if(!store.has(name))store.set(name,[]);store.get(name).push(fn);};
 const emit=(store,name)=>{for(const fn of store.get(name)||[])fn();};
 let timerNow=0,timerId=0;const timers=new Map();
 const windowObject={speechSynthesis:speech,SpeechSynthesisUtterance:function(text){this.text=text;},
  setTimeout(fn,delay){const id=++timerId;timers.set(id,{at:timerNow+delay,fn});return id;},
  clearTimeout(id){timers.delete(id);},
  addEventListener(name,fn){listen(windowListeners,name,fn);}};
 function advanceTimersTo(ms){timerNow=ms;let due=true;while(due){due=false;for(const [id,timer] of [...timers].sort((a,b)=>a[1].at-b[1].at)){if(timer.at<=timerNow){timers.delete(id);timer.fn();due=true;break;}}}}
 if(audioContext)windowObject.AudioContext=FakeAudioContext;
 const documentObject={createElement:element,hidden:false,addEventListener(name,fn){listen(documentListeners,name,fn);}};
 const context={
  document:documentObject,
  window:windowObject,
  $,matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:fn=>{const id=++rafId;rafs.set(id,fn);return id;},
  cancelAnimationFrame:id=>rafs.delete(id),styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',uxStep:0,
  styleActive:()=>true,gallery:{hidden:false},stylePreviewMotion:{addEventListener(){}},exportController:null,classicPreviewVideo:'classic',cinematicPreviewVideo:'cinematic',
  styleHasVideo:id=>id==='livingtoon-classic@2'||id==='livingtoon-cinematic@2',
  styleInfo:id=>({name:id,tag:'description '+id})
 };
 vm.createContext(context);
 vm.runInContext(section+'\n'+lifecycleSection+'\nthis.api={showStylePreview,releaseStylePreview,stylePreviewVideo,tickStylePreviewAudio,stylePreviewAudioCues,warmStylePreviewSpeech,drawNoNoseCharacter,isSpeaking:()=>stylePreviewSpeechActive};',context);
 return {api:context.api,$,speech,utterances,warmups,audioEvents,rafs,document:documentObject,advanceTimersTo,advanceTimersBy:ms=>advanceTimersTo(timerNow+ms),emitWindow:name=>emit(windowListeners,name),emitDocument:name=>emit(documentListeners,name)};
}
function advance(h, to, step=.1) {
 const video=h.api.stylePreviewVideo;
 while(video.currentTime+step<to){video.currentTime+=step;h.advanceTimersTo(video.currentTime*1000);h.api.tickStylePreviewAudio();}
 video.currentTime=to;h.advanceTimersTo(video.currentTime*1000);h.api.tickStylePreviewAudio();
}
async function showPreview(h,id,autoplay=false){
 h.api.showStylePreview(id,autoplay);
 h.advanceTimersBy(600);
 await h.api.warmStylePreviewSpeech();
}
const localId={lang:'id-ID',localService:true};
test('local Indonesian voice readiness is detected without hidden speech before Play',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 assert.equal(h.api.stylePreviewVideo.paused,true,'selection must not autoplay');
 assert.equal(h.utterances.length,0,'selection must not speak before explicit Play');
 assert.equal(h.warmups.length,0,'readiness check must not synthesize hidden warm-up audio');
 assert.match(h.$('sfAudioStatus').textContent,/SYNCED — narasi Indonesia lokal/);
 assert.equal(h.$('sfPause').disabled,false,'Play enables when a local Indonesian voice and Web Audio are available');
});

test('explicit Play starts character dialogue and SFX at visual event timecodes, not style metadata',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2',true);
 assert.equal(h.api.stylePreviewVideo.paused,true,'selection must not autoplay');
 assert.equal(h.utterances.length,0,'selection must not speak');
 h.$('sfPause').onclick();
 assert.equal(h.api.stylePreviewVideo.paused,false);
 advance(h,.7);
 assert.equal(h.utterances[0].text,'Eh, ada paket!');
 assert.match(h.$('sfAudioStatus').textContent,/SYNCED — narasi Indonesia lokal/);
 assert.notEqual(h.utterances[0].text,'LivingToon Classic');
 advance(h,1.8);
 assert.ok(h.audioEvents.includes('sfx-start'),'character approach cue must generate a local sound effect');
 advance(h,4.3);
 assert.equal(h.utterances[1].text,'Sudah kuambil!');
});
test('explicit per-dialogue dispatchAt compensates local speech startup latency',async()=>{
 const classic=setup([localId]);
 await showPreview(classic,'livingtoon-classic@2');
 classic.$('sfPause').onclick();
 advance(classic,4.25);
 assert.equal(classic.utterances[1].text,'Sudah kuambil!','Classic second line must dispatch before its visible 4.22s cue');
 assert.equal(classic.api.stylePreviewAudioCues('livingtoon-classic@2')[3].dispatchAt,4.18);

 const cinematic=setup([localId]);
 await showPreview(cinematic,'livingtoon-cinematic@2');
 cinematic.$('sfPause').onclick();
 advance(cinematic,5.4);
 assert.equal(cinematic.utterances[1].text,'Siapa di sana?','Cinematic second line must dispatch before its visible 5.35s cue');
 assert.equal(cinematic.api.stylePreviewAudioCues('livingtoon-cinematic@2')[3].dispatchAt,5.31);
});

test('local voice readiness waits for the native speech queue to drain after a style switch',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.advanceTimersTo(500);
 h.speech.active={orphaned:true};
 const ready=await h.api.warmStylePreviewSpeech();
 assert.equal(ready,false,'an orphan native utterance must keep preview readiness fail-closed');
 assert.match(h.$('sfAudioStatus').textContent,/LOADING/,'Play remains unavailable while the native queue is busy');
 h.speech.active=null;
 h.advanceTimersTo(750);
 assert.match(h.$('sfAudioStatus').textContent,/SYNCED/,'readiness returns only after the native queue is idle');
});

test('first dialogue dispatchAt matches measured local voice onset for both styles',async()=>{
 const classic=setup([localId]);await showPreview(classic,'livingtoon-classic@2');
 assert.equal(classic.api.stylePreviewAudioCues('livingtoon-classic@2')[0].dispatchAt,.58);
 const cinematic=setup([localId]);await showPreview(cinematic,'livingtoon-cinematic@2');
 assert.equal(cinematic.api.stylePreviewAudioCues('livingtoon-cinematic@2')[0].dispatchAt,.54);
});

test('Play resumes native local synthesis when no utterance is tracked',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-cinematic@2');
 h.advanceTimersTo(500);
 h.speech.paused=true;
 const before=h.speech.resumes;
 h.$('sfPause').onclick();
 assert.equal(h.speech.paused,false,'Play must unpause native synthesis after preview reset');
 assert.equal(h.speech.resumes,before+1,'Play should issue one native resume when no utterance is tracked');
 advance(h,.7);
 assert.equal(h.utterances[0].text,'Ada suara!','Cinematic dialogue should start after Play');
});

test('cinematic timeline has character lines and movement SFX; mute skips past cues and pause stops active audio',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-cinematic@2');
 h.$('sfPause').onclick();
 advance(h,.7);
 assert.equal(h.utterances[0].text,'Ada suara!');
 h.$('sfMute').onclick();
 h.api.stylePreviewVideo.emit('volumechange');
 assert.equal(h.speech.active,null,'mute cancels the active character voice');
 const starts=h.audioEvents.filter(x=>x==='sfx-start').length;
 advance(h,3.5);
 assert.equal(h.audioEvents.filter(x=>x==='sfx-start').length,starts,'muted preview must not emit SFX');
 h.$('sfMute').onclick();
 h.api.stylePreviewVideo.emit('volumechange');
 advance(h,5.5);
 assert.equal(h.audioEvents.filter(x=>x==='sfx-start').length,starts,'SFX events crossed while muted must not replay late after unmute');
 assert.equal(h.utterances[1].text,'Siapa di sana?','later character dialogue remains synchronized after unmute');
 advance(h,7.1);
 assert.ok(h.audioEvents.filter(x=>x==='sfx-start').length>starts,'a later visual SFX cue may play after unmute');
 h.$('sfPause').onclick();
 assert.equal(h.api.stylePreviewVideo.paused,true);
 assert.equal(h.speech.active,null,'pause cancels the active character voice (synth.pause wedges the local engine)');
 assert.equal(h.speech.pauses,0,'pause must never call synth.pause');
});
test('local dialogue remains available but missing Web Audio is reported as partial',async()=>{
 const h=setup([localId],false);
 await showPreview(h,'livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/narasi Indonesia lokal tersedia; SFX Web Audio tidak tersedia/);
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances[0].text,'Eh, ada paket!');
 assert.equal(h.audioEvents.length,0,'missing Web Audio must not claim or emit SFX');
});
test('missing local speech and Web Audio reports incomplete rather than synced',async()=>{
 const h=setup([{lang:'id-ID',localService:false}],false);
 h.api.showStylePreview('livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/INCOMPLETE \/ WARNING/);
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances.length,0);
 assert.equal(h.audioEvents.length,0);
});
test('remote-only Indonesian voices are never used while provider/backend are OFF',async()=>{
 const h=setup([{lang:'id-ID',localService:false}]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances.length,0,'a non-local voice must never be selected as a fallback');
 assert.match(h.$('sfAudioStatus').textContent,/tanpa TTS online/);
});
test('backward seek and loop reset cue admission; forward seek does not replay skipped cues',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances.length,1);
 h.api.stylePreviewVideo.currentTime=0;
 h.api.stylePreviewVideo.emit('seeking');
 advance(h,.8);
 assert.equal(h.utterances.length,2,'backward seek can replay the cue on a later pass');
 h.api.stylePreviewVideo.currentTime=7.5;
 h.api.stylePreviewVideo.emit('seeking');
 const count=h.audioEvents.filter(x=>x==='sfx-start').length;
 advance(h,8);
 assert.equal(h.audioEvents.filter(x=>x==='sfx-start').length,count,'forward seek must not synthesize skipped events');
 h.api.stylePreviewVideo.currentTime=.05;
 h.api.tickStylePreviewAudio();
 advance(h,.8);
 assert.equal(h.utterances.length,3,'loop reset starts a fresh cue pass');
});

test('pause cancels and resume replays the interrupted character line from its start',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 const interrupted=h.speech.active;
 assert.ok(interrupted,'the first character line should be active');
 h.api.stylePreviewVideo.pause();
 assert.equal(h.speech.active,null,'video pause must cancel local speech, never synth.pause it');
 assert.equal(h.speech.pauses,0,'synth.pause wedges the local engine after a style switch');
 h.$('sfPause').onclick();
 assert.equal(h.utterances.length,2,'resume replays the interrupted line');
 assert.equal(h.utterances[1].text,interrupted.text,'the replayed line is the interrupted cue');
 assert.equal(h.speech.active,h.utterances[1],'the replayed utterance is active after resume');
 advance(h,1.8);
 assert.equal(h.utterances.length,2,'the interrupted line must not be duplicated beyond the replay');
});
test('forward and backward seek stop old audio; only cues after the new position may fire',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.ok(h.speech.active,'speech should be active before seeking');
 h.api.stylePreviewVideo.currentTime=2.2;
 h.api.stylePreviewVideo.emit('seeking');
 assert.equal(h.speech.active,null,'forward seek must cancel speech from the old visual position');
 advance(h,3.2);
 assert.equal(h.utterances.length,1,'forward seek must not replay a skipped speech cue');
 assert.ok(h.audioEvents.includes('sfx-start'),'a later SFX cue after the new position may fire');
 h.api.stylePreviewVideo.currentTime=.05;
 h.api.stylePreviewVideo.emit('seeking');
 assert.equal(h.speech.active,null,'backward seek must also leave no old speech playing');
 advance(h,.8);
 assert.equal(h.utterances.length,2,'backward seek may replay cues from the new earlier position');
});
test('loop boundary cancels active dialogue and starts a clean cue pass',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-cinematic@2');
 h.$('sfPause').onclick();
 advance(h,5.6);
 assert.equal(h.speech.active.text,'Siapa di sana?','the later character line should be active before loop');
 const cancels=h.speech.cancels;
 h.api.stylePreviewVideo.currentTime=.05;
 h.api.tickStylePreviewAudio();
 assert.equal(h.speech.active,null,'loop wrap must stop speech from the previous pass');
 assert.ok(h.speech.cancels>cancels,'loop wrap must cancel the old utterance');
 advance(h,.8);
 assert.equal(h.utterances.length,3,'the first line may play again on the next loop');
 assert.equal(h.utterances[2].text,'Ada suara!');
});
test('volume zero is muted and cannot emit speech or SFX late after unmute',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 h.api.stylePreviewVideo.volume=0;
 h.api.stylePreviewVideo.emit('volumechange');
 advance(h,2.2);
 assert.equal(h.utterances.length,0,'volume zero must suppress local speech');
 assert.equal(h.audioEvents.filter(x=>x==='sfx-start').length,0,'volume zero must suppress SFX');
 h.api.stylePreviewVideo.volume=1;
 h.api.stylePreviewVideo.emit('volumechange');
 advance(h,3.2);
 assert.equal(h.utterances.length,0,'unmuting must not replay speech cues crossed at volume zero');
 assert.equal(h.audioEvents.filter(x=>x==='sfx-start').length,1,'a later cue after unmute may play once');
});
test('style change, hidden page, and pagehide release the old preview audio',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.ok(h.speech.active,'classic speech should be active before style change');
 h.api.stylePreviewVideo.pause();
 assert.equal(h.speech.active,null,'the previous local utterance is cancelled before switching styles');
 h.api.showStylePreview('livingtoon-cinematic@2');
 assert.equal(h.speech.active,null,'changing preview source must cancel old speech');
 h.advanceTimersBy(600);
 assert.equal(h.speech.paused,false,'cancelled paused synthesis must be resumed after the native queue settles');
 assert.equal(h.api.stylePreviewVideo.currentTime,0,'the new style preview restarts its shared video clock');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.ok(h.speech.active,'cinematic speech should be active before hidden cleanup');
 h.document.hidden=true;
 h.emitDocument('visibilitychange');
 assert.equal(h.api.stylePreviewVideo.hasAttribute('src'),false,'hidden page must release the media source');
 assert.equal(h.speech.active,null,'hidden page must cancel speech');
 h.document.hidden=false;
 await showPreview(h,'livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.ok(h.speech.active,'speech should be active before pagehide');
 h.emitWindow('pagehide');
 assert.equal(h.api.stylePreviewVideo.hasAttribute('src'),false,'pagehide must release the media source');
 assert.equal(h.speech.active,null,'pagehide must cancel speech');
});

test('closing the gallery releases active preview audio and source',async()=>{
 let releases=0;
 const gallery={hidden:false};
 const styleGalleryOpen={hidden:true,textContent:'',focused:false,focus(){this.focused=true;}};
 const closeStart=source.indexOf('function closeStyleGallery(){');
 const closeEnd=source.indexOf('\nfunction renderStyleGallery()',closeStart);
 assert.ok(closeStart>=0&&closeEnd>closeStart,'close handler source must exist');
 const context={gallery,styleGalleryOpen,pendingStyleId:'',releaseStylePreview(){releases++;},styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',styleInfo:()=>({name:'LivingToon Classic'})};
 vm.runInNewContext(source.slice(closeStart,closeEnd)+'\ncloseStyleGallery();',context);
 assert.equal(gallery.hidden,true,'close must hide the gallery');
 assert.equal(styleGalleryOpen.hidden,false,'close must reveal the gallery opener');
 assert.equal(styleGalleryOpen.focused,true,'close must restore focus to the opener');
 assert.equal(releases,1,'close must release the active preview exactly once');
});
test('export busy transition releases Style Studio preview before export',async()=>{
 const exportStart=source.indexOf('const stylePreviewBusy=setExportBusy;');
 const exportEnd=source.indexOf('\nfunction styleGalleryIds()',exportStart);
 assert.ok(exportStart>=0&&exportEnd>exportStart,'export guard source must exist');
 let releases=0;const calls=[];
 const context={stylePreviewExportBusy:false,
  setExportBusy(b){calls.push(b);return b;},
  releaseStylePreview(){releases++;}
 };
 vm.runInNewContext(source.slice(exportStart,exportEnd)+'\nthis.setBusy=setExportBusy;',context);
 assert.equal(context.setBusy(true),true,'export busy transition must preserve the host setter result');
 assert.equal(context.stylePreviewExportBusy,true,'export busy state must be recorded');
 assert.equal(releases,1,'starting export must release the preview');
 assert.equal(context.setBusy(false),false,'export completion must preserve the host setter result');
 assert.equal(releases,1,'ending export must not release a second time');
 assert.deepEqual(calls,[true,false],'host export setter must be called once for each state');
});

test('muted loop clears old cue admission without replaying muted events',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');h.$('sfPause').onclick();
 advance(h,.8);assert.equal(h.utterances.length,1);
 h.$('sfMute').onclick();advance(h,7.8);
 h.api.stylePreviewVideo.currentTime=.05;h.api.tickStylePreviewAudio();
 advance(h,.2);h.$('sfMute').onclick();advance(h,.8);
 assert.equal(h.utterances.length,2,'new loop may speak after unmute before the next cue');
});

test('release clears a stale native speech queue even when no utterance is tracked',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.speech.paused=true;
 const before=h.speech.cancels;
 h.api.releaseStylePreview();
 assert.ok(h.speech.cancels>before,'release must cancel native speech even without a tracked utterance');
 h.advanceTimersTo(500);
 assert.equal(h.speech.paused,false,'release must resume native synthesis for the next style');
});

test('release resumes the native speech engine after clearing an unpaused orphan queue',async()=>{
 const h=setup([localId]);
 await showPreview(h,'livingtoon-classic@2');
 h.speech.active={orphaned:true};
 h.speech.paused=false;
 const before=h.speech.resumes,cancels=h.speech.cancels;
 h.api.releaseStylePreview();
 assert.ok(h.speech.cancels>cancels,'release must cancel a real native queue even without a tracked utterance');
 h.advanceTimersBy(600);
 assert.ok(h.speech.resumes>before,'release must resume SpeechSynthesis after clearing its queue');
});

test('Classic step cue articulates the character feet instead of sliding the body',()=>{
 const h=setup([localId]);
 const render=(walk,time)=>{
  const segments=[];let from=null;
  const ctx={save(){},restore(){},translate(){},scale(){},rotate(){},beginPath(){},ellipse(){},arc(){},fill(){},stroke(){},
   moveTo(x,y){from=[x,y];},lineTo(x,y){segments.push([from,[x,y]]);},roundRect(){},quadraticCurveTo(){},bezierCurveTo(){},arcTo(){},closePath(){}};
  h.api.drawNoNoseCharacter(ctx,0,566,1,{time,walk});
  return segments.slice(0,4);
 };
 const still=render(0,1.85),stepping=render(1,1.85);
 assert.equal(stepping.length,4,'both legs and feet must be drawn');
 assert.notDeepEqual(stepping,still,'the step cue must move foot endpoints');
 assert.ok(section.includes('walk:step'),'the Classic action timeline must drive the walking pose');
});

test('rendered mouth pulses only while local speech is active, including pause and resume',async()=>{
 const h=setup([localId]);
 const mouthHeight=(time,talking)=>{
  const ellipses=[];
  const ctx={save(){},restore(){},translate(){},scale(){},rotate(){},beginPath(){},ellipse(...args){ellipses.push(args);},
   arc(){},fill(){},stroke(){},moveTo(){},lineTo(){},quadraticCurveTo(){},bezierCurveTo(){},arcTo(){},closePath(){},roundRect(){}};
  h.api.drawNoNoseCharacter(ctx,0,0,1,{time,talking});
  const mouth=ellipses.find(([x,y])=>x===0&&y>-205&&y<-180);
  return mouth?mouth[3]:0;
 };
 await showPreview(h,'livingtoon-classic@2');
 assert.equal(h.api.isSpeaking(),false,'mouth closed before dialogue');
 assert.equal(mouthHeight(0,h.api.isSpeaking()),0,'closed speech state renders a closed smile');
 h.$('sfPause').onclick();
 advance(h,.5);
 assert.equal(h.api.isSpeaking(),false,'mouth stays closed during the measured local voice pre-roll');
 advance(h,.6);
 assert.equal(h.api.isSpeaking(),false,'mouth remains closed until the acoustic lead-in elapses');
 advance(h,.7);
 assert.equal(h.api.isSpeaking(),true,'mouth opens at the measured acoustic onset');
 assert.notEqual(mouthHeight(0,true),mouthHeight(.1,true),'mouth geometry must animate during speech');
 h.api.stylePreviewVideo.pause();
 assert.equal(h.api.isSpeaking(),false,'pause closes mouth');
 assert.equal(mouthHeight(.1,h.api.isSpeaking()),0,'paused voice must render a closed mouth');
 h.$('sfPause').onclick();
 h.advanceTimersTo(h.api.stylePreviewVideo.currentTime*1000+10);
 assert.equal(h.api.isSpeaking(),true,'resume replays the line and reopens the mouth');
 assert.ok(mouthHeight(.1,h.api.isSpeaking())>0,'resumed voice must animate the mouth');
 h.api.releaseStylePreview();
 assert.equal(h.api.isSpeaking(),false,'release closes mouth');
 assert.equal(mouthHeight(.1,h.api.isSpeaking()),0,'released voice must render a closed mouth');
});
test('Classic and Cinematic cards/posters use NO-NOSE artwork',()=>{
 assert.ok(source.includes('function styleNoNoseThumb(id,portrait=false){'));
 assert.ok(source.includes('if(styleHasVideo(id))thumb.innerHTML=styleNoNoseThumb(id,false);'));
 assert.ok(source.includes('if(styleHasVideo(id))staticPreview.innerHTML=styleNoNoseThumb(id,true);'));
 assert.ok(!source.includes('thumb.append(img)'),'legacy nose-bearing covers must not render');
 assert.ok(source.includes('headTurn:-.55*turn'));
 assert.ok(source.includes('ctx.translate(0,-164+bob);ctx.rotate(headTurn)'));
});
