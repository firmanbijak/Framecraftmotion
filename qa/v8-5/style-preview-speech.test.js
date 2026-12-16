'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/style-gallery.js','utf8');
const start = source.indexOf("const stylePreviewWrap=document.createElement('div');");
const end = source.indexOf('function renderStylePreview(id,autoplay=true){', start);
const section = source.slice(start,end);
assert.ok(section.length > 0);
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
 const nodes = new Map(), utterances = [], audioEvents = [], rafs = new Map();
 let rafId = 0;
 const speech = {active:null,cancels:0,getVoices:()=>voices,speak(u){utterances.push(u);this.active=u;},cancel(){this.cancels++;this.active=null;}};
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
   pause(){this.paused=true;this.emit('pause');},load(){this.emit('emptied');}
  };
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const windowObject={speechSynthesis:speech,SpeechSynthesisUtterance:function(text){this.text=text;},addEventListener(){}};
 if(audioContext)windowObject.AudioContext=FakeAudioContext;
 const context={
  document:{createElement:element,hidden:false,addEventListener(){}},
  window:windowObject,
  $,matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:fn=>{const id=++rafId;rafs.set(id,fn);return id;},
  cancelAnimationFrame:id=>rafs.delete(id),styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',uxStep:0,
  styleActive:()=>true,gallery:{hidden:false},exportController:null,classicPreviewVideo:'classic',cinematicPreviewVideo:'cinematic',
  styleHasVideo:id=>id==='livingtoon-classic@2'||id==='livingtoon-cinematic@2',
  styleInfo:id=>({name:id,tag:'description '+id})
 };
 vm.createContext(context);
 vm.runInContext(section+'\nthis.api={showStylePreview,releaseStylePreview,stylePreviewVideo,tickStylePreviewAudio,stylePreviewAudioCues};',context);
 return {api:context.api,$,speech,utterances,audioEvents,rafs};
}
function advance(h, to, step=.1) {
 const video=h.api.stylePreviewVideo;
 while(video.currentTime+step<to){video.currentTime+=step;h.api.tickStylePreviewAudio();}
 video.currentTime=to;h.api.tickStylePreviewAudio();
}
const localId={lang:'id-ID',localService:true};
test('explicit Play starts character dialogue and SFX at visual event timecodes, not style metadata',()=>{
 const h=setup([localId]);
 h.api.showStylePreview('livingtoon-classic@2',true);
 assert.equal(h.api.stylePreviewVideo.paused,true,'selection must not autoplay');
 assert.equal(h.utterances.length,0,'selection must not speak');
 h.$('sfPause').onclick();
 assert.equal(h.api.stylePreviewVideo.paused,false);
 advance(h,.7);
 assert.equal(h.utterances[0].text,'Paketnya sudah siap!');
 assert.match(h.$('sfAudioStatus').textContent,/SYNCED — narasi Indonesia lokal/);
 assert.notEqual(h.utterances[0].text,'LivingToon Classic');
 advance(h,1.8);
 assert.ok(h.audioEvents.includes('sfx-start'),'parcel movement cue must generate a local sound effect');
 advance(h,4.3);
 assert.equal(h.utterances[1].text,'Terima kasih!');
});
test('cinematic timeline has character lines and movement SFX; mute skips past cues and pause stops active audio',()=>{
 const h=setup([localId]);
 h.api.showStylePreview('livingtoon-cinematic@2');
 h.$('sfPause').onclick();
 advance(h,.7);
 assert.equal(h.utterances[0].text,'Siap, berangkat!');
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
 assert.equal(h.utterances[1].text,'Paket sampai!','later character dialogue remains synchronized after unmute');
 advance(h,7.1);
 assert.ok(h.audioEvents.filter(x=>x==='sfx-start').length>starts,'a later visual SFX cue may play after unmute');
 h.$('sfPause').onclick();
 assert.equal(h.api.stylePreviewVideo.paused,true);
 assert.equal(h.speech.active,null,'pause cancels character voice');
});
test('local dialogue remains available but missing Web Audio is reported as partial',()=>{
 const h=setup([localId],false);
 h.api.showStylePreview('livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/narasi Indonesia lokal tersedia; SFX Web Audio tidak tersedia/);
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances[0].text,'Paketnya sudah siap!');
 assert.equal(h.audioEvents.length,0,'missing Web Audio must not claim or emit SFX');
});
test('missing local speech and Web Audio reports incomplete rather than synced',()=>{
 const h=setup([{lang:'id-ID',localService:false}],false);
 h.api.showStylePreview('livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/INCOMPLETE \/ WARNING/);
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances.length,0);
 assert.equal(h.audioEvents.length,0);
});
test('remote-only Indonesian voices are never used while provider/backend are OFF',()=>{
 const h=setup([{lang:'id-ID',localService:false}]);
 h.api.showStylePreview('livingtoon-classic@2');
 h.$('sfPause').onclick();
 advance(h,.8);
 assert.equal(h.utterances.length,0,'a non-local voice must never be selected as a fallback');
 assert.match(h.$('sfAudioStatus').textContent,/tanpa TTS online/);
});
test('backward seek and loop reset cue admission; forward seek does not replay skipped cues',()=>{
 const h=setup([localId]);
 h.api.showStylePreview('livingtoon-classic@2');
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
