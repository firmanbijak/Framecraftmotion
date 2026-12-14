/* V8-1 M02 v8 project dialogue bridge START */
// Detached candidates may receive scalar edits. Record each original node before
// returning it. Never inspect a replacement object (it could be a revoked Proxy).
const localProjects=new WeakSet(),candidateGraphs=new WeakMap();
function foreignProject(){throw Error('Proyek asing ditolak. Gunakan teks JSON.');}
function checkProjectGraph(root,nodes,register){
 const pending=[root],seen=new WeakSet();
 while(pending.length){
  const node=pending.pop();
  if(seen.has(node))continue;
  seen.add(node);
  if(register)nodes.set(node,Object.getPrototypeOf(node));
  else if(!nodes.has(node)||Object.getPrototypeOf(node)!==nodes.get(node))foreignProject();
  for(const key of Reflect.ownKeys(node)){
   const d=Object.getOwnPropertyDescriptor(node,key);
   if(!Object.hasOwn(d,'value')||typeof key==='symbol')foreignProject();
   const v=d.value;
   if(v!==null&&typeof v==='object')pending.push(v);
   else if(typeof v==='function'||typeof v==='symbol'||typeof v==='bigint')foreignProject();
  }
 }
}
function registerCandidate(p){
 const nodes=new WeakMap();
 checkProjectGraph(p,nodes,true);
 candidateGraphs.set(p,nodes);
 return p;
}
function requireLocalProject(p){
 const nodes=candidateGraphs.get(p);
 if(nodes)checkProjectGraph(p,nodes,false);
 else if(!localProjects.has(p))foreignProject();
}
// Editing can create new scenes and other branches. Transfer ownership by copy
// only after validation. No candidate alias is retained by the private editor.
function editorProject(p){
 requireLocalProject(p);
 if(!candidateGraphs.has(p))return p;
 const owned=structuredClone(p);
 localProjects.add(owned);
 return owned;
}
const projectDNA=globalThis.FramecraftCharacterDNA;
if(!projectDNA)throw new Error('M20 Character DNA model must load before M02.');
// Internal normalized state or freshly parsed project. Never encode the scene payload as DNA.
function characterContract(input){
if(!Object.hasOwn(input,'characterRefs')&&!Object.hasOwn(input,'characterStylePairs'))return null;
return projectDNA.normalizeProjectContract(JSON.stringify({
characterRefs:input.characterRefs,characterStylePairs:input.characterStylePairs
}));
}
function dialogueContract(project,contract,scenes){
if(!contract)throw Error('Dialog ditolak: Character DNA references belum dipin.');
const model=globalThis.FramecraftDialogueModel;
if(!model||typeof model.normalizeProjectDialogue!=='function')throw Error('Model dialog tidak tersedia; proyek dipertahankan.');
return model.normalizeProjectDialogue(JSON.stringify(project.dialogue),JSON.stringify(contract.characterRefs),JSON.stringify(scenes.map(s=>({id:s.id,duration:s.duration}))));
}
function normalize(raw){
const input=decodeProjectRaw(raw);
const normalized=normalizeDecodedProject(input);
const contract=characterContract(input);
if(contract){normalized.characterRefs=contract.characterRefs;normalized.characterStylePairs=contract.characterStylePairs;}
return registerCandidate(normalized);
}
function packForStorage(input){
requireLocalProject(input);
const contract=characterContract(input);
const hasDialogue=Object.hasOwn(input,'dialogue');
const dialogue=hasDialogue?dialogueContract(input,contract,input.scenes):null;
const packed=compactLocalProject(input);
if(contract||hasDialogue)return {...packed,...(contract?{characterRefs:contract.characterRefs,characterStylePairs:contract.characterStylePairs}:{}),...(hasDialogue?{dialogue}:{})};
return packed;
}
// autosave serializes directly. A materialized backup must never alias a live scene.
function serializeProject(input){
 const raw=JSON.stringify(packForStorage(input));
 if(raw.length>FC_PROJECT_RAW_MAX)throw Error('Backup proyek terlalu besar (maks. 20 Mi unit UTF-16).');
 return raw;
}
function packLocalProject(input){return JSON.parse(serializeProject(input));}
/* V8-1 M02 v8 project dialogue bridge END */
function makeScene(n=1){return {id:uid(),role:'',startState:'',endState:'',camera:'',name:'Scene '+String(n).padStart(2,'0'),duration:6,tempo:'Normal / balanced',transition:'Hard cut',engine:engines[0],description:'',narration:'',motion:'',prompt:'',code:''};}
function blank(){const p={version:4,storyMode:'off',storyText:'',storyBible:{},storyboardImported:false,batchSize:3,name:'Untitled animation',contentType:'Short film / storytelling',palette:'Auto / sesuai gaya',customPalette:'',ratio:'16:9',style:'Cinematic',global:'',scenes:[makeScene(1)]};localProjects.add(p);return p;}
function normalizeLegacy(p){if(!p||!Array.isArray(p.scenes)||!p.scenes.length)throw Error('JSON tidak memiliki scene yang valid.');if(p.scenes.length>200)throw Error('Maksimal 200 scene.');return {version:4,storyMode:['off','story','scene'].includes(p.storyMode)?p.storyMode:'off',storyText:str(p.storyText),storyBible:normalizeBible(p.storyBible),storyboardImported:!!p.storyboardImported,batchSize:clamp(Math.round(Number(p.batchSize)||3),1,10),name:str(p.name,'Untitled animation'),contentType:pick('contentType',p.contentType),palette:pick('palette',p.palette),customPalette:str(p.customPalette),ratio:ratios.includes(p.ratio)?p.ratio:'16:9',style:styles.includes(p.style)?p.style:styles[0],global:str(p.global),scenes:p.scenes.map((s,i)=>({id:typeof s?.id==='string'?s.id:uid(),role:str(s?.role),startState:str(s?.startState),endState:str(s?.endState),camera:str(s?.camera),name:str(s?.name,'Scene '+(i+1)),duration:clamp(Number(s?.duration)||6,1,120),tempo:pick('tempo',s?.tempo),transition:pick('transition',s?.transition),engine:engines.includes(s?.engine)?s.engine:engines[0],description:str(s?.description),narration:str(s?.narration),motion:str(s?.motion),prompt:str(s?.prompt),code:str(s?.code)}))};}
function creativeDefaults(){return {brief:'',mode:'ai',language:'Indonesia',targetDuration:'60',sceneMode:'Otomatis',fixedCount:15,ideaCount:3,template:'Otomatis',character:'Otomatis',creativeTempo:'Otomatis',creativeTransition:'Otomatis',cta:'Otomatis',attentionMode:'Adaptif',qualityEnabled:true,visualQuality:'Otomatis',animationEnergy:'Otomatis',compareA:'',compareB:'',compareLayout:'Otomatis',compareTone:'Otomatis',custom:{},ideas:[],chosen:'',draft:'',ideasSignature:'',storyboardSignature:'',effective:{},autoLockSignature:'',attentionPlan:{}};}
function freshProject(){let p=blank();p.name='Proyek baru';p.contentType='Otomatis (diatur AI)';p.style='Otomatis';p.scenes[0].duration=4;p.creative=creativeDefaults();p.creative.styleProfile=STYLE_AUTO;return registerCandidate(p);}
function legacyCreative(p){return {...creativeDefaults(),qualityEnabled:false,mode:p.storyMode==='off'?'off':'manual',brief:p.storyText||p.scenes.map(s=>s.description).filter(Boolean).join('\n'),targetDuration:'Bebas (legacy)',fixedCount:p.scenes.length};}
// RC.1: compact local storage only. Expanded JSON exports remain compatible with older versions.
function sharedAdapter(n){return '<scr'+'ipt>(function(){let last=0;window.renderAt = function(seconds,size){last=seconds;return window.renderScene('+n+',seconds,size);};window.renderAt(0);window.addEventListener("resize",function(){window.renderAt(last);});})();</scr'+'ipt>';}
function compactLocalProject(p){
 requireLocalProject(p);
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
function decodeProjectRaw(raw){if(typeof raw!=='string')throw Error('Backup proyek harus berupa teks JSON.');if(raw.length>FC_PROJECT_RAW_MAX)throw Error('Backup proyek terlalu besar (maks. 20 Mi unit UTF-16).');
// Scan strings once. Decode only keys, scoped to their containing object.
// JSON.parse still owns the complete grammar check after this preflight.
const stack=[];
for(let i=0;i<raw.length;i++){
 const ch=raw[i];
 if(ch==='{'||ch==='['){
  if(stack.length>=512)throw Error('Struktur proyek terlalu dalam.');
  stack.push(ch==='{'?new Set():null);
 }else if(ch==='}'||ch===']')stack.pop();
 else if(ch==='"'){
  const start=i;
  while(++i<raw.length && raw[i]!=='"')if(raw[i]==='\\')i++;
  let next=i+1;
  while(next<raw.length && /[ \t\r\n]/.test(raw[next]))next++;
  if(raw[next]!==':')continue;
  const keys=stack[stack.length-1], key=JSON.parse(raw.slice(start,i+1));
  if(!keys||keys.has(key))throw Error('Kunci JSON proyek duplikat atau tidak valid.');
  keys.add(key);
 }
}
return JSON.parse(raw);
}
function parseProjectRaw(raw){return normalize(raw);}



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
function normalizeDecodedProject(p){if(p?.sharedStorageVersion!==undefined&&p.sharedStorageVersion!==1)throw Error('Versi penyimpanan proyek belum didukung.');if(p?.sharedStorageVersion!==1)validateExpandedProject(p);p=unpackLocalProject(p);let q=normalizeLegacy(p);let c=p.creative;if(c&&typeof c==='object'&&!Array.isArray(c)){if(Array.isArray(c.ideas)&&c.ideas.some(x=>!x||typeof x!=='object'||Array.isArray(x)||(x.verificationNotes!==undefined&&x.verificationNotes!==null&&!Array.isArray(x.verificationNotes))))throw Error('Struktur ide pada proyek tidak valid.');q.creative={...creativeDefaults(),...c,qualityEnabled:c.qualityEnabled===true,visualQuality:pick('visualQuality',c.visualQuality),animationEnergy:pick('animationEnergy',c.animationEnergy),custom:c.custom&&typeof c.custom==='object'?c.custom:{},ideas:Array.isArray(c.ideas)?c.ideas.slice(0,10):[],effective:c.effective&&typeof c.effective==='object'?c.effective:{}};}else q.creative=legacyCreative(q);if(q.creative.styleProfile!==undefined&&!validStyleProfile(q.creative.styleProfile))throw Error("Versi template gaya tidak tersedia. Gunakan versi aplikasi yang kompatibel.");if(Object.hasOwn(p,"dialogue"))q.dialogue=dialogueContract(p,characterContract(p),q.scenes);q.scenes.forEach((s,i)=>{for(let k of ['attentionRole','focalPoint','beatPurpose','screenText','visualChange','openLoop','payoffRef'])s[k]=str(p.scenes[i]?.[k]);if(typeof p.scenes[i]?.codeStamp==='string')s.codeStamp=p.scenes[i].codeStamp;});return q;}
function sameProjectValue(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;const ka=Object.keys(a),kb=Object.keys(b);return ka.length===kb.length&&ka.every(k=>Object.hasOwn(b,k)&&sameProjectValue(a[k],b[k]));}
function projectValuePreserved(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;if(Array.isArray(a)&&a.length!==b.length)return false;return Object.keys(a).every(k=>Object.hasOwn(b,k)&&projectValuePreserved(a[k],b[k]));}
// Conservative proof for persisted source, not just equality after a lossy normalization.
// Unknown fields, unused compact sources, duplicate keys or unrecognized JSON spelling are
// protected rather than silently normalized away. Canonical compact packing is unchanged.
function rawProjectPreserved(raw,normalized){
 try{
  requireLocalProject(normalized);
  const original=decodeProjectRaw(raw);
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
function meaningfulProject(p){requireLocalProject(p);try{const a=parseProjectRaw(JSON.stringify(p)),b=parseProjectRaw(JSON.stringify(freshProject()));if(!projectValuePreserved(p,a))return true;if(a.scenes.length!==b.scenes.length)return true;a.scenes.forEach((x,i)=>x.id=b.scenes[i].id);return !sameProjectValue(a,b);}catch(e){return true;}}
function validateResetBackupSize(raw){if(raw.length>FC_PROJECT_RAW_MAX||new Blob([raw],{type:'application/json'}).size>FC_PROJECT_RAW_MAX)throw Error('Backup JSON melebihi batas 20 MiB / 20 Mi unit UTF-16. Proyek lama dipertahankan.');}
function validatedResetBackup(p){requireLocalProject(p);const raw=JSON.stringify(p,null,2);validateResetBackupSize(raw);const restored=parseProjectRaw(raw);if(!projectValuePreserved(p,restored)||!sameProjectValue(restored,normalize(JSON.stringify(p))))throw Error('Backup tidak dapat dipulihkan tanpa perubahan data. Proyek lama dipertahankan.');return raw;}
const bibleKeys={style:'Visual style',characters:'Character bible',environments:'Environment bible',palette:'Color bible',lighting:'Lighting',camera:'Camera language',motion:'Motion style',continuity:'Continuity rules'};
function normalizeBible(x){return Object.fromEntries(['style','characters','environments','palette','lighting','camera','motion','continuity'].map(k=>[k,typeof x?.[k]==='string'?x[k]:x?.[k]!=null?JSON.stringify(x[k]):'']));}

// Style Studio SS1 — canonical style contract v1 (not activated by legacy UI).
function createStyleStudioModel(registry, testOnlySfxLookup) {
  // SS1: structural validation only; no renderer or code execution.
  const format="framecraft.style", schemaVersion=1, marker="=== AKHIR PERINTAH ===";
  const limits=Object.freeze({rawBytes:327680,depth:8,nodes:2048,codeBytes:65536,totalCodeBytes:262144,scenes:4});
  const quotas=Object.freeze({Reguler:5,Creator:15,Pro:30});
  const defaultId="livingtoon-classic@2";
  const builtIns=Object.freeze(["livingtoon-classic@1","livingtoon-classic@2","livingtoon-cinematic@1","livingtoon-cinematic@2","motion-graphics@1","Otomatis"]);
  const patterns=Array.isArray(registry?.patterns)?new Set(registry.patterns.filter(x=>typeof x==="string"&&x.length>0&&x.length<=64)):new Set();
  const badKeys=new Set(["__proto__","prototype","constructor"]);
  function fail(message){throw Error("Style Studio: "+message);}
  function bytes(s){
    if(typeof s!=="string")fail("expected string");
    let n=0;
    for(const ch of s){const p=ch.codePointAt(0);if(p>=0xd800&&p<=0xdfff)fail("invalid Unicode");n+=p<=0x7f?1:p<=0x7ff?2:p<=0xffff?3:4;}
    return n;
  }
  function strictJSON(raw){
    if(typeof raw!=="string"||raw.length>limits.rawBytes||bytes(raw)>limits.rawBytes)fail("raw byte limit");
    let source=raw.trim();
    if(source.startsWith("```")){
      const m=/^```json[ \t]*\r?\n([\s\S]*?)\r?\n```$/.exec(source);
      if(!m)fail("one JSON fence required");source=m[1];
    }
    let i=0,nodes=0;
    function ws(){while(i<source.length&&/[ \r\n\t]/.test(source[i]))i++;}
    const stringToken=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
    const numberToken=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
    function string(){
      stringToken.lastIndex=i;const m=stringToken.exec(source);if(!m)fail("invalid string");
      i=stringToken.lastIndex;const s=JSON.parse(m[0]);bytes(s);return s;
    }
    function value(depth){
      if(depth>limits.depth||++nodes>limits.nodes)fail("JSON complexity limit");
      ws();const ch=source[i];
      if(ch==="{"){
        i++;ws();const obj=Object.create(null),seen=new Set();if(source[i]==="}"){i++;return obj;}
        for(;;){ws();const k=string();if(badKeys.has(k)||seen.has(k))fail("forbidden or duplicate key");seen.add(k);ws();if(source[i++]!==":")fail("expected colon");obj[k]=value(depth+1);ws();const end=source[i++];if(end==="}")return obj;if(end!==",")fail("expected comma");}
      }
      if(ch==="["){
        i++;ws();const arr=[];if(source[i]==="]"){i++;return arr;}
        for(;;){if(arr.length>=128)fail("array limit");arr.push(value(depth+1));ws();const end=source[i++];if(end==="]")return arr;if(end!==",")fail("expected comma");}
      }
      if(ch==='"')return string();
      for(const [token,result] of [["true",true],["false",false],["null",null]])if(source.startsWith(token,i)){i+=token.length;return result;}
      numberToken.lastIndex=i;const m=numberToken.exec(source);if(!m)fail("invalid JSON value");i=numberToken.lastIndex;const v=Number(m[0]);if(!Number.isFinite(v))fail("nonfinite number");return v;
    }
    const result=value(1);ws();if(i!==source.length)fail("trailing JSON content");return result;
  }
  function shape(o,keys){if(!o||typeof o!=="object"||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail("unexpected/missing fields: "+keys.join(", "));}
  function str(s,max,min=1){if(typeof s!=="string"||bytes(s)>max||s.trim().length<min)fail("invalid string field");return s;}
  function one(v,list){if(!list.includes(v))fail("invalid enum");}
  function words(s){return s.trim().split(/\s+/u).length;}
  function color(s){if(typeof s!=="string"||!/^#[0-9a-fA-F]{6}$/.test(s))fail("invalid HEX color");}
  function date(s){str(s,32);if(!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s).toISOString()!==s)fail("invalid UTC timestamp");}
  function personalId(id){return typeof id==="string"&&/^[a-z0-9][a-z0-9_-]{0,63}$/.test(id)&&!builtIns.includes(id)&&!badKeys.has(id)&&! /^(?:firman|builtin|founder|livingtoon|motion-graphics)(?:[-_]|$)/i.test(id);}
  // M11 owns the SFX registry. Its ratified initial allowlist is empty and
  // no executable lookup exists yet. The second argument is trusted unit-test
  // dependency injection only, never style input or a production registry.
  function validateDemoSfx(scene){
    if(!Object.hasOwn(scene,"sfx"))return;
    const cues=scene.sfx;
    if(!Array.isArray(cues)||cues.length>8)fail("SFX: expected array of at most 8 cues");
    let previous=-1;const seen=new Map();
    for(const cue of cues){
      shape(cue,["id","at","gain"]);
      if(typeof cue.id!=="string"||!cue.id.trim())fail("SFX: invalid id");
      if(typeof cue.at!=="number"||!Number.isFinite(cue.at)||cue.at<0||cue.at>scene.duration)fail("SFX: invalid at");
      if(typeof cue.gain!=="number"||!Number.isFinite(cue.gain)||cue.gain<0||cue.gain>1)fail("SFX: invalid gain");
      if(cue.at<previous)fail("SFX: cues must be ordered by at");
      previous=cue.at;
      if(!seen.has(cue.id))seen.set(cue.id,new Set());
      if(seen.get(cue.id).has(cue.at))fail("SFX: duplicate cue");
      seen.get(cue.id).add(cue.at);
      if(typeof testOnlySfxLookup!=="function"||testOnlySfxLookup(cue.id)!==true)fail("SFX: unknown/unregistered SFX id");
    }
  }
  function demoSfxStatus(raw){
    const x=parse(raw);
    const scenes=x.demo.map((s,index)=>({index,status:s.sfx?.length?"COMPLETE":"INCOMPLETE",warning:s.sfx?.length?null:"SFX belum tersedia"}));
    const incomplete=scenes.some(s=>s.status==="INCOMPLETE");
    return {status:incomplete?"INCOMPLETE":"COMPLETE",severity:incomplete?"WARNING":null,warning:incomplete?"SFX belum tersedia":null,scenes};
  }
  function parse(raw){
    const x=strictJSON(raw);
    shape(x,["format","schemaVersion","id","name","sourceMode","prompt","look","finish","colors","pace","mascot","background","tags","demo","metadata","completionMarker"]);
    if(x.format!==format||x.schemaVersion!==schemaVersion||x.completionMarker!==marker)fail("unsupported envelope");
    if(!personalId(x.id))fail("reserved/invalid personal ID");
    str(x.name,120);if(words(x.name)>3)fail("name length");
    one(x.sourceMode,["manual","photo","video"]);
    str(x.prompt,16384);
    // SS1-MOD-01: count linguistic sentence segments, not periods in decimals.
    if(typeof Intl==="undefined"||typeof Intl.Segmenter!=="function")fail("sentence validation unavailable");
    const sentences=[...new Intl.Segmenter("id",{granularity:"sentence"}).segment(x.prompt.trim())];
    if(sentences.length<4||sentences.length>7||sentences.some(s=>!/\p{L}/u.test(s.segment)))fail("prompt must contain 4–7 sentences");
    one(x.look,["2d","3d"]);one(x.finish,["scribble","clean","glossy","glow"]);
    if(!Array.isArray(x.colors)||x.colors.length!==3)fail("three colors required");x.colors.forEach(color);
    one(x.pace,["energik","santai"]);str(x.mascot,4096,0);
    shape(x.background,["paper","dusk","night"]);
    for(const theme of ["paper","dusk","night"]){const b=x.background[theme];shape(b,["top","bottom","pattern"]);color(b.top);color(b.bottom);str(b.pattern,64);if(!patterns.has(b.pattern))fail("unsupported background pattern");}
    if(!Array.isArray(x.tags)||x.tags.length>20)fail("tag limit");x.tags.forEach(t=>str(t,80));if(new Set(x.tags).size!==x.tags.length)fail("duplicate tags");
    if(!Array.isArray(x.demo)||x.demo.length!==limits.scenes)fail("four demo scenes required");
    let total=0;const themes=new Set();
    for(const s of x.demo){shape(s,Object.hasOwn(s??{},"sfx")?["text","emphasis","theme","visual","duration","code","sfx"]:["text","emphasis","theme","visual","duration","code"]);str(s.text,240);if(words(s.text)<3||words(s.text)>9)fail("demo text word count");str(s.emphasis,80);if(words(s.emphasis)!==1)fail("one emphasis word");one(s.theme,["paper","dusk","night"]);themes.add(s.theme);str(s.visual,4096);if(s.duration!==3)fail("demo duration must be 3 seconds");str(s.code,limits.codeBytes);validateDemoSfx(s);total+=bytes(s.code);}
    if(themes.size<2||total>limits.totalCodeBytes)fail("demo diversity/code limit");
    shape(x.metadata,["createdAt","updatedAt"]);date(x.metadata.createdAt);date(x.metadata.updatedAt);if(x.metadata.updatedAt<x.metadata.createdAt)fail("timestamp order");
    // Do not infer visual safety from keywords. Renderer/API review and NO NOSE
    // visual review remain mandatory on the authoritative save boundary.
    return x;
  }
  function quota(plan){return typeof plan==="string"&&Object.hasOwn(quotas,plan)?quotas[plan]:0;}
  function reference(id,ownedIds){
    if(builtIns.includes(id)&&id!=="Otomatis")return id;
    if(personalId(id)&&Array.isArray(ownedIds)&&ownedIds.includes(id))return id;
    return defaultId;
  }
  return Object.freeze({format,schemaVersion,marker,limits,quotas,defaultId,builtIns,personalId,parse,demoSfxStatus,quota,reference,noNose:"NO NOSE: expressive eyes, eyebrows and mouth permitted; no nose, nostrils, dots, lines, protrusions or nose-forming shading. Structural validation is not visual approval."});
}
