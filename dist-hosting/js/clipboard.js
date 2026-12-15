let clipReading=false,clipEpoch=0,clipApplying=false,clipPending=null,clipFallbackContext=null,clipCommitGuard=null,clipPromptEpoch=0,clipP2Issued=null,clipInternalCloses=0;
const clipInvalid=new WeakSet();
// Clipboard-first: direct read on user gesture. No asynchronous permission precheck.
// The same immutable context follows automatic read, native fallback and retry.
function clipState(){
 return JSON.stringify([projectEpoch,uxStep,selected,batchIndex,ideaRequest,storyRequest,copiedTarget,clipPromptEpoch,project]);
}
function clipCapture(){return Object.freeze({project,stamp:clipState()});}
function clipValid(req){return !!req&&!clipInvalid.has(req)&&req.project===project&&req.stamp===clipState();}
function clipObserve(){
 for(const req of [clipPending,clipFallbackContext])if(req&&!clipInvalid.has(req)&&!clipValid(req))clipInvalid.add(req);
}
function clipStale(){closeClip();toast('Pengaturan atau proyek berubah. Tempel ditolak; salin prompt terbaru.','error');}
function assertClipCommit(){if(clipCommitGuard&&!clipCommitGuard())throw Error('Pengaturan atau proyek berubah. Tempel ditolak; salin prompt terbaru.');}
function focusNativePaste(){const t=$('nativePasteTarget');t.value='';t.focus({preventScroll:true});}
function showClip(title,help,value,handler,mode='paste'){
 clipEpoch++;clipReading=false;clipHandler=handler;clipMode=mode;clipFallbackContext=null;const dialog=$('clipboardDialog'),area=$('clipArea'),target=$('nativePasteTarget');
 $('clipTitle').textContent=title;$('clipHelp').textContent=help;area.value=mode==='copy'?value:'';area.hidden=mode!=='copy';area.readOnly=mode==='copy';target.hidden=mode==='copy';target.value='';$('clipRetry').hidden=mode==='copy'||!canReadClipboard();$('clipRetry').disabled=false;$('clipStatus').textContent='';
 if(!dialog.open)dialog.showModal();if(mode==='copy'){area.focus();area.select();}else focusNativePaste();
}
function closeClip(){clipEpoch++;clipReading=false;clipHandler=null;clipFallbackContext=null;clipPending=null;$('clipRetry').disabled=false;$('clipArea').value='';$('nativePasteTarget').value='';if($('clipboardDialog').open){clipInternalCloses++;$('clipboardDialog').close();}}
function closeClipForPreflight(){
 // The batch handler owns this exact request until asynchronous preflight settles.
 // Hide the dialog, but do not invalidate the active commit token or permit retry.
 if(!clipApplying)return closeClip();
 clipHandler=null;clipFallbackContext=null;$('clipArea').value='';$('nativePasteTarget').value='';$('clipRetry').disabled=true;
 if($('clipboardDialog').open){clipInternalCloses++;$('clipboardDialog').close();}
}
$('clipClose').onclick=closeClip;
$('clipboardDialog').addEventListener('close',()=>{if(clipInternalCloses){clipInternalCloses--;return;}if(!$('clipboardDialog').open){clipEpoch++;clipReading=false;clipHandler=null;clipFallbackContext=null;clipPending=null;$('clipArea').value='';$('nativePasteTarget').value='';$('clipRetry').disabled=false;}});
async function clipDispatch(raw,handler,req,token){
 if(token!==clipEpoch||!clipValid(req))throw Error('Pengaturan atau proyek berubah. Salin prompt terbaru.');
 clipApplying=true;clipPending=req;clipCommitGuard=()=>token===clipEpoch&&clipValid(req);
 try{await handler(raw);}finally{clipCommitGuard=null;clipApplying=false;if(clipPending===req)clipPending=null;}
}
async function submitClip(text){
 if(!clipHandler||clipMode!=='paste'||clipReading||clipApplying)return;
 const req=clipFallbackContext;if(!clipValid(req)){clipStale();return;}
 projectIO++;try{
  const token=++clipEpoch,handler=clipHandler;
  if(!text.trim()){$('clipStatus').textContent='Clipboard kosong. Salin jawaban AI lengkap dahulu.';focusNativePaste();return;}
  try{await clipDispatch(text,handler,req,token);if(token===clipEpoch)closeClip();}
  catch(e){if(token!==clipEpoch)return;if(!clipValid(req)){clipStale();return;}$('clipStatus').textContent=e.message;focusNativePaste();}
 }finally{projectIO--;}
}
$('clipboardDialog').addEventListener('paste',e=>{if(clipMode!=='paste'||!clipHandler)return;const data=e.clipboardData;if(!data)return;const raw=data.getData('text/plain');if(!raw)return;e.preventDefault();submitClip(raw);});
$('nativePasteTarget').addEventListener('input',e=>{const target=e.currentTarget,raw=target.value;target.value='';if(!clipHandler||clipMode!=='paste'||!raw)return;if(e.inputType==='insertFromPaste'||e.inputType==='insertFromPasteAsQuotation'||raw.length>1)submitClip(raw);});
function canReadClipboard(){return globalThis.location?.protocol!=='file:'&&globalThis.isSecureContext&&typeof navigator.clipboard?.readText==='function';}
const nativePasteHelp='Tekan Ctrl+V / Cmd+V. Di HP, tahan area di bawah lalu pilih Tempel. Hasil langsung diproses.';
function pasteFallback(title,handler,reason,req){if(!clipValid(req)){clipStale();return;}showClip(title,nativePasteHelp,'',handler);clipFallbackContext=req;$('clipStatus').textContent=reason;}
async function pasteAction(title,handler,req=null){
 if(clipReading||clipApplying)return;
 // The read starts synchronously on this click, not after a separate permission promise.
 req=req||clipCapture();if(!clipValid(req)){clipStale();return;}
 projectIO++;clipPending=req;try{
  if(!canReadClipboard()){
   const reason=globalThis.location?.protocol==='file:'?'File dibuka langsung dari disk. Gunakan tempel bawaan di bawah, atau buka melalui localhost (launcher .bat bila tersedia di Windows).':globalThis.isSecureContext?'Browser ini tidak mendukung baca clipboard otomatis.':'Tempel otomatis memerlukan HTTPS (atau localhost). Tempel bawaan browser tetap tersedia.';
   pasteFallback(title,handler,reason,req);return;
  }
  clipReading=true;const token=++clipEpoch;let raw='',failure=null,timer;const retry=$('clipRetry');retry.disabled=true;
  try{raw=await Promise.race([navigator.clipboard.readText(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('clipboard-timeout')),3000);})]);}catch(e){failure=e;}finally{clearTimeout(timer);if(token===clipEpoch){clipReading=false;retry.disabled=false;}}
  if(token!==clipEpoch)return;
  if(!clipValid(req)){clipStale();return;}
  if(typeof raw==='string'&&raw.trim()){
   try{await clipDispatch(raw,handler,req,token);if(token===clipEpoch)closeClip();return;}
   catch(e){if(token!==clipEpoch)return;pasteFallback(title,handler,e.message,req);return;}
  }
  const message=failure?(failure.message==='clipboard-timeout'?'Akses clipboard belum mendapat respons. Gunakan tempel bawaan browser.':failure.name==='NotAllowedError'?'Akses baca clipboard ditolak atau tidak diizinkan browser. Gunakan tempel bawaan atau periksa izin situs.':'Clipboard otomatis tidak tersedia. Gunakan tempel bawaan browser.'):'Clipboard kosong. Salin jawaban AI lengkap dahulu.';
  pasteFallback(title,handler,message,req);
 }finally{if(clipPending===req)clipPending=null;projectIO--;}
}
$('clipRetry').onclick=()=>{if(clipMode==='paste'&&clipHandler&&clipFallbackContext)pasteAction($('clipTitle').textContent,clipHandler,clipFallbackContext);};
document.addEventListener('input',clipObserve);
document.addEventListener('change',clipObserve);
async function copyAction(text,title){const epoch=projectEpoch;projectIO++;try{const ok=await copyText(text);if(epoch!==projectEpoch)return;if(ok){toast('Prompt disalin. Tempel ke AI pilihanmu.');return;}showClip(title,'Browser memblokir copy otomatis. Tekan Ctrl+C untuk menyalin teks yang sudah dipilih.',text,null,'copy');}finally{projectIO--;}}
$('copyBatch').onclick=()=>{let [a,z]=bounds();copiedTarget={batch:batchIndex,signature:targetSignature(a,z)};clipPromptEpoch++;clipObserve();copyAction(batchPrompt(),'Salin prompt batch');batchStatus('Prompt dibuat untuk '+batchLabel(batchIndex)+'. Salin satu blok HTML utuh dari AI, lalu klik Tempel.');};
