'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DNA = require('../../../js/character-model.js');

function asset(id, owner='alice', version=1) {
  return {
    format: 'framecraft.character', schemaVersion: 1, id, assetVersion: version,
    name: 'Sample Character ' + id,
    sourceClass: 'personal', owner, namespace: 'personal:' + owner,
    license: {id:'custom-license',version:'1',reference:'license:custom-v1'},
    dna: {
      silhouette:'Rounded head, compact torso, tapered limbs',
      proportions:{headToBody:3.2,torsoToLegs:0.8,shoulderToHip:1.1,armToTorso:0.9},
      anatomy:{hands:'Hands with clear palm structure',fingers:'Five fingers per hand',wrists:'Continuous narrow wrists'},
      face:{eyes:'Large expressive eyes',eyebrows:'Soft curved brows',mouth:'Small expressive mouth',expressionNotes:'No additional facial protrusion'},
      clothingAccessories:['Blue jacket','Simple boots'],
      palette:['#123456','#ABCDEF'], personality:'Curious and thoughtful',
      actingStyle:'Eye-led gestures with deliberate holds',
      poses:['Neutral standing','Three-quarter turn'],
      expressions:['Calm','Surprised'], references:[]
    },
    rig:{id:'rig-2d-basic',version:1,type:'2d articulated',contractVersion:'2d-rig/1',parameters:{arm_bend:0.5,hand_mode:'five-finger'}},
    dependencies:[]
  };
}
function raw(value) { return JSON.stringify(value); }

test('canonical Character DNA parses and serializes deterministically', () => {
  const input = asset('char_alice_1');
  const parsed = DNA.parse(raw(input));
  assert.equal(parsed.format, 'framecraft.character');
  assert.equal(parsed.schemaVersion, 1);
  assert.equal(parsed.assetVersion, 1);
  assert.equal(DNA.serialize(parsed), raw(parsed));
  assert.ok(Object.isFrozen(parsed));
  assert.ok(Object.isFrozen(parsed.dna));
});

test('Character DNA remains separate from Style Studio entities', () => {
  const character = asset('char_alice_1');
  const style = {format:'framecraft.style',schemaVersion:1,id:'personal-style-a',name:'Style A',dna:{palette:['#FFFFFF']}};
  const characterBefore = raw(character), styleBefore = raw(style);
  const pair = DNA.createComposition(raw(character), raw(style));
  assert.equal(pair.format, 'framecraft.character-style-pair');
  assert.equal(pair.characterId, character.id);
  assert.equal(pair.styleRef.id, style.id);
  assert.equal(Object.hasOwn(character, 'style'), false);
  assert.equal(Object.hasOwn(pair, 'dna'), false);
  assert.equal(Object.hasOwn(pair, 'style'), false);
  assert.equal(raw(character), characterBefore);
  assert.equal(raw(style), styleBefore);
});

test('2 character × 3 style matrix composes without mutating either source', () => {
  const characters = [asset('char_alice_1'), asset('char_bob_1','bob')];
  const styles = ['livingtoon-classic@2','livingtoon-cinematic@2','motion-graphics@1'];
  const before = characters.map(raw);
  const pairs = characters.flatMap(character => styles.map(style => DNA.createComposition(raw(character), style)));
  assert.equal(pairs.length, 6);
  for (const character of characters) assert.equal(pairs.filter(pair => pair.characterId === character.id).length, 3);
  for (const style of styles) assert.equal(pairs.filter(pair => pair.styleRef.id === style).length, 2);
  assert.deepEqual(characters.map(raw), before);
  assert.ok(pairs.every(Object.isFrozen));
});

test('strict validation rejects unsupported schema, unknown fields, duplicate and prototype keys', () => {
  const base = asset('char_alice_1');
  assert.throws(() => DNA.validate(raw({...base,schemaVersion:2})), /unsupported format or schemaVersion/);
  assert.throws(() => DNA.validate(raw({...base,style:'livingtoon-classic@2'})), /missing or unknown fields/);
  assert.throws(() => DNA.parse('{"format":"framecraft.character","format":"framecraft.character"}'), /duplicate or unsafe object key/);
  assert.throws(() => DNA.parse('{"__proto__":{}}'), /duplicate or unsafe object key/);
  assert.throws(() => DNA.validate(raw({...base,dna:{...base.dna,anatomy:{...base.dna.anatomy,fingers:42}}})), /fingers descriptor/);
  assert.throws(() => DNA.validate(raw({...base,owner:''})), /owner is invalid/);
  assert.throws(() => DNA.validate(raw({...base,namespace:'https://example.com'})), /opaque identifier/);
  assert.throws(() => DNA.parse('\uFEFF' + raw(base)), /BOM/);
});

test('strict validation rejects cycles, oversize arrays and unsafe objects', () => {
  const base = asset('char_alice_1');
  const cyclic = asset('char_alice_1'); cyclic.dna.references.push(cyclic);
  assert.throws(() => DNA.validate(cyclic), /primitive JSON/);
  assert.throws(() => DNA.validate(raw({...base,dna:{...base.dna,poses:Array(129).fill('pose')}})), /array item limit/);
  const unsafe = Object.create({polluted:true}); Object.assign(unsafe, base);
  assert.throws(() => DNA.validate(unsafe), /primitive JSON/);
  assert.throws(() => DNA.parse(' '.repeat(DNA.limits.rawBytes + 1)), /raw limit/);
});

test('proposed resource envelope is checked at N-1, N and N+1 but remains unratified', () => {
  const L = DNA.limits;
  assert.equal(DNA.limitsStatus, 'PROPOSED_NOT_RATIFIED');
  const base = asset('char_alice_1');
  const rawBase = raw(base);
  for (const target of [L.rawBytes - 1, L.rawBytes]) {
    const padded = rawBase + ' '.repeat(target - rawBase.length);
    assert.equal(DNA.parse(padded).id, base.id);
  }
  assert.throws(() => DNA.parse(rawBase + ' '.repeat(L.rawBytes + 1 - rawBase.length)), /raw limit/);
  for (const length of [L.stringBytes - 1, L.stringBytes]) {
    assert.equal(DNA.validate(raw({...base,license:{...base.license,reference:'a'.repeat(length)}})).license.reference.length, length);
  }
  assert.throws(() => DNA.validate(raw({...base,license:{...base.license,reference:'a'.repeat(L.stringBytes + 1)}})), /string limit/);
  for (const count of [L.arrayItems - 1, L.arrayItems]) {
    assert.equal(DNA.validate(raw({...base,dna:{...base.dna,palette:Array(count).fill('#AABBCC')}})).dna.palette.length, count);
  }
  assert.throws(() => DNA.validate(raw({...base,dna:{...base.dna,poses:Array(L.arrayItems + 1).fill('pose')}})), /array item limit/);
  for (const count of [L.objectMembers - 1, L.objectMembers]) {
    const parameters = Object.fromEntries(Array.from({length:count},(_,i)=>['p'+i,i]));
    assert.throws(() => DNA.validate(raw({...base,rig:{...base.rig,parameters}})), /unsupported rig parameter/);
  }
  const tooManyParameters = Object.fromEntries(Array.from({length:L.objectMembers + 1},(_,i)=>['p'+i,i]));
  assert.throws(() => DNA.validate(raw({...base,rig:{...base.rig,parameters:tooManyParameters}})), /object member limit/);
  function nestedArrays(layers) { let value = null; for (let i=0;i<layers;i++) value=[value]; return value; }
  for (const layers of [L.depth - 3, L.depth - 2]) assert.throws(() => DNA.parse(raw({...base,extra:nestedArrays(layers)})), /missing or unknown fields/);
  assert.throws(() => DNA.parse(raw({...base,extra:nestedArrays(L.depth - 1)})), /complexity limit/);
  function countNodes(value) {
    if (Array.isArray(value)) return 1 + value.reduce((n,item)=>n+countNodes(item),0);
    if (value && typeof value === 'object') return 1 + Object.values(value).reduce((n,item)=>n+countNodes(item),0);
    return 1;
  }
  function withNodeCount(target) {
    const value = {...base,extra:Object.fromEntries(Array.from({length:L.objectMembers},(_,i)=>['x'+i,[]]))};
    let remaining = target - countNodes(value);
    for (const array of Object.values(value.extra)) {
      const take = Math.min(L.arrayItems, remaining);
      array.push(...Array(take).fill(null));
      remaining -= take;
    }
    assert.equal(remaining,0);
    return value;
  }
  for (const target of [L.nodes - 1, L.nodes]) assert.throws(() => DNA.parse(raw(withNodeCount(target))), /missing or unknown fields/);
  assert.throws(() => DNA.parse(raw(withNodeCount(L.nodes + 1))), /complexity limit/);
  function stringBytes(value) {
    if (typeof value === 'string') return Buffer.byteLength(value,'utf8');
    if (Array.isArray(value)) return value.reduce((n,item)=>n+stringBytes(item),0);
    if (value && typeof value === 'object') return Object.entries(value).reduce((n,[key,item])=>n+Buffer.byteLength(key,'utf8')+stringBytes(item),0);
    return 0;
  }
  function withStringBytes(target) {
    const value = {...base,extra:[]};
    let remaining = target - stringBytes(value);
    while (remaining > 0) { const size = Math.min(L.stringBytes,remaining); value.extra.push('é'.repeat(Math.floor(size/2)) + 's'.repeat(size%2)); remaining -= size; }
    return value;
  }
  for (const target of [L.aggregateStringBytes - 1, L.aggregateStringBytes]) assert.throws(() => DNA.parse(raw(withStringBytes(target))), /missing or unknown fields/);
  assert.throws(() => DNA.parse(raw(withStringBytes(L.aggregateStringBytes + 1))), /aggregate string limit/);
  // Valid multibyte names and opaque metadata spread across separate dependencies.
  for (const delta of [-1,0,1]) {
    const value = {...base,name:'é'.repeat(60),dependencies:Array.from({length:10},(_,i)=>({
      id:'dep_'+i, version:1, kind:'asset', namespace:''
    }))};
    const target=L.aggregateStringBytes+delta;
    let remaining=target-stringBytes(value);
    for (let i=0;i<10;i++) {
      const size=Math.floor(remaining/(10-i));
      value.dependencies[i].namespace='a'.repeat(size);
      remaining-=size;
    }
    assert.equal(stringBytes(value),target);
    for (const fn of ['parse','validate','serialize']) {
      if (delta===1) assert.throws(()=>DNA[fn](raw(value)),/aggregate string limit/);
      else assert.ok(DNA[fn](raw(value)));
    }
  }
  for (const count of [L.graphNodes - 1, L.graphNodes]) {
    const nodes = Array.from({length:count},(_,i)=>({id:'node_'+i,version:1,namespace:'personal:alice',dependencies:[]}));
    assert.equal(DNA.validateDependencyGraph(raw(nodes)).length,count);
  }
  const tooManyNodes = Array.from({length:L.graphNodes+1},(_,i)=>({id:'node_'+i,version:1,namespace:'personal:alice',dependencies:[]}));
  assert.throws(() => DNA.validateDependencyGraph(raw(tooManyNodes)), /array item limit/);
  function graphWithEdges(target) {
    const nodes = Array.from({length:73},(_,i)=>({id:'node_'+i,version:1,namespace:'personal:alice',dependencies:[]}));
    let remaining = target;
    for (let source=0;source<8 && remaining>0;source++) {
      for (let destination=8;destination<72 && remaining>0;destination++) {
        nodes[source].dependencies.push({id:'node_'+destination,version:1,kind:'asset',namespace:'personal:alice'});
        remaining--;
      }
    }
    if (remaining>0) { nodes[8].dependencies.push({id:'node_72',version:1,kind:'asset',namespace:'personal:alice'}); remaining--; }
    assert.equal(remaining,0);
    return nodes;
  }
  for (const count of [L.graphEdges - 1, L.graphEdges]) assert.equal(DNA.validateDependencyGraph(raw(graphWithEdges(count))).length,73);
  assert.throws(() => DNA.validateDependencyGraph(raw(graphWithEdges(L.graphEdges + 1))), /edge limit/);
});

test('dependency graph rejects missing nodes and cycles', () => {
  const a = {id:'char_a',version:1,namespace:'personal:alice',dependencies:[{id:'char_missing',version:1,kind:'character',namespace:'personal:alice'}]};
  assert.throws(() => DNA.validateDependencyGraph(raw([a])), /missing dependency/);
  const nodeA = {id:'char_a',version:1,namespace:'personal:alice',dependencies:[{id:'char_b',version:1,kind:'character',namespace:'personal:alice'}]};
  const nodeB = {id:'char_b',version:1,namespace:'personal:alice',dependencies:[{id:'char_a',version:1,kind:'character',namespace:'personal:alice'}]};
  assert.throws(() => DNA.validateDependencyGraph(raw([nodeA,nodeB])), /cycle/);
  assert.throws(() => DNA.validateDependencyGraph(raw([nodeA,nodeA])), /duplicate dependency graph node/);
  assert.throws(() => DNA.validateDependencyGraph(raw([{...nodeA,dependencies:[...nodeA.dependencies,...nodeA.dependencies]}])), /duplicate dependency graph edge/);
  assert.throws(() => DNA.validateDependencyGraph(raw([{...nodeA,dependencies:nodeB.dependencies}])), /self dependency/);
});

test('project pinning preserves legacy projects and enforces exact versions', () => {
  const legacy = {version:4,name:'Legacy',scenes:[]};
  assert.equal(DNA.normalizeProjectContract(raw(legacy)), null);
  const character = asset('char_alice_1');
  const original = {version:4,name:'Project',scenes:[]};
  const pinned = DNA.addCharacterReference(raw(original), raw(character));
  assert.equal(Object.hasOwn(original,'characterRefs'), false);
  assert.equal(pinned.characterRefs[0].assetVersion, 1);
  const paired = DNA.addStylePair(pinned, raw(character), 'livingtoon-classic@2');
  assert.equal(paired.characterStylePairs.length, 1);
  assert.equal(DNA.validateProjectContract(paired), true);
  assert.throws(() => DNA.normalizeProjectContract(raw({...paired,characterStylePairs:[{...paired.characterStylePairs[0],assetVersion:2}]})), /missing or unpinned/);
  assert.throws(() => DNA.normalizeProjectContract(raw({...paired,characterRefs:[]})), /missing or unpinned/);
});

test('pinned asset resolution never silently substitutes a newer revision', () => {
  const character = asset('char_alice_1', 'alice', 1);
  const reference = DNA.createProjectReference(raw(character));
  assert.equal(DNA.resolveProjectReference(reference).status, 'unavailable');
  let calls = 0;
  for (const offer of [null, character, ...['id','assetVersion','namespace','owner','sourceClass','rig','dependencies'].map(k=>({...character,[k]:null}))]) {
    const result = DNA.resolveProjectReference(reference, () => { calls++; return offer; });
    assert.equal(result.status,'unavailable');
    assert.equal(Object.hasOwn(result,'asset'),false);
  }
  DNA.resolveProjectReference(reference, () => { calls++; throw Error(); });
  assert.throws(()=>DNA.resolveProjectReference('{}'));
  assert.equal(calls,0);


});

test('owner, official and marketplace access remain denied without trusted authority', () => {
  const personal = asset('char_alice_1');
  const official = {...asset('char_official_1'),sourceClass:'official',owner:'framecraft',namespace:'official'};
  const marketplace = {...asset('char_market_1'),sourceClass:'owned_marketplace',namespace:'marketplace:publisher_a'};
  for (const candidate of [personal, official, marketplace]) {

    for (const action of ['read','use','modify','revise','delete']) {
      const claims = {verified:true,ownerId:candidate.owner,namespace:candidate.namespace,officialCatalogVerified:true,entitlementVerified:true,permissions:[action]};
      for (const context of [undefined,claims,{...claims,ownerId:'stranger',license:'full'}]) {
        const decision = DNA.authorize(raw(candidate),action,context);
        assert.equal(decision.allowed,false);
        assert.equal(decision.status,'authority-unavailable');
      }
    }
  }
});

test('NO NOSE schema excludes nose fields and rejects explicit descriptors', () => {
  const character = asset('char_alice_1');
  assert.equal(DNA.noNoseStatus(raw(character)).status, 'REVIEW_REQUIRED');
  assert.throws(() => DNA.validate(raw({...character,dna:{...character.dna,face:{...character.dna.face,nose:'small'}}})), /missing or unknown fields/);
  assert.throws(() => DNA.validate(raw({...character,dna:{...character.dna,face:{...character.dna.face,expressionNotes:'visible nose protrusion'}}})), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  assert.throws(() => DNA.validate(raw({...character,rig:{...character.rig,parameters:{nose_offset:0.2}}})), /rig parameter key is invalid/);
  assert.throws(() => DNA.validate(raw({...character,dna:{...character.dna,face:{...character.dna.face,eyes:'eyes with nasal bridge'}}})), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  for (const descriptor of ['hidung', 'moncong', 'noseOffset', 'nasalBridge']) assert.throws(() => DNA.validate(raw({...character,dna:{...character.dna,face:{...character.dna.face,expressionNotes:descriptor}}})), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  for (const key of ['noseOffset', 'hidung_offset', 'moncong']) assert.throws(() => DNA.validate(raw({...character,rig:{...character.rig,parameters:{[key]:0.2}}})), error => error.code === 'CHARACTER_DNA_NO_NOSE');
});

test('expression DNA requires at least two distinct expression descriptors', () => {
  const character = asset('char_alice_1');
  assert.throws(() => DNA.validate(raw({...character,dna:{...character.dna,expressions:['Calm']}})), /at least two distinct expression descriptors/);
});

test('server actions fail closed and never report fake success without backend', () => {
  assert.equal(DNA.server.status, 'belum tersedia');
  for (const action of ['save','load','upload','generate','enqueue','revise','remove']) {
    assert.throws(() => DNA.server[action](), error => error.code === 'CHARACTER_BACKEND_UNAVAILABLE');
  }
});

const source = fs.readFileSync(path.join(__dirname,'../../../js/character-model.js'),'utf8');
const projectModel = fs.readFileSync(path.join(__dirname,'../../../js/project-model.js'),'utf8');

test('public inputs reject foreign objects without getter, method, coercion or Proxy traps', () => {
  let calls = 0;
  const hit = () => { calls++; throw Error('caller executed'); };
  const deny = fn => assert.throws(fn, e => e.code === 'CHARACTER_DNA_INVALID');
  const good = DNA.parse(raw(asset('char_a')));
  const project = DNA.addCharacterReference('{}',good);
  for (const mutate of [
    a => Object.defineProperty(a,'0',{get:hit,enumerable:true}),
    a => Object.defineProperty(a,'map',{get:hit}),
    a => Object.defineProperty(a,'map',{value:hit}),
    a => { a[Symbol()] = true; }, a => { a.extra = true; },
    a => { delete a[0]; }, a => Object.setPrototypeOf(a,{map:hit})
  ]) {
    const a = ['Calm','Happy'];
    mutate(a);
    const value = asset('char_a');
    value.dna.expressions = a;
    deny(()=>DNA.validate(value));
    deny(()=>DNA.serialize(value));
    deny(()=>DNA.validateDependencyGraph(a));
    for (const key of ['characterRefs','characterStylePairs']) deny(()=>DNA.normalizeProjectContract({...project,[key]:a}));
    assert.equal(calls,0);
  }
  for (const trap of ['getPrototypeOf','ownKeys','getOwnPropertyDescriptor','get','has']) {
    for (const target of [{},[]]) for (const throwing of [true,false]) {
      const {proxy,revoke} = Proxy.revocable(target,{[trap](...args) {
        if (throwing) hit();
        calls++;
        return Reflect[trap](...args);
      }});
      for (const revoked of [false,true]) {
        if (revoked) revoke();
        const candidate = asset('char_a');
        candidate.dna.face = proxy;
        for (const fn of ['parse','validate','serialize','normalizeProjectContract','validateProjectContract','normalizeCharacterReference','createProjectReference','normalizeStyleReference','validateDependencyGraph','resolveProjectReference','noNoseStatus','authorize','addCharacterReference','addStylePair','createComposition']) deny(()=>DNA[fn](proxy));
        deny(()=>DNA.createComposition(good,proxy));
        deny(()=>DNA.addCharacterReference(project,proxy));
        deny(()=>DNA.addStylePair(project,good,proxy));
        deny(()=>DNA.validate(candidate));
        assert.equal(calls,0);
      }
    }
  }
  assert.ok(Object.isFrozen(good.dna.expressions));
  assert.notEqual(DNA.validate(good).dna.expressions,good.dna.expressions);
  assert.doesNotMatch(source,/localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|WebSocket|eval\s*\(|new Function|Math\.random|Date\.now/);
});

test('visual vocabulary rejects indirect instructions, unknown slots and active rig semantics', () => {
  for (const text of ['dua lubang kecil pada tonjolan di antara mata dan mulut','two small holes on a protrusion between the eyes and mouth','central shadow']) {
    for (const edit of [
      a=>a.dna.face.expressionNotes=text, a=>a.dna.silhouette=text,
      a=>a.dna.actingStyle=text, a=>a.dna.poses[0]=text,
      a=>a.dna.expressions.push(text), a=>a.rig.parameters.hand_mode=text
    ]) {
      const a = asset('char_a');
      edit(a);
      for (const fn of ['parse','validate','serialize']) assert.throws(()=>DNA[fn](raw(a)));
    }
  }
  for (const text of ['../rig','/tmp/file','data:abc','callback()','<svg>','onload','javascript:alert(1)']) {
    const a = asset('char_a');
    a.rig.type = text;
    assert.throws(()=>DNA.validate(raw(a)));
    assert.throws(()=>DNA.validateDependencyGraph(raw([{id:'a',version:1,namespace:'x',dependencies:[{id:'b',version:1,namespace:'x',kind:text}]},{id:'b',version:1,namespace:'x',dependencies:[]}])),/token|URL/);
  }
  const a = asset('char_a');
  for (const key of ['nose','nostril','hidung','moncong','noseWidth','nose_width']) {
    assert.throws(()=>DNA.validate(raw({...a,dna:{...a.dna,face:{...a.dna.face,[key]:1}}})));
  }
  for (const expressions of [[],['Happy'],['Calm','Calm']]) {
    a.dna.expressions=expressions;
    assert.throws(()=>DNA.validate(raw(a)));
  }
  a.dna.expressions=['Calm','Happy','Surprised'];
  a.rig.type='unknown';
  assert.deepEqual(DNA.parse(DNA.serialize(raw(a))).dna.expressions,a.dna.expressions);
  assert.equal(DNA.compatibility,'unavailable');
});

test('UUID v4 candidate only, forced collision never replaces a pin or saves', () => {
  const UUID = '12345678-1234-4234-8234-123456789abc';
  for (const randomUUID of [undefined,()=>null,()=>123,()=> 'x',()=>UUID.replace('4234','1234'),()=>{throw Error();}]) {
    const ctx = {crypto:{randomUUID}};
    vm.runInNewContext(source,ctx);
    assert.throws(()=>ctx.FramecraftCharacterDNA.newAssetId(),e=>e.code==='CHARACTER_ID_UNAVAILABLE');
  }
  const ctx = {crypto:{randomUUID:()=>UUID}};
  vm.runInNewContext(source,ctx);
  const id = ctx.FramecraftCharacterDNA.newAssetId();
  assert.equal(id,'char_'+UUID);
  assert.equal(ctx.FramecraftCharacterDNA.newAssetId(),id);
  const a=asset(id), p=DNA.addCharacterReference('{}',raw(a)), before=raw(p);
  for (const other of [a,{...a,name:'Changed'},{...a,owner:'x'}]) {
    assert.throws(()=>DNA.addCharacterReference(p,raw(other)),/already pins/);
    assert.throws(()=>DNA.server.save(other),e=>e.code==='CHARACTER_BACKEND_UNAVAILABLE');
  }
  assert.throws(()=>DNA.addStylePair(p,raw({...a,owner:'x'}),'style'));
  assert.equal(raw(p),before);
});

test('aggregate UTF-8 budget applies across graph vertices before traversal', () => {
  for (const delta of [-1,0,1]) {
    const nodes = Array.from({length:10},(_,i)=>({id:'v'+i,namespace:'x',version:1,dependencies:[]}));
    const overhead = nodes.reduce((n,item)=>n+Object.keys(item).join('').length+item.id.length,0);
    let remaining=DNA.limits.aggregateStringBytes+delta-overhead;
    for (let i=0;i<nodes.length;i++) {
      const size=Math.floor(remaining/(nodes.length-i));
      nodes[i].namespace='x'.repeat(size);
      remaining-=size;
    }
    if (delta>0) assert.throws(()=>DNA.validateDependencyGraph(raw(nodes)),/aggregate string limit/);
    else assert.equal(DNA.validateDependencyGraph(raw(nodes)).length,10);
  }
});

test('M02 actual raw parser, pack and normalize reject duplicates before project replacement', () => {
  const ctx = vm.createContext({engines:['x'],ratios:['16:9'],styles:['x'],uid:()=> 'id',pick:(_,v)=>v||'x',str:(v,d='')=>typeof v==='string'?v:d,clamp:(n,a,b)=>Math.max(a,Math.min(b,n))});
  vm.runInContext(source+'\n'+projectModel,ctx);
  const legacy={version:4,scenes:[{id:'s',code:'{"a":1,"a":2}'}]};
  const a=raw(asset('char_a'));
  const p=DNA.addStylePair(DNA.addCharacterReference(raw(legacy),a),a,'style');
  const original=raw(p);
  const compact={...p,sharedStorageVersion:1,sharedSources:[]};
  assert.equal(ctx.parseProjectRaw(raw(compact)).characterRefs[0].id,'char_a');
  const restored=ctx.parseProjectRaw(ctx.serializeProject(ctx.parseProjectRaw(original)));
  assert.equal(raw(restored.characterRefs),raw(p.characterRefs));
  assert.equal(raw(restored.characterStylePairs),raw(p.characterStylePairs));
  assert.equal(Object.hasOwn(ctx.parseProjectRaw(raw(legacy)),'characterRefs'),false);
  assert.throws(()=>ctx.parseProjectRaw(new Proxy({},{get(){throw Error('trap');}})),/Backup/);
  for (const key of ['characterRefs','characterStylePairs','owner','styleRef','id']) {
    const quoted=raw(key), escaped='"\\u'+key.charCodeAt(0).toString(16).padStart(4,'0')+key.slice(1)+'"';
    for (const [k1,k2] of [[quoted,quoted],[quoted,escaped],[escaped,quoted]]) for (const v of ['null','1']) {
      const start=key==='id'?original.indexOf('"styleRef"'):0;
      const bad=original.slice(0,start)+original.slice(start).replace(quoted+':',k1+':null,'+k2+':'+v+',"other":');
      assert.throws(()=>ctx.parseProjectRaw(bad),/duplikat/);
      assert.equal(ctx.rawProjectPreserved(bad,restored),false);
    }
  }
  assert.equal(ctx.decodeProjectRaw('{"a":{"id":1},"b":{"id":2}}').b.id,2);
});

test('F-02 M02 rejects foreign roots without inspecting any part of their graph', () => {
  const ctx=vm.createContext({engines:['x'],ratios:[],styles:['x'],uid:()=> 'id',pick:(_,v)=>v||'x',
    str:(v,d='')=>typeof v==='string'?v:d,clamp:Number});
  vm.runInContext(source+'\n'+projectModel,ctx);
  const local=ctx.parseProjectRaw('{"scenes":[{"code":"legacy"}]}');
  const traps=['apply','construct','defineProperty','deleteProperty','get','getOwnPropertyDescriptor',
    'getPrototypeOf','has','isExtensible','ownKeys','preventExtensions','set','setPrototypeOf'];
  let hits=0;
  const touched=()=>{hits++;throw Error('foreign hook');};
  const handler=Object.fromEntries(traps.map(k=>[k,touched]));
  const revoked=Proxy.revocable([],{});revoked.revoke();
  const getter=Object.defineProperty([],0,{get:touched});
  const values=[local.scenes,JSON.parse(JSON.stringify(local)),new Proxy(local,handler),revoked.proxy,
    Object.create({get scenes(){return touched();}}),{get scenes(){return touched();}},
    {toJSON:touched,[Symbol.toPrimitive]:touched},new String('{}'),getter];
  const operations={
    apply:[null,[]],construct:[[],Object],defineProperty:['x',{value:1}],deleteProperty:['x'],
    get:['x'],getOwnPropertyDescriptor:['x'],getPrototypeOf:[],has:['x'],isExtensible:[],
    ownKeys:[],preventExtensions:[],set:['x',1,{}],setPrototypeOf:[null]
  };
  const forwarding=Object.fromEntries(traps.map(k=>[k,(...args)=>{hits++;return Reflect[k](...args);}]));
  for(const h of [handler,forwarding]){
    for(const k of traps){
      // A fresh callable target supports all 13 operations, even after preventExtensions.
      const probe=new Proxy(function(){},h);
      const call=()=>Reflect[k](probe,...operations[k]);
      if(h===handler)assert.throws(call,/foreign hook/);else call();
      assert.equal(hits,1,k);hits=0;
    }
    for(const root of [{scenes:[{}]},[],function(){}])values.push(new Proxy(root,h));
  }
  for(const child of [...values]){
    for(const key of ['characterRefs','characterStylePairs','scenes']){
      values.push({...local,[key]:child},{...local,[key]:[child]});
    }
  }
  for(const fn of ['parseProjectRaw','normalize','packLocalProject','serializeProject','validatedResetBackup','meaningfulProject']){
    for(const value of values)assert.throws(()=>ctx[fn](value),/Proyek asing|Backup proyek/);
    assert.equal(hits,0,fn);
  }
  const snapshot=ctx.packLocalProject(local);
  snapshot.scenes[0].code=new Proxy({},handler);
  snapshot.creative.custom=getter;
  assert.throws(()=>ctx.serializeProject(snapshot),/Proyek asing/);
  local.name='Edited';
  const restored=ctx.parseProjectRaw(ctx.serializeProject(local,revoked.proxy));
  assert.equal(restored.name,'Edited');
  assert.equal(restored.scenes[0].code,'legacy');
  assert.equal(Object.hasOwn(restored,'characterRefs'),false);
  assert.throws(()=>ctx.normalize('{"scenes":[],"scen\\u0065s":[]}'),/duplikat/);
  assert.equal(hits,0);
});

test('N06 live scene aliases reject getters, changed prototypes and unknown descendants without observation',()=>{
  const ctx=vm.createContext({engines:['x'],ratios:[],styles:['x'],uid:()=> 'id',pick:(_,v)=>v||'x',
    str:(v,d='')=>typeof v==='string'?v:d,clamp:Number});
  vm.runInContext(source+'\n'+projectModel,ctx);
  let hits=0;
  const get=()=>{hits++;return 'changed'};
  const proxy=new Proxy({},new Proxy({},{get(){hits++;throw Error('observed')}}));
  for(const fn of ['packLocalProject','serializeProject']){
    for(const change of [
      p=>Object.defineProperty(p.scenes[0],'code',{get,enumerable:true}),
      p=>Object.defineProperty(p.scenes,0,{get}),
      p=>Object.setPrototypeOf(p.scenes[0],proxy),
      p=>{p.scenes[0]=proxy},
      p=>{p.creative.custom.nested=proxy},
      p=>{p.scenes[0].toJSON=get}
    ]){
      const p=ctx.parseProjectRaw('{"scenes":[{"code":"legacy"}]}');
      change(p);
      assert.throws(()=>ctx[fn](p),/Proyek asing/);
      assert.equal(hits,0,fn);
    }
  }
  const valid=ctx.parseProjectRaw('{"scenes":[{"code":"legacy"}]}');
  valid.scenes[0].code='edited';
  assert.equal(ctx.packLocalProject(valid).scenes[0].code,'edited');
});
