'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('js/style-gallery.js','utf8');
const voiceSource=fs.readFileSync('js/style-voice-assets.js','utf8');
const start=source.indexOf("const stylePreviewWrap=document.createElement('div');");
const end=source.indexOf('function renderStylePreview(id,autoplay=true){',start);
const lifecycleStart=source.indexOf("document.addEventListener('visibilitychange',",end);
const lifecycleEnd=source.indexOf('\nconst stylePreviewStep=goStep;',lifecycleStart);
const lifecycleSection=lifecycleStart<0||lifecycleEnd<0?'':source.slice(lifecycleStart,lifecycleEnd);
const section=source.slice(start,end);
assert.ok(section.length>0);
assert.ok(section.includes('sf-no-nose-overlay'),'video preview must use the visible NO-NOSE canvas');
assert.ok(section.includes('drawNoNoseCharacter'),'all visible characters must be rendered with the no-nose actor');
assert.ok(section.includes('AudioBufferSourceNode'),'dialogue must use local decoded audio buffers');
assert.ok(source.includes('id=\\\"sfSeek\\\"'),'preview must retain an accessible seek control');
assert.ok(!source.includes('speechSynthesis'),'preview must not depend on device SpeechSynthesis voices');
assert.ok(voiceSource.includes('data:audio/mpeg;base64,'),'offline dialogue assets must be embedded locally');
for(const phrase of ['Eh, ada paket!','Sudah kuambil!','Ada suara!','Siapa di sana?'])assert.ok(voiceSource.includes(phrase),'missing offline Indonesian dialogue: '+phrase);
assert.ok(lifecycleSection.includes("window.addEventListener('pagehide'"),'preview lifecycle listeners must remain available');
for(const path of ['index.html','dist/index.html']){
 const html=fs.readFileSync(path,'utf8');
 assert.ok(html.includes(section),path+' must contain the exact synchronized preview source');
 assert.ok(html.includes(voiceSource),path+' must contain the offline Indonesian voice pack');
}
assert.ok(source.includes('SYNCED — narasi Indonesia offline + SFX mengikuti gerakan demo.'),'source must expose the truthful offline full-sync state');
assert.ok(source.includes('PARTIAL — SFX tersedia; voice pack Indonesia offline belum siap.'),'source must report missing offline dialogue assets honestly');
assert.ok(source.includes('INCOMPLETE / WARNING — audio offline dan SFX Web Audio tidak tersedia.'),'source must report unavailable local audio honestly');

function setup(audioContext=true,assets=true){
 const nodes=new Map(),audioEvents=[],rafs=new Map();
 let rafId=0;
 const param=()=>({value:0,setValueAtTime(v){this.value=v;},linearRampToValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;},setTargetAtTime(v){this.value=v;}});
 class FakeAudioContext{
  constructor(){this.state='suspended';this.currentTime=0;this.destination={};}
  createGain(){return {gain:param(),connect(){},disconnect(){}};}
  decodeAudioData(){return Promise.resolve({duration:1.45});}
  createBufferSource(){return {buffer:null,onended:null,connect(){},disconnect(){},start(){audioEvents.push('speech-start:'+this.__fcPreviewSpeech);},stop(){audioEvents.push('speech-stop:'+this.__fcPreviewSpeech);if(this.onended)this.onended();}};}
  createOscillator(){return {frequency:param(),type:'sine',onended:null,connect(){},disconnect(){},start(){audioEvents.push('sfx-start:'+this.frequency.value);},stop(){audioEvents.push('sfx-stop');if(this.onended)this.onended();}};}
  resume(){this.state='running';audioEvents.push('context-resume');return Promise.resolve();}
  suspend(){this.state='suspended';audioEvents.push('context-pause');return Promise.resolve();}
 }
 function element(){
  const attrs=new Map(),listeners=new Map();
  return {style:{},hidden:false,paused:true,readyState:4,muted:false,volume:1,currentTime:0,duration:9,textContent:'',disabled:false,value:'0',max:'9',
   append(){},matches(){return false;},getBoundingClientRect(){return {width:360,height:640};},getContext(){return null;},
   setAttribute(k,v){attrs.set(k,v);},getAttribute(k){return attrs.get(k)||null;},hasAttribute(k){return attrs.has(k);},removeAttribute(k){attrs.delete(k);},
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
 const windowObject={atob:()=> 'A',addEventListener(name,fn){listen(windowListeners,name,fn);}};
 if(audioContext)windowObject.AudioContext=FakeAudioContext;
 const documentObject={createElement:element,hidden:false,addEventListener(name,fn){listen(documentListeners,name,fn);}};
 const voicePack=assets?{
  'livingtoon-classic@2':{'Eh, ada paket!':'data:audio/mpeg;base64,QQ==','Sudah kuambil!':'data:audio/mpeg;base64,QQ=='},
  'livingtoon-cinematic@2':{'Ada suara!':'data:audio/mpeg;base64,QQ==','Siapa di sana?':'data:audio/mpeg;base64,QQ=='}
 }:{};
 const context={document:documentObject,window:windowObject,$,stylePreviewSpeechAudio:voicePack,
  matchMedia:()=>({matches:false,addEventListener(){}}),
  requestAnimationFrame:fn=>{const id=++rafId;rafs.set(id,fn);return id;},cancelAnimationFrame:id=>rafs.delete(id),
  styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',uxStep:0,
  styleActive:()=>true,gallery:{hidden:false},stylePreviewMotion:{addEventListener(){}},exportController:null,
  classicPreviewVideo:'classic',cinematicPreviewVideo:'cinematic',
  styleHasVideo:id=>id==='livingtoon-classic@2'||id==='livingtoon-cinematic@2',
  styleInfo:id=>({name:id,tag:'description '+id})
 };
 vm.createContext(context);
 vm.runInContext(section+'\n'+lifecycleSection+
  '\nthis.api={showStylePreview,releaseStylePreview,stylePreviewVideo,tickStylePreviewAudio,stylePreviewAudioCues,loadStylePreviewNarration,getSpeech:()=>stylePreviewSpeech,getContext:()=>stylePreviewAudioContext};',context);
 return {api:context.api,$,audioEvents,rafs,document:documentObject,
  emitWindow:name=>emit(windowListeners,name),emitDocument:name=>emit(documentListeners,name)};
}
async function ready(h,id){h.api.showStylePreview(id);await h.api.loadStylePreviewNarration(id);return h;}
function advance(h,to,step=.1){
 const video=h.api.stylePreviewVideo;
 while(video.currentTime+step<to){video.currentTime+=step;h.api.tickStylePreviewAudio();}
 video.currentTime=to;h.api.tickStylePreviewAudio();
}
function play(h){h.$('sfPause').onclick();}
function speech(h){return h.audioEvents.filter(x=>x.startsWith('speech-start:'));}
function sfx(h){return h.audioEvents.filter(x=>x.startsWith('sfx-start:'));}

test('explicit Play starts embedded Indonesian dialogue and SFX on visual timecodes, not style metadata',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');
 assert.equal(h.api.stylePreviewVideo.paused,true,'selecting a style must not autoplay');
 assert.equal(speech(h).length,0,'selection must not speak');
 assert.match(h.$('sfAudioStatus').textContent,/SYNCED — narasi Indonesia offline/);
 assert.equal(h.$('sfPause').disabled,false,'Play must enable after the offline voice buffers decode');
 play(h);assert.equal(h.api.stylePreviewVideo.paused,false);
 advance(h,.7);assert.ok(speech(h).includes('speech-start:Eh, ada paket!'));
 assert.ok(!speech(h).some(x=>x.includes('LivingToon Classic')),'dialogue must not read style metadata');
 advance(h,1.8);assert.ok(sfx(h).length>=1,'character approach cue must produce a Web Audio SFX');
 advance(h,4.3);assert.ok(speech(h).includes('speech-start:Sudah kuambil!'));
});

test('cinematic dialogue, turn and whoosh SFX follow the same video clock; mute skips crossed cues',async()=>{
 const h=await ready(setup(),'livingtoon-cinematic@2');play(h);advance(h,.7);
 assert.ok(speech(h).includes('speech-start:Ada suara!'));
 h.$('sfMute').onclick();h.api.stylePreviewVideo.emit('volumechange');
 const starts=sfx(h).length;advance(h,3.5);
 assert.equal(sfx(h).length,starts,'muted preview must not emit SFX');
 h.$('sfMute').onclick();h.api.stylePreviewVideo.emit('volumechange');advance(h,5.5);
 assert.equal(sfx(h).length,starts,'SFX crossed while muted must not replay late');
 assert.ok(speech(h).includes('speech-start:Siapa di sana?'),'later dialogue must remain synchronized after unmute');
 advance(h,7.1);assert.ok(sfx(h).length>starts,'a later visual SFX cue may play after unmute');
});

test('missing embedded voice pack disables full-sync Play and reports partial',async()=>{
 const h=await ready(setup(true,false),'livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/PARTIAL — SFX tersedia; voice pack Indonesia offline belum siap/);
 assert.equal(h.$('sfPause').disabled,true,'full-sync Play must fail closed without dialogue buffers');
 play(h);advance(h,.8);assert.equal(h.audioEvents.length,0);
});

test('missing Web Audio reports incomplete and emits no claimed narration or SFX',async()=>{
 const h=await ready(setup(false,true),'livingtoon-classic@2');
 assert.match(h.$('sfAudioStatus').textContent,/INCOMPLETE \/ WARNING/);
 assert.equal(h.$('sfPause').disabled,true);
 play(h);advance(h,.8);assert.equal(h.audioEvents.length,0);
});

test('backward seek and loop reset cue admission; forward seek does not replay skipped cues',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);advance(h,.8);
 assert.equal(speech(h).length,1);
 h.api.stylePreviewVideo.currentTime=0;h.api.stylePreviewVideo.emit('seeking');advance(h,.8);
 assert.equal(speech(h).length,2,'backward seek can replay a cue on a later pass');
 h.api.stylePreviewVideo.currentTime=2.2;h.api.stylePreviewVideo.emit('seeking');
 const count=sfx(h).length;advance(h,3.2);
 assert.ok(sfx(h).length>count,'a later SFX cue after the new position may fire');
 assert.equal(speech(h).length,2,'forward seek must not replay skipped speech cues');
 h.api.stylePreviewVideo.currentTime=.05;h.api.stylePreviewVideo.tickStylePreviewAudio?.();
 h.api.stylePreviewVideo.emit('seeking');advance(h,.8);
 assert.equal(speech(h).length,3,'loop/backward reset starts a fresh cue pass');
});

test('pause and resume preserve an interrupted buffer dialogue while suspending the shared audio clock',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);advance(h,.8);
 const interrupted=h.api.getSpeech();assert.ok(interrupted,'first line must be active');
 h.api.stylePreviewVideo.pause();
 assert.equal(h.api.getSpeech(),interrupted,'pause must preserve the same buffer source');
 assert.equal(h.api.getContext().state,'suspended','pause must suspend the shared Web Audio clock');
 play(h);
 assert.equal(h.api.getSpeech(),interrupted,'resume must not replace the interrupted buffer source');
 assert.equal(h.api.getContext().state,'running');
 advance(h,1.8);assert.equal(speech(h).length,1,'resume must not duplicate the interrupted line');
});

test('forward and backward seek stop old dialogue; only cues after the new position may fire',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);advance(h,.8);
 assert.ok(h.api.getSpeech(),'speech should be active before seeking');
 h.api.stylePreviewVideo.currentTime=2.2;h.api.stylePreviewVideo.emit('seeking');
 assert.equal(h.api.getSpeech(),null,'forward seek must stop speech from the old visual position');
 advance(h,3.2);assert.equal(speech(h).length,1,'forward seek must not replay skipped speech');
 assert.ok(sfx(h).length>=1,'a later SFX cue after the new position may fire');
 h.api.stylePreviewVideo.currentTime=.05;h.api.stylePreviewVideo.emit('seeking');
 assert.equal(h.api.getSpeech(),null,'backward seek must leave no old speech playing');
 advance(h,.8);assert.equal(speech(h).length,2,'backward seek may replay cues from the earlier position');
});

test('loop boundary stops active dialogue and starts a clean cue pass',async()=>{
 const h=await ready(setup(),'livingtoon-cinematic@2');play(h);advance(h,5.6);
 assert.equal(h.api.getSpeech().__fcPreviewSpeech,'Siapa di sana?');
 const stops=h.audioEvents.filter(x=>x.startsWith('speech-stop:')).length;
 h.api.stylePreviewVideo.currentTime=.05;h.api.tickStylePreviewAudio();
 assert.equal(h.api.getSpeech(),null,'loop wrap must stop speech from previous pass');
 assert.ok(h.audioEvents.filter(x=>x.startsWith('speech-stop:')).length>stops);
 advance(h,.8);assert.equal(speech(h).length,3);
 assert.ok(speech(h)[2].includes('Ada suara!'));
});

test('volume zero is muted and cannot emit speech or SFX late after unmute',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);
 h.api.stylePreviewVideo.volume=0;h.api.stylePreviewVideo.emit('volumechange');advance(h,2.2);
 assert.equal(speech(h).length,0);assert.equal(sfx(h).length,0);
 h.api.stylePreviewVideo.volume=1;h.api.stylePreviewVideo.emit('volumechange');advance(h,3.2);
 assert.equal(speech(h).length,0,'unmuting must not replay speech crossed at volume zero');
 assert.equal(sfx(h).length,1,'a later cue after unmute may play once');
});

test('style change, hidden page, and pagehide release old preview audio and source',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);advance(h,.8);
 assert.ok(h.api.getSpeech());
 await ready(h,'livingtoon-cinematic@2');assert.equal(h.api.getSpeech(),null,'style change must stop old dialogue');
 play(h);advance(h,.8);assert.ok(h.api.getSpeech());
 h.document.hidden=true;h.emitDocument('visibilitychange');
 assert.equal(h.api.stylePreviewVideo.hasAttribute('src'),false,'hidden page must release media source');
 assert.equal(h.api.getSpeech(),null);
 h.document.hidden=false;await ready(h,'livingtoon-classic@2');play(h);advance(h,.8);
 assert.ok(h.api.getSpeech());h.emitWindow('pagehide');
 assert.equal(h.api.stylePreviewVideo.hasAttribute('src'),false,'pagehide must release media source');
 assert.equal(h.api.getSpeech(),null);
});

test('closing the gallery releases active preview audio and source',()=>{
 let releases=0;const gallery={hidden:false};
 const styleGalleryOpen={hidden:true,textContent:'',focused:false,focus(){this.focused=true;}};
 const closeStart=source.indexOf('function closeStyleGallery(){');
 const closeEnd=source.indexOf('\nfunction renderStyleGallery()',closeStart);
 assert.ok(closeStart>=0&&closeEnd>closeStart,'close handler source must exist');
 const context={gallery,styleGalleryOpen,pendingStyleId:'',releaseStylePreview(){releases++;},
  styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',styleInfo:()=>({name:'LivingToon Classic'})};
 vm.runInNewContext(source.slice(closeStart,closeEnd)+'\ncloseStyleGallery();',context);
 assert.equal(gallery.hidden,true);assert.equal(styleGalleryOpen.hidden,false);
 assert.equal(styleGalleryOpen.focused,true);assert.equal(releases,1);
});

test('export busy transition releases Style Studio preview before export',()=>{
 const exportStart=source.indexOf('const stylePreviewBusy=setExportBusy;');
 const exportEnd=source.indexOf('\nfunction styleGalleryIds()',exportStart);
 assert.ok(exportStart>=0&&exportEnd>exportStart,'export guard source must exist');
 let releases=0;const calls=[];
 const context={stylePreviewExportBusy:false,setExportBusy(b){calls.push(b);return b;},releaseStylePreview(){releases++;}};
 vm.runInNewContext(source.slice(exportStart,exportEnd)+'\nthis.setBusy=setExportBusy;',context);
 assert.equal(context.setBusy(true),true);assert.equal(context.stylePreviewExportBusy,true);
 assert.equal(releases,1);assert.equal(context.setBusy(false),false);
 assert.equal(releases,1);assert.deepEqual(calls,[true,false]);
});

test('muted loop clears old cue admission without replaying muted events',async()=>{
 const h=await ready(setup(),'livingtoon-classic@2');play(h);advance(h,.8);
 assert.equal(speech(h).length,1);
 h.$('sfMute').onclick();h.api.stylePreviewVideo.emit('volumechange');advance(h,7.8);
 h.api.stylePreviewVideo.currentTime=.05;h.api.stylePreviewVideo.emit('seeking');advance(h,.2);
 h.$('sfMute').onclick();h.api.stylePreviewVideo.emit('volumechange');advance(h,.8);
 assert.equal(speech(h).length,2,'new loop may speak after unmute before next cue');
});
