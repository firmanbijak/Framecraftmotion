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
  const pair = DNA.createComposition(character, style);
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
  const pairs = characters.flatMap(character => styles.map(style => DNA.createComposition(character, style)));
  assert.equal(pairs.length, 6);
  for (const character of characters) assert.equal(pairs.filter(pair => pair.characterId === character.id).length, 3);
  for (const style of styles) assert.equal(pairs.filter(pair => pair.styleRef.id === style).length, 2);
  assert.deepEqual(characters.map(raw), before);
  assert.ok(pairs.every(Object.isFrozen));
});

test('strict validation rejects unsupported schema, unknown fields, duplicate and prototype keys', () => {
  const base = asset('char_alice_1');
  assert.throws(() => DNA.validate({...base,schemaVersion:2}), /unsupported format or schemaVersion/);
  assert.throws(() => DNA.validate({...base,style:'livingtoon-classic@2'}), /missing or unknown fields/);
  assert.throws(() => DNA.parse('{"format":"framecraft.character","format":"framecraft.character"}'), /duplicate or unsafe object key/);
  assert.throws(() => DNA.parse('{"__proto__":{}}'), /duplicate or unsafe object key/);
  assert.throws(() => DNA.validate({...base,dna:{...base.dna,anatomy:{...base.dna.anatomy,fingers:42}}}), /fingers descriptor/);
  assert.throws(() => DNA.validate({...base,owner:''}), /owner is invalid/);
  assert.throws(() => DNA.validate({...base,namespace:'https://example.com'}), /opaque identifier/);
  assert.throws(() => DNA.parse('\uFEFF' + raw(base)), /BOM/);
});

test('strict validation rejects cycles, oversize arrays and unsafe objects', () => {
  const base = asset('char_alice_1');
  const cyclic = asset('char_alice_1'); cyclic.dna.references.push(cyclic);
  assert.throws(() => DNA.validate(cyclic), /cyclic object/);
  assert.throws(() => DNA.validate({...base,dna:{...base.dna,poses:Array(129).fill('pose')}}), /array item limit/);
  const unsafe = Object.create({polluted:true}); Object.assign(unsafe, base);
  assert.throws(() => DNA.validate(unsafe), /non-plain object/);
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
    assert.equal(DNA.validate({...base,dna:{...base.dna,silhouette:'a'.repeat(length)}}).dna.silhouette.length, length);
  }
  assert.throws(() => DNA.validate({...base,dna:{...base.dna,silhouette:'a'.repeat(L.stringBytes + 1)}}), /string limit/);
  for (const count of [L.arrayItems - 1, L.arrayItems]) {
    assert.equal(DNA.validate({...base,dna:{...base.dna,palette:Array(count).fill('#AABBCC')}}).dna.palette.length, count);
  }
  assert.throws(() => DNA.validate({...base,dna:{...base.dna,poses:Array(L.arrayItems + 1).fill('pose')}}), /array item limit/);
  for (const count of [L.objectMembers - 1, L.objectMembers]) {
    const parameters = Object.fromEntries(Array.from({length:count},(_,i)=>['p'+i,i]));
    assert.equal(Object.keys(DNA.validate({...base,rig:{...base.rig,parameters}}).rig.parameters).length, count);
  }
  const tooManyParameters = Object.fromEntries(Array.from({length:L.objectMembers + 1},(_,i)=>['p'+i,i]));
  assert.throws(() => DNA.validate({...base,rig:{...base.rig,parameters:tooManyParameters}}), /object member limit/);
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
    while (remaining > 0) { const size = Math.min(L.stringBytes,remaining); value.extra.push('s'.repeat(size)); remaining -= size; }
    return value;
  }
  for (const target of [L.aggregateStringBytes - 1, L.aggregateStringBytes]) assert.throws(() => DNA.parse(raw(withStringBytes(target))), /missing or unknown fields/);
  assert.throws(() => DNA.parse(raw(withStringBytes(L.aggregateStringBytes + 1))), /aggregate string limit/);
  for (const count of [L.graphNodes - 1, L.graphNodes]) {
    const nodes = Array.from({length:count},(_,i)=>({id:'node_'+i,version:1,namespace:'personal:alice',dependencies:[]}));
    assert.equal(DNA.validateDependencyGraph(nodes).length,count);
  }
  const tooManyNodes = Array.from({length:L.graphNodes+1},(_,i)=>({id:'node_'+i,version:1,namespace:'personal:alice',dependencies:[]}));
  assert.throws(() => DNA.validateDependencyGraph(tooManyNodes), /node limit/);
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
  for (const count of [L.graphEdges - 1, L.graphEdges]) assert.equal(DNA.validateDependencyGraph(graphWithEdges(count)).length,73);
  assert.throws(() => DNA.validateDependencyGraph(graphWithEdges(L.graphEdges + 1)), /edge limit/);
});

test('dependency graph rejects missing nodes and cycles', () => {
  const a = {id:'char_a',version:1,namespace:'personal:alice',dependencies:[{id:'char_missing',version:1,kind:'character',namespace:'personal:alice'}]};
  assert.throws(() => DNA.validateDependencyGraph([a]), /missing dependency/);
  const nodeA = {id:'char_a',version:1,namespace:'personal:alice',dependencies:[{id:'char_b',version:1,kind:'character',namespace:'personal:alice'}]};
  const nodeB = {id:'char_b',version:1,namespace:'personal:alice',dependencies:[{id:'char_a',version:1,kind:'character',namespace:'personal:alice'}]};
  assert.throws(() => DNA.validateDependencyGraph([nodeA,nodeB]), /cycle/);
});

test('project pinning preserves legacy projects and enforces exact versions', () => {
  const legacy = {version:4,name:'Legacy',scenes:[]};
  assert.equal(DNA.normalizeProjectContract(legacy), null);
  const character = asset('char_alice_1');
  const original = {version:4,name:'Project',scenes:[]};
  const pinned = DNA.addCharacterReference(original, character);
  assert.equal(Object.hasOwn(original,'characterRefs'), false);
  assert.equal(pinned.characterRefs[0].assetVersion, 1);
  const paired = DNA.addStylePair(pinned, character, 'livingtoon-classic@2');
  assert.equal(paired.characterStylePairs.length, 1);
  assert.equal(DNA.validateProjectContract(paired), true);
  assert.throws(() => DNA.normalizeProjectContract({...paired,characterStylePairs:[{...paired.characterStylePairs[0],assetVersion:2}]}), /missing or unpinned/);
  assert.throws(() => DNA.normalizeProjectContract({...paired,characterRefs:[]}), /missing or unpinned/);
});

test('pinned asset resolution never silently substitutes a newer revision', () => {
  const character = asset('char_alice_1', 'alice', 1);
  const reference = DNA.createProjectReference(character);
  assert.equal(DNA.resolveProjectReference(reference).status, 'unavailable');
  assert.equal(DNA.resolveProjectReference(reference, () => null).status, 'missing');
  assert.equal(DNA.resolveProjectReference(reference, () => asset('char_alice_1','alice',2)).status, 'version-mismatch');
  assert.equal(DNA.resolveProjectReference(reference, () => character).status, 'resolved-unverified');
});

test('owner, official and marketplace access remain denied without trusted authority', () => {
  const personal = asset('char_alice_1');
  const official = {...asset('char_official_1'),sourceClass:'official',owner:'framecraft',namespace:'official'};
  const marketplace = {...asset('char_market_1'),sourceClass:'owned_marketplace',namespace:'marketplace:publisher_a'};
  for (const candidate of [personal, official, marketplace]) {
    assert.equal(DNA.authorize(candidate, 'read').allowed, false);
    assert.equal(DNA.authorize(candidate, 'use', {verified:true,ownerId:candidate.owner,namespace:candidate.namespace,officialCatalogVerified:true,entitlementVerified:true,permissions:['use']}).allowed, false);
  }
});

test('NO NOSE schema excludes nose fields and rejects explicit descriptors', () => {
  const character = asset('char_alice_1');
  assert.equal(DNA.noNoseStatus(character).status, 'REVIEW_REQUIRED');
  assert.throws(() => DNA.validate({...character,dna:{...character.dna,face:{...character.dna.face,nose:'small'}}}), /missing or unknown fields/);
  assert.throws(() => DNA.validate({...character,dna:{...character.dna,face:{...character.dna.face,expressionNotes:'visible nose protrusion'}}}), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  assert.throws(() => DNA.validate({...character,rig:{...character.rig,parameters:{nose_offset:0.2}}}), /rig parameter key is invalid/);
  assert.throws(() => DNA.validate({...character,dna:{...character.dna,face:{...character.dna.face,eyes:'eyes with nasal bridge'}}}), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  for (const descriptor of ['hidung', 'moncong', 'noseOffset', 'nasalBridge']) assert.throws(() => DNA.validate({...character,dna:{...character.dna,face:{...character.dna.face,expressionNotes:descriptor}}}), error => error.code === 'CHARACTER_DNA_NO_NOSE');
  for (const key of ['noseOffset', 'hidung_offset', 'moncong']) assert.throws(() => DNA.validate({...character,rig:{...character.rig,parameters:{[key]:0.2}}}), error => error.code === 'CHARACTER_DNA_NO_NOSE');
});

test('expression DNA requires at least two distinct expression descriptors', () => {
  const character = asset('char_alice_1');
  assert.throws(() => DNA.validate({...character,dna:{...character.dna,expressions:['Calm']}}), /at least two distinct expression descriptors/);
});

test('server actions fail closed and never report fake success without backend', () => {
  assert.equal(DNA.server.status, 'belum tersedia');
  for (const action of ['save','load','upload','generate','enqueue','revise','remove']) {
    assert.throws(() => DNA.server[action](), error => error.code === 'CHARACTER_BACKEND_UNAVAILABLE');
  }
});

test('M02 v4 project bridge preserves V7 references and leaves legacy projects unchanged', () => {
  const source = fs.readFileSync(path.join(__dirname,'../../../js/character-model.js'),'utf8');
  const projectModel = fs.readFileSync(path.join(__dirname,'../../../js/project-model.js'),'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|WebSocket|eval\s*\(|new Function/);
  const start = projectModel.indexOf('/* V7-1 M02 v4 project reference bridge START */');
  const end = projectModel.indexOf('/* V7-1 M02 v4 project reference bridge END */');
  assert.ok(start >= 0 && end > start);
  const bridge = projectModel.slice(start, end + '/* V7-1 M02 v4 project reference bridge END */'.length);
  const context = { crypto: { randomUUID: () => '12345678-1234-1234-1234-123456789abc' } };
  vm.createContext(context);
  const stubs = [
    "function normalize(input) { return {version:4,name:input.name,scenes:input.scenes || []}; }",
    "function packLocalProject(input) { return input; }",
    "function serializeProject(input) { return JSON.stringify(packLocalProject(input)); }",
  ].join('\n');
  vm.runInContext(source + '\n' + bridge + '\n' + stubs, context);
  const legacy = vm.runInContext("normalize({name:'Legacy',scenes:[]})", context);
  assert.equal(Object.hasOwn(legacy,'characterRefs'), false);
  const character = vm.runInContext('JSON.parse(' + JSON.stringify(JSON.stringify(asset('char_alice_1'))) + ')', context);
  context.character = character;
  const normalized = vm.runInContext("project = normalize(FramecraftCharacterDNA.addCharacterReference({name:'Project',scenes:[]}, character))", context);
  assert.equal(normalized.characterRefs[0].id, 'char_alice_1');
  assert.equal(vm.runInContext('serializeProject(project)', context), JSON.stringify(normalized));
  context.normalized = normalized;
  const invalid = vm.runInContext('Object.assign({}, normalized, {characterStylePairs:[{bad:true}]})', context);
  context.invalid = invalid;
  assert.throws(() => vm.runInContext('serializeProject(invalid)', context), /character\/style pair/);
  assert.match(context.FramecraftCharacterDNA.newAssetId(), /^char_[a-f0-9-]{36}$/);
  const noCryptoContext = {};
  vm.createContext(noCryptoContext);
  vm.runInContext(source, noCryptoContext);
  assert.throws(() => noCryptoContext.FramecraftCharacterDNA.newAssetId(), error => error.code === 'CHARACTER_ID_UNAVAILABLE');
  assert.doesNotMatch(source, /Math\.random|Date\.now/);
});
