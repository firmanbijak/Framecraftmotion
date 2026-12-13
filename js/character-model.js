(function (root, factory) {
const api = factory();
if (typeof module !== 'undefined' && module.exports) module.exports = api;
root.FramecraftCharacterDNA = api;
})(globalThis, function () {
'use strict';
const FORMAT = 'framecraft.character';
const SCHEMA_VERSION = 1;
const REF_FORMAT = 'framecraft.character-ref';
const STYLE_REF_FORMAT = 'framecraft.style-ref';
const PAIR_FORMAT = 'framecraft.character-style-pair';
const LIMITS = Object.freeze({
status: 'PROPOSED_NOT_RATIFIED',
rawBytes: 262144,
depth: 8,
nodes: 2048,
stringBytes: 16384,
aggregateStringBytes: 131072,
objectMembers: 128,
arrayItems: 128,
rigParameters: 128,
dependencies: 128,
projectCharacters: 128,
projectPairs: 128,
graphNodes: 128,
graphEdges: 512,
graphValues: 1 + 5 * (128 + 512)
});
const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
const ASSET_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const STYLE_ID = /^[a-z0-9][a-z0-9_-]{0,63}(?:@[1-9][0-9]*)?$/;
const HEX = /^#[0-9a-fA-F]{6}$/;
const NOSE_TERMS = /(?:nose|nostril|nasal|snout|muzzle|beak|hidung|moncong)/iu;
function fail(message, code = 'CHARACTER_DNA_INVALID') {
const error = new Error('Character DNA: ' + message);
error.code = code;
throw error;
}
function utf8Bytes(value) {
if (typeof value !== 'string') fail('string expected');
let total = 0;
for (const char of value) {
const point = char.codePointAt(0);
if (point >= 0xd800 && point <= 0xdfff) fail('invalid Unicode surrogate');
total += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
}
return total;
}
function strictJSON(raw, maxNodes = LIMITS.nodes) {
if (typeof raw !== 'string' || raw.length > LIMITS.rawBytes || utf8Bytes(raw) > LIMITS.rawBytes) {
fail('JSON raw limit exceeded');
}
if (raw.charCodeAt(0) === 0xfeff) fail('UTF-8 BOM is not accepted');
let source = raw;
let index = 0;
let nodes = 0;
let aggregateStringBytes = 0;
const stringToken = /"(?:[^"\\\u0000-\u001f]|\\(?:["\\/bfnrt]|u[0-9a-fA-F]{4}))*"/y;
const numberToken = /-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/y;
function whitespace() {
while (index < source.length && /[ \r\n\t]/.test(source[index])) index++;
}
function readString() {
stringToken.lastIndex = index;
const match = stringToken.exec(source);
if (!match) fail('malformed JSON string');
index = stringToken.lastIndex;
const value = JSON.parse(match[0]);
const size = utf8Bytes(value);
if (size > LIMITS.stringBytes) fail('string limit exceeded');
aggregateStringBytes += size;
if (aggregateStringBytes > LIMITS.aggregateStringBytes) fail('aggregate string limit exceeded');
return value;
}
function readValue(depth) {
if (depth > LIMITS.depth || ++nodes > maxNodes) fail('JSON complexity limit exceeded');
whitespace();
const token = source[index];
if (token === '{') {
index++;
whitespace();
const object = Object.create(null);
const seen = new Set();
let members = 0;
if (source[index] === '}') { index++; return object; }
for (;;) {
whitespace();
const key = readString();
if (++members > LIMITS.objectMembers) fail('object member limit exceeded');
if (BAD_KEYS.has(key) || seen.has(key)) fail('duplicate or unsafe object key');
seen.add(key);
whitespace();
if (source[index++] !== ':') fail('expected colon');
object[key] = readValue(depth + 1);
whitespace();
const end = source[index++];
if (end === '}') return object;
if (end !== ',') fail('expected comma');
}
}
if (token === '[') {
index++;
whitespace();
const array = [];
if (source[index] === ']') { index++; return array; }
for (;;) {
if (array.length >= LIMITS.arrayItems) fail('array item limit exceeded');
array.push(readValue(depth + 1));
whitespace();
const end = source[index++];
if (end === ']') return array;
if (end !== ',') fail('expected comma');
}
}
if (token === '"') return readString();
for (const [literal, value] of [['true', true], ['false', false], ['null', null]]) {
if (source.startsWith(literal, index)) { index += literal.length; return value; }
}
numberToken.lastIndex = index;
const match = numberToken.exec(source);
if (!match) fail('invalid JSON value');
index = numberToken.lastIndex;
const number = Number(match[0]);
if (!Number.isFinite(number) || Object.is(number, -0)) fail('non-finite or non-canonical number');
return number;
}
const result = readValue(1);
whitespace();
if (index !== source.length) fail('trailing JSON content');
return result;
}
function cloneJSON(value, state = { nodes: 0, stringBytes: 0, seen: new WeakSet() }, depth = 1) {
if (depth > LIMITS.depth || ++state.nodes > LIMITS.nodes) fail('object complexity limit exceeded');
if (value === null || typeof value === 'boolean') return value;
if (typeof value === 'string') {
const size = utf8Bytes(value);
if (size > LIMITS.stringBytes) fail('string limit exceeded');
state.stringBytes += size;
if (state.stringBytes > LIMITS.aggregateStringBytes) fail('aggregate string limit exceeded');
return value;
}
if (typeof value === 'number') {
if (!Number.isFinite(value) || Object.is(value, -0)) fail('non-finite or non-canonical number');
return value;
}
if (typeof value !== 'object') fail('non-JSON value rejected');
if (state.seen.has(value)) fail('cyclic object rejected');
state.seen.add(value);
let output;
if (Array.isArray(value)) {
output = list(value, LIMITS.arrayItems, 'array item', item => cloneJSON(item, state, depth + 1));
} else {
const prototype = Object.getPrototypeOf(value);
if (prototype !== Object.prototype && prototype !== null) fail('non-plain object rejected');
if (Object.getOwnPropertySymbols(value).length) fail('symbol property rejected');
const objectKeys = Object.getOwnPropertyNames(value);
if (objectKeys.length > LIMITS.objectMembers) fail('object member limit exceeded');
output = Object.create(null);
for (const key of objectKeys) {
const keySize = utf8Bytes(key);
state.stringBytes += keySize;
if (keySize > LIMITS.stringBytes || state.stringBytes > LIMITS.aggregateStringBytes) fail('aggregate string limit exceeded');
if (BAD_KEYS.has(key)) fail('unsafe object key rejected');
const descriptor = Object.getOwnPropertyDescriptor(value, key);
if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) fail('accessor or hidden property rejected');
output[key] = cloneJSON(descriptor.value, state, depth + 1);
}
}
state.seen.delete(value);
return output;
}
function shape(value, keys, label) {
if (!value || typeof value !== 'object' || Array.isArray(value)) fail(label + ' must be an object');
const actual = Object.keys(value).sort();
const expected = keys.slice().sort();
if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
fail(label + ' has missing or unknown fields');
}
}
function text(value, max, label, allowEmpty = false) {
if (typeof value !== 'string' || utf8Bytes(value) > max || (!allowEmpty && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) {
fail(label + ' is invalid');
}
return value;
}
function descriptor(value, label, allowEmpty = false) {
const result = text(value, LIMITS.stringBytes, label, allowEmpty);
if (/(?:https?:|javascript:|data:|file:|blob:|\\|\/\/|<\/?[a-z][^>]*>|(?:^|\s)on[a-z]+\s*=)/i.test(result)) fail(label + ' must not contain URL/path, markup, or executable references');
return result;
}
function id(value, label = 'id') {
if (typeof value !== 'string' || !ASSET_ID.test(value) || BAD_KEYS.has(value)) fail(label + ' is invalid');
return value;
}
function version(value, label = 'version') {
if (!Number.isSafeInteger(value) || value < 1) fail(label + ' must be a positive safe integer');
return value;
}
function opaqueReference(value, label) {
const result = text(value, LIMITS.stringBytes, label);
if (!/^[a-z0-9][a-z0-9._:-]*$/i.test(result) || /(?:https?:|javascript:|data:|file:|blob:|\\|\/\/)/i.test(result)) fail(label + ' must be an opaque identifier, not a URL or path');
return result;
}
function namespace(value) { return opaqueReference(value, 'namespace'); }
function list(value, max, label, mapper) {
if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype) fail(label + ' must be a plain array');
const length = Object.getOwnPropertyDescriptor(value, 'length').value;
if (length > max) fail(label + ' limit exceeded');
if (Reflect.ownKeys(value).length !== length + 1) fail('sparse or extended array rejected');
const copy = [];
for (let i = 0; i < length; i++) {
const slot = Object.getOwnPropertyDescriptor(value, i);
if (!slot || !slot.enumerable || !Object.hasOwn(slot, 'value')) fail('invalid array element');
copy.push(slot.value);
}
return copy.map(mapper);
}
function deepFreeze(value) {
if (value && typeof value === 'object' && !Object.isFrozen(value)) {
for (const key of Object.keys(value)) deepFreeze(value[key]);
Object.freeze(value);
}
return value;
}
function normalizeOwner(value) { return opaqueReference(value, 'owner'); }
function normalizeLicense(value) {
shape(value, ['id', 'version', 'reference'], 'license');
return {
id: opaqueReference(value.id, 'license id'),
version: opaqueReference(value.version, 'license version'),
reference: opaqueReference(value.reference, 'license reference')
};
}
function normalizeProportions(value) {
const keys = ['headToBody', 'torsoToLegs', 'shoulderToHip', 'armToTorso'];
shape(value, keys, 'DNA proportions');
const result = {};
for (const key of keys) {
const number = value[key];
if (typeof number !== 'number' || !Number.isFinite(number) || number <= 0 || Object.is(number, -0)) fail('DNA proportion ' + key + ' must be a finite positive number');
result[key] = number;
}
return result;
}
// Proposed inert vocabulary. No free-form visual instructions or rig activation.
const visualValues = new Map([
['face.eyes', ['Large expressive eyes', 'Round eyes', 'Oval eyes']],
['face.eyebrows', ['Soft curved brows', 'Straight brows']],
['face.mouth', ['Small expressive mouth', 'Curved mouth']],
['face.expressionNotes', ['', 'No additional facial protrusion', 'Eyes and mouth only']],
['silhouette', ['Rounded head, compact torso, tapered limbs', 'Round', 'Angular', 'Compact']],
['actingStyle', ['Eye-led gestures with deliberate holds', 'Calm', 'Energetic']],
['expressions', ['Calm', 'Surprised', 'Happy', 'Sad', 'Angry', 'Neutral', 'Excited']],
['poses', ['Neutral standing', 'Three-quarter turn', 'Walking', 'Sitting']],
['anatomy.hands', ['Hands with clear palm structure', 'Open hands']],
['anatomy.fingers', ['Five fingers per hand', 'Four fingers per hand']],
['anatomy.wrists', ['Continuous narrow wrists', 'Rounded wrists']],
['clothingAccessories', ['Blue jacket', 'Simple boots', 'Shirt', 'Hat', 'Shoes']],
['personality', ['Curious and thoughtful', 'Friendly', 'Reserved']]
]);
function noNoseText(value, label) {
if (visualValues.has(label) && !visualValues.get(label).includes(value)) fail('unsupported visual descriptor in ' + label, 'CHARACTER_DNA_NO_NOSE');
if (NOSE_TERMS.test(value)) fail('NO NOSE invariant: forbidden face feature descriptor in ' + label, 'CHARACTER_DNA_NO_NOSE');
return value;
}
function normalizeFace(value) {
shape(value, ['eyes', 'eyebrows', 'mouth', 'expressionNotes'], 'DNA face');
return {
eyes: noNoseText(descriptor(value.eyes, 'face eyes'), 'face.eyes'),
eyebrows: noNoseText(descriptor(value.eyebrows, 'face eyebrows'), 'face.eyebrows'),
mouth: noNoseText(descriptor(value.mouth, 'face mouth'), 'face.mouth'),
expressionNotes: noNoseText(descriptor(value.expressionNotes, 'face expression notes', true), 'face.expressionNotes')
};
}
function normalizeAnatomy(value) {
shape(value, ['hands', 'fingers', 'wrists'], 'DNA anatomy');
return {
hands: noNoseText(descriptor(value.hands, 'hands descriptor'), 'anatomy.hands'),
fingers: noNoseText(descriptor(value.fingers, 'fingers descriptor'), 'anatomy.fingers'),
wrists: noNoseText(descriptor(value.wrists, 'wrists descriptor'), 'anatomy.wrists')
};
}
function normalizeReference(value) {
shape(value, ['kind', 'id', 'mimeType', 'sha256'], 'DNA reference metadata');
const kind = inertToken(value.kind, 'reference kind');
const refId = id(value.id, 'reference id');
if (typeof value.mimeType !== 'string' || !/^(?:image\/(?:jpeg|png|webp)|video\/(?:mp4|webm))$/i.test(value.mimeType)) fail('reference MIME type is not an approved inert media type');
if (typeof value.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(value.sha256)) fail('reference SHA-256 is invalid');
return { kind, id: refId, mimeType: value.mimeType.toLowerCase(), sha256: value.sha256 };
}
function normalizeDNA(value) {
shape(value, ['silhouette', 'proportions', 'anatomy', 'face', 'clothingAccessories', 'palette', 'personality', 'actingStyle', 'poses', 'expressions', 'references'], 'DNA');
const palette = list(value.palette, LIMITS.arrayItems, 'palette', color => {
if (typeof color !== 'string' || !HEX.test(color)) fail('palette color must be #RRGGBB');
return color.toUpperCase();
});
if (palette.length < 1) fail('palette must contain at least one color');
const expressions = list(value.expressions, LIMITS.arrayItems, 'expressions', item => noNoseText(descriptor(item, 'expression descriptor'), 'expressions'));
if (new Set(expressions).size < 2) fail('DNA requires at least two distinct expression descriptors');
return {
silhouette: noNoseText(descriptor(value.silhouette, 'silhouette'), 'silhouette'),
proportions: normalizeProportions(value.proportions),
anatomy: normalizeAnatomy(value.anatomy),
face: normalizeFace(value.face),
clothingAccessories: list(value.clothingAccessories, LIMITS.arrayItems, 'clothingAccessories', item => noNoseText(descriptor(item, 'clothing/accessory'), 'clothingAccessories')),
palette,
personality: noNoseText(descriptor(value.personality, 'personality'), 'personality'),
actingStyle: noNoseText(descriptor(value.actingStyle, 'actingStyle'), 'actingStyle'),
poses: list(value.poses, LIMITS.arrayItems, 'poses', item => noNoseText(descriptor(item, 'pose descriptor'), 'poses')),
expressions,
references: list(value.references, LIMITS.arrayItems, 'references', normalizeReference)
};
}
function inertToken(value, label) {
const token = noNoseText(descriptor(value, label), label);
if (label === 'rig type' && token === '2d articulated') return token;
if (!/^[a-z0-9][a-z0-9_-]*$/i.test(token) || /^(?:on[a-z]+|eval|script|javascript|function|import|require|callback|fetch|url)$/i.test(token)) fail('invalid inert token');
return token;
}
function rigContract(value) {
if (value === '2d-rig/1') return value;
return inertToken(value, 'rig contract');
}
function normalizeRig(value) {
shape(value, ['id', 'version', 'type', 'contractVersion', 'parameters'], 'rig');
const parameters = value.parameters;
if (!parameters || typeof parameters !== 'object' || Array.isArray(parameters) || Object.keys(parameters).length > LIMITS.rigParameters) fail('rig parameters must be a bounded object');
const normalized = Object.create(null);
for (const key of Object.keys(parameters).sort()) {
if (NOSE_TERMS.test(key)) fail('rig parameter key is invalid', 'CHARACTER_DNA_NO_NOSE');
const item = parameters[key];
if (key === 'hand_mode' && ['five-finger','four-finger'].includes(item)) normalized[key] = item;
else if (key === 'arm_bend' && typeof item === 'number' && item >= 0 && item <= 1) normalized[key] = item;
else fail('unsupported rig parameter');
}
return { id: id(value.id, 'rig id'), version: version(value.version, 'rig version'), type: inertToken(value.type, 'rig type'), contractVersion: rigContract(value.contractVersion), parameters: normalized };
}
function normalizeDependency(value, self) {
shape(value, ['id', 'version', 'kind', 'namespace'], 'dependency');
const result = {
id: id(value.id, 'dependency id'),
version: version(value.version, 'dependency version'),
kind: inertToken(value.kind, 'dependency kind'),
namespace: namespace(value.namespace)
};
if (self && result.id === self.id && result.version === self.version && result.namespace === self.namespace) fail('self dependency is not allowed');
return result;
}
function dependencyKey(value) { return value.namespace + '|' + value.id + '|' + value.version; }
function normalizeAsset(input) {
const value = cloneJSON(input);
shape(value, ['format', 'schemaVersion', 'id', 'assetVersion', 'name', 'sourceClass', 'owner', 'namespace', 'license', 'dna', 'rig', 'dependencies'], 'Character DNA envelope');
if (value.format !== FORMAT || value.schemaVersion !== SCHEMA_VERSION) fail('unsupported format or schemaVersion');
const sourceClass = value.sourceClass;
if (!['official', 'personal', 'owned_marketplace'].includes(sourceClass)) fail('sourceClass is invalid');
const owner = normalizeOwner(value.owner);
const ns = namespace(value.namespace);
const assetId = id(value.id, 'asset id');
const assetVersion = version(value.assetVersion, 'assetVersion');
const self = { id: assetId, version: assetVersion, namespace: ns };
const dependencies = list(value.dependencies, LIMITS.dependencies, 'dependencies', item => normalizeDependency(item, self));
const seen = new Set();
for (const dependency of dependencies) {
const key = dependencyKey(dependency);
if (seen.has(key)) fail('duplicate dependency reference');
seen.add(key);
}
dependencies.sort((a, b) => dependencyKey(a).localeCompare(dependencyKey(b)) || a.kind.localeCompare(b.kind));
return deepFreeze({
format: FORMAT,
schemaVersion: SCHEMA_VERSION,
id: assetId,
assetVersion,
name: (function(){const v=text(value.name,120,'name');if(/(?:https?:|javascript:|data:|file:|blob:|\\|\/\/|<\/?[a-z][^>]*>)/i.test(v))fail('name contains URL/path/markup');return v;})(),
sourceClass,
owner,
namespace: ns,
license: normalizeLicense(value.license),
dna: normalizeDNA(value.dna),
rig: normalizeRig(value.rig),
dependencies
});
}
function normalizeCharacterReference(input) {
const value = cloneJSON(input);
shape(value, ['format', 'schemaVersion', 'id', 'assetVersion', 'sourceClass', 'owner', 'namespace', 'rig', 'dependencies'], 'character reference');
if (value.format !== REF_FORMAT || value.schemaVersion !== 1) fail('unsupported character reference format');
const sourceClass = value.sourceClass;
if (!['official', 'personal', 'owned_marketplace'].includes(sourceClass)) fail('character reference sourceClass is invalid');
const owner = normalizeOwner(value.owner);
const ns = namespace(value.namespace);
const assetId = id(value.id, 'character reference id');
const assetVersion = version(value.assetVersion, 'character reference assetVersion');
const rig = normalizeRig(value.rig);
const dependencies = list(value.dependencies, LIMITS.dependencies, 'character reference dependencies', item => normalizeDependency(item, { id: assetId, version: assetVersion, namespace: ns }));
const seen = new Set();
for (const dependency of dependencies) {
const key = dependencyKey(dependency);
if (seen.has(key)) fail('duplicate character reference dependency');
seen.add(key);
}
dependencies.sort((a, b) => dependencyKey(a).localeCompare(dependencyKey(b)) || a.kind.localeCompare(b.kind));
return deepFreeze({ format: REF_FORMAT, schemaVersion: 1, id: assetId, assetVersion, sourceClass, owner, namespace: ns, rig, dependencies });
}
function createProjectReference(asset) {
const normalized = normalizeAsset(asset);
return normalizeCharacterReference({
format: REF_FORMAT,
schemaVersion: 1,
id: normalized.id,
assetVersion: normalized.assetVersion,
sourceClass: normalized.sourceClass,
owner: normalized.owner,
namespace: normalized.namespace,
rig: normalized.rig,
dependencies: normalized.dependencies
});
}
function normalizeStyleReference(value) {
let styleId;
if (typeof value === 'string') styleId = value;
else if (value && typeof value === 'object' && !Array.isArray(value)) {
const prototype = Object.getPrototypeOf(value);
if (prototype !== Object.prototype && prototype !== null) fail('style reference must be a plain object');
const format = Object.getOwnPropertyDescriptor(value, 'format');
const schema = Object.getOwnPropertyDescriptor(value, 'schemaVersion');
const identity = Object.getOwnPropertyDescriptor(value, 'id');
if (![format, schema, identity].every(item => item && Object.hasOwn(item, 'value'))) fail('style reference fields must be data properties');
if (format.value === 'framecraft.style' && schema.value === 1) styleId = identity.value;
else if (format.value === STYLE_REF_FORMAT && schema.value === 1) styleId = identity.value;
else fail('style reference must be a canonical Style Studio object or style ID');
} else fail('style reference is required');
if (typeof styleId !== 'string' || styleId.length > 64 || !STYLE_ID.test(styleId) || BAD_KEYS.has(styleId)) fail('style ID is invalid');
return deepFreeze({ format: STYLE_REF_FORMAT, schemaVersion: 1, id: styleId });
}
function createComposition(asset, style) {
const character = createProjectReference(asset);
const styleRef = normalizeStyleReference(style);
return deepFreeze({ format: PAIR_FORMAT, schemaVersion: 1, characterId: character.id, assetVersion: character.assetVersion, styleRef });
}
function normalizePair(input) {
const value = cloneJSON(input);
shape(value, ['format', 'schemaVersion', 'characterId', 'assetVersion', 'styleRef'], 'character/style pair');
if (value.format !== PAIR_FORMAT || value.schemaVersion !== 1) fail('unsupported character/style pair format');
return deepFreeze({ format: PAIR_FORMAT, schemaVersion: 1, characterId: id(value.characterId, 'pair characterId'), assetVersion: version(value.assetVersion, 'pair assetVersion'), styleRef: normalizeStyleReference(value.styleRef) });
}
function normalizeProjectContract(project) {
if (!project || typeof project !== 'object' || Array.isArray(project)) fail('project must be an object');
const prototype = Object.getPrototypeOf(project);
if (prototype !== Object.prototype && prototype !== null) fail('project must be a plain object');
const refsDescriptor = Object.getOwnPropertyDescriptor(project, 'characterRefs');
const pairsDescriptor = Object.getOwnPropertyDescriptor(project, 'characterStylePairs');
if ((refsDescriptor && !Object.hasOwn(refsDescriptor, 'value')) || (pairsDescriptor && !Object.hasOwn(pairsDescriptor, 'value'))) fail('project character fields must be data properties');
const hasRefs = !!refsDescriptor;
const hasPairs = !!pairsDescriptor;
if (!hasRefs && !hasPairs) return null;
if (!hasRefs || !hasPairs) fail('project must contain both characterRefs and characterStylePairs');
const refs = list(refsDescriptor.value, LIMITS.projectCharacters, 'project characterRefs', normalizeCharacterReference);
const refMap = new Map();
for (const ref of refs) {
if (refMap.has(ref.id)) fail('duplicate character reference in project');
refMap.set(ref.id, ref);
}
const pairs = list(pairsDescriptor.value, LIMITS.projectPairs, 'project characterStylePairs', normalizePair);
const pairKeys = new Set();
for (const pair of pairs) {
const ref = refMap.get(pair.characterId);
if (!ref || ref.assetVersion !== pair.assetVersion) fail('style pair points to a missing or unpinned character version');
const key = pair.characterId + '|' + pair.assetVersion + '|' + pair.styleRef.id;
if (pairKeys.has(key)) fail('duplicate character/style pair');
pairKeys.add(key);
}
return { characterRefs: refs, characterStylePairs: pairs };
}
function validateProjectContract(project) {
normalizeProjectContract(project);
return true;
}
function addCharacterReference(project, asset) {
const current = normalizeProjectContract(project) || { characterRefs: [], characterStylePairs: [] };
const ref = createProjectReference(asset);
if (current.characterRefs.some(item => item.id === ref.id)) fail('project already pins this character ID');
return { ...project, characterRefs: [...current.characterRefs, ref], characterStylePairs: current.characterStylePairs.slice() };
}
function addStylePair(project, asset, style) {
const current = normalizeProjectContract(project) || { characterRefs: [], characterStylePairs: [] };
const ref = createProjectReference(asset);
const existing = current.characterRefs.find(item => item.id === ref.id);
if (!existing || JSON.stringify(existing) !== JSON.stringify(ref)) fail('pin the exact character version before pairing a style');
const pair = createComposition(asset, style);
const key = pair.characterId + '|' + pair.assetVersion + '|' + pair.styleRef.id;
if (current.characterStylePairs.some(item => item.characterId + '|' + item.assetVersion + '|' + item.styleRef.id === key)) fail('character/style pair already exists');
return { ...project, characterRefs: current.characterRefs.slice(), characterStylePairs: [...current.characterStylePairs, pair] };
}
function validateDependencyGraph(nodes) {

const map = new Map();
let totalEdges = 0;
const normalized = list(nodes, LIMITS.graphNodes, 'dependency graph node', node => {
const copy = cloneJSON(node);
shape(copy, ['id', 'version', 'namespace', 'dependencies'], 'dependency graph node');
const entry = { id: id(copy.id), version: version(copy.version), namespace: namespace(copy.namespace), dependencies: list(copy.dependencies, LIMITS.dependencies, 'graph dependencies', dep => normalizeDependency(dep)) };
totalEdges += entry.dependencies.length;
if (totalEdges > LIMITS.graphEdges) fail('dependency graph edge limit exceeded');
const key = dependencyKey({ id: entry.id, version: entry.version, namespace: entry.namespace });
if (map.has(key)) fail('duplicate dependency graph node');
const seenDependencies = new Set();
for (const dependency of entry.dependencies) {
const dependencyId = dependencyKey(dependency);
if (seenDependencies.has(dependencyId)) fail('duplicate dependency graph edge');
if (dependencyId === key) fail('self dependency is not allowed');
seenDependencies.add(dependencyId);
}
map.set(key, entry);
return entry;
});
const state = new Map();
function visit(node) {
const key = dependencyKey(node);
if (state.get(key) === 1) fail('dependency cycle detected');
if (state.get(key) === 2) return;
state.set(key, 1);
for (const dependency of node.dependencies) {
const targetKey = dependencyKey(dependency);
const target = map.get(targetKey);
if (!target) fail('missing dependency: ' + dependency.id + '@' + dependency.version);
visit(target);
}
state.set(key, 2);
}
for (const node of normalized) visit(node);
return deepFreeze(normalized);
}
function authorize(asset, action) {
normalizeAsset(asset);
if (!['read', 'use', 'modify', 'revise', 'delete'].includes(action)) fail('authorization action is invalid');
return { allowed: false, status: 'authority-unavailable', reason: 'V7-1 tidak memiliki trusted owner/catalog/entitlement authority; semua akses aset ditahan.' };
}
function noNoseStatus(asset) {
normalizeAsset(asset);
return { status: 'REVIEW_REQUIRED', reason: 'Field face tidak menyediakan nose; descriptor eksplisit nose ditolak. Verifikasi visual/rig belum tersedia pada V7-1.' };
}
function resolveProjectReference(reference) {
normalizeCharacterReference(reference);
return { status: 'unavailable', reason: 'Character DNA asset source belum tersedia.' };
}
function newAssetId() {
let uuid;
try { uuid = globalThis.crypto.randomUUID(); }
catch { fail('crypto.randomUUID unavailable', 'CHARACTER_ID_UNAVAILABLE'); }
if (typeof uuid !== 'string' || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(uuid)) {
fail('invalid crypto UUID', 'CHARACTER_ID_UNAVAILABLE');
}
return 'char_' + uuid.toLowerCase();
}
function serverUnavailable(action) {
const error = new Error('Character DNA: layanan backend akun belum tersedia; ' + action + ' diblokir. Tidak ada perubahan data.');
error.code = 'CHARACTER_BACKEND_UNAVAILABLE';
throw error;
}
const server = Object.freeze({
status: 'belum tersedia',
save: () => serverUnavailable('simpan'),
load: () => serverUnavailable('muat'),
upload: () => serverUnavailable('upload'),
generate: () => serverUnavailable('generate'),
enqueue: () => serverUnavailable('antre'),
revise: () => serverUnavailable('revisi aset'),
remove: () => serverUnavailable('hapus aset')
});
// Only primitive JSON and immutable products of this closure cross the public boundary.
// WeakSet membership does not inspect foreign objects (including revoked proxies).
const issued = new WeakSet();
function issue(value) {
if (value !== null && typeof value === 'object') issued.add(deepFreeze(value));
return value;
}
function input(value, maxNodes) {
if (issued.has(value)) return value;
if (typeof value !== 'string') fail('primitive JSON required');
return strictJSON(value, maxNodes);
}
function styleInput(value) {
return typeof value === 'string' && STYLE_ID.test(value) ? value : input(value);
}
function projectResult(value) {
// Check the combined budget again after adding a pin or pair.
strictJSON(JSON.stringify(value));
return issue(value);
}
return Object.freeze({
format: FORMAT,
schemaVersion: SCHEMA_VERSION,
limits: LIMITS,
limitsStatus: LIMITS.status,
compatibility: 'unavailable',
parse(raw) { return issue(normalizeAsset(strictJSON(raw))); },
validate(value) { return issue(normalizeAsset(input(value))); },
serialize(value) { return JSON.stringify(normalizeAsset(input(value))); },
newAssetId,
createProjectReference(value) { return issue(createProjectReference(input(value))); },
normalizeCharacterReference(value) { return issue(normalizeCharacterReference(input(value))); },
normalizeStyleReference(value) { return issue(normalizeStyleReference(styleInput(value))); },
createComposition(value, style) { return issue(createComposition(input(value), styleInput(style))); },
normalizeProjectContract(value) { return issue(normalizeProjectContract(input(value))); },
validateProjectContract(value) { return validateProjectContract(input(value)); },
addCharacterReference(project, value) { return projectResult(addCharacterReference(input(project), input(value))); },
addStylePair(project, value, style) { return projectResult(addStylePair(input(project), input(value), styleInput(style))); },
validateDependencyGraph(value) { return issue(validateDependencyGraph(input(value, LIMITS.graphValues))); },
authorize(value, action) { return authorize(input(value), action); },
noNoseStatus(value) { return noNoseStatus(input(value)); },
resolveProjectReference(value) { return resolveProjectReference(input(value)); },
server
});
});
