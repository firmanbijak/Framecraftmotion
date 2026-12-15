'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('js/style-gallery.js','utf8');
const section = source.slice(source.indexOf("const stylePreviewWrap=document.createElement('div');"), source.indexOf('function renderStylePreview(id,autoplay=true){'));
assert.ok(section.length > 0);
for (const path of ['index.html','dist/index.html']) assert.ok(fs.readFileSync(path,'utf8').includes(section), path+' must contain exact preview implementation');
function setup(voices, rejectPlay=false) {
 const nodes = new Map(), utterances = [], speech = {active:null,cancels:0,getVoices:()=>voices,speak(u){utterances.push(u);this.active=u;},cancel(){this.cancels++;this.active=null;}};
 function element(){
  const attrs = new Map(), listeners = new Map();
  return {hidden:false,paused:true,readyState:4,muted:false,volume:1,
   append(){},setAttribute(k,v){attrs.set(k,v);},getAttribute(k){return attrs.get(k)||null;},hasAttribute(k){return attrs.has(k);},removeAttribute(k){attrs.delete(k);},
   set src(v){attrs.set('src',v);},get src(){return attrs.get('src');},
   addEventListener(k,fn){if(!listeners.has(k))listeners.set(k,[]);listeners.get(k).push(fn);},
   emit(k){for(const fn of listeners.get(k)||[])fn();},
   play(){if(rejectPlay)return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'}));this.paused=false;this.emit('play');return Promise.resolve();},
   pause(){this.paused=true;this.emit('pause');},load(){this.emit('emptied');}
  };
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,element());return nodes.get(id);};
 const names={'livingtoon-classic@2':{name:'LivingToon Classic',tag:'Official v2 · kartun ekspresif'},'livingtoon-cinematic@2':{name:'LivingToon Cinematic',tag:'Official v2 · cinematic hybrid'}};
 const context={document:{createElement:element,hidden:false},window:{speechSynthesis:speech,SpeechSynthesisUtterance:function(text){this.text=text;}},$,matchMedia:()=>({matches:false}),styleRequested:()=> 'livingtoon-classic@2',STYLE_AUTO:'Otomatis',uxStep:0,styleActive:()=>true,gallery:{hidden:false},exportController:null,classicPreviewVideo:'classic',cinematicPreviewVideo:'cinematic',styleHasVideo:id=>!!names[id],styleInfo:id=>names[id]};
 vm.createContext(context);
 vm.runInContext(section+'\nthis.api={showStylePreview,releaseStylePreview,stylePreviewVideo};',context);
 return {api:context.api,$,speech,utterances};
}
const local={lang:'id-ID',localService:true}, remote={lang:'id',localService:false}, english={lang:'en-US',default:true};
test('catalog is silent on selection; explicit play reads name and description with local Indonesian preferred',()=>{
 const h=setup([remote,local]);h.api.showStylePreview('livingtoon-classic@2',true);
 assert.equal(h.utterances.length,0);assert.equal(h.api.stylePreviewVideo.paused,true);
 h.$('sfPause').onclick();
 assert.equal(h.utterances.length,1);assert.equal(h.utterances[0].text,'LivingToon Classic. Official v2 · kartun ekspresif');assert.equal(h.utterances[0].voice,local);
 h.$('sfPause').onclick();assert.equal(h.speech.active,null);
 h.$('sfPause').onclick();assert.equal(h.utterances.length,2);
 h.$('sfMute').onclick();assert.equal(h.speech.active,null);
 h.$('sfPause').onclick();h.$('sfPause').onclick();assert.equal(h.utterances.length,2,'muted play is silent');
});
test('remote Indonesian and browser default fallback work without checkbox; native play/pause and style change stop',()=>{
 for(const [voices,expected] of [[[remote],remote],[[english],undefined],[[],undefined]]){
  const h=setup(voices);h.api.showStylePreview('livingtoon-cinematic@2',true);h.api.stylePreviewVideo.play();
  assert.equal(h.utterances.length,1);assert.equal(h.utterances[0].voice,expected);assert.equal(h.utterances[0].lang,'id-ID');
  h.api.stylePreviewVideo.pause();assert.equal(h.speech.active,null);
  h.api.stylePreviewVideo.play();h.api.showStylePreview('livingtoon-classic@2',true);assert.equal(h.speech.active,null);
  assert.equal(h.utterances.length,2,'style change never auto-speaks');
  h.$('sfPause').onclick();h.api.releaseStylePreview();assert.equal(h.speech.active,null);
 }
});
test('native volume mute and rejected playback cancel speech',async()=>{
 const h=setup([local]);h.api.showStylePreview('livingtoon-classic@2');h.api.stylePreviewVideo.play();h.api.stylePreviewVideo.muted=true;h.api.stylePreviewVideo.emit('volumechange');assert.equal(h.speech.active,null);
 const blocked=setup([local],true);blocked.api.showStylePreview('livingtoon-classic@2');blocked.$('sfPause').onclick();await Promise.resolve();assert.equal(blocked.speech.active,null);
});
