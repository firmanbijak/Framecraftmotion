let selected=0,globalTime=0,playing=false,mode='all',playIndex=0,lastTick=0,raf=0,frame=null,frameIndex=-1,frameCode='',ready=false,frameToken=0,sceneError=false,requestedTime=0,toastTimer,saveTimer,readyTimer;
function cleanCode(code){let t=code.trim();let match=t.match(/^```(?:html)?\s*\n?([\s\S]*?)\n?```\s*$/i);return match?match[1].trim():t;}
const cover=document.createElement('div');cover.className='transition-cover';$('stage').append(cover);
function resetTransition(){cover.style.opacity='0';cover.style.clipPath='none';if(frame){frame.style.transform='none';frame.style.opacity='1';}}
function transitionPlan(s,next,t,skipOutgoing=false){let len=Math.min(.6,s.duration/3),a=clamp(t/len,0,1),b=clamp((t-(s.duration-len))/len,0,1),enter=a<1;let effect=enter?s.transition:b>0&&!skipOutgoing?(next?.transition||'Hard cut'):'Hard cut',q=enter?1-a:b;return {effect,q,enter,a,left:(effect==='Wipe left')===enter};}
function transitionAt(i,t){resetTransition();let {effect,q,enter,a,left}=transitionPlan(project.scenes[i],project.scenes[i+1],t,playing&&(mode==='scene'||(mode==='batch'&&i===Math.min(playIndex+project.batchSize,project.scenes.length)-1)));if(effect==='Fade to black'||effect==='Fade to white'){cover.style.background=effect==='Fade to white'?'#fff':'#000';cover.style.opacity=q;}else if(effect==='Wipe left'||effect==='Wipe right'){cover.style.background='#000';cover.style.opacity=q>0?'1':'0';cover.style.clipPath=left?`inset(0 ${100*(1-q)}% 0 0)`:`inset(0 0 0 ${100*(1-q)}%)`;}else if(enter&&frame&&effect.startsWith('Slide in')){frame.style.transform=`translateX(${(effect==='Slide in left'?-1:1)*q*100}%)`;}else if(enter&&frame&&effect==='Zoom in'){frame.style.transform=`scale(${.65+.35*a})`;frame.style.opacity=a;}}
function placeholder(text,detail){let p=$('placeholder');p.replaceChildren();let strong=document.createElement('strong');strong.textContent=text;let sub=document.createElement('span');sub.textContent=detail;p.append(strong,sub);p.hidden=false;}
function destroyFrame(){resetTransition();clearTimeout(readyTimer);if(frame)frame.remove();frame=null;frameIndex=-1;frameCode='';ready=false;sceneError=false;frameToken++;$('previewTag').textContent='STANDBY';placeholder('Preview animasi','Klik Render scene untuk menjalankan kode.');status('Preview dihentikan.');}
// CSP limits ordinary resource loads; sandbox isolates origin and top navigation. It is not a full malicious-code containment boundary.
// Runtime-only guard for the known shared adapter; stored scene source and fingerprint remain intact.
function runtimeSharedAdapter(code){const ids=[...code.matchAll(/return window\.renderScene\((\d+),seconds,size\);/g)];if(ids.length!==1)return code;const adapter=sharedAdapter(Number(ids[0][1]));if(!code.includes(adapter))return code;const safe=adapter.replace('last=seconds;return window.renderScene','last=seconds;if(!size&&(innerWidth<1||innerHeight<1))return;return window.renderScene');return code.replace(adapter,safe);}
function srcdoc(code,token){code=runtimeSharedAdapter(code);const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; connect-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
let bridge=`(()=>{const token=${JSON.stringify(token)};let failed=false,busy=false;const send=(kind,extra={},transfer=[])=>parent.postMessage({framecraft:true,token,kind,...extra},'*',transfer);const fail=(e)=>{if(!failed){failed=true;send('error',{message:String(e?.message||e||'Scene script error').slice(0,300)})}};addEventListener('error',e=>fail(e.message));addEventListener('unhandledrejection',e=>fail(e.reason));addEventListener('message',async e=>{const d=e.data;if(e.source!==parent||!d||d.token!==token||!Number.isFinite(d.seconds))return;if(d.kind==='render'){try{if(typeof window.renderAt==='function')window.renderAt(d.seconds)}catch(err){fail(err)}return;}if(d.kind!=='capture'||busy||!Number.isSafeInteger(d.requestId)||!Number.isInteger(d.width)||!Number.isInteger(d.height)||d.width<2||d.height<2||d.width*d.height>8294400)return;busy=true;try{if(typeof window.renderAt!=='function')throw Error('renderAt tidak ditemukan');const canvases=document.querySelectorAll('canvas');if(canvases.length!==1)throw Error('Perlu tepat satu canvas untuk ekspor');const c=canvases[0];if(!c.getContext('2d'))throw Error('Canvas 2D wajib untuk ekspor');const result=window.renderAt(d.seconds,{width:d.width,height:d.height});if(result&&typeof result.then==='function')throw Error('renderAt harus sinkron');if(c.width!==d.width||c.height!==d.height)throw Error('Dimensi canvas tidak sesuai kontrak; generate ulang dengan AnimationSpec 1.1');const bitmap=await createImageBitmap(c);send('captured',{requestId:d.requestId,bitmap},[bitmap]);}catch(err){send('capture-error',{requestId:d.requestId,message:String(err?.message||err).slice(0,300)})}finally{busy=false}});addEventListener('DOMContentLoaded',async()=>{try{if(window.FCEnvironment?.ready)await window.FCEnvironment.ready;if(!failed)send('ready',{seekable:typeof window.renderAt==='function'});}catch(err){fail(err)}});})();`;
return '<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+policy+'"><script>'+bridge+'<\/script>'+code.replace(/^\s*<!doctype[^>]*>/i,'');}
function loadScene(i,t){deferImportedPreview=false;requestedTime=t;let s=project.scenes[i],code=cleanCode(s.code);if(frameIndex===i&&frameCode===code){sendFrame(t);transitionAt(i,t);return;}destroyFrame();frameIndex=i;frameCode=code;updateLists();if(!code){placeholder('Scene '+(i+1)+' — '+s.name,'Belum ada kode HTML.');$('previewTag').textContent='EMPTY';status('Scene kosong; durasi tetap dihitung di timeline.');return;}if(!/<script(?:\s|>)/i.test(code)||!/<\/script\s*>/i.test(code)||!/renderAt\b/.test(code)){placeholder('Kode belum valid','Tempel HTML lengkap dari AI.');status('Scene '+(i+1)+': kode belum lengkap. Generate ulang dan salin seluruh HTML.',true);sceneError=true;pause();$('previewTag').textContent='CHECK CODE';return;}let f=document.createElement('iframe');f.setAttribute('sandbox','allow-scripts');f.setAttribute('referrerpolicy','no-referrer');f.setAttribute('title','Preview '+s.name);f.setAttribute('allow',"camera 'none'; microphone 'none'; geolocation 'none'; payment 'none'; fullscreen 'none'");let token=++frameToken;frame=f;f.srcdoc=srcdoc(code,token);$('stage').insertBefore(f,cover);$('placeholder').hidden=true;transitionAt(i,t);$('previewTag').textContent='LOADING';status('Memuat scene '+(i+1)+'…');readyTimer=setTimeout(()=>{if(frame===f&&!ready&&!sceneError){sceneError=true;pause();status('Tidak ada respons dari kode scene. Cek kode AI atau klik Stop.',true);$('previewTag').textContent='CHECK CODE';}},4000);}
function sendFrame(t){if(frame&&ready)frame.contentWindow?.postMessage({kind:'render',token:frameToken,seconds:clamp(t,0,project.scenes[frameIndex].duration)},'*');}
window.addEventListener('message',e=>{if(!frame||e.source!==frame.contentWindow||!e.data||e.data.framecraft!==true||e.data.token!==frameToken)return;if(e.data.kind==='ready'){clearTimeout(readyTimer);ready=!!e.data.seekable;if(!sceneError){$('previewTag').textContent=ready?'READY':'NO TIMELINE';status(ready?'Scene siap. Playback dan seek menggunakan renderAt(seconds).':'HTML tampil, tetapi renderAt(seconds) tidak ditemukan. Minta AI mengikuti kontrak prompt.',!ready);}if(!ready){sceneError=true;pause();}sendFrame(requestedTime);}else if(e.data.kind==='error'){sceneError=true;pause();status('Error scene: '+String(e.data.message).slice(0,300),true);$('previewTag').textContent='ERROR';}});
function locate(t){let start=0;for(let i=0;i<project.scenes.length;i++){let end=start+project.scenes[i].duration;if(t<end||i===project.scenes.length-1)return [i,clamp(t-start,0,project.scenes[i].duration)];start=end;}return [0,0];}
let spokenPreviewScene=-1;
function stopPreviewSpeech(){spokenPreviewScene=-1;let speech=window.FramecraftBrowserSpeech;if(speech&&typeof speech.cancel==='function'){try{speech.cancel();}catch(_){}}}
function speakPreviewScene(index){if(!playing||(mode==='scene'&&index!==playIndex)||spokenPreviewScene===index)return;let text=effectiveNarration(project.scenes[index],index,storyParts()),speech=window.FramecraftBrowserSpeech;if(!text||!speech||typeof speech.speak!=='function'||(typeof speech.isMuted==='function'&&speech.isMuted())||(typeof speech.isSupported==='function'&&!speech.isSupported()))return;try{speech.speak(text);spokenPreviewScene=index;}catch(_){}}
function showTime(){let [i,t]=locate(globalTime);if(mode==='scene'&&playing){i=playIndex;t=clamp(globalTime-offset(i),0,project.scenes[i].duration);}loadScene(i,t);updateTime();if(playing)speakPreviewScene(i);}
function pause(){stopPreviewSpeech();if($('playBatchBtn'))$('playBatchBtn').textContent='Putar batch';playing=false;cancelAnimationFrame(raf);$('playBtn').textContent='▶ Play all';$('scenePlayBtn').textContent='Play scene';}
function tick(now){if(!playing)return;if(frame&&!ready&&!sceneError){lastTick=now;raf=requestAnimationFrame(tick);return;}if(sceneError){pause();return;}let dt=(now-lastTick)/1000;lastTick=now;if(dt<0)dt=0;globalTime+=dt;let start=mode==='batch'?offset(playIndex):mode==='scene'?offset(playIndex):0,end=mode==='batch'?offset(Math.min(playIndex+project.batchSize,project.scenes.length)):mode==='scene'?start+project.scenes[playIndex].duration:total();if(globalTime>=end){if($('loop').checked){globalTime=start+(globalTime-start)%(end-start);}else{globalTime=end;if(mode==='scene'){loadScene(playIndex,project.scenes[playIndex].duration);resetTransition();updateTime();}else if(mode==='batch'){let i=Math.min(playIndex+project.batchSize,project.scenes.length)-1;loadScene(i,project.scenes[i].duration);resetTransition();updateTime();}else showTime();pause();return;}}showTime();raf=requestAnimationFrame(tick);}
function play(m){if(playing&&mode===m){pause();return;}pause();mode=m;playIndex=selected;if(m==='scene'){let start=offset(selected),end=start+current().duration;if(globalTime<start||globalTime>=end)globalTime=start;}else if(globalTime>=total())globalTime=0;playing=true;lastTick=performance.now();$(m==='scene'?'scenePlayBtn':'playBtn').textContent='Ⅱ Pause';showTime();raf=requestAnimationFrame(tick);}
$('playBtn').onclick=()=>play('all');$('scenePlayBtn').onclick=()=>play('scene');$('stopBtn').onclick=()=>{pause();globalTime=offset(selected);destroyFrame();updateLists();};$('seek').oninput=()=>{pause();mode='all';globalTime=Number($('seek').value);showTime();};
$('renderBtn').onclick=()=>{pause();if(!current().code.trim()){toast('Tempel kode HTML terlebih dahulu.');return;}destroyFrame();globalTime=offset(selected);loadScene(selected,0);updateTime();scheduleSave();};
$('clearCode').onclick=()=>{if(!current().code||confirm('Hapus kode scene ini?')){current().code='';$('code').value='';pause();destroyFrame();updateLists();scheduleSave();}};
function startBatchPlayback(){let [a,z]=bounds();if(project.scenes.slice(a,z).some(s=>!s.code.trim())){status('Batch belum lengkap. Tempel hasil semua scene terlebih dahulu.',true);return;}pause();selected=a;sceneFields();globalTime=offset(a);mode='batch';playIndex=a;destroyFrame();playing=true;lastTick=performance.now();$('playBatchBtn').textContent='Ⅱ Pause batch';showTime();raf=requestAnimationFrame(tick);}
$('playBatchBtn').onclick=()=>{if(playing&&mode==='batch'){pause();return;}startBatchPlayback();};

// SS5 uses only the two bundled Saturn renderers. Four camera shots, no
// project imports, personal code, synthesized assets or registry fallback.
function ss5Shots(shots){
 if(!Array.isArray(shots)||shots.length!==4)throw Error('Empat scene wajib tersedia.');
 return Object.freeze(Array.from(shots,(s,i)=>{
  if(!s||Object.getPrototypeOf(s)!==Object.prototype||
     Object.keys(s).some(k=>!['kind','start','zoom','duration','sfx'].includes(k))||
     s.kind!==(i<2?1:2)||s.duration!==3||![0,2].includes(s.start)||
     !Number.isFinite(s.zoom)||s.zoom<1||s.zoom>2)
   throw Error('Scene demo tidak valid.');
  // Empty production allowlist. Do not strip invalid cues or normalize absence.
  if('sfx' in s&&(!Object.hasOwn(s,'sfx')||!Array.isArray(s.sfx)||s.sfx.length))
   throw Error('SFX tidak terdaftar.');
  const copy={...s};
  if(Object.hasOwn(s,'sfx'))copy.sfx=Object.freeze([]);
  return Object.freeze(copy);
 }));
}
function ss5Document(shot){
 // Disable the standalone resize clock and two-shot caption. The host
 // supplies the viewport and the four-shot indicator instead.
 const html=demoCode(shot.kind)
  .replace(/window\.renderAt=renderAt;addEventListener[^\n]+/,'window.renderAt=renderAt;')
  .replace(/g\.fillText\(kind===1[^;]+;/,'');
 if(html.includes('renderAt(last)')||!html.includes('window.renderAt=renderAt;')||!html.includes('</head>'))throw Error('Demo tidak tersedia.');
 const policy="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'none'; media-src 'none'; worker-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
 // Only a private port may advance this frame. It carries local seconds only.
 const bridge=`<script>
 (()=>{function init(e){
  if(e.source!==parent||e.data!=='ss5:init'||e.ports.length!==1)return;
  removeEventListener('message',init);
  const port=e.ports[0];
  port.onmessage=({data:t})=>{
   if(!Number.isFinite(t)||t<0||t>3)return;
   try{
    renderAt(${shot.start}+t,{width:360,height:640});
    c.style.transform='scale('+(${shot.zoom}+0.05*Math.sin(Math.PI*t/3))+')';
   }catch{port.postMessage('error');}
  };
  port.postMessage(typeof window.renderAt==='function'?'ready':'error');
 }
 addEventListener('message',init);})();
 <\/script>`;
 return html.replace('<head>','<head><meta http-equiv="Content-Security-Policy" content="'+policy+'">')
  .replace('</body>',bridge+'</body>');
}
document.addEventListener('DOMContentLoaded',function installDemo(){
 const root=document.createElement('details');
 root.className='ss5';
 root.innerHTML=`<summary>Preview animasi · Saturn</summary>
 <div class="ss5-layout">
 <div class="ss5-stage"><span>Saturn</span></div>
 <div class="ss5-panel">
 <strong>Saturn · Demo bawaan</strong>
 <small>4 potongan kamera dari 2 animasi asli. Kandidat AI belum tersedia.</small>
 <nav aria-label="Pilih scene demo"></nav>
 <output aria-live="off"></output>
 <input type="range" aria-label="Posisi demo dalam detik" min="0" max="12" value="0" step="0.01">
 <div class="ss5-actions"><button type="button" class="primary">Play visual</button><button type="button">Stop</button></div>
 <small class="ss5-warning">INCOMPLETE · SFX belum tersedia untuk keempat scene.</small>
 <small role="status">Preview visual saja. Tidak ada trek audio pada demo ini.</small>
 </div></div>`;
 ss3Launcher.before(root);
 const find=q=>root.querySelector(q),stage=find('.ss5-stage'),seek=find('input'),time=find('output'),notice=find('[role=status]');
 const [play,stop]=root.querySelectorAll('button');
 const buttons=Array.from({length:4},(_,i)=>{
  const b=document.createElement('button');
  b.type='button';b.textContent=String(i+1);
  b.setAttribute('aria-label','Scene '+(i+1)+', SFX belum tersedia');
  b.onclick=()=>jump(i*3);
  find('nav').append(b);return b;
 });
 let pos=0,origin=0,running=false,request=0,generation=0,timeout=0,views=[],ready=false;
 function available(){
  return root.isConnected&&root.open&&!document.hidden&&uxStep===0&&!exportController&&!stylePreviewExportBusy&&
   !root.closest('[hidden]')&&root.getClientRects().length>0;
 }
 function display(){
  const index=Math.min(3,Math.floor(pos/3)),local=pos-index*3;
  time.textContent='Scene '+(index+1)+'/4 · '+pos.toFixed(2)+' / 12 s';
  seek.value=String(pos);
  buttons.forEach((b,i)=>b.setAttribute('aria-current',String(i===index)));
  if(!ready)return;
  views.forEach(({frame},i)=>{if(frame.hidden!==(i!==index))frame.hidden=i!==index;});
  views[index].port.postMessage(local);
 }
 function pauseDemo(){
  running=false;cancelAnimationFrame(request);request=0;
  play.textContent='Play visual';
 }
 function release(message='Demo dihentikan.',end=0){
  ++generation;clearTimeout(timeout);pauseDemo();
  for(const v of views){
   v.frame.onload=null;v.port.onmessage=null;v.port.close();v.pending?.close();v.frame.remove();
  }
  views=[];ready=false;pos=end;play.disabled=false;
  notice.textContent=message;display();
 }
 function fail(){release('Demo tidak tersedia. Coba lagi.');}
 function prepare(){
  if(views.length)return;
  const id=++generation;
  try{
   const shots=ss5Shots([
    {kind:1,start:0,zoom:1,duration:3},
    {kind:1,start:2,zoom:1.65,duration:3},
    {kind:2,start:0,zoom:1.3,duration:3},
    {kind:2,start:2,zoom:1,duration:3}
   ]);
   const docs=shots.map(ss5Document);
   play.disabled=true;notice.textContent='Menyiapkan visual…';
   timeout=setTimeout(()=>{if(id===generation)fail();},5000);
   docs.forEach((doc,i)=>{
    const frame=document.createElement('iframe'),channel=new MessageChannel();
    const view={frame,port:channel.port1,pending:channel.port2,loaded:false};views.push(view);
    frame.tabIndex=-1;frame.title='Saturn · Scene '+(i+1);frame.hidden=true;
    frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
    frame.onload=()=>{
     if(id!==generation)return;
     frame.onload=null;
     try{frame.contentWindow.postMessage('ss5:init','*',[channel.port2]);view.pending=null;}catch{fail();}
    };
    view.port.onmessage=({data})=>{
     if(id!==generation)return;
     if(data==='error')return fail();
     if(data!=='ready'||view.loaded)return;
     view.loaded=true;
     if(!views.every(v=>v.loaded))return;
     clearTimeout(timeout);ready=true;play.disabled=false;
     display();
     if(running){origin=performance.now()-pos*1000;tick(id);}
     else notice.textContent='Preview visual siap. Tidak ada audio.';
    };
    frame.srcdoc=doc;stage.append(frame);
   });
  }catch{fail();}
 }
 function jump(t){
  if(!available()||!Number.isFinite(t))return;
  if(t>=12)return release('Demo selesai.',12);
  pos=Math.max(0,t);origin=performance.now()-pos*1000;
  prepare();display();
 }
 function tick(id){
  if(id!==generation||!running)return;
  if(!available())return release();
  pos=Math.max(pos,(performance.now()-origin)/1000);
  if(pos>=12)return release('Demo selesai.',12);
  display();request=requestAnimationFrame(()=>tick(id));
 }
 play.onclick=e=>{
  if(!e.isTrusted||!available()||play.disabled)return;
  if(running){pauseDemo();notice.textContent='Dijeda.';return;}
  if(pos===12)pos=0;
  prepare();
  if(!views.length)return;
  running=true;play.textContent='Jeda';
  if(ready){origin=performance.now()-pos*1000;tick(generation);}
 };
 seek.oninput=()=>jump(seek.valueAsNumber);
 stop.onclick=()=>release();
 root.ontoggle=()=>{
  if(available()){
   if(!gallery.hidden)releaseStylePreview();
   prepare();
  }else release();
 };
 function closeDemo(){if(root.open||views.length){root.open=false;release();}}
 window.addEventListener('pagehide',closeDemo);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)closeDemo();});
 for(const el of [ss3Launcher,styleGalleryOpen,gallery,$('ss3Name'),$('ss3Idea')]){
  el.addEventListener(el.tagName==='INPUT'||el.tagName==='TEXTAREA'?'input':'click',closeDemo,true);
 }
 const candidateObserver=new MutationObserver(closeDemo);
 candidateObserver.observe($('ss3Candidate'),{childList:true,subtree:true,characterData:true});
 const priorBusy=setExportBusy;
 setExportBusy=function(b){if(b)closeDemo();return priorBusy(b);};
 const priorStep=goStep;
 goStep=function(n,...args){if(n!==0)closeDemo();return priorStep(n,...args);};
 const observer=new MutationObserver(records=>{
  if(!views.length)return;
  if(!available()||records.some(r=>Array.from(r.removedNodes).some(n=>n===root||n.contains(root)||n===stage||views.some(v=>n===v.frame)))){
   closeDemo();return;
  }
  // A single toggle may cover close + reopen. An absent open attribute
  // before re-addition proves the previous session crossed a closed state.
  if(records.some(r=>r.target===root&&r.attributeName==='open'&&r.oldValue===null)){
   release();
   prepare(); // fresh frames at zero, never resume without a trusted Play
  }
 });
 observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});
 observer.observe(root,{attributes:true,attributeFilter:['open'],attributeOldValue:true});
 display();
},{once:true});
