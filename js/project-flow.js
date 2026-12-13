
// Startup restore is complete. Keep editor mutations separate from parsed input.
project=editorProject(project);
// The existing overwrite confirmation precedes this transaction. A quota failure
// must not replace the in-memory project. Recovery bytes remain protected.
function commitImportedProject(p,expectedRaw=lastPersistedRaw){
 requireLocalProject(p);
 // One immutable baseline, including null. Never adopt an unobserved newer raw value.
 if(expectedRaw!==lastPersistedRaw)throw Error('Proyek lokal berubah sejak impor dimulai. Ulangi impor.');
 if(storageConflict||(!storageLocked()&&!checkStorageRaw(expectedRaw)))throw Error(storageStatus());
 // The original KEY is the durable backup until the single final atomic setItem.
 // Never write a candidate before all fallible UI preparation has succeeded.
 // No rollback setItem/removeItem, no extra key or format change.
 serializeProject(p);
 p=editorProject(p);
 const previous=project, priorSelected=selected, priorTime=globalTime, priorStep=uxStep;
 let canPersist=!storageLocked();
 if(canPersist&&!checkStorageRaw(expectedRaw))throw Error(storageStatus());
 clearTimeout(saveTimer);saveTimer=null;importApplying=true;
 try{
  replace(p);
  if(project!==p)throw Error('Penggantian proyek gagal.');
  document.querySelector('.project-menu').open=false;
  if(p.scenes.some(s=>s.code.trim())){deferImportedPreview=true;goStep(5);}
  else if(p.storyboardImported)goStep(3);else goStep(0);
  const raw=serializeProject(project);
  if(canPersist){
   // Recheck the original bytes immediately before commit. If another tab changed
   // them, do not overwrite; the existing consent covers temporary RAM-only open.
   if(!checkStorageRaw(expectedRaw)){ramOnly=true;canPersist=false;}
  }
  if(canPersist){
   try{localStorage.setItem(KEY,raw);observeStorageWrite(raw);}catch(e){if(!storageFailure(e))throw e;ramOnly=true;canPersist=false;}
  }
  // The commit above is last: no fallible application work may trigger a rollback.
 }catch(e){
  project=previous;selected=priorSelected;globalTime=priorTime;deferImportedPreview=true;
  ramOnly=true; // even absent prior KEY stays absent across autosave/pagehide
  try{destroyFrame();refresh();syncCreative();goStep(priorStep,false);}catch(restoreError){/* original active project remains available for export */}
  showStorageState();
  throw e;
 }finally{importApplying=false;}
 if(!canPersist)ramOnly=true;
 showStorageState();
 return canPersist;
}
function replace(p){requireLocalProject(p);$('storyboardOutput').value='';$('storyboardInput').value='';$('storyboardStatus').textContent='Proyek dimuat.';pause();destroyFrame();deferImportedPreview=p.scenes.some(s=>s.code.trim());project=p;selected=0;globalTime=0;refresh();save();}
$('newBtn').onclick=()=>{if(confirm('Buat proyek baru? Simpan JSON dahulu jika ingin menyimpan proyek saat ini.'))replace(freshProject());};
$('importBtn').onclick=()=>$('importFile').click();
const resetProject=replace;replace=function(p){requireLocalProject(p);batchIndex=0;copiedTarget=null;resetProject(p);refreshBatchUI();};
const oldReplace45=replace;replace=function(p){requireLocalProject(p);if(!p.creative)p.creative=legacyCreative(p);ideaRequest=storyRequest=null;clipP2Issued=null;clipPromptEpoch++;clipObserve();oldReplace45(p);syncCreative();};
const rcReplace=replace;replace=function(p){requireLocalProject(p);exportController?.abort();frameCheckController?.abort();clearReadyVideo();return rcReplace(p);};
// Explicit project import resumes at useful review page; it never starts AI code automatically.
$('importFile').onchange=async()=>{let f=$('importFile').files[0];if(!f)return;const epoch=projectEpoch,expectedRaw=lastPersistedRaw;projectIO++;try{if(f.size>FC_PROJECT_RAW_MAX)throw Error('File terlalu besar (maks. 20 MB).');let p=parseProjectRaw(await f.text());if(epoch!==projectEpoch||!confirmProjectImport()||epoch!==projectEpoch)return;const saved=commitImportedProject(p,expectedRaw);toast(saved?'Proyek berhasil diimpor.':storageStatus(),saved?'success':'info');}catch(e){toast('Impor gagal: '+e.message,'error');}finally{projectIO--;$('importFile').value='';}};
// Keep stale status current immediately after edits and restore.
refreshBatchUI();updateVideoSummary();if(storageLocked()){showStorageState();if(recoveryRaw!==null)toast('Backup raw lokal dilindungi. Unduh backup dari menu Proyek sebelum mengganti data; sebagian data mungkin tidak dapat diimpor oleh versi ini. '+RAM_NOTICE,'error');else toast(RAM_NOTICE,'error');}
// Installed after the environment and export wrappers. Reject before their
// first side effect, including aborts, clearing drafts and invalidating UI.
const replaceLocalProject=replace;
replace=function(p){
 requireLocalProject(p);
 return replaceLocalProject(editorProject(p));
};
// Cycle98: both entrypoints share one durable reset transaction. No new key or rollback write.
const newProjectBtn=document.createElement('button');
newProjectBtn.id='newProjectBtn';newProjectBtn.type='button';newProjectBtn.className='primary';newProjectBtn.textContent='Project Baru';newProjectBtn.hidden=uxStep!==0;
const newProjectIcon=document.createElement('span');newProjectIcon.textContent='+ ';newProjectIcon.setAttribute('aria-hidden','true');newProjectBtn.prepend(newProjectIcon);
const newProjectHead=document.createElement('div');newProjectHead.className='fc-new-project-head';$('stepTitle').before(newProjectHead);newProjectHead.append($('stepTitle'),newProjectBtn);
const newProjectCss=document.createElement('style');newProjectCss.textContent='.fc-new-project-head{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px}.fc-new-project-head h1{min-width:0;overflow-wrap:anywhere}#newProjectBtn{min-height:44px;flex-shrink:0}#newProjectBtn[hidden]{display:none!important}';document.head.append(newProjectCss);
const resetStep=goStep;goStep=function(n,focus=true){const result=resetStep(n,focus);newProjectBtn.hidden=uxStep!==0;return result;};
function resetBusy(){return importApplying||projectIO>0||clipReading||$('clipboardDialog').open||exportController||frameCheckController||preflight||$('probeDeviceBtn').disabled||playing;}
// Rollback is a view restoration, not navigation. Re-entering goStep can apply
// routing guards or start a renderer, even though the old view was already active.
function captureResetView(){
 return {pages:[...document.querySelectorAll('[data-page]')].map(el=>({el,hidden:el.hidden})),
  nav:[...nav.children].map(el=>({el,hidden:el.hidden,active:el.classList.contains('active'),aria:el.getAttribute('aria-current'),index:el.querySelector('.step-index').textContent})),
  labels:['stepKicker','stepTitle','stepDesc','uxNext'].map(id=>({id,text:$(id).textContent})),
  nextHidden:$('uxNext').hidden,backDisabled:$('uxBack').disabled,newHidden:newProjectBtn.hidden,navScroll:nav.scrollLeft};
}
function restoreResetView(view){
 for(const x of view.pages)x.el.hidden=x.hidden;
 for(const x of view.nav){x.el.hidden=x.hidden;x.el.classList.toggle('active',x.active);if(x.aria===null)x.el.removeAttribute('aria-current');else x.el.setAttribute('aria-current',x.aria);x.el.querySelector('.step-index').textContent=x.index;}
 for(const x of view.labels)$(x.id).textContent=x.text;
 $('uxNext').hidden=view.nextHidden;$('uxBack').disabled=view.backDisabled;newProjectBtn.hidden=view.newHidden;nav.scrollLeft=view.navScroll;
}
function requestNewProject(){
 if(resetInProgress)return;
 if(resetBusy()){toast('Selesaikan atau batalkan proses aktif terlebih dahulu. Proyek tidak diubah.','error');return;}
 if(!checkStorageRaw()){showStorageState();toast(storageStatus(),'error');return;}
 let old,priorRaw,priorStep,priorSelected,priorTime,priorBatch,priorMenu,priorFocus,priorScroll,priorView,ui;
 let exact='',prepared=false,committed=false,writeAttempt=false,viewRecoveryFailed=false;
 try{
  resetInProgress=true;
  old=project;priorRaw=lastPersistedRaw;priorStep=uxStep;priorSelected=selected;priorTime=globalTime;priorBatch=batchIndex;
  priorMenu=document.querySelector('.project-menu').open;
  priorFocus=document.activeElement;priorScroll=window.scrollY;priorView=captureResetView();
  const uiIds=['storyboardInput','storyboardOutput','storyboardStatus','ideasStatus','batchStatus','continuityStatus','renderStatus','videoStatus','deviceProbeResult','fcAuditStatus'];
  ui=uiIds.map(id=>{const el=$(id);return el?{id,value:'value' in el?el.value:null,text:'value' in el?null:el.textContent,error:el.dataset.error}:null;}).filter(Boolean);
  exact=JSON.stringify(old);
  const persisted=priorRaw===null?null:parseProjectRaw(priorRaw);
  if(persisted!==null&&!rawProjectPreserved(priorRaw,persisted)){protectRaw(priorRaw);throw Error('Backup raw tidak terbukti utuh setelah normalisasi. Unduh raw melalui menu Proyek sebelum resolusi.');}
  const activeMeaningful=meaningfulProject(old),storedMeaningful=persisted!==null&&meaningfulProject(persisted);
  const distinct=storedMeaningful&&!sameProjectValue(parseProjectRaw(exact),persisted);
  if(activeMeaningful||storedMeaningful){
   if(!confirm('Project Baru akan mengganti proyek aktif lokal. Backup JSON proyek aktif akan diminta terlebih dahulu. Lanjut?'))return;
   const backup=validatedResetBackup(old);
   const storedBackup=distinct?exactRawBackup(priorRaw):null;
   if(storedBackup!==null){validateResetBackupSize(storedBackup);parseProjectRaw(storedBackup);}
   if(!checkStorageRaw(priorRaw)||project!==old||JSON.stringify(old)!==exact||resetBusy())throw Error('Proyek atau penyimpanan berubah. Ulangi dari backup terbaru.');
   download(slug(old.name)+'-backup.json',backup,'application/json');
   if(storedBackup!==null)download(slug(persisted.name)+'-backup-lokal.json',storedBackup,'application/json');
   if(!confirm(storedBackup!==null?'Pastikan KEDUA file backup JSON (aktif dan lokal) sudah tersimpan dan bisa dibuka. Lanjut mengganti proyek lama?':'Pastikan file backup JSON sudah tersimpan dan bisa dibuka. Lanjut mengganti proyek lama?'))return;
  }
  if(!checkStorageRaw(priorRaw)||project!==old||JSON.stringify(old)!==exact||resetBusy())throw Error('Proyek atau penyimpanan berubah. Ulangi dari backup terbaru.');
  const candidate=editorProject(freshProject());const raw=serializeProject(candidate);
  // Suppress all save paths during fallible preparation. Do not destroy old preview or ready download yet.
  importApplying=true;prepared=true;project=candidate;selected=0;globalTime=0;batchIndex=0;uxStep=0;
  refresh();syncCreative();goStep(0,false);refreshBatchUI();updateVideoSummary();
  $('storyboardInput').value='';$('storyboardOutput').value='';$('storyboardStatus').textContent='Proyek dimuat.';
  $('ideasStatus').textContent='';$('continuityStatus').textContent='';document.querySelector('.project-menu').open=false;
  if(project!==candidate||JSON.stringify(old)!==exact||serializeProject(candidate)!==raw||!checkStorageRaw(priorRaw))throw Error('Proyek atau penyimpanan berubah sebelum commit.');
  writeAttempt=true;
  localStorage.setItem(KEY,raw); // the only durable reset write; never rollback by writing
  observeStorageWrite(raw);committed=true;
 }catch(e){
  if(prepared&&!committed){
   project=old;selected=priorSelected;globalTime=priorTime;batchIndex=priorBatch;uxStep=priorStep;
   try{refresh();syncCreative();refreshBatchUI();updateVideoSummary();}catch(restoreError){viewRecoveryFailed=true;}
   try{restoreResetView(priorView);for(const x of ui){const el=$(x.id);if(x.value!==null)el.value=x.value;else el.textContent=x.text;if(x.error===undefined)delete el.dataset.error;else el.dataset.error=x.error;}document.querySelector('.project-menu').open=priorMenu;(priorFocus?.isConnected?priorFocus:priorFocus?.id?$(priorFocus.id):$('stepTitle'))?.focus({preventScroll:true});window.scrollTo(0,priorScroll);}catch(restoreError){viewRecoveryFailed=true;}
   if(writeAttempt&&!storageConflict)lockRam();
  }
  toast('Project Baru gagal. Proyek lama tetap aktif; penyimpanan tidak ditimpa oleh reset ini. '+(storageConflict?CONFLICT_NOTICE:String(e.message||e))+(viewRecoveryFailed?' Tampilan belum sepenuhnya pulih. Ekspor backup proyek aktif sebelum memuat ulang.':''),'error');
 }finally{
  importApplying=false;resetInProgress=false;
 }
 if(!committed)return;
 // Post-commit cleanup cannot roll back the durable success. Existing active work was blocked and settled.
 clearTimeout(saveTimer);saveTimer=null;projectEpoch++;clipEpoch++;clipHandler=null;clipReading=false;
 copiedTarget=null;ideaRequest=storyRequest=null;clipP2Issued=null;clipPromptEpoch++;clipObserve();envDraft=null;deferImportedPreview=false;rcLastProject=JSON.stringify(project);
 try{pause();destroyFrame();resetRepair();clearReadyVideo();refreshBatchUI();envUI();updateVideoSummary();showStorageState();$('stepTitle').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});toast('Project Baru tersimpan.','success');}catch(e){toast('Project Baru sudah tersimpan. Muat ulang halaman untuk menyegarkan tampilan.','error');}
}
$('newBtn').onclick=requestNewProject;newProjectBtn.onclick=requestNewProject;
if(restoredAtStartup&&!storageLocked()&&checkStorageRaw()&&meaningfulProject(project)&&$('toast').hidden){
 const name=String(project.name||'').trim();const generic=!name||['proyek baru','untitled animation','tanpa judul'].includes(name.toLowerCase());
 toast(generic?'Proyek sebelumnya dibuka otomatis.':'Proyek sebelumnya dibuka otomatis: '+name.slice(0,120)+'.');
}
