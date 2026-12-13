'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DNA = require('../js/character-model.js');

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
      face:'Large expressive eyes and mouth; no nose geometry',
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
  for (const character of characters) {
    assert.equal(pairs.filter(pair => pair.characterId === character.id).length, 3);
  }
  for (const style of styles) {
    assert.equal(pairs.filter(pair => pair.styleRef.id === style).length, 2);
  }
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
  assert.equal(DNA.resolveProjectReference(reference, () => character).status, 'resolved');
});

test('owner, official immutability and marketplace entitlement require trusted authority', () => {
  const personal = asset('char_alice_1');
  assert.equal(DNA.authorize(personal, 'use').allowed, false);
  assert.equal(DNA.authorize(personal, 'use', {verified:true,ownerId:'bob'}).status, 'owner-mismatch');
  assert.equal(DNA.authorize(personal, 'use', {verified:true,ownerId:'alice',namespace:'personal:alice'}).allowed, true);
  assert.equal(DNA.authorize(personal, 'delete', {verified:true,ownerId:'alice',namespace:'personal:alice'}).allowed, false);
  const official = {...asset('char_official_1'),sourceClass:'official',owner:'framecraft',namespace:'official'};
  assert.equal(DNA.authorize(official, 'use', {verified:true,officialCatalogVerified:true,ownerId:'framecraft',namespace:'official'}).allowed, true);
  assert.equal(DNA.authorize(official, 'delete', {verified:true,officialCatalogVerified:true,ownerId:'framecraft',namespace:'official',permissions:['delete']}).allowed, false);
  const marketplace = {...asset('char_market_1'),sourceClass:'owned_marketplace',namespace:'marketplace:publisher_a'};
  assert.equal(DNA.authorize(marketplace, 'use', {verified:true,ownerId:'alice'}).allowed, false);
  assert.equal(DNA.authorize(marketplace, 'use', {verified:true,ownerId:'alice',namespace:'marketplace:publisher_a',entitlementVerified:true}).allowed, true);
});

test('server actions fail closed and never report fake success without backend', () => {
  assert.equal(DNA.server.status, 'belum tersedia');
  for (const action of ['save','load','upload','generate','enqueue','revise','remove']) {
    assert.throws(() => DNA.server[action](), error => error.code === 'CHARACTER_BACKEND_UNAVAILABLE');
  }
});

test('project model wrappers preserve strict references when loaded in browser-like globals', () => {
  const source = fs.readFileSync(path.join(__dirname,'../js/character-model.js'),'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|fetch\s*\(|XMLHttpRequest|WebSocket|eval\s*\(|new Function/);
  const context = {};
  vm.createContext(context);
  const stubs = [
    "function normalize(input) { return {version:4,name:input.name,scenes:input.scenes || []}; }",
    "function packLocalProject(input) { return input; }",
    "function serializeProject(input) { return JSON.stringify(packLocalProject(input)); }",
    "function uid() { return '12345678-1234-1234-1234-123456789abc'; }"
  ].join('\n');
  vm.runInContext(source + '\n' + stubs, context);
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
  assert.match(context.FramecraftCharacterDNA.newAssetId(), /^[a-z0-9][a-z0-9_-]{0,63}$/);
});
