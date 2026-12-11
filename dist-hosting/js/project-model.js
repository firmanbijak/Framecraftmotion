function makeScene(n=1){return {id:uid(),role:'',startState:'',endState:'',camera:'',name:'Scene '+String(n).padStart(2,'0'),duration:6,tempo:'Normal / balanced',transition:'Hard cut',engine:engines[0],description:'',narration:'',motion:'',prompt:'',code:''};}
function blank(){return {version:4,storyMode:'off',storyText:'',storyBible:{},storyboardImported:false,batchSize:3,name:'Untitled animation',contentType:'Short film / storytelling',palette:'Auto / sesuai gaya',customPalette:'',ratio:'16:9',style:'Cinematic',global:'',scenes:[makeScene(1)]};}
function normalizeLegacy(p){if(!p||!Array.isArray(p.scenes)||!p.scenes.length)throw Error('JSON tidak memiliki scene yang valid.');if(p.scenes.length>200)throw Error('Maksimal 200 scene.');return {version:4,storyMode:['off','story','scene'].includes(p.storyMode)?p.storyMode:'off',storyText:str(p.storyText),storyBible:normalizeBible(p.storyBible),storyboardImported:!!p.storyboardImported,batchSize:clamp(Math.round(Number(p.batchSize)||3),1,10),name:str(p.name,'Untitled animation'),contentType:pick('contentType',p.contentType),palette:pick('palette',p.palette),customPalette:str(p.customPalette),ratio:ratios.includes(p.ratio)?p.ratio:'16:9',style:styles.includes(p.style)?p.style:styles[0],global:str(p.global),scenes:p.scenes.map((s,i)=>({id:typeof s?.id==='string'?s.id:uid(),role:str(s?.role),startState:str(s?.startState),endState:str(s?.endState),camera:str(s?.camera),name:str(s?.name,'Scene '+(i+1)),duration:clamp(Number(s?.duration)||6,1,120),tempo:pick('tempo',s?.tempo),transition:pick('transition',s?.transition),engine:engines.includes(s?.engine)?s.engine:engines[0],description:str(s?.description),narration:str(s?.narration),motion:str(s?.motion),prompt:str(s?.prompt),code:str(s?.code)}))};}
function creativeDefaults(){return {brief:'',mode:'ai',language:'Indonesia',targetDuration:'60',sceneMode:'Otomatis',fixedCount:15,ideaCount:3,template:'Otomatis',character:'Otomatis',creativeTempo:'Otomatis',creativeTransition:'Otomatis',cta:'Otomatis',attentionMode:'Adaptif',qualityEnabled:true,visualQuality:'Otomatis',animationEnergy:'Otomatis',compareA:'',compareB:'',compareLayout:'Otomatis',compareTone:'Otomatis',custom:{},ideas:[],chosen:'',draft:'',ideasSignature:'',storyboardSignature:'',effective:{},autoLockSignature:'',attentionPlan:{}};}
function freshProject(){let p=blank();p.name='Proyek baru';p.contentType='Otomatis (diatur AI)';p.style='Otomatis';p.scenes[0].duration=4;p.creative=creativeDefaults();p.creative.styleProfile=STYLE_AUTO;return p;}
function legacyCreative(p){return {...creativeDefaults(),qualityEnabled:false,mode:p.storyMode==='off'?'off':'manual',brief:p.storyText||p.scenes.map(s=>s.description).filter(Boolean).join('\n'),targetDuration:'Bebas (legacy)',fixedCount:p.scenes.length};}
// RC.1: compact local storage only. Expanded JSON exports remain compatible with older versions.
function sharedAdapter(n){return '<scr'+'ipt>(function(){let last=0;window.renderAt = function(seconds,size){last=seconds;return window.renderScene('+n+',seconds,size);};window.renderAt(0);window.addEventListener("resize",function(){window.renderAt(last);});})();</scr'+'ipt>';}
function packLocalProject(p){
 validateExpandedProject(p);
 const sources=[],lookup=new Map();
 const scenes=p.scenes.map(s=>{
  if(!s.code||!/<meta\b[^>]*name\s*=\s*["']framecraft-batch["']/i.test(s.code))return s;
  const matches=[...s.code.matchAll(/return window\.renderScene\((\d+),seconds,size\);/g)];
  if(matches.length!==1)return s;
  const n=Number(matches[0][1]),adapter=sharedAdapter(n),at=s.code.lastIndexOf(adapter);
  if(at<0||!/^<\/body\s*>\s*<\/html\s*>$/i.test(s.code.slice(at+adapter.length)))return s;
  const source=s.code.slice(0,at)+s.code.slice(at+adapter.length);
  let idx=lookup.get(source);if(idx===undefined){idx=sources.length;sources.push(source);lookup.set(source,idx);}
  return {...s,code:'',sharedCode:{index:idx,scene:n}};
 });
 if(!sources.length)return p;
 const packed={...p,scenes,sharedStorageVersion:1,sharedSources:sources};
 planCompactProject(packed); // Never save a compact backup that this build cannot reopen.
 return packed;
}
// FC-019: bound compact expansion before constructing any expanded scene source.
// Candidate budget is UTF-16 code units (not bytes or total browser memory); project format is unchanged.
const FC_COMPACT_MAX_CODE_UNITS=32*1024*1024;
const FC_PROJECT_RAW_MAX=20*1024*1024;
function projectCodeLimit(){const e=Error('Ekspansi kode melebihi batas 32 Mi unit UTF-16. Gunakan proyek yang lebih kecil.');e.code='FC_COMPACT_LIMIT';throw e;}
function validateExpandedProject(p){
 if(!p||!Array.isArray(p.scenes)||!p.scenes.length||p.scenes.length>200)throw Error('Struktur proyek tidak valid: maksimal 200 scene.');
 let units=0;
 for(const s of p.scenes){if(!s||typeof s!=='object'||Array.isArray(s)||(s.code!==undefined&&typeof s.code!=='string'))throw Error('Struktur scene pada proyek tidak valid.');const n=(s.code||'').length;if(n>FC_COMPACT_MAX_CODE_UNITS-units)projectCodeLimit();units+=n;}
}
function parseProjectRaw(raw){if(typeof raw!=='string'||raw.length>FC_PROJECT_RAW_MAX)throw Error('Backup proyek terlalu besar (maks. 20 Mi unit UTF-16).');return normalize(JSON.parse(raw));}
function serializeProject(p){const raw=JSON.stringify(packLocalProject(p));if(raw.length>FC_PROJECT_RAW_MAX)throw Error('Backup proyek terlalu besar (maks. 20 Mi unit UTF-16).');return raw;}


function planCompactProject(p){
 if(!Array.isArray(p.sharedSources)||!Array.isArray(p.scenes))throw Error('Penyimpanan batch tidak valid.');
 if(!p.scenes.length||p.scenes.length>200||p.sharedSources.length>200)throw Error('Penyimpanan batch tidak valid: maksimal 200 scene dan sumber.');
 if(p.sharedSources.some(source=>typeof source!=='string'))throw Error('Referensi kode batch rusak.');
 const closing=/<\/body\s*>\s*<\/html\s*>$/i,validated=new Set(),plan=[];
 let units=0;
 function add(n){if(n>FC_COMPACT_MAX_CODE_UNITS-units){const e=Error('Ekspansi kode backup compact melebihi batas 32 Mi unit UTF-16. Pisahkan proyek atau gunakan backup JSON yang lebih kecil.');e.code='FC_COMPACT_LIMIT';throw e;}units+=n;}
 for(const s of p.scenes){
  if(!s||typeof s!=='object'||Array.isArray(s)||(s.code!==undefined&&typeof s.code!=='string'))throw Error('Struktur scene pada proyek tidak valid.');
  if(s.sharedCode===undefined||s.sharedCode===null){add((s.code||'').length);plan.push(null);continue;}
  if(typeof s.sharedCode!=='object'||Array.isArray(s.sharedCode))throw Error('Referensi kode batch rusak.');
  const {index,scene}=s.sharedCode;
  if(!Number.isInteger(index)||index<0||index>=p.sharedSources.length||!Number.isInteger(scene)||scene<1||scene>200)throw Error('Referensi kode batch rusak.');
  const source=p.sharedSources[index],adapter=sharedAdapter(scene);
  if(typeof source!=='string')throw Error('Referensi kode batch rusak.');
  add(source.length+adapter.length);
  if(!validated.has(index)){if(!closing.test(source))throw Error('Referensi kode batch rusak.');validated.add(index);}
  plan.push({source,adapter});
 }
 return plan;
}
function unpackLocalProject(p){
 if(p?.sharedStorageVersion!==1)return p;
 const plan=planCompactProject(p);
 const scenes=p.scenes.map((s,i)=>{
  if(!plan[i])return s;
  const {source,adapter}=plan[i],{sharedCode,...rest}=s;
  return {...rest,code:source.replace(/<\/body\s*>\s*<\/html\s*>$/i,m=>adapter+m)};
 });
 const {sharedSources,sharedStorageVersion,...rest}=p;return {...rest,scenes};
}
function normalize(p){if(p?.sharedStorageVersion!==undefined&&p.sharedStorageVersion!==1)throw Error('Versi penyimpanan proyek belum didukung.');if(p?.sharedStorageVersion!==1)validateExpandedProject(p);p=unpackLocalProject(p);let q=normalizeLegacy(p);let c=p.creative;if(c&&typeof c==='object'&&!Array.isArray(c)){if(Array.isArray(c.ideas)&&c.ideas.some(x=>!x||typeof x!=='object'||Array.isArray(x)||(x.verificationNotes!==undefined&&x.verificationNotes!==null&&!Array.isArray(x.verificationNotes))))throw Error('Struktur ide pada proyek tidak valid.');q.creative={...creativeDefaults(),...c,qualityEnabled:c.qualityEnabled===true,visualQuality:pick('visualQuality',c.visualQuality),animationEnergy:pick('animationEnergy',c.animationEnergy),custom:c.custom&&typeof c.custom==='object'?c.custom:{},ideas:Array.isArray(c.ideas)?c.ideas.slice(0,10):[],effective:c.effective&&typeof c.effective==='object'?c.effective:{}};}else q.creative=legacyCreative(q);if(q.creative.styleProfile!==undefined&&!validStyleProfile(q.creative.styleProfile))throw Error("Versi template gaya tidak tersedia. Gunakan versi aplikasi yang kompatibel.");q.scenes.forEach((s,i)=>{for(let k of ['attentionRole','focalPoint','beatPurpose','screenText','visualChange','openLoop','payoffRef'])s[k]=str(p.scenes[i]?.[k]);if(typeof p.scenes[i]?.codeStamp==='string')s.codeStamp=p.scenes[i].codeStamp;});return q;}
function sameProjectValue(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>Object.hasOwn(b,k)&&sameProjectValue(a[k],b[k]));}
function projectValuePreserved(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a)&&a.length!==b.length)return false;return Object.keys(a).every(k=>Object.hasOwn(b,k)&&projectValuePreserved(a[k],b[k]));}
// Conservative proof for persisted source, not just equality after a lossy normalization.
// Unknown fields, unused compact sources, duplicate keys or unrecognized JSON spelling are
// protected rather than silently normalized away. Canonical compact packing is unchanged.
function rawProjectPreserved(raw,normalized){
 try{
  const original=JSON.parse(raw);
  if(raw!==JSON.stringify(original)&&raw!==JSON.stringify(original,null,2))return false;
  const represented=original.sharedStorageVersion===1?packLocalProject(normalized):normalized;
  return projectValuePreserved(original,represented);
 }catch(e){return false;}
}
function exactRawBackup(raw){
 if(typeof raw!=='string')throw Error('Backup lokal tidak tersedia.');
 // Blob converts unpaired UTF-16 surrogates to replacement characters: refuse lossy export.
 if(typeof raw.isWellFormed==='function'?!raw.isWellFormed():/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/.test(raw))throw Error('Backup raw tidak dapat disalin byte-identik sebagai UTF-8. Jangan ganti penyimpanan.');
 return raw;
}
function meaningfulProject(p){try{const a=parseProjectRaw(JSON.stringify(p)),b=parseProjectRaw(JSON.stringify(freshProject()));if(!projectValuePreserved(p,a))return true;if(a.scenes.length!==b.scenes.length)return true;a.scenes.forEach((x,i)=>x.id=b.scenes[i].id);return !sameProjectValue(a,b);}catch(e){return true;}}
function validateResetBackupSize(raw){if(raw.length>FC_PROJECT_RAW_MAX||new Blob([raw],{type:'application/json'}).size>FC_PROJECT_RAW_MAX)throw Error('Backup JSON melebihi batas 20 MiB / 20 Mi unit UTF-16. Proyek lama dipertahankan.');}
function validatedResetBackup(p){const raw=JSON.stringify(p,null,2);validateResetBackupSize(raw);const restored=parseProjectRaw(raw);if(!projectValuePreserved(p,restored)||!sameProjectValue(restored,normalize(JSON.parse(JSON.stringify(p)))))throw Error('Backup tidak dapat dipulihkan tanpa perubahan data. Proyek lama dipertahankan.');return raw;}
const bibleKeys={style:'Visual style',characters:'Character bible',environments:'Environment bible',palette:'Color bible',lighting:'Lighting',camera:'Camera language',motion:'Motion style',continuity:'Continuity rules'};
function normalizeBible(x){return Object.fromEntries(['style','characters','environments','palette','lighting','camera','motion','continuity'].map(k=>[k,typeof x?.[k]==='string'?x[k]:x?.[k]!=null?JSON.stringify(x[k]):'']));}
