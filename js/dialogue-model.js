(function(root,factory){
 const api=factory(root);
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 root.FramecraftDialogueModel=api;
})(globalThis,function(root){
 'use strict';
 const DNA=root.FramecraftCharacterDNA||(typeof require==='function'?require('./character-model.js'):null);
 if(!DNA||typeof DNA.normalizeProjectContract!=='function'||typeof DNA.resolveProjectReference!=='function'||!DNA.limits)throw new Error('Dialogue model requires M20 Character DNA.');
 const LIMITS=Object.freeze({rawBytes:DNA.limits.rawBytes,depth:DNA.limits.depth,nodes:DNA.limits.nodes,stringBytes:DNA.limits.stringBytes,aggregateStringBytes:DNA.limits.aggregateStringBytes,objectMembers:DNA.limits.objectMembers,arrayItems:DNA.limits.arrayItems});
 const BAD=new Set(['__proto__','prototype','constructor']),ID=/^[a-z0-9][a-z0-9_-]{0,63}$/,OPAQUE=/^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/,LANG=/^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/;
 function fail(message,code){const e=new Error('Dialogue: '+message);e.code=code||'DIALOGUE_INVALID';throw e;}
 function utf8(s){if(typeof s!=='string')fail('string expected');let n=0;for(const c of s){const p=c.codePointAt(0);if(p>=0xd800&&p<=0xdfff)fail('invalid Unicode surrogate');n+=p<=127?1:p<=2047?2:p<=65535?3:4;}return n;}
 function strictJSON(raw,maxArray){
  if(typeof raw!=='string'||utf8(raw)>LIMITS.rawBytes)fail('raw JSON limit exceeded');
  if(raw.charCodeAt(0)===0xfeff)fail('UTF-8 BOM is not accepted');
  const arrayLimit=maxArray||LIMITS.arrayItems;let i=0,nodes=0,aggregate=0;
  const st=/"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y,nt=/-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
  function ws(){while(i<raw.length&&/[ \r\n\t]/.test(raw[i]))i++;}
  function string(){st.lastIndex=i;const m=st.exec(raw);if(!m)fail('malformed JSON string');i=st.lastIndex;const v=JSON.parse(m[0]),z=utf8(v);if(z>LIMITS.stringBytes)fail('string limit exceeded');aggregate+=z;if(aggregate>LIMITS.aggregateStringBytes)fail('aggregate string limit exceeded');return v;}
  function value(depth){
   if(depth>LIMITS.depth||++nodes>LIMITS.nodes)fail('JSON complexity limit exceeded');ws();const ch=raw[i];
   if(ch==='{'){i++;ws();const o=Object.create(null),seen=new Set();let members=0;if(raw[i]==='}'){i++;return o;}for(;;){ws();const k=string();if(++members>LIMITS.objectMembers)fail('object member limit exceeded');if(BAD.has(k)||seen.has(k))fail('duplicate or unsafe object key');seen.add(k);ws();if(raw[i++]!==':')fail('expected colon');o[k]=value(depth+1);ws();const end=raw[i++];if(end==='}')return o;if(end!==',')fail('expected comma');}}
   if(ch==='['){i++;ws();const a=[];if(raw[i]===']'){i++;return a;}for(;;){if(a.length>=arrayLimit)fail('array item limit exceeded');a.push(value(depth+1));ws();const end=raw[i++];if(end===']')return a;if(end!==',')fail('expected comma');}}
   if(ch==='"')return string();
   for(const [t,v] of [['true',true],['false',false],['null',null]])if(raw.startsWith(t,i)){i+=t.length;return v;}
   nt.lastIndex=i;const m=nt.exec(raw);if(!m)fail('invalid JSON value');i=nt.lastIndex;const v=Number(m[0]);if(!Number.isFinite(v)||Object.is(v,-0))fail('non-finite or non-canonical number');return v;
  }
  const out=value(1);ws();if(i!==raw.length)fail('trailing JSON content');return out;
 }
 function shape(v,keys,label){if(!v||typeof v!=='object'||Array.isArray(v))fail(label+' must be an object');const a=Object.keys(v).sort(),b=keys.slice().sort();if(a.length!==b.length||a.some((x,i)=>x!==b[i]))fail(label+' has missing or unknown fields');}
 function text(v,label){if(typeof v!=='string'||utf8(v)>LIMITS.stringBytes||!v.trim()||/[\u0000-\u001f\u007f]/.test(v))fail(label+' is invalid');return v;}
 function id(v,label){if(typeof v!=='string'||!ID.test(v)||BAD.has(v))fail(label+' is invalid');return v;}
 function opaque(v,label){if(typeof v!=='string'||!OPAQUE.test(v)||BAD.has(v))fail(label+' is invalid');return v;}
 function language(v,label){if(typeof v!=='string'||!LANG.test(v))fail(label+' must be a BCP-47 language tag');return v;}
 function positive(v,label){if(!Number.isSafeInteger(v)||v<1)fail(label+' must be a positive safe integer');return v;}
 function freeze(v){if(v&&typeof v==='object'&&!Object.isFrozen(v)){for(const k of Object.keys(v))freeze(v[k]);Object.freeze(v);}return v;}
 function projectRefs(raw){const refs=strictJSON(raw);if(!Array.isArray(refs))fail('project Character DNA refs must be an array');return DNA.normalizeProjectContract(JSON.stringify({characterRefs:refs,characterStylePairs:[]})).characterRefs;}
 function projectScenes(raw){
  const values=strictJSON(raw,200);if(!Array.isArray(values)||!values.length||values.length>200)fail('project scene context is invalid');
  const seen=new Set(),out=[];for(const s of values){shape(s,['id','duration'],'project scene');const sceneId=opaque(s.id,'scene id');if(seen.has(sceneId))fail('duplicate project scene id');if(typeof s.duration!=='number'||!Number.isFinite(s.duration)||s.duration<1||s.duration>120)fail('scene duration is invalid');seen.add(sceneId);out.push({id:sceneId,durationMs:s.duration*1000});}return out;
 }
 function voice(v){
  shape(v,['id','source','providerId','voiceId','modelId','language','settingsRevision'],'voice assignment');
  const profileId=id(v.id,'voice profile id');if(v.source!=='manual'&&v.source!=='provider')fail('voice source is invalid');
  const voiceId=opaque(v.voiceId,'voice id'),locale=language(v.language,'voice language'),revision=positive(v.settingsRevision,'voice settings revision');
  let providerId=null,modelId=null;if(v.source==='manual'){if(v.providerId!==null||v.modelId!==null)fail('manual voice cannot carry provider/model identifiers');}
  else{providerId=opaque(v.providerId,'provider id');modelId=opaque(v.modelId,'model id');}
  return {id:profileId,source:v.source,providerId,voiceId,modelId,language:locale,settingsRevision:revision};
 }
 function participant(v,refs){
  shape(v,['characterRef','voice'],'dialogue participant');shape(v.characterRef,['id','assetVersion'],'participant Character DNA ref');
  const characterId=id(v.characterRef.id,'character id'),assetVersion=positive(v.characterRef.assetVersion,'character asset version');
  if(!refs.some(r=>r.id===characterId&&r.assetVersion===assetVersion))fail('participant must reference an exact project-pinned Character DNA version');
  return {characterRef:{id:characterId,assetVersion},voice:voice(v.voice)};
 }
 function line(v,scenes,characterIds){
  shape(v,['id','sceneId','order','speakerCharacterId','text','language','pauseBeforeMs'],'dialogue line');
  const lineId=id(v.id,'dialogue line id'),sceneId=opaque(v.sceneId,'dialogue scene id'),scene=scenes.get(sceneId);
  if(!scene)fail('dialogue line references an unknown project scene');
  const order=positive(v.order,'dialogue line order'),speaker=id(v.speakerCharacterId,'dialogue speaker id');
  if(!characterIds.has(speaker))fail('dialogue speaker is not one of the two participants');
  const body=text(v.text,'dialogue line text'),locale=language(v.language,'dialogue line language');
  if(!Number.isSafeInteger(v.pauseBeforeMs)||v.pauseBeforeMs<0||v.pauseBeforeMs>scene.durationMs)fail('pauseBeforeMs is outside the scene duration');
  return {id:lineId,sceneId,order,speakerCharacterId:speaker,text:body,language:locale,pauseBeforeMs:v.pauseBeforeMs};
 }
 function normalizeProjectDialogue(raw,refsRaw,scenesRaw){
  const v=strictJSON(raw);shape(v,['format','schemaVersion','language','participants','lines'],'dialogue project');
  if(v.format!=='framecraft.dialogue'||v.schemaVersion!==1)fail('unsupported dialogue format or schemaVersion');
  const locale=language(v.language,'dialogue language'),refs=projectRefs(refsRaw),sceneList=projectScenes(scenesRaw),sceneMap=new Map(sceneList.map((s,i)=>[s.id,{...s,index:i}]));
  if(!Array.isArray(v.participants)||v.participants.length!==2)fail('exactly two dialogue participants are required');
  const participants=v.participants.map(p=>participant(p,refs)),characterIds=new Set(),profileIds=new Set(),voiceKeys=new Set();
  for(const p of participants){const cid=p.characterRef.id,w=p.voice;if(characterIds.has(cid))fail('dialogue participants must be two distinct Character IDs');characterIds.add(cid);if(profileIds.has(w.id))fail('each character requires a distinct voice profile id');profileIds.add(w.id);const key=w.source+'|'+(w.providerId||'')+'|'+w.voiceId+'|'+(w.modelId||'');if(voiceKeys.has(key))fail('each character requires a distinct voice identity');voiceKeys.add(key);}
  if(!Array.isArray(v.lines)||v.lines.length<2||v.lines.length>LIMITS.arrayItems)fail('dialogue requires 2 or more bounded lines');
  const lines=[],lineIds=new Set(),speakers=new Set(),states=new Map();let previousScene=-1;
  for(const rawLine of v.lines){const l=line(rawLine,sceneMap,characterIds),s=sceneMap.get(l.sceneId);if(s.index<previousScene)fail('dialogue lines must follow project scene order');previousScene=s.index;const state=states.get(l.sceneId)||{next:1,last:null};if(l.order!==state.next)fail('dialogue line order must be contiguous from 1 within each scene');if(state.last===l.speakerCharacterId)fail('dialogue turns must alternate between the two characters');if(lineIds.has(l.id))fail('duplicate dialogue line id');lineIds.add(l.id);speakers.add(l.speakerCharacterId);state.next++;state.last=l.speakerCharacterId;states.set(l.sceneId,state);lines.push(l);}
  if(speakers.size!==2)fail('both dialogue participants must speak at least once');
  return freeze({format:'framecraft.dialogue',schemaVersion:1,language:locale,participants,lines});
 }
 function assertCharacterAuthority(raw,refsRaw,scenesRaw){
  const dialogue=normalizeProjectDialogue(raw,refsRaw,scenesRaw),refs=projectRefs(refsRaw);
  for(const p of dialogue.participants){const r=refs.find(x=>x.id===p.characterRef.id&&x.assetVersion===p.characterRef.assetVersion);const resolution=DNA.resolveProjectReference(JSON.stringify(r));if(!resolution||resolution.allowed!==true)fail('M20 Character DNA authority is unavailable; dialogue execution is denied','DIALOGUE_AUTHORITY_UNAVAILABLE');}
  return dialogue;
 }
 return Object.freeze({format:'framecraft.dialogue',schemaVersion:1,limits:LIMITS,limitsStatus:DNA.limitsStatus,normalizeProjectDialogue,assertCharacterAuthority});
});
