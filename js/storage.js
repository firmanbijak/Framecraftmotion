let project=freshProject(), recoveryRaw=null, storageReadFailed=false, importApplying=false, ramOnly=false, storageControlsReady=false;
// Cycle98: exact last observed durable bytes, not unsaved project state. This is not cross-tab CAS.
let lastPersistedRaw=null,storageConflict=false,restoredAtStartup=false,resetInProgress=false,projectEpoch=0,projectIO=0;
const CONFLICT_NOTICE='Konflik penyimpanan: proyek lokal berubah di tab lain. Autosave diblokir. Backup proyek aktif dan backup lokal terbaru, lalu pilih resolusi di menu Proyek. Gunakan satu tab aktif.';
const RAM_NOTICE='Proyek belum tersimpan permanen. Penyimpanan lokal tidak tersedia. Proyek dibuka sementara. Ekspor backup sebelum menutup atau memuat ulang halaman.';
function storageLocked(){return storageReadFailed||ramOnly||recoveryRaw!==null||storageConflict;}
function markStorageConflict(){storageConflict=true;clearTimeout(saveTimer);saveTimer=null;showStorageState();}
function checkStorageRaw(expectedRaw=lastPersistedRaw){if(storageLocked())return false;try{if(lastPersistedRaw!==expectedRaw||localStorage.getItem(KEY)!==expectedRaw){markStorageConflict();return false;}return true;}catch(e){storageReadFailed=true;lockRam();return false;}}
function observeStorageWrite(raw){lastPersistedRaw=raw;}
function protectRaw(raw){if(recoveryRaw===null)recoveryRaw=raw;lockRam();}
function storageFailure(e){return e?.name==='QuotaExceededError'||e?.name==='SecurityError'||e?.name==='InvalidStateError';}
function storageStatus(){if(storageConflict)return CONFLICT_NOTICE+(recoveryRaw!==null?' Backup raw awal juga dilindungi dalam tab ini. Jangan tutup atau muat ulang sebelum mengunduh kedua versi.':'');if(storageReadFailed)return RAM_NOTICE+' Status backup lokal belum diketahui; autosave diblokir.';if(recoveryRaw!==null)return 'Backup raw lokal dilindungi (mungkin mengandung data yang tidak dapat dipulihkan oleh parser ini). '+RAM_NOTICE;if(ramOnly)return RAM_NOTICE;return 'Tersimpan lokal';}
function showStorageState(){ $('saveState').textContent=storageStatus();if(storageControlsReady){recoverBtn.hidden=recoveryRaw===null&&!storageConflict;recoverBtn.textContent=storageConflict&&recoveryRaw!==null?'Unduh backup raw awal dan lokal terbaru':storageConflict?'Unduh backup lokal terbaru':'Unduh backup lokal bermasalah';resetStorageBtn.hidden=!storageLocked();}}
function lockRam(){ramOnly=true;clearTimeout(saveTimer);saveTimer=null;showStorageState();}
function confirmProjectImport(){return confirm('Ganti proyek saat ini dengan proyek impor? Ekspor backup proyek aktif terlebih dahulu bila diperlukan. Kode impor tidak akan langsung dijalankan. Jika penyimpanan lokal tidak tersedia, proyek dibuka sementara tanpa menimpa backup lama. '+RAM_NOTICE);}
// File import and restored projects defer passive preview until deliberate preview.
// Safe default on every reload: no persisted trust flag or project schema change.
let deferImportedPreview=false;
try{let raw=localStorage.getItem(KEY);lastPersistedRaw=raw;if(raw!==null){try{project=parseProjectRaw(raw);restoredAtStartup=true;deferImportedPreview=project.scenes.some(s=>s.code.trim());if(!rawProjectPreserved(raw,project)){recoveryRaw=raw;ramOnly=true;}}catch(e){recoveryRaw=raw;$('saveState').textContent='Backup lokal perlu dipulihkan';}}}catch(e){storageReadFailed=true;ramOnly=true;$('saveState').textContent=storageStatus();}
function save(){if(importApplying||resetInProgress)return;if(!checkStorageRaw()){showStorageState();return;}let raw;try{raw=serializeProject(project);}catch(e){$('saveState').textContent=e.code==='FC_COMPACT_LIMIT'?'Tidak tersimpan — batas backup compact; simpan JSON':'Tidak tersimpan — simpan JSON';return;}try{if(!checkStorageRaw())return;localStorage.setItem(KEY,raw);observeStorageWrite(raw);showStorageState();}catch(e){lockRam();}}
function scheduleSave(){if(importApplying||resetInProgress)return;clearTimeout(saveTimer);saveTimer=null;if(!checkStorageRaw()){showStorageState();return;}saveTimer=setTimeout(save,250);$('saveState').textContent='Menyimpan…';}
window.addEventListener('pagehide',save);
window.addEventListener('storage',e=>{if(e.storageArea!==localStorage||(e.key!==KEY&&e.key!==null))return;if(e.key===null||e.newValue!==lastPersistedRaw)markStorageConflict();});
window.addEventListener('focus',()=>{if(!storageLocked())checkStorageRaw();else if(!storageReadFailed){try{if(localStorage.getItem(KEY)!==lastPersistedRaw)markStorageConflict();}catch(e){storageReadFailed=true;lockRam();}}});
$('exportBtn').onclick=()=>{save();download(slug(project.name)+'.json',JSON.stringify(project,null,2),'application/json');toast('Backup proyek dibuat.');};

// Invalidate download link when the project changes, not when simply seeking/playing.
let rcLastProject=JSON.stringify(project);
const rcSave=save;save=function(){if(importApplying||resetInProgress)return;let sig=JSON.stringify(project);if(sig!==rcLastProject){clearReadyVideo();rcLastProject=sig;}return rcSave();};
const rcSchedule=scheduleSave;scheduleSave=function(){if(importApplying||resetInProgress)return;clearReadyVideo();rcSchedule();updateVideoSummary();refreshBatchUI();};
// If a corrupted stored project was loaded, preserve the original bytes until explicit reset/replacement.
const recoverBtn=document.createElement('button');recoverBtn.textContent='Unduh backup lokal bermasalah';recoverBtn.hidden=recoveryRaw===null;$('exportBtn').after(recoverBtn);
function requestRawBackups(original,latest){
 const raws=[];if(original!==null)raws.push({name:'framecraft-recovery-awal.json',raw:exactRawBackup(original)});
 if(latest!==null&&latest!==original)raws.push({name:'framecraft-recovery-lokal.json',raw:exactRawBackup(latest)});
 // Validate both before initiating either; failure never authorizes replacement.
 for(const x of raws)download(x.name,x.raw,'application/json');
 return raws.length;
}
recoverBtn.onclick=()=>{
 let latest;
 try{latest=localStorage.getItem(KEY);}catch(e){
  try{if(recoveryRaw!==null)requestRawBackups(recoveryRaw,null);}catch(backupError){toast('Backup raw awal gagal. Jangan tutup proyek. '+String(backupError.message||backupError),'error');return;}
  toast('Backup lokal terbaru tidak dapat dibaca. '+(recoveryRaw!==null?'Unduhan raw awal diminta. ':'')+'Resolusi tetap diblokir. Jangan tutup proyek.','error');return;
 }
 try{if(!requestRawBackups(recoveryRaw,latest))toast('Tidak ada backup lokal untuk diunduh.');}catch(e){toast('Backup lokal belum lengkap. Jangan ganti atau tutup proyek. '+String(e.message||e),'error');}
};
const resetStorageBtn=document.createElement('button');resetStorageBtn.textContent='Gunakan proyek aktif untuk autosave';resetStorageBtn.hidden=!storageLocked();recoverBtn.after(resetStorageBtn);storageControlsReady=true;
function unlockRecovery(){recoveryRaw=null;storageReadFailed=false;ramOnly=false;storageConflict=false;showStorageState();}
resetStorageBtn.onclick=()=>{
 if(!storageLocked()||resetInProgress||resetBusy())return;
 resetInProgress=true;let committed=false;
 try{
  const prior=localStorage.getItem(KEY),original=recoveryRaw,active=project,exact=JSON.stringify(active),raw=serializeProject(active);
  if(!confirm('Ganti backup lokal dengan proyek aktif dan aktifkan kembali autosave? Backup raw lama akan diminta. Data yang tidak dikenali parser mungkin tidak dapat diimpor kembali.'))return;
  const stillCurrent=()=>project===active&&JSON.stringify(active)===exact&&recoveryRaw===original&&serializeProject(active)===raw;
  if(localStorage.getItem(KEY)!==prior){markStorageConflict();throw Error(CONFLICT_NOTICE);}
  if(!stillCurrent())throw Error('Proyek aktif berubah. Ulangi resolusi.');
  const count=requestRawBackups(original,prior);
  if(count&&!confirm(count===2?'Pastikan KEDUA file backup raw awal dan lokal terbaru sudah tersimpan utuh. Raw mungkin tidak dapat diimpor kembali. Lanjut mengganti penyimpanan?':'Pastikan file backup raw sudah tersimpan utuh. Raw mungkin tidak dapat diimpor kembali. Lanjut mengganti penyimpanan?'))return;
  if(!stillCurrent())throw Error('Proyek aktif berubah. Ulangi resolusi.');
  if(localStorage.getItem(KEY)!==prior){markStorageConflict();throw Error(CONFLICT_NOTICE);}
  localStorage.setItem(KEY,raw);observeStorageWrite(raw);committed=true;
 }catch(e){lockRam();toast('Penyimpanan gagal. Backup lama tidak ditimpa oleh operasi ini. '+storageStatus()+' '+String(e.message||e),'error');}
 finally{resetInProgress=false;}
 if(!committed)return;
 clearTimeout(saveTimer);saveTimer=null;unlockRecovery();toast('Autosave diaktifkan kembali.','success');
};

// Style Studio SS1 — authoritative persistence contract v1.
function createStyleStudioStorage(model,authoritativeService=null){
  // SS1 contract only. No localStorage fallback and no account/plan claims from caller.
  // Service authenticates the session and derives owner, plan and namespace server-side.
  // A single transaction validates/reviews candidate, checks ownership and quota,
  // writes atomically, and returns the committed result. Client never selects owner/plan.
  function requireService(){if(!authoritativeService||typeof authoritativeService.listOwned!=="function"||typeof authoritativeService.transactStyle!=="function")throw Error("Style Studio: authoritative account storage unavailable");}
  async function list(){
    requireService();
    const records=await authoritativeService.listOwned();
    // SS1 read boundary: validate raw canonical records without rewriting cues.
    if(!Array.isArray(records))throw Error("Style Studio: invalid owned records");
    for(const record of records){
      if(!record||typeof record.raw!=="string")throw Error("Style Studio: invalid stored raw");
      model.parse(record.raw);
    }
    return records;
  }
  async function save(raw){
    requireService();const candidate=model.parse(raw);
    // No execution or approval inferred from a parse. Service must independently
    // parse the canonical raw JSON, enforce quota/ownership and trusted NO NOSE review.
    const canonicalRaw=JSON.stringify(candidate);
    // Validate the actual serialized payload before sending it to the commit boundary.
    model.parse(canonicalRaw);
    return authoritativeService.transactStyle({operation:"save",raw:canonicalRaw});
  }
  return Object.freeze({list,save});
}
function planStyleStudioSave(model,state,raw,review){
  // Pure reference policy for use INSIDE a serialized server transaction.
  // state and review must originate from authenticated, trusted server code.
  // Never expose this planner directly as an endpoint or accept state/review from clients.
  if(!state||typeof state.owner!=="string"||!state.owner||!Array.isArray(state.records))throw Error("Style Studio: invalid authoritative state");
  const quota=model.quota(state.plan);if(!quota)throw Error("Style Studio: membership required");
  const candidate=model.parse(raw),ids=new Set();
  for(const r of state.records){
    if(!r||r.owner!==state.owner||!model.personalId(r.id)||ids.has(r.id))throw Error("Style Studio: namespace conflict");
    ids.add(r.id);
  }
  const exists=ids.has(candidate.id);
  if(!exists&&ids.size>=quota)throw Error("Style Studio: quota reached");
  // SS1-SEC-01: bind commit to canonical bytes and detect attempted
  // writes to the review tree, even in sloppy mode or if review catches errors.
  const commitRaw=JSON.stringify(candidate),owner=state.owner,id=candidate.id;
  let mutationAttempted=false;
  function denyMutation(){mutationAttempted=true;return false;}
  const readOnly={
    set:denyMutation,deleteProperty:denyMutation,defineProperty:denyMutation,
    setPrototypeOf:denyMutation,preventExtensions:denyMutation
  };
  function protectTree(value){
    if(value===null||typeof value!=="object")return value;
    // Wrap children BEFORE freezing the target so descriptor reads cannot
    // reveal an unguarded child, and Proxy invariants remain satisfied.
    for(const key of Object.keys(value))value[key]=protectTree(value[key]);
    return new Proxy(Object.freeze(value),readOnly);
  }
  const snapshot=protectTree(candidate);
  if(typeof review!=="function"||review(snapshot)!==true||mutationAttempted)
    throw Error("Style Studio: runtime and NO NOSE review required");
  return Object.freeze({operation:exists?"replace":"insert",owner,id,raw:commitRaw,slotsAfter:ids.size+(exists?0:1)});
}
