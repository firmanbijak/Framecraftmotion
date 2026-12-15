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
function flushPendingProjectSave(){clearTimeout(saveTimer);saveTimer=null;save();}
function onProjectPageHide(){flushPendingProjectSave();}
function onProjectPageShow(event){if(event&&event.persisted===true){window.addEventListener('pagehide',onProjectPageHide,{once:true});}}
window.addEventListener('pagehide',onProjectPageHide,{once:true});
window.addEventListener('pageshow',onProjectPageShow);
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

// SS1 Finding 3: explicit QA/dev harness only. Never a production service fallback.
// SEC-02: exact HTTPS staging origin confirmed by Firman (also in qa.html).
// No other origin is allowlisted.
function requireStyleStudioQAOrigin() {
  const allowed=Object.freeze(["https://firmanbijak.github.io"]);
  if(location.protocol!=="https:"||!allowed.includes(location.origin)||window.parent===window||
     window.parent.location.origin!==location.origin||
     !/\/qa\.html$/.test(window.parent.location.pathname))
    throw Error("QA: dedicated allowlisted HTTPS staging harness required");
}
function createStyleStudioQAPersistence(model, store, run, panel) {
  requireStyleStudioQAOrigin();
  if (typeof run!=="string"||!/^[a-z0-9_-]{1,48}$/.test(run)) throw Error("QA: invalid run ID");
  if(!panel||panel!==document.getElementById("ss1QaPanel")||!panel.isConnected)
    throw Error("QA: mounted review panel required");
  const rawInput=panel.querySelector("[data-raw]"), approval=panel.querySelector("[data-confirm]");
  if(!rawInput||!approval||approval.type!=="checkbox")throw Error("QA: review controls required");
  // SEC-03: one-use approval of the exact canonical snapshot by a real operator.
  // Never accept a caller-supplied callback, flag, or synthetic checkbox event.
  let approvedRaw=null;
  function clearApproval(){approvedRaw=null;approval.checked=false;}
  rawInput.addEventListener("input",clearApproval);
  approval.addEventListener("change",event=>{
    approvedRaw=null;
    if(!event.isTrusted||!approval.checked){clearApproval();return;}
    try{approvedRaw=JSON.stringify(model.parse(rawInput.value));}
    catch(e){clearApproval();}
  });
  clearApproval();
  function requirePanel(){
    requireStyleStudioQAOrigin();
    if(panel!==document.getElementById("ss1QaPanel")||!panel.isConnected||
       rawInput!==panel.querySelector("[data-raw]")||approval!==panel.querySelector("[data-confirm]"))
      throw Error("QA: mounted review panel required");
  }
  const key="framecraft.ss1.qa.v1:"+run, owner="qa-fixture:"+run, plan="Reguler";
  function read() {
    const raw=store.getItem(key);
    if(raw===null)return {owner,plan,records:[]};
    const state=JSON.parse(raw);
    if(!state||state.owner!==owner||state.plan!==plan||!Array.isArray(state.records)||
       state.records.length>model.quota(plan))throw Error("QA: invalid persisted state");
    const ids=new Set();
    for(const record of state.records){
      if(!record||record.owner!==owner||typeof record.raw!=="string"||
         model.parse(record.raw).id!==record.id||ids.has(record.id))
        throw Error("QA: invalid persisted record");
      ids.add(record.id);
    }
    return state;
  }
  return Object.freeze({
    async listOwned(){requirePanel();return read().records;},
    async transactStyle(request){
      requirePanel();
      const consent=approval.checked?approvedRaw:null;
      clearApproval(); // consume before validation, quota checks, or any write
      if(!request||request.operation!=="save"||typeof request.raw!=="string")
        throw Error("QA: invalid operation");
      if(consent===null||JSON.stringify(model.parse(rawInput.value))!==consent)
        throw Error("QA: explicit fixture review required");
      const state=read();
      // Compare the immutable planner snapshot to the operator-reviewed bytes.
      // Fixture consent is NOT visual/runtime approval or server authority.
      const decision=planStyleStudioSave(model,state,request.raw,
        snapshot=>JSON.stringify(snapshot)===consent);
      const record={owner,id:decision.id,raw:decision.raw};
      const records=state.records.slice(), index=records.findIndex(x=>x.id===record.id);
      if(index===-1)records.push(record);else records[index]=record;
      store.setItem(key,JSON.stringify({owner,plan,records}));
      return decision;
    }
  });
}
function mountStyleStudioPersistenceQA(run) {
  // Called explicitly by the same-origin QA entry point, never on normal boot.
  requireStyleStudioQAOrigin();
  if(document.getElementById("ss1QaPanel"))throw Error("QA: already mounted");
  const model=createStyleStudioModel({patterns:["none"]}); // synthetic QA pattern only
  const panel=document.createElement("section");
  panel.id="ss1QaPanel";
  panel.style.cssText="position:relative;padding:16px;background:#181b23;color:#fff;border:3px solid #e5a84b;max-width:100%;";
  panel.innerHTML='<h2>SS1 QA/dev ONLY — persistence, Reguler 5 slots</h2><p>Separate test origin and fixture namespace. No production account, visual review, code execution, or server authority. Run: <strong data-run></strong></p><label>Fixture ID <input data-id value="qa-style-1"></label> <button data-fixture type="button">Generate fixture</button><br><label>Canonical JSON (edit name / metadata for overwrite)<br><textarea data-raw rows="10" style="width:100%"></textarea></label><br><label><input type="checkbox" data-confirm> I explicitly approve this inert QA fixture save (not NO NOSE/runtime approval)</label><br><button data-save type="button">Save via M03</button> <button data-load type="button">Load via M03</button> <button data-reload type="button">Reload entire QA page</button><p role="status" data-status></p><label>Current full snapshot (copy before reload)<br><textarea data-snapshot readonly rows="12" style="width:100%"></textarea></label><br><label>Paste expected snapshot from before reload<br><textarea data-expected rows="5" style="width:100%"></textarea></label><br><button data-compare type="button">Compare all fields and slots</button>';
  document.body.prepend(panel);
  const q=s=>panel.querySelector(s), status=q("[data-status]");
  q("[data-run]").textContent=run;
  const raw=q("[data-raw]"), snapshot=q("[data-snapshot]");
  const saveBtn=q("[data-save]"), loadBtn=q("[data-load]");
  const persistence=createStyleStudioQAPersistence(model,window.localStorage,run,panel);
  const storage=createStyleStudioStorage(model,persistence);
  let busy=false;
  function fixture(){
    const stamp="2026-12-11T00:00:00.000Z";
    return {format:"framecraft.style",schemaVersion:1,id:q("[data-id]").value,
      name:"QA Style",sourceMode:"manual",prompt:"Bentuk sederhana. Warna cerah. Gerakan santai. Latar bersih.",
      look:"2d",finish:"clean",colors:["#FFFFFF","#123456","#000000"],pace:"santai",mascot:"",
      background:Object.fromEntries(["paper","dusk","night"].map(t=>[t,{top:"#FFFFFF",bottom:"#000000",pattern:"none"}])),
      tags:["qa"],demo:Array.from({length:4},(_,i)=>({text:"Satu dua tiga",emphasis:"dua",theme:i%2?"night":"paper",
        visual:"QA inert scene "+i,duration:3,code:"/* inert QA fixture */",...(i%2?{sfx:[]}: {})})),
      metadata:{createdAt:stamp,updatedAt:stamp},completionMarker:"=== AKHIR PERINTAH ==="};
  }
  async function load(){
    const records=await storage.list();
    const result={run,plan:"Reguler",quota:model.quota("Reguler"),slots:records.length,
      records:records.map(r=>({id:r.id,owner:r.owner,raw:r.raw,canonical:model.parse(r.raw),sfxStatus:model.demoSfxStatus(r.raw)}))};
    snapshot.value=JSON.stringify(result,null,2);
    return result;
  }
  async function action(fn){
    if(busy)return;
    busy=true;saveBtn.disabled=loadBtn.disabled=true;
    try{await fn();}catch(e){status.textContent="REJECT / ERROR: "+String(e.message||e);}
    finally{busy=false;saveBtn.disabled=loadBtn.disabled=false;}
  }
  q("[data-fixture]").onclick=()=>{raw.value=JSON.stringify(fixture(),null,2);raw.dispatchEvent(new Event("input"));};
  saveBtn.onclick=()=>action(async()=>{
    try{
      const result=await storage.save(raw.value);
      await load();status.textContent="SAVE "+result.operation+" — "+result.slotsAfter+"/5";
    }catch(e){await load();throw e;}
  });
  loadBtn.onclick=()=>action(async()=>{const result=await load();status.textContent="LOAD "+result.slots+"/5";});
  q("[data-reload]").onclick=()=>window.parent.location.reload();
  q("[data-compare]").onclick=()=>action(async()=>{
    const actual=await load(),expected=JSON.parse(q("[data-expected]").value);
    status.textContent=JSON.stringify(actual)===JSON.stringify(expected)?
      "MATCH — every canonical field, exact raw, SFX status and slots":
      "MISMATCH — compare complete snapshots";
  });
  q("[data-fixture]").click();
  loadBtn.click();
}
