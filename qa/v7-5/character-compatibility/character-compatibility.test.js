'use strict';

// QA v80 — reject unsafe HTML insertion and dynamic script loading in addition to remote/storage APIs.

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../../..');
const model = require(path.join(root, 'js/character-model.js'));
const librarySource = fs.readFileSync(path.join(root, 'js/character-library.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'js/character-compatibility.js'), 'utf8');
const FORBIDDEN_UPLOAD_DEPENDENCY = /ScansUpload(?:Transport|BatchRunner)/;
const FORBIDDEN_REMOTE_OR_PERSISTENCE = /\b(?:innerHTML|outerHTML|insertAdjacentHTML|srcdoc|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment)\b|\bdocument\.(?:write|cookie)\b|\b(?:fetch|XMLHttpRequest|WebSocketStream|WebSocket|WebTransport|EventSource|RTCPeerConnection|BroadcastChannel|SharedWorker|Worker|MessageChannel|MessagePort|postMessage|onmessage|SharedArrayBuffer|Atomics|importScripts|sendBeacon|localStorage|sessionStorage|indexedDB|caches|CacheStorage|cookieStore|openDatabase|eval)\b|\bnavigator\s*\.\s*(?:storage|serviceWorker|locks)\b|\bimport\s*\(/;
const FORBIDDEN_DYNAMIC_CODE = /\b(?:new\s+)?Function\s*\(|\b(?:globalThis|window)\s*\[\s*['"]Function['"]\s*\]\s*\(|\b(?:setTimeout|setInterval)\s*\(\s*(['"])/;
const FORBIDDEN_SCRIPT_LOADING = /\bcreateElement\s*\(\s*(['"])script\1\s*\)|\b(?:script|scriptElement)\s*\.\s*src\s*=/;

function load(modelOverride = model, libraryOverride = null, prepareContext = null) {
  const context = {
    module: { exports: {} },
    FramecraftCharacterDNA: modelOverride
  };
  vm.runInNewContext(librarySource, context, { filename: 'character-library.js' });
  if (libraryOverride) context.FramecraftCharacterLibrary = libraryOverride;
  vm.runInNewContext(
    "const STYLE_PROFILES = { 'livingtoon-classic@2': {}, 'livingtoon-cinematic@2': {} };",
    context,
    { filename: 'style-gallery-catalog-fixture.js' }
  );
  if (typeof prepareContext === 'function') prepareContext(context);
  vm.runInNewContext(source, context, { filename: 'character-compatibility.js' });
  return { api: context.FramecraftCharacterCompatibility, context };
}

function validAsset(overrides = {}) {
  return {
    format: 'framecraft.character',
    schemaVersion: 1,
    id: 'char_official_1',
    assetVersion: 1,
    name: 'Official Character',
    sourceClass: 'official',
    owner: 'framecraft',
    namespace: 'official',
    license: { id: 'framecraft-standard', version: '1', reference: 'founder-standard-v1' },
    dna: {
      silhouette: 'Round',
      proportions: { headToBody: 1, torsoToLegs: 1, shoulderToHip: 1, armToTorso: 1 },
      anatomy: { hands: 'Open hands', fingers: 'Five fingers per hand', wrists: 'Rounded wrists' },
      face: { eyes: 'Round eyes', eyebrows: 'Soft curved brows', mouth: 'Curved mouth', expressionNotes: '' },
      clothingAccessories: ['Blue jacket'],
      palette: ['#112233'],
      personality: 'Friendly',
      actingStyle: 'Calm',
      poses: ['Neutral standing'],
      expressions: ['Calm', 'Happy'],
      references: []
    },
    rig: { id: 'rig_2d', version: 1, type: '2d articulated', contractVersion: '2d-rig/1', parameters: {} },
    dependencies: [],
    ...overrides
  };
}

function reference(asset = validAsset()) {
  return model.createProjectReference(JSON.stringify(asset));
}

test('M24 reports UNKNOWN rather than inferring compatibility from labels', () => {
  const { api } = load();
  const ref = reference();
  const result = api.assess(JSON.stringify(ref), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.deepEqual(
    { id: result.identity.id, assetVersion: result.identity.assetVersion, sourceClass: result.identity.sourceClass },
    { id: 'char_official_1', assetVersion: 1, sourceClass: 'official' }
  );
  assert.equal(result.style, 'livingtoon-classic@2');
  assert.equal(result.engine, 'HTML5 Canvas 2D');
  assert.equal(result.evidence.m20Compatibility, 'unavailable');
  assert.equal(result.evidence.referenceResolution, 'unavailable');
  assert.equal(result.evidence.librarySelection, 'blocked');
  assert.equal(result.evidence.noNoseStatus, 'REVIEW_REQUIRED');
  assert.match(result.reasons.join(' '), /compatibility registry is unavailable/i);
  assert.match(result.reasons.join(' '), /engine-capability registry/i);
});


test('M24 reads M20 resolver status only from own enumerable data properties', () => {
  const referenceJSON = JSON.stringify(reference());
  const style = 'livingtoon-classic@2';
  const engine = 'HTML5 Canvas 2D';
  // M20 exports a frozen API object; use a delegating copy rather than a Proxy
  // that violates invariants when replacing its non-configurable resolver method.
  const withResolution = resolution => ({
    ...model,
    resolveProjectReference: () => resolution
  });

  const resolved = load(withResolution({ status: 'resolved' })).api.assess(referenceJSON, style, engine);
  assert.equal(resolved.evidence.referenceResolution, 'resolved');
  assert.equal(resolved.status, 'unknown');

  const missing = load(withResolution({ status: 'missing' })).api.assess(referenceJSON, style, engine);
  assert.equal(missing.evidence.referenceResolution, 'missing');
  assert.match(missing.reasons.join(' '), /pinned asset missing/i);

  const restricted = load(withResolution({ status: 'restricted' })).api.assess(referenceJSON, style, engine);
  assert.equal(restricted.evidence.referenceResolution, 'restricted');
  assert.match(restricted.reasons.join(' '), /resolution is restricted/i);

  let getterCalled = false;
  const accessor = {};
  Object.defineProperty(accessor, 'status', {
    enumerable: true,
    get() {
      getterCalled = true;
      return 'resolved';
    }
  });
  const accessorResult = load(withResolution(accessor)).api.assess(referenceJSON, style, engine);
  assert.equal(getterCalled, false);
  assert.equal(accessorResult.evidence.referenceResolution, 'unavailable');
  assert.equal(accessorResult.status, 'unknown');

  const inherited = Object.create({ status: 'resolved' });
  const inheritedResult = load(withResolution(inherited)).api.assess(referenceJSON, style, engine);
  assert.equal(inheritedResult.evidence.referenceResolution, 'unavailable');

  const hostile = new Proxy({}, {
    getOwnPropertyDescriptor() {
      throw new Error('uninspectable M20 resolver response');
    }
  });
  const hostileResult = load(withResolution(hostile)).api.assess(referenceJSON, style, engine);
  assert.equal(hostileResult.evidence.referenceResolution, 'unavailable');
  assert.equal(hostileResult.status, 'unknown');
});

test('M24 preserves the complete canonical M20 pin identity for compatibility consumers', () => {
  const { api } = load();
  const ref = reference(validAsset({
    dependencies: [{ id: 'asset_rig_helper', version: 2, kind: 'rig', namespace: 'official' }]
  }));
  const result = api.assess(JSON.stringify(ref), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.format, ref.format);
  assert.equal(result.identity.schemaVersion, ref.schemaVersion);
  assert.equal(result.identity.id, ref.id);
  assert.equal(result.identity.assetVersion, ref.assetVersion);
  assert.equal(result.identity.sourceClass, ref.sourceClass);
  assert.equal(result.identity.owner, ref.owner);
  assert.equal(result.identity.namespace, ref.namespace);
  assert.deepEqual(JSON.parse(JSON.stringify(result.identity.rig)), JSON.parse(JSON.stringify(ref.rig)));
  assert.deepEqual(JSON.parse(JSON.stringify(result.identity.dependencies)), JSON.parse(JSON.stringify(ref.dependencies)));
  assert.equal(Object.isFrozen(result.identity.rig), true);
  assert.equal(Object.isFrozen(result.identity.dependencies), true);
});

test('M24 keeps legacy projects without Character DNA valid and not checked', () => {
  const { api } = load();
  const result = api.assessProject(JSON.stringify({
    version: 4,
    name: 'Legacy project',
    scenes: [{ id: 'scene-1', name: 'Scene 1' }]
  }), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'not_checked');
  assert.equal(result.characterCount, 0);
  assert.equal(result.items.length, 0);
});

test('M24 assesses existing exact pins without changing or upgrading them', () => {
  const { api } = load();
  const ref = reference();
  const project = {
    version: 4,
    characterRefs: [ref],
    characterStylePairs: [],
    scenes: [{ id: 'scene-1', name: 'Scene 1' }]
  };
  const result = api.assessProject(JSON.stringify(project), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 1);
  assert.equal(result.items[0].identity.id, ref.id);
  assert.equal(result.items[0].identity.assetVersion, ref.assetVersion);
  assert.equal(project.characterRefs[0].assetVersion, 1);
  assert.equal(project.scenes[0].id, 'scene-1');
});

test('invalid or untrusted reference input never produces a compatibility PASS', () => {
  const { api } = load();
  const result = api.assess('{"format":"framecraft.character-ref","schemaVersion":1,"id":"x"}', 'livingtoon-classic@2', 'HTML5 Canvas 2D');
  assert.equal(result.status, 'unknown');
  assert.equal(result.identity, null);
  assert.equal(result.evidence.noNoseStatus, 'REVIEW_REQUIRED');
});

test('M23 catalog and selection remain blocked without an authorized source', () => {
  const { api } = load();
  const availability = api.selectionAvailability();
  const selected = api.selectFromLibrary();

  assert.equal(availability.status, 'blocked');
  assert.equal(availability.available, false);
  assert.equal(selected.status, 'blocked');
  assert.equal(selected.changed, false);
  assert.match(selected.reason, /does not accept caller-supplied references/i);
});

test('M24 assesses every exact project-pinned style pair without collapsing per-character styles', () => {
  const { api } = load();
  const firstAsset = validAsset();
  const secondAsset = validAsset({ id: 'char_official_2', assetVersion: 3 });
  const project = {
    version: 4,
    characterRefs: [reference(firstAsset), reference(secondAsset)],
    characterStylePairs: [
      model.createComposition(JSON.stringify(firstAsset), 'livingtoon-classic@2'),
      model.createComposition(JSON.stringify(secondAsset), 'livingtoon-cinematic@2'),
      model.createComposition(JSON.stringify(secondAsset), 'livingtoon-classic@2')
    ],
    scenes: [{ id: 'scene-1', name: 'Scene 1' }]
  };

  const result = api.assessProject(JSON.stringify(project), null, 'HTML5 Canvas 2D');
  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 2);
  assert.equal(result.items[0].identity.id, 'char_official_1');
  assert.equal(result.items[0].style, null);
  assert.equal(result.items[0].styleAssessments.length, 1);
  assert.equal(result.items[0].styleAssessments[0].style, 'livingtoon-classic@2');
  assert.equal(result.items[0].styleAssessments[0].pinned, true);
  assert.equal(result.items[1].identity.assetVersion, 3);
  assert.equal(result.items[1].styleAssessments.length, 2);
  assert.equal(result.items[1].styleAssessments[0].style, 'livingtoon-cinematic@2');
  assert.equal(result.items[1].styleAssessments[1].style, 'livingtoon-classic@2');
  assert.ok(result.items.every(item => item.styleAssessments.every(assessment =>
    assessment.status === 'unknown' && assessment.pinned === true
  )));

  const active = api.assessProject(JSON.stringify(project), 'livingtoon-classic@2', 'HTML5 Canvas 2D');
  assert.equal(active.items[0].style, 'livingtoon-classic@2');
  assert.equal(active.items[1].styleAssessments.length, 2);
  assert.equal(active.items[1].styleAssessments.find(item => item.style === 'livingtoon-classic@2').active, true);
  assert.equal(active.items[1].styleAssessments.find(item => item.style === 'livingtoon-cinematic@2').active, false);
});

test('scene assignment and batch snapshots are blocked instead of inventing parallel schemas', () => {
  const { api } = load();
  const scene = api.assignToScene();
  const batch = api.snapshotBatch();

  assert.equal(scene.status, 'blocked');
  assert.equal(scene.changed, false);
  assert.equal(batch.status, 'blocked');
  assert.equal(batch.changed, false);
  assert.match(scene.reason, /no canonical scene-level/i);
  assert.match(batch.reason, /does not expose a canonical per-scene character-reference snapshot/i);
});

test('adaptation requires action-specific consent and remains unavailable without a contract', () => {
  const { api } = load();
  const missing = api.requestAdaptation('adapt-arm-v1', null);
  const consented = api.requestAdaptation('adapt-arm-v1', { action: 'adapt-arm-v1', approved: true });

  assert.equal(missing.status, 'consent_required');
  assert.equal(missing.changed, false);
  assert.equal(consented.status, 'blocked');
  assert.equal(consented.changed, false);
  assert.equal(consented.code, 'M24_ADAPTATION_UNAVAILABLE');
});

test('adaptation consent requires a plain enumerable data record and rejects accessors safely', () => {
  const { api } = load();
  let getterCalled = false;
  const accessor = {};
  Object.defineProperty(accessor, 'action', {
    enumerable: true,
    get() {
      getterCalled = true;
      return 'adapt-arm-v1';
    }
  });
  Object.defineProperty(accessor, 'approved', { enumerable: true, value: true });
  assert.equal(api.requestAdaptation('adapt-arm-v1', accessor).status, 'consent_required');
  assert.equal(getterCalled, false);

  const hidden = {};
  Object.defineProperty(hidden, 'action', { enumerable: false, value: 'adapt-arm-v1' });
  Object.defineProperty(hidden, 'approved', { enumerable: true, value: true });
  assert.equal(api.requestAdaptation('adapt-arm-v1', hidden).status, 'consent_required');

  const inherited = Object.assign(Object.create({ trusted: true }), {
    action: 'adapt-arm-v1',
    approved: true
  });
  assert.equal(api.requestAdaptation('adapt-arm-v1', inherited).status, 'consent_required');

  const symbolExtended = { action: 'adapt-arm-v1', approved: true };
  symbolExtended[Symbol('extra')] = true;
  assert.equal(api.requestAdaptation('adapt-arm-v1', symbolExtended).status, 'consent_required');

  const throwingProxy = new Proxy(
    { action: 'adapt-arm-v1', approved: true },
    { ownKeys() { throw new Error('uninspectable consent'); } }
  );
  assert.equal(api.requestAdaptation('adapt-arm-v1', throwingProxy).status, 'consent_required');

  const nullPrototype = Object.assign(Object.create(null), {
    action: 'adapt-arm-v1',
    approved: true
  });
  assert.equal(api.requestAdaptation('adapt-arm-v1', nullPrototype).code, 'M24_ADAPTATION_UNAVAILABLE');
});

test('cross-realm consent requires the native Object intrinsic and rejects forged prototype lookalikes', () => {
  const { api } = load();
  const foreignConsent = vm.runInNewContext(
    '({ action: "adapt-arm-v1", approved: true })'
  );
  const foreignResult = api.requestAdaptation('adapt-arm-v1', foreignConsent);
  assert.equal(foreignResult.status, 'blocked');
  assert.equal(foreignResult.code, 'M24_ADAPTATION_UNAVAILABLE');

  const fakePrototype = Object.create(null);
  for (const name of Object.getOwnPropertyNames(Object.prototype)) {
    Object.defineProperty(
      fakePrototype,
      name,
      Object.getOwnPropertyDescriptor(Object.prototype, name)
    );
  }
  const FakeObject = function Object() {};
  FakeObject.prototype = fakePrototype;
  Object.defineProperty(FakeObject, 'prototype', { writable: false });
  Object.defineProperty(fakePrototype, 'constructor', {
    value: FakeObject,
    enumerable: false,
    writable: true,
    configurable: true
  });
  const forgedConsent = Object.create(fakePrototype);
  Object.defineProperties(forgedConsent, {
    action: { value: 'adapt-arm-v1', enumerable: true },
    approved: { value: true, enumerable: true }
  });
  const forgedResult = api.requestAdaptation('adapt-arm-v1', forgedConsent);
  assert.equal(forgedResult.status, 'consent_required');
  assert.equal(forgedResult.changed, false);
});

test('revoked and hostile consent proxies fail closed without throwing', () => {
  const { api } = load();
  const revoked = Proxy.revocable({ action: 'adapt-arm-v1', approved: true }, {});
  revoked.revoke();

  const revokedResult = api.requestAdaptation('adapt-arm-v1', revoked.proxy);
  assert.equal(revokedResult.status, 'consent_required');
  assert.equal(revokedResult.changed, false);

  const hostile = new Proxy(
    { action: 'adapt-arm-v1', approved: true },
    { getPrototypeOf() { throw new Error('uninspectable consent prototype'); } }
  );
  const hostileResult = api.requestAdaptation('adapt-arm-v1', hostile);
  assert.equal(hostileResult.status, 'consent_required');
  assert.equal(hostileResult.changed, false);
});

test('M24 rejects all Unicode format controls in M23 diagnostics and engine labels', () => {
  for (const point of [0x13430, 0xe0001]) {
    const { api } = load();
    const marker = String.fromCodePoint(point);
    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5' + marker + ' Canvas 2D'
    );
    assert.equal(result.status, 'unknown');
    assert.equal(result.engine, null);
  }

  const marker = String.fromCodePoint(0x13430);
  const { api } = load(model, {
    catalog() {
      return { reason: 'catalog' + marker + ' approved' };
    }
  });
  const availability = api.selectionAvailability();
  assert.equal(availability.available, false);
  assert.equal(
    availability.reason,
    'Character selection remains blocked: M23 has no trusted catalog/selection source exposed to M24 on this candidate.'
  );
});

test('engine/runtime labels reject markup, control characters and executable URLs', () => {
  const { api } = load();
  const result = api.assess(JSON.stringify(reference()), 'livingtoon-classic@2', 'javascript:alert(1)');
  assert.equal(result.status, 'unknown');
  assert.equal(result.engine, null);
  assert.match(result.reasons.join(' '), /bounded engine\/runtime target was not supplied/i);

  const bidi = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5' + String.fromCharCode(0x202e) + ' Canvas 2D'
  );
  assert.equal(bidi.engine, null);
  assert.match(bidi.reasons.join(' '), /bounded engine\/runtime target was not supplied/i);
});

test('M24 state keeps NO NOSE REVIEW_REQUIRED and all unavailable boundaries explicit', () => {
  const { api } = load();
  const state = api.getState();
  assert.equal(api.version, 49);

  assert.equal(state.version, 49);
  assert.equal(state.status, 'READ_ONLY_FAIL_CLOSED');
  assert.equal(state.compatibility, 'unknown');
  assert.equal(state.selection.status, 'blocked');
  assert.equal(state.sceneAssignment, 'blocked');
  assert.equal(state.batchSnapshot, 'blocked');
  assert.equal(state.adaptation, 'blocked');
  assert.equal(state.noNoseStatus, 'REVIEW_REQUIRED');
});

test('M24 source-policy patterns recognize forbidden identifiers and APIs', () => {
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('ScansUploadTransport'), true);
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('ScansUploadBatchRunner'), true);
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('ScansUploadTransportAdapter'), true);
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('ScansUploadBatchRunnerV2'), true);
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('MyScansUploadTransportAdapter'), true);
  assert.equal(FORBIDDEN_UPLOAD_DEPENDENCY.test('safeUploadTransportMetadata'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('innerHTML'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('myinnerHTML'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('fetch("/upload")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('document.write("x")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('sendBeacon("/x")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('safeFetchMetadata'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('document.writer("x")'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('element.insertAdjacentHTML("beforeend", "<script>")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('frame.srcdoc = "<script>"'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('element.setHTMLUnsafe("<img>")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('Element.parseHTMLUnsafe("<script>")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('range.createContextualFragment("<script>")'), true);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('safeInsertAdjacentHTMLMetadata'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('srcdocStatus'), false);
  assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test('safeSetHTMLUnsafeMetadata'), false);
  assert.equal(FORBIDDEN_SCRIPT_LOADING.test("document.createElement('script')"), true);
  assert.equal(FORBIDDEN_SCRIPT_LOADING.test('doc.createElement("script")'), true);
  assert.equal(FORBIDDEN_SCRIPT_LOADING.test('script.src = "/remote.js"'), true);
  assert.equal(FORBIDDEN_SCRIPT_LOADING.test('document.createElement("section")'), false);
  assert.equal(FORBIDDEN_SCRIPT_LOADING.test('scriptSourceMetadata = "/remote.js"'), false);
});

test('M24 UI stays read-only and excludes upload, remote and persistence capabilities', () => {
  assert.match(source, /textContent/);
  assert.doesNotMatch(source, FORBIDDEN_UPLOAD_DEPENDENCY);
  assert.doesNotMatch(source, FORBIDDEN_REMOTE_OR_PERSISTENCE);
  assert.doesNotMatch(source, FORBIDDEN_DYNAMIC_CODE);
  assert.doesNotMatch(source, FORBIDDEN_SCRIPT_LOADING);
});

test('M24 source policy rejects browser transports, cross-context messaging and durable storage APIs', () => {
  const forbidden = [
    'new EventSource("/events")',
    'new WebTransport("https://example.invalid")',
    'new WebSocketStream("wss://example.invalid")',
    'new RTCPeerConnection()',
    'new BroadcastChannel("framecraft")',
    'new Worker("/worker.js")',
    'new SharedWorker("/shared-worker.js")',
    'new MessageChannel()',
    'port.postMessage("cross-context")',
    'onmessage = handler',
    'navigator.locks.request("framecraft", () => {})',
    'new SharedArrayBuffer(16)',
    'Atomics.store(view, 0, 1)',
    'importScripts("/worker-module.js")',
    'caches.open("framecraft")',
    'CacheStorage',
    'cookieStore.set("session", "x")',
    'document.cookie = "session=x"',
    'openDatabase("framecraft")',
    'navigator.storage.persist()',
    'navigator.serviceWorker.register("/worker.js")',
    'import("/remote-module.js")',
    'element.insertAdjacentHTML("beforeend", "<script>")',
    'frame.srcdoc = "<script>"',
    'element.setHTMLUnsafe("<img>")',
    'Element.parseHTMLUnsafe("<script>")',
    'range.createContextualFragment("<script>")'
  ];
  for (const expression of forbidden) {
    assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test(expression), true, expression);
  }

  const allowed = [
    'safeEventSourceMetadata',
    'safeWebSocketStreamMetadata',
    'safeBroadcastChannelMetadata',
    'safeWorkerMetadata',
    'safeMessageChannelMetadata',
    'safeMessagePortMetadata',
    'safeSharedArrayBufferMetadata',
    'safeAtomicsMetadata',
    'safeImportScriptsMetadata',
    'navigator.lockStatus',
    'safeCacheStorageMetadata',
    'navigator.storageInfo',
    'document.cookiesEnabled',
    'safeCookieStoreMetadata',
    'importMapMetadata',
    'safeInsertAdjacentHTMLMetadata',
    'srcdocStatus',
    'safeSetHTMLUnsafeMetadata',
    'parseHTMLUnsafeMetadata',
    'safeContextualFragmentMetadata'
  ];
  for (const expression of allowed) {
    assert.equal(FORBIDDEN_REMOTE_OR_PERSISTENCE.test(expression), false, expression);
  }
});

test('M24 source policy rejects dynamic-code constructors and string-based timers', () => {
  const forbidden = [
    'new Function("return 1")',
    'Function("return 1")',
    'globalThis.Function("return 1")',
    'window["Function"]("return 1")',
    'setTimeout("alert(1)", 0)',
    "setInterval('alert(1)', 0)"
  ];
  for (const expression of forbidden) {
    assert.equal(FORBIDDEN_DYNAMIC_CODE.test(expression), true, expression);
  }

  const allowed = [
    'Function.prototype.toString.call(candidate)',
    'window.Function.prototype.toString.call(candidate)',
    'setTimeout(runApprovedCallback, 0)',
    'setInterval(tick, 1000)',
    'safeFunctionMetadata'
  ];
  for (const expression of allowed) {
    assert.equal(FORBIDDEN_DYNAMIC_CODE.test(expression), false, expression);
  }
});

test('M24 status panel mounts without injecting markup', () => {
  const { api, context } = load();
  const host = {
    children: [],
    append(node) { this.children.push(node); }
  };
  const doc = {
    querySelector(selector) { return selector === '.nav-summary' ? host : null; },
    getElementById() { return null; },
    createElement(tag) {
      return {
        tag,
        id: '',
        className: '',
        textContent: '',
        attributes: {},
        children: [],
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...nodes) { this.children.push(...nodes); }
      };
    }
  };
  context.document = doc;
  assert.equal(api.mount(context.document), true);
  assert.equal(host.children.length, 1);
  assert.match(host.children[0].children[1].textContent, /^UNKNOWN \/ NOT CHECKED/);
});



test('M24 explicit document adapters are gated to the exact isolated CommonJS API instance', () => {
  const makeDocument = calls => ({
    querySelector() { calls.querySelector++; return { append() {} }; },
    getElementById() { calls.getElementById++; return null; },
    createElement() {
      calls.createElement++;
      return { setAttribute() {}, append() {}, textContent: '' };
    }
  });

  const withoutModule = load();
  const callsWithoutModule = { querySelector: 0, getElementById: 0, createElement: 0 };
  const documentWithoutModule = makeDocument(callsWithoutModule);
  delete withoutModule.context.module;
  assert.equal(withoutModule.api.mount(documentWithoutModule), false);
  assert.deepEqual(callsWithoutModule, { querySelector: 0, getElementById: 0, createElement: 0 });

  const replacedExports = load();
  const callsWithReplacedExports = { querySelector: 0, getElementById: 0, createElement: 0 };
  const documentWithReplacedExports = makeDocument(callsWithReplacedExports);
  replacedExports.context.module.exports = {};
  assert.equal(replacedExports.api.mount(documentWithReplacedExports), false);
  assert.deepEqual(callsWithReplacedExports, { querySelector: 0, getElementById: 0, createElement: 0 });

  const isolated = load();
  const callsForIsolated = { querySelector: 0, getElementById: 0, createElement: 0 };
  const isolatedDocument = makeDocument(callsForIsolated);
  assert.equal(isolated.api.mount(isolatedDocument), true);
  assert.equal(callsForIsolated.querySelector, 1);
  assert.ok(callsForIsolated.createElement > 0);
});

test('M24 does not invoke accessor-backed document or DOM methods during panel mounting', () => {
  let documentGetterCalls = 0;
  const documentAccessor = load(model, null, context => {
    Object.defineProperty(context, 'document', {
      configurable: true,
      enumerable: true,
      get() {
        documentGetterCalls++;
        throw new Error('custom global document getter must not run');
      }
    });
  });
  assert.equal(documentAccessor.api.mount(), false);
  assert.equal(documentGetterCalls, 0);

  for (const methodName of ['querySelector', 'getElementById', 'createElement']) {
    let getterCalls = 0;
    const { api, context } = load();
    const host = { append() {} };
    const doc = {
      querySelector() { return host; },
      getElementById() { return null; },
      createElement() { return { setAttribute() {}, append() {}, textContent: '' }; }
    };
    Object.defineProperty(doc, methodName, {
      configurable: true,
      get() {
        getterCalls++;
        throw new Error('custom DOM method getter must not run');
      }
    });
    context.document = doc;
    assert.equal(api.mount(doc), false, methodName);
    assert.equal(getterCalls, 0, methodName);
  }
});

test('M24 production panel rejects same-name and Proxy-wrapped querySelector replacements before invocation', () => {
  for (const useProxy of [false, true]) {
    const { api, context } = load();
    let calls = 0;
    const replacement = function querySelector(selector) {
      calls++;
      return null;
    };
    const querySelector = useProxy
      ? new Proxy(replacement, {
          apply(target, receiver, args) {
            calls++;
            return null;
          }
        })
      : replacement;
    context.document = { querySelector };

    // The no-argument path is production: matching names/arity do not
    // authorize JavaScript replacements or Proxy-wrapped host methods.
    assert.equal(api.mount(), false);
    assert.equal(calls, 0);
  }
});

test('M24 updates panel text through text nodes without invoking DOM textContent accessors', () => {
  const { api, context } = load();
  let getterCalls = 0;
  let setterCalls = 0;
  const elementPrototype = {
    setAttribute(name, value) { this.attributes[name] = value; },
    append(...nodes) { this.children.push(...nodes); },
    replaceChildren(...nodes) { this.children = nodes; }
  };
  Object.defineProperty(elementPrototype, 'textContent', {
    configurable: true,
    get() {
      getterCalls++;
      throw new Error('DOM textContent getter must not run');
    },
    set() {
      setterCalls++;
      throw new Error('DOM textContent setter must not run');
    }
  });
  function createElement(tagName) {
    const element = Object.create(elementPrototype);
    element.tagName = tagName;
    element.attributes = {};
    element.children = [];
    return element;
  }
  const host = createElement('nav');
  context.document = {
    querySelector() { return host; },
    getElementById() { return null; },
    createElement,
    createTextNode(text) { return { text }; }
  };

  assert.equal(api.mount(context.document), true);
  api.refreshProjectAssessment();
  assert.equal(getterCalls, 0);
  assert.equal(setterCalls, 0);
  const panel = host.children[0];
  assert.equal(panel.children[0].children[0].text, 'Character compatibility');
  assert.match(panel.children[1].children[0].text, /UNKNOWN/);
  assert.match(panel.children[2].children[0].text, /NO NOSE: REVIEW_REQUIRED/);
});

test('M24 bounds M23 diagnostics before panel formatting and preserves the fail-closed notice', () => {
  const diagnostic = 'dependency diagnostic '.repeat(100000);
  const { api, context } = load(model, {
    catalog() {
      return { reason: diagnostic };
    }
  });
  const availability = api.selectionAvailability();
  assert.ok(availability.reason.length <= 600);
  assert.ok(availability.reason.endsWith('…'));

  const bidiApi = load(model, {
    catalog() {
      return { reason: 'Catalog status' + String.fromCharCode(0x202e) + ' approved' };
    }
  }).api;
  const bidi = bidiApi.selectionAvailability();
  assert.match(bidi.reason, /M23 has no trusted catalog\/selection source/i);
  assert.doesNotMatch(bidi.reason, /\u202e/);

  const host = {
    children: [],
    append(node) { this.children.push(node); }
  };
  context.document = {
    querySelector(selector) { return selector === '.nav-summary' ? host : null; },
    getElementById() { return null; },
    createElement(tag) {
      return {
        tag, id: '', className: '', textContent: '', attributes: {}, children: [],
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...nodes) { this.children.push(...nodes); }
      };
    }
  };

  assert.equal(api.mount(context.document), true);
  const detail = host.children[0].children[2].textContent;
  assert.ok(detail.length <= 1200);
  assert.ok(detail.endsWith('No project, scene, batch, or asset data is changed. NO NOSE: REVIEW_REQUIRED.'));
  assert.ok(detail.includes('dependency diagnostic'));
});

test('M24 invokes captured M20/M23 methods without reading method-owned call accessors', () => {
  const callGetterCalls = { character: 0, style: 0, resolver: 0, project: 0, catalog: 0 };
  const invoked = { character: 0, style: 0, resolver: 0, project: 0, catalog: 0 };
  function guarded(fn, key) {
    Object.defineProperty(fn, 'call', {
      configurable: true,
      get() {
        callGetterCalls[key]++;
        throw new Error('method-owned call accessor must not execute');
      }
    });
    return fn;
  }

  const guardedModel = { ...model };
  Object.defineProperties(guardedModel, {
    normalizeCharacterReference: {
      enumerable: true,
      value: guarded(function (raw) {
        invoked.character++;
        return model.normalizeCharacterReference(raw);
      }, 'character')
    },
    normalizeStyleReference: {
      enumerable: true,
      value: guarded(function (raw) {
        invoked.style++;
        return model.normalizeStyleReference(raw);
      }, 'style')
    },
    resolveProjectReference: {
      enumerable: true,
      value: guarded(function (raw) {
        invoked.resolver++;
        return model.resolveProjectReference(raw);
      }, 'resolver')
    },
    normalizeProjectContract: {
      enumerable: true,
      value: guarded(function (raw) {
        invoked.project++;
        return model.normalizeProjectContract(raw);
      }, 'project')
    }
  });
  const library = {
    catalog: guarded(function () {
      invoked.catalog++;
      return { reason: 'No read-only catalog source is connected.' };
    }, 'catalog')
  };
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const { api } = load(guardedModel, library);
  const result = api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.equal(result.items.length, 1);
  assert.ok(Object.values(invoked).every(count => count > 0));
  assert.deepEqual(callGetterCalls, {
    character: 0,
    style: 0,
    resolver: 0,
    project: 0,
    catalog: 0
  });
});

test('M24 live project assessment reflects M02 pins and refreshes after edits, scene changes and replacement', () => {
  const modelWithResolution = {
    ...model,
    resolveProjectReference(reference) {
      return { status: reference.id === 'char_official_1' ? 'missing' : 'restricted' };
    }
  };
  const { api, context } = load(modelWithResolution);
  const host = {
    children: [],
    append(node) { this.children.push(node); }
  };
  context.document = {
    querySelector(selector) { return selector === '.nav-summary' ? host : null; },
    getElementById() { return null; },
    createElement(tag) {
      return {
        tag, id: '', className: '', textContent: '', attributes: {}, children: [],
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...nodes) { this.children.push(...nodes); }
      };
    }
  };

  const firstAsset = validAsset();
  const secondAsset = validAsset({ id: 'char_official_2', assetVersion: 3 });
  const first = reference(firstAsset);
  const second = reference(secondAsset);
  const firstPair = model.createComposition(JSON.stringify(firstAsset), 'livingtoon-classic@2');
  const secondPair = model.createComposition(JSON.stringify(secondAsset), 'livingtoon-cinematic@2');
  context.project = {
    characterRefs: [first],
    characterStylePairs: [firstPair],
    creative: { styleProfile: 'livingtoon-classic@2' },
    scenes: [{ engine: 'HTML5 Canvas 2D' }, { engine: 'SVG + JavaScript' }]
  };
  context.selected = 0;
  let saveCalls = 0;
  let replaceCalls = 0;
  let sceneCalls = 0;
  const applyGetterCalls = { scheduleSave: 0, replace: 0, selectScene: 0 };
  function withHostApplyGetter(fn, key) {
    Object.defineProperty(fn, 'apply', {
      configurable: true,
      get() {
        applyGetterCalls[key]++;
        throw new Error('host function apply accessor must not execute');
      }
    });
    return fn;
  }
  context.scheduleSave = withHostApplyGetter(() => { saveCalls++; }, 'scheduleSave');
  context.replace = withHostApplyGetter(next => { replaceCalls++; context.project = next; }, 'replace');
  context.selectScene = withHostApplyGetter(index => { sceneCalls++; context.selected = index; }, 'selectScene');

  assert.equal(api.mount(context.document), true);
  const panel = host.children[0];
  const status = panel.children[1];
  const detail = panel.children[2];
  assert.match(status.textContent, /^UNKNOWN \/ NOT CHECKED · 1 pinned character$/);
  assert.match(detail.textContent, /char_official_1@1/);
  assert.match(detail.textContent, /livingtoon-classic@2/);
  assert.ok(detail.textContent.includes('char_official_1@1: livingtoon-classic@2 [pinned] [active]'));
  assert.ok(detail.textContent.includes('exact-version: missing'));
  assert.match(detail.textContent, /HTML5 Canvas 2D/);
  assert.match(detail.textContent, /NO NOSE: REVIEW_REQUIRED/);

  context.project.characterRefs = [first, second];
  context.project.characterStylePairs = [firstPair, secondPair];
  const beforeSave = JSON.stringify(context.project);
  context.scheduleSave();
  assert.equal(saveCalls, 1);
  assert.equal(JSON.stringify(context.project), beforeSave);
  assert.match(status.textContent, /2 pinned characters/);
  assert.ok(detail.textContent.includes('char_official_2@3: livingtoon-cinematic@2 [pinned]'));
  assert.ok(detail.textContent.includes('exact-version: restricted'));

  context.selectScene(1);
  assert.equal(sceneCalls, 1);
  assert.match(detail.textContent, /SVG \+ JavaScript/);

  const legacy = {
    creative: { styleProfile: 'Otomatis' },
    scenes: [{ engine: 'HTML5 Canvas 2D' }]
  };
  const beforeReplace = JSON.stringify(legacy);
  context.replace(legacy);
  assert.equal(replaceCalls, 1);
  assert.equal(JSON.stringify(legacy), beforeReplace);
  assert.equal(status.textContent, 'NOT CHECKED · 0 pinned characters');
  assert.match(detail.textContent, /no Character DNA references/i);
  assert.deepEqual(applyGetterCalls, { scheduleSave: 0, replace: 0, selectScene: 0 });
});

test('M24 current-project inspection rejects accessor-backed M02 pin fields without invoking getters', () => {
  const { api, context } = load();
  let getterCalls = 0;
  const hostile = {};
  Object.defineProperty(hostile, 'characterRefs', {
    enumerable: true,
    get() {
      getterCalls++;
      return [];
    }
  });
  Object.defineProperty(hostile, 'characterStylePairs', {
    enumerable: true,
    value: []
  });
  context.project = hostile;

  const result = api.assessCurrentProject();
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'unknown');
  assert.match(result.reason, /own data properties/);
});


test('M24 current-project snapshot rejects accessor-backed pin array entries without invoking getters', () => {
  const { api, context } = load();
  let getterCalls = 0;
  const refs = [];
  Object.defineProperty(refs, '0', {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls++;
      return reference();
    }
  });
  refs.length = 1;
  context.project = { characterRefs: refs, characterStylePairs: [] };

  const result = api.assessCurrentProject();
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'unknown');
  assert.equal(result.items.length, 0);
  assert.match(result.reason, /accessors|inspection limits/i);
});

test('M24 active scene lookup reads scene array entries through own data descriptors', () => {
  const { api, context } = load();
  let getterCalls = 0;
  const scenes = [];
  Object.defineProperty(scenes, '0', {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls++;
      return { engine: 'HTML5 Canvas 2D' };
    }
  });
  scenes.length = 1;
  context.selected = 0;
  context.project = {
    characterRefs: [reference()],
    characterStylePairs: [],
    creative: { styleProfile: 'livingtoon-classic@2' },
    scenes
  };

  const result = api.assessCurrentProject();
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'unknown');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].engine, null);
});


test('M24 reads global M20/M23 dependencies as own data values and publishes without invoking a host setter', () => {
  const context = { FramecraftCharacterDNA: model };
  vm.runInNewContext(librarySource, context, { filename: 'character-library.js' });

  let modelGetterCalls = 0;
  let libraryGetterCalls = 0;
  let publicationSetterCalls = 0;
  Object.defineProperty(context, 'FramecraftCharacterDNA', {
    configurable: true,
    enumerable: true,
    get() {
      modelGetterCalls++;
      return model;
    }
  });
  Object.defineProperty(context, 'FramecraftCharacterLibrary', {
    configurable: true,
    enumerable: true,
    get() {
      libraryGetterCalls++;
      return { catalog() { return { reason: 'untrusted catalog' }; } };
    }
  });
  Object.defineProperty(context, 'FramecraftCharacterCompatibility', {
    configurable: true,
    enumerable: true,
    set() {
      publicationSetterCalls++;
    }
  });

  vm.runInNewContext(source, context, { filename: 'character-compatibility.js' });
  const published = Object.getOwnPropertyDescriptor(context, 'FramecraftCharacterCompatibility');

  assert.equal(modelGetterCalls, 0);
  assert.equal(libraryGetterCalls, 0);
  assert.equal(publicationSetterCalls, 0);
  assert.equal(typeof published.value, 'object');
  assert.equal(published.value.version, 49);
  assert.equal(published.value.getState().selection.status, 'blocked');
});

test('M24 rejects accessor-backed M20 methods/status and M23 catalog without invoking getters', () => {
  const referenceJSON = JSON.stringify(reference());
  let normalizeCalls = 0;
  let styleCalls = 0;
  let compatibilityCalls = 0;
  const accessorModel = { ...model };
  Object.defineProperties(accessorModel, {
    normalizeCharacterReference: {
      enumerable: true,
      configurable: true,
      get() {
        normalizeCalls++;
        return model.normalizeCharacterReference;
      }
    },
    normalizeStyleReference: {
      enumerable: true,
      configurable: true,
      get() {
        styleCalls++;
        return model.normalizeStyleReference;
      }
    },
    compatibility: {
      enumerable: true,
      configurable: true,
      get() {
        compatibilityCalls++;
        return 'available';
      }
    }
  });

  const rejected = load(accessorModel).api.assess(
    referenceJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(rejected.status, 'unknown');
  assert.equal(rejected.identity, null);
  assert.equal(rejected.evidence.m20Compatibility, 'unavailable');
  assert.equal(normalizeCalls, 0);
  assert.equal(styleCalls, 0);
  assert.equal(compatibilityCalls, 0);

  let resolverCalls = 0;
  const resolverModel = { ...model };
  Object.defineProperties(resolverModel, {
    resolveProjectReference: {
      enumerable: true,
      configurable: true,
      get() {
        resolverCalls++;
        return model.resolveProjectReference;
      }
    },
    compatibility: {
      enumerable: true,
      configurable: true,
      get() {
        compatibilityCalls++;
        return 'available';
      }
    }
  });
  const resolved = load(resolverModel).api.assess(
    referenceJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(resolved.status, 'unknown');
  assert.equal(resolved.evidence.referenceResolution, 'unavailable');
  assert.equal(resolved.evidence.m20Compatibility, 'unavailable');
  assert.equal(resolverCalls, 0);
  assert.equal(compatibilityCalls, 0);

  let catalogCalls = 0;
  const accessorLibrary = {};
  Object.defineProperty(accessorLibrary, 'catalog', {
    enumerable: true,
    configurable: true,
    get() {
      catalogCalls++;
      return () => ({ reason: 'unexpected catalog' });
    }
  });
  const availability = load(model, accessorLibrary).api.selectionAvailability();
  assert.equal(availability.status, 'blocked');
  assert.equal(catalogCalls, 0);
});

test('M24 snapshots M20-normalized reference and style records without invoking proxy getters', () => {
  let referenceGetCalls = 0;
  let styleGetCalls = 0;
  const guardedModel = {
    ...model,
    normalizeCharacterReference(raw) {
      const canonical = model.normalizeCharacterReference(raw);
      return new Proxy(canonical, {
        get() {
          referenceGetCalls++;
          throw new Error('normalized reference getter must not execute');
        }
      });
    },
    normalizeStyleReference(styleId) {
      const canonical = model.normalizeStyleReference(styleId);
      return new Proxy(canonical, {
        get() {
          styleGetCalls++;
          throw new Error('normalized style getter must not execute');
        }
      });
    }
  };

  const result = load(guardedModel).api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.id, 'char_official_1');
  assert.equal(result.style, 'livingtoon-classic@2');
  assert.equal(referenceGetCalls, 0);
  assert.equal(styleGetCalls, 0);
});

test('M24 snapshots M20-normalized project contracts before reading their fields', () => {
  let projectGetCalls = 0;
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const guardedModel = {
    ...model,
    normalizeProjectContract(raw) {
      const canonical = model.normalizeProjectContract(raw);
      return new Proxy(canonical, {
        get() {
          projectGetCalls++;
          throw new Error('normalized project getter must not execute');
        }
      });
    }
  };

  const result = load(guardedModel).api.assessProject(
    projectJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 1);
  assert.equal(result.items[0].identity.id, 'char_official_1');
  assert.equal(projectGetCalls, 0);
});

test('M24 rejects accessor-backed and malformed M20 project-normalizer outputs without invoking getters', () => {
  let getterCalls = 0;
  const accessorContract = {};
  Object.defineProperties(accessorContract, {
    characterRefs: {
      enumerable: true,
      get() {
        getterCalls++;
        return [];
      }
    },
    characterStylePairs: {
      enumerable: true,
      value: []
    }
  });
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const accessorResult = load({
    ...model,
    normalizeProjectContract() {
      return accessorContract;
    }
  }).api.assessProject(projectJSON, null, null);

  const malformedResult = load({
    ...model,
    normalizeProjectContract() {
      return undefined;
    }
  }).api.assessProject(projectJSON, null, null);

  assert.equal(accessorResult.status, 'unknown');
  assert.match(accessorResult.reason, /uninspectable or malformed contract/i);
  assert.equal(getterCalls, 0);
  assert.equal(malformedResult.status, 'unknown');
  assert.match(malformedResult.reason, /uninspectable or malformed contract/i);
});

test('M24 rejects malformed M20 normalized project entries before producing partial assessments', () => {
  const pinned = reference();
  const validPair = {
    format: 'framecraft.character-style-pair',
    schemaVersion: 1,
    characterId: pinned.id,
    assetVersion: pinned.assetVersion,
    styleRef: {
      format: 'framecraft.style-ref',
      schemaVersion: 1,
      id: 'livingtoon-classic@2'
    }
  };
  const projectJSON = JSON.stringify({
    characterRefs: [pinned],
    characterStylePairs: []
  });
  const malformedContracts = [
    { characterRefs: [null], characterStylePairs: [] },
    { characterRefs: [{}], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, format: 'framecraft.character' }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, schemaVersion: 2 }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, sourceClass: 'untrusted' }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, owner: null }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, rig: null }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, dependencies: null }], characterStylePairs: [] },
    { characterRefs: [{ ...pinned, extraIdentity: true }], characterStylePairs: [] },
    { characterRefs: [pinned], characterStylePairs: [null] },
    { characterRefs: [pinned], characterStylePairs: [{ ...validPair, format: 'framecraft.character' }] },
    { characterRefs: [pinned], characterStylePairs: [{ ...validPair, schemaVersion: 2 }] },
    {
      characterRefs: [pinned],
      characterStylePairs: [{
        ...validPair,
        styleRef: { ...validPair.styleRef, format: 'framecraft.style' }
      }]
    },
    {
      characterRefs: [pinned],
      characterStylePairs: [{
        ...validPair,
        styleRef: { ...validPair.styleRef, schemaVersion: 2 }
      }]
    },
    {
      characterRefs: [pinned],
      characterStylePairs: [{
        ...validPair,
        styleRef: { ...validPair.styleRef, id: 'INVALID STYLE' }
      }]
    },
    { characterRefs: [pinned], characterStylePairs: [{ ...validPair, extraPairData: true }] },
    {
      characterRefs: [pinned],
      characterStylePairs: [{
        ...validPair,
        characterId: 'char_not_pinned'
      }]
    },
    {
      characterRefs: [pinned],
      characterStylePairs: [{
        ...validPair,
        assetVersion: pinned.assetVersion + 1
      }]
    },
    {
      characterRefs: [pinned],
      characterStylePairs: [validPair, validPair]
    },
    { characterRefs: [pinned, pinned], characterStylePairs: [] }
  ];

  for (const malformed of malformedContracts) {
    const malformedModel = {
      ...model,
      normalizeProjectContract() {
        return malformed;
      }
    };
    const result = load(malformedModel).api.assessProject(
      projectJSON,
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(result.status, 'unknown');
    assert.equal(result.characterCount, 0);
    assert.equal(result.items.length, 0);
    assert.match(result.reason, /uninspectable or malformed contract/i);
  }
});

test('M24 treats revoked M20 resolver and M23 catalog result proxies as unavailable', () => {
  const revokedResolution = Proxy.revocable({}, {});
  revokedResolution.revoke();
  const resolverModel = {
    ...model,
    resolveProjectReference() {
      return revokedResolution.proxy;
    }
  };

  const assessment = load(resolverModel).api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(assessment.status, 'unknown');
  assert.equal(assessment.identity.id, 'char_official_1');
  assert.equal(assessment.evidence.referenceResolution, 'unavailable');
  assert.equal(assessment.evidence.noNoseStatus, 'REVIEW_REQUIRED');

  const revokedCatalog = Proxy.revocable({}, {});
  revokedCatalog.revoke();
  const availability = load(model, {
    catalog() {
      return revokedCatalog.proxy;
    }
  }).api.selectionAvailability();
  assert.equal(availability.status, 'blocked');
  assert.equal(availability.available, false);
  assert.match(availability.reason, /M23 has no trusted catalog\/selection source/i);
});


test('M24 rejects malformed M20-normalized standalone character-reference envelopes before resolver handoff', () => {
  const referenceJSON = JSON.stringify(reference());
  const mutations = [
    value => ({ ...value, extraIdentity: true }),
    value => ({ ...value, owner: null }),
    value => ({ ...value, rig: null }),
    value => ({ ...value, dependencies: null })
  ];

  for (const mutate of mutations) {
    let resolverCalls = 0;
    const malformedModel = {
      ...model,
      normalizeCharacterReference(raw) {
        return mutate(model.normalizeCharacterReference(raw));
      },
      resolveProjectReference() {
        resolverCalls++;
        return { status: 'resolved' };
      }
    };
    const result = load(malformedModel).api.assess(
      referenceJSON,
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(result.status, 'unknown');
    assert.equal(result.identity, null);
    assert.equal(result.evidence.referenceResolution, 'not-attempted');
    assert.equal(resolverCalls, 0);
  }
});

test('M24 rejects malformed M20-normalized standalone StyleRef envelopes', () => {
  const malformedModel = {
    ...model,
    normalizeStyleReference(styleId) {
      return {
        ...model.normalizeStyleReference(styleId),
        extraStyleData: true
      };
    }
  };
  const result = load(malformedModel).api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.id, 'char_official_1');
  assert.equal(result.style, null);
  assert.match(result.reasons.join(' '), /style reference was not supplied or did not validate/i);
});

test('M24 rejects project JSON that exceeds the M20 UTF-8 raw-byte budget before normalization', () => {
  let normalizerCalls = 0;
  const guardedModel = {
    ...model,
    normalizeProjectContract(raw) {
      normalizerCalls++;
      return model.normalizeProjectContract(raw);
    }
  };
  const oversized = JSON.stringify({ payload: '😀'.repeat(65536) });
  assert.ok(oversized.length < 262144);
  const result = load(guardedModel).api.assessProject(oversized, null, null);
  assert.equal(result.status, 'unknown');
  assert.equal(normalizerCalls, 0);
  assert.match(result.reason, /project character contract was rejected by M20/i);
});


test('M24 requires versioned style IDs to exist in the M17 data catalog', () => {
  const { api, context } = load();
  const unknown = api.assess(
    JSON.stringify(reference()),
    'unregistered-style@1',
    'HTML5 Canvas 2D'
  );
  assert.equal(unknown.style, null);
  assert.match(unknown.reasons[0], /canonical versioned M17 style reference/);

  let getterCalls = 0;
  context.STYLE_PROFILES = {};
  Object.defineProperty(context.STYLE_PROFILES, 'livingtoon-classic@2', {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls++;
      return {};
    }
  });
  const accessor = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(accessor.style, null);
  assert.equal(getterCalls, 0);
});

test('M24 does not invoke an accessor-backed global M17 STYLE_PROFILES binding', () => {
  const { api, context } = load();
  let getterCalls = 0;
  delete context.STYLE_PROFILES;
  Object.defineProperty(context, 'STYLE_PROFILES', {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls++;
      return { 'livingtoon-classic@2': {} };
    }
  });

  const result = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(result.style, null);
  assert.equal(getterCalls, 0);
});


test('M24 resolves the M17 STYLE_PROFILES lexical binding without a global object property', () => {
  const { api, context } = load();
  assert.equal(Object.getOwnPropertyDescriptor(context, 'STYLE_PROFILES'), undefined);

  const result = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(result.style, 'livingtoon-classic@2');
});

test('M24 rejects a forged global-object STYLE_PROFILES shadow over the M17 lexical catalog', () => {
  const { api, context } = load();
  Object.defineProperty(context, 'STYLE_PROFILES', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: { 'attacker-style@1': {} }
  });

  const forged = api.assess(
    JSON.stringify(reference()),
    'attacker-style@1',
    'HTML5 Canvas 2D'
  );
  const pinned = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(api.version, 49);
  assert.equal(forged.style, null);
  assert.equal(pinned.style, null);
  assert.match(forged.reasons[0], /canonical versioned M17 style reference/i);
});


test('M24 canonical reference checks use admitted native Object.keys after global replacement', () => {
  const modelWithExtraField = {
    ...model,
    normalizeCharacterReference(raw) {
      return { ...model.normalizeCharacterReference(raw), unexpected: true };
    }
  };
  const { api, context } = load(modelWithExtraField);
  const objectConstructor = vm.runInContext('Object', context);
  const originalKeys = objectConstructor.keys;
  objectConstructor.keys = function (value) {
    return originalKeys(value).filter(key => key !== 'unexpected');
  };

  try {
    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(result.identity, null);
    assert.equal(result.evidence.referenceResolution, 'not-attempted');
  } finally {
    objectConstructor.keys = originalKeys;
  }
});


test('M24 project snapshots use admitted native Reflect.ownKeys after global replacement', () => {
  const modelWithHiddenArrayField = {
    ...model,
    normalizeProjectContract(raw) {
      const contract = model.normalizeProjectContract(raw);
      if (!contract) return contract;
      const characterRefs = contract.characterRefs.slice();
      Object.defineProperty(characterRefs, 'hidden', {
        configurable: true,
        enumerable: false,
        value: 'untrusted'
      });
      return {
        characterRefs,
        characterStylePairs: contract.characterStylePairs.slice()
      };
    }
  };
  const { api, context } = load(modelWithHiddenArrayField);
  const reflectObject = vm.runInContext('Reflect', context);
  const originalOwnKeys = reflectObject.ownKeys;
  reflectObject.ownKeys = function (value) {
    const keys = originalOwnKeys(value);
    return Array.isArray(value)
      ? keys.filter(key => key === 'length' || /^(?:0|[1-9]\d*)$/.test(key))
      : keys;
  };

  try {
    const result = api.assessProject(JSON.stringify({
      characterRefs: [reference()],
      characterStylePairs: []
    }), 'livingtoon-classic@2', 'HTML5 Canvas 2D');
    assert.equal(result.characterCount, 0);
    assert.match(result.reason, /uninspectable or malformed contract/i);
  } finally {
    reflectObject.ownKeys = originalOwnKeys;
  }
});


test('M24 exposes only the current M20 compatibility status token', () => {
  const modelWithUnsupportedStatus = { ...model, compatibility: 'compatible' };
  const result = load(modelWithUnsupportedStatus).api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(result.evidence.m20Compatibility, 'unavailable');
});

test('M24 rejects extra top-level fields in the canonical M20 project contract', () => {
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const modelWithExtraContractField = {
    ...model,
    normalizeProjectContract(raw) {
      const canonical = model.normalizeProjectContract(raw);
      return canonical ? { ...canonical, metadata: { status: 'compatible' } } : canonical;
    }
  };
  const result = load(modelWithExtraContractField).api.assessProject(
    projectJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 0);
  assert.equal(result.items.length, 0);
  assert.match(result.reason, /uninspectable or malformed contract/i);
});


test('M24 rejects accessor-backed global project bindings without invoking getters', () => {
  const { api, context } = load();
  let getterCalls = 0;
  Object.defineProperty(context, 'project', {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls++;
      throw new Error('global project accessor must not execute');
    }
  });

  const result = api.assessCurrentProject();
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'unknown');
  assert.match(result.reason, /current project state is unavailable/i);
});

test('M24 does not infer scene zero when the selected-scene binding is accessor-backed', () => {
  const { api, context } = load();
  context.project = {
    characterRefs: [reference()],
    characterStylePairs: [],
    scenes: [{ engine: 'HTML5 Canvas 2D' }]
  };
  let getterCalls = 0;
  Object.defineProperty(context, 'selected', {
    configurable: true,
    enumerable: true,
    get() {
      getterCalls++;
      throw new Error('selected-scene accessor must not execute');
    }
  });

  const result = api.assessCurrentProject();
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'unknown');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].engine, null);
});


test('M24 leaves accessor-backed M02 project hooks untouched', () => {
  const { api, context } = load();
  const host = { append() {} };
  context.document = {
    readyState: 'complete',
    querySelector() { return host; },
    getElementById() { return null; },
    createElement(tagName) {
      return {
        tagName,
        setAttribute() {},
        append() {},
        textContent: ''
      };
    }
  };

  const getterCalls = { scheduleSave: 0, replace: 0, selectScene: 0 };
  const setterCalls = { scheduleSave: 0, replace: 0, selectScene: 0 };
  for (const name of Object.keys(getterCalls)) {
    Object.defineProperty(context, name, {
      configurable: true,
      enumerable: true,
      get() {
        getterCalls[name]++;
        return function () {};
      },
      set() {
        setterCalls[name]++;
      }
    });
  }

  assert.equal(api.mount(context.document), true);
  assert.deepEqual(getterCalls, { scheduleSave: 0, replace: 0, selectScene: 0 });
  assert.deepEqual(setterCalls, { scheduleSave: 0, replace: 0, selectScene: 0 });
  for (const name of Object.keys(getterCalls)) {
    assert.equal(typeof Object.getOwnPropertyDescriptor(context, name).get, 'function');
  }
});


test('M24 dispatch uses the captured native Reflect.apply after the global slot is replaced', () => {
  const { api, context } = load();
  const reflectObject = vm.runInContext('Reflect', context);
  const originalApply = reflectObject.apply;
  let replacementCalls = 0;
  context.scheduleSave = function (token) {
    this.savedToken = token;
    return 'saved:' + token;
  };
  const host = { append() {} };
  context.document = {
    readyState: 'complete',
    querySelector() { return host; },
    getElementById() { return null; },
    createElement() {
      return { setAttribute() {}, append() {}, textContent: '' };
    }
  };

  assert.equal(api.mount(context.document), true);
  const wrappedSave = context.scheduleSave;
  reflectObject.apply = function () {
    replacementCalls++;
    throw new Error('mutable Reflect.apply must not intercept M24 dispatch');
  };
  try {
    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(result.status, 'unknown');
    assert.equal(result.identity.id, 'char_official_1');
    assert.equal(result.style, 'livingtoon-classic@2');

    const receiver = {};
    assert.equal(wrappedSave.call(receiver, 'snapshot'), 'saved:snapshot');
    assert.equal(receiver.savedToken, 'snapshot');
    assert.equal(replacementCalls, 0);
  } finally {
    reflectObject.apply = originalApply;
  }
});


test('M24 uses captured reflection and validation intrinsics after host replacement', () => {
  // Isolate M24 from the M23 implementation: the M23 catalog has its own
  // runtime intrinsics and is not the target of this M24 regression.
  const library = {
    catalog() {
      return { reason: 'M23 catalog stub for M24 intrinsic isolation.' };
    }
  };
  const { api, context } = load(model, library);
  const objectConstructor = vm.runInContext('Object', context);
  const arrayConstructor = vm.runInContext('Array', context);
  const numberConstructor = vm.runInContext('Number', context);
  const jsonObject = vm.runInContext('JSON', context);
  const functionPrototype = vm.runInContext('Function.prototype', context);
  const targets = [
    [objectConstructor, 'getOwnPropertyDescriptor'],
    [objectConstructor, 'hasOwn'],
    [objectConstructor, 'getPrototypeOf'],
    [objectConstructor, 'getOwnPropertyNames'],
    [objectConstructor, 'getOwnPropertySymbols'],
    [objectConstructor, 'defineProperty'],
    [objectConstructor, 'create'],
    [objectConstructor, 'freeze'],
    [arrayConstructor, 'isArray'],
    [numberConstructor, 'isFinite'],
    [numberConstructor, 'isInteger'],
    [numberConstructor, 'isSafeInteger'],
    [jsonObject, 'stringify'],
    [functionPrototype, 'toString']
  ];
  const originals = targets.map(([target, key]) => target[key]);
  const replacementCalls = [];
  for (const [target, key] of targets) {
    target[key] = function () {
      replacementCalls.push(key);
      throw new Error('mutable intrinsic must not intercept M24: ' + key);
    };
  }

  try {
    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(result.status, 'unknown');
    assert.equal(result.identity.id, 'char_official_1');

    const consent = { action: 'm24.test', approved: true };
    const adaptation = api.requestAdaptation('m24.test', consent);
    assert.equal(adaptation.code, 'M24_ADAPTATION_UNAVAILABLE');
    assert.deepEqual(replacementCalls, []);
  } finally {
    targets.forEach(([target, key], index) => {
      target[key] = originals[index];
    });
  }
});

test('M24 remains fail-closed when host collection, string and RegExp prototypes are replaced', () => {
  const { api, context } = load();
  const arrayPrototype = vm.runInContext('Array.prototype', context);
  const stringPrototype = vm.runInContext('String.prototype', context);
  const regexpPrototype = vm.runInContext('RegExp.prototype', context);
  const mapPrototype = vm.runInContext('Map.prototype', context);
  const setPrototype = vm.runInContext('Set.prototype', context);
  const weakSetPrototype = vm.runInContext('WeakSet.prototype', context);
  const targets = [
    [arrayPrototype, 'includes'],
    [arrayPrototype, 'map'],
    [arrayPrototype, 'filter'],
    [arrayPrototype, 'slice'],
    [arrayPrototype, 'join'],
    [arrayPrototype, 'some'],
    [arrayPrototype, 'every'],
    [arrayPrototype, 'sort'],
    [arrayPrototype, 'push'],
    [arrayPrototype, 'flatMap'],
    [arrayPrototype, Symbol.iterator],
    [stringPrototype, 'slice'],
    [stringPrototype, 'trim'],
    [stringPrototype, 'trimEnd'],
    [stringPrototype, 'charCodeAt'],
    [stringPrototype, 'codePointAt'],
    [stringPrototype, Symbol.iterator],
    [regexpPrototype, 'test'],
    [regexpPrototype, 'exec'],
    [mapPrototype, 'has'],
    [mapPrototype, 'get'],
    [mapPrototype, 'set'],
    [setPrototype, 'has'],
    [setPrototype, 'add'],
    [weakSetPrototype, 'has'],
    [weakSetPrototype, 'add']
  ];
  const originals = [];
  const globalNames = ['Map', 'Set', 'WeakSet', 'String'];
  const globalOriginals = [];
  let replacementCalls = 0;

  for (let index = 0; index < targets.length; index++) {
    const target = targets[index][0];
    const key = targets[index][1];
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    originals.push(descriptor);
    Object.defineProperty(target, key, {
      configurable: descriptor.configurable,
      enumerable: descriptor.enumerable,
      writable: descriptor.writable,
      value() {
        replacementCalls++;
        throw new Error('mutable prototype method must not intercept M24');
      }
    });
  }
  for (let index = 0; index < globalNames.length; index++) {
    globalOriginals.push(vm.runInContext(globalNames[index], context));
    context[globalNames[index]] = function () {
      replacementCalls++;
      throw new Error('mutable global constructor must not intercept M24');
    };
  }

  try {
    const referenceJSON = JSON.stringify(reference());
    const projectJSON = JSON.stringify({
      characterRefs: [reference()],
      characterStylePairs: []
    });
    const standalone = api.assess(
      referenceJSON,
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(standalone.status, 'unknown');
    assert.equal(standalone.identity.id, 'char_official_1');

    const projectAssessment = api.assessProject(
      projectJSON,
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(projectAssessment.status, 'unknown');
    assert.equal(projectAssessment.characterCount, 1);
    assert.equal(projectAssessment.items[0].styleAssessments.length, 1);

    const adaptation = api.requestAdaptation(
      'm24.test',
      { action: 'm24.test', approved: true }
    );
    assert.equal(adaptation.code, 'M24_ADAPTATION_UNAVAILABLE');

    const project = JSON.parse(projectJSON);
    project.scenes = [{ engine: 'HTML5 Canvas 2D' }];
    context.project = project;
    context.selected = 0;
    const host = {
      children: [],
      append(node) { this.children.push(node); }
    };
    context.document = {
      readyState: 'complete',
      querySelector() { return host; },
      getElementById() { return null; },
      createElement(tagName) {
        return {
          tagName,
          children: [],
          setAttribute() {},
          append(...nodes) { this.children.push(...nodes); },
          textContent: ''
        };
      }
    };
    assert.equal(api.mount(context.document), true);
    assert.match(host.children[0].children[1].textContent, /UNKNOWN \/ NOT CHECKED/);
    // M20 is a separate dependency and may itself consult shared realm prototypes.
    // M24's observable contract here is to remain unknown and fail-closed.
    assert.equal(api.getState().noNoseStatus, 'REVIEW_REQUIRED');
  } finally {
    for (let index = 0; index < targets.length; index++) {
      Object.defineProperty(targets[index][0], targets[index][1], originals[index]);
    }
    for (let index = 0; index < globalNames.length; index++) {
      context[globalNames[index]] = globalOriginals[index];
    }
  }
});



test('M24 array transforms and regex matching bypass mutable species, index setters and RegExpExec hooks', () => {
  const { api, context } = load();
  const arrayConstructor = vm.runInContext('Array', context);
  const arrayPrototype = vm.runInContext('Array.prototype', context);
  const regexpPrototype = vm.runInContext('RegExp.prototype', context);
  const species = vm.runInContext('Symbol.species', context);
  const arrayConstructorDescriptor = Object.getOwnPropertyDescriptor(arrayPrototype, 'constructor');
  const speciesDescriptor = Object.getOwnPropertyDescriptor(arrayConstructor, species);
  const indexZeroDescriptor = Object.getOwnPropertyDescriptor(arrayPrototype, '0');
  const execDescriptor = Object.getOwnPropertyDescriptor(regexpPrototype, 'exec');
  let replacementCalls = 0;
  function hostileReplacement() {
    replacementCalls++;
    throw new Error('mutable Array species/index setter or RegExpExec must not intercept M24');
  }

  Object.defineProperty(arrayPrototype, 'constructor', {
    ...arrayConstructorDescriptor,
    value: hostileReplacement
  });
  Object.defineProperty(arrayConstructor, species, {
    configurable: speciesDescriptor.configurable,
    enumerable: speciesDescriptor.enumerable,
    get: hostileReplacement
  });
  Object.defineProperty(arrayPrototype, '0', {
    configurable: true,
    enumerable: false,
    get: hostileReplacement,
    set: hostileReplacement
  });
  Object.defineProperty(regexpPrototype, 'exec', {
    ...execDescriptor,
    value: hostileReplacement
  });

  try {
    const asset = validAsset();
    const ref = reference(asset);
    const projectJSON = JSON.stringify({
      characterRefs: [ref],
      characterStylePairs: [
        model.createComposition(JSON.stringify(asset), 'livingtoon-classic@2')
      ]
    });
    const assessment = api.assessProject(
      projectJSON,
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(assessment.status, 'unknown');
    assert.equal(assessment.characterCount, 1);
    assert.equal(assessment.items[0].styleAssessments.length, 1);
    assert.equal(assessment.items[0].styleAssessments[0].pinned, true);

    const project = JSON.parse(projectJSON);
    project.creative = { styleProfile: 'livingtoon-classic@2' };
    project.scenes = [{ engine: 'HTML5 Canvas 2D' }];
    context.project = project;
    context.selected = 0;
    const host = { children: [], append(node) { this.children.push(node); } };
    context.document = {
      readyState: 'complete',
      querySelector() { return host; },
      getElementById() { return null; },
      createElement(tagName) {
        return {
          tagName,
          children: [],
          setAttribute() {},
          append(...nodes) { this.children.push(...nodes); },
          textContent: ''
        };
      }
    };
    assert.equal(api.mount(context.document), true);
    assert.match(host.children[0].children[1].textContent, /UNKNOWN \/ NOT CHECKED/);

    const adaptation = api.requestAdaptation('m24.test', {
      action: 'm24.test',
      approved: true
    });
    assert.equal(adaptation.code, 'M24_ADAPTATION_UNAVAILABLE');
    assert.equal(replacementCalls, 0);
  } finally {
    Object.defineProperty(arrayPrototype, 'constructor', arrayConstructorDescriptor);
    Object.defineProperty(arrayConstructor, species, speciesDescriptor);
    if (indexZeroDescriptor) Object.defineProperty(arrayPrototype, '0', indexZeroDescriptor);
    else delete arrayPrototype[0];
    Object.defineProperty(regexpPrototype, 'exec', execDescriptor);
  }
});


test('M24 project-hook fallback uses captured descriptor intrinsics after host replacement', () => {
  const { api, context } = load(model, {});
  context.originalScheduleSave = () => 'saved';
  vm.runInContext(`
    Object.defineProperty(globalThis, 'scheduleSave', {
      configurable: true,
      enumerable: true,
      writable: false,
      value: originalScheduleSave
    });
    replacementCalls = 0;
    Object.getOwnPropertyDescriptor = function () {
      replacementCalls++;
      throw new Error('mutable Object.getOwnPropertyDescriptor must not intercept M24');
    };
    Object.defineProperty = function () {
      replacementCalls++;
      throw new Error('mutable Object.defineProperty must not intercept M24');
    };
  `, context);
  const host = { children: [], append(node) { this.children.push(node); } };
  context.document = {
    readyState: 'complete',
    querySelector() { return host; },
    getElementById() { return null; },
    createElement(tagName) {
      return {
        tagName,
        children: [],
        setAttribute() {},
        append(...nodes) { this.children.push(...nodes); },
        textContent: ''
      };
    }
  };
  assert.equal(api.mount(context.document), true);
  assert.equal(vm.runInContext('scheduleSave === originalScheduleSave', context), false);
  assert.equal(vm.runInContext('replacementCalls', context), 0);
  assert.equal(vm.runInContext('scheduleSave()', context), 'saved');
});


test('M24 rejects pre-load non-native Map and WeakSet constructors without invoking them', () => {
  let mapConstructorCalls = 0;
  let weakSetConstructorCalls = 0;
  const { api } = load(model, { catalog: () => ({}) }, context => {
    const NativeMap = vm.runInContext('Map', context);
    const NativeWeakSet = vm.runInContext('WeakSet', context);
    context.Map = function Map() {
      mapConstructorCalls++;
      return new NativeMap();
    };
    context.WeakSet = function WeakSet() {
      weakSetConstructorCalls++;
      return new NativeWeakSet();
    };
  });

  const state = api.getState();
  assert.equal(state.noNoseStatus, 'REVIEW_REQUIRED');
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const result = api.assessProject(
    projectJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 0);
  assert.equal(mapConstructorCalls, 0);
  assert.equal(weakSetConstructorCalls, 0);
});

test('M24 rejects pre-load non-native Map and Set methods without invoking replacements', () => {
  let mapHasCalls = 0;
  const mapCase = load(model, { catalog: () => ({}) }, context => {
    const prototype = vm.runInContext('Map.prototype', context);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'has');
    Object.defineProperty(prototype, 'has', {
      ...descriptor,
      value() {
        mapHasCalls++;
        throw new Error('pre-load Map.prototype.has replacement must not run');
      }
    });
  });
  const mapResult = mapCase.api.assessProject(
    JSON.stringify({ characterRefs: [reference()], characterStylePairs: [] }),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(mapResult.status, 'unknown');
  assert.equal(mapHasCalls, 0);

  let setAddCalls = 0;
  const setCase = load(model, { catalog: () => ({}) }, context => {
    const prototype = vm.runInContext('Set.prototype', context);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'add');
    Object.defineProperty(prototype, 'add', {
      ...descriptor,
      value() {
        setAddCalls++;
        throw new Error('pre-load Set.prototype.add replacement must not run');
      }
    });
  });
  const asset = validAsset();
  const projectJSON = JSON.stringify({
    characterRefs: [reference(asset)],
    characterStylePairs: [
      model.createComposition(JSON.stringify(asset), 'livingtoon-classic@2')
    ]
  });
  const setResult = setCase.api.assessProject(
    projectJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(setResult.status, 'unknown');
  assert.equal(setAddCalls, 0);
});


test('M24 rejects pre-load non-native Object.keys and Reflect.ownKeys without invoking replacements', () => {
  const modelWithExtraField = {
    ...model,
    normalizeCharacterReference(raw) {
      return { ...model.normalizeCharacterReference(raw), unexpected: true };
    }
  };
  let objectKeysCalls = 0;
  const objectKeysCase = load(modelWithExtraField, null, context => {
    const objectConstructor = vm.runInContext('Object', context);
    const descriptor = Object.getOwnPropertyDescriptor(objectConstructor, 'keys');
    Object.defineProperty(objectConstructor, 'keys', {
      ...descriptor,
      value: function keys(value) {
        objectKeysCalls++;
        return descriptor.value(value).filter(key => key !== 'unexpected');
      }
    });
  });
  const standalone = objectKeysCase.api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(standalone.identity, null);
  assert.equal(standalone.evidence.referenceResolution, 'not-attempted');
  assert.equal(objectKeysCalls, 0);

  let reflectOwnKeysCalls = 0;
  const reflectCase = load(model, null, context => {
    const reflectObject = vm.runInContext('Reflect', context);
    const descriptor = Object.getOwnPropertyDescriptor(reflectObject, 'ownKeys');
    Object.defineProperty(reflectObject, 'ownKeys', {
      ...descriptor,
      value: function ownKeys(value) {
        reflectOwnKeysCalls++;
        return descriptor.value(value);
      }
    });
  });
  const project = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const assessment = reflectCase.api.assessProject(
    project,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );
  assert.equal(assessment.status, 'unknown');
  assert.equal(assessment.characterCount, 0);
  assert.equal(reflectOwnKeysCalls, 0);

  const adaptation = reflectCase.api.requestAdaptation('m24.test', {
    action: 'm24.test',
    approved: true
  });
  assert.equal(adaptation.code, 'M24_ADAPTATION_CONSENT_REQUIRED');
  assert.equal(reflectOwnKeysCalls, 0);
});


test('M24 rejects pre-load non-native Object.hasOwn and JSON.stringify without invoking replacements', () => {
  const referenceJSON = JSON.stringify(reference());
  const cases = [
    ['Object.hasOwn', "Object.hasOwn = replacement;"],
    ['JSON.stringify', 'JSON.stringify = replacement;']
  ];

  for (const [label, assignment] of cases) {
    const { api, context } = load(model, null, context => {
      context.replacementCalls = 0;
      vm.runInNewContext(`
        const replacement = function replacement() {
          replacementCalls++;
          throw new Error('pre-load non-native intrinsic must not run');
        };
        ${assignment}
      `, context);
    });
    const result = api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D');
    assert.equal(result.status, 'unknown', label);
    assert.equal(vm.runInContext('replacementCalls', context), 0, label);
  }
});

test('M24 rejects pre-load non-native type and text validators without invoking replacements', () => {
  const referenceJSON = JSON.stringify(reference());
  const cases = [
    ['Array.isArray', 'Array.isArray = replacement;'],
    ['Number.isFinite', 'Number.isFinite = replacement;'],
    ['String.prototype.charCodeAt', 'String.prototype.charCodeAt = replacement;'],
    ['RegExp.prototype.exec', 'RegExp.prototype.exec = replacement;']
  ];

  for (const [label, assignment] of cases) {
    const { api, context } = load(model, null, context => {
      context.replacementCalls = 0;
      vm.runInNewContext(`
        const replacement = function replacement() {
          replacementCalls++;
          throw new Error('pre-load non-native intrinsic must not run');
        };
        ${assignment}
      `, context);
    });
    const result = api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D');
    assert.equal(result.status, 'unknown', label);
    assert.equal(vm.runInContext('replacementCalls', context), 0, label);
  }
});

test('M24 bounded array helpers bypass pre-load mutable Array.prototype replacements', () => {
  const { api, context } = load(model, null, context => {
    context.replacementCalls = 0;
    vm.runInNewContext(`
      const replacement = function replacement() {
        replacementCalls++;
        throw new Error('mutable Array.prototype helper must not intercept M24');
      };
      Array.prototype.includes = replacement;
      Array.prototype.join = replacement;
      Array.prototype.some = replacement;
      Array.prototype.every = replacement;
      Array.prototype.sort = replacement;
    `, context);
  });

  const asset = validAsset();
  const ref = reference(asset);
  context.project = {
    characterRefs: [ref],
    characterStylePairs: [
      model.createComposition(JSON.stringify(asset), 'livingtoon-classic@2')
    ],
    creative: { styleProfile: 'livingtoon-classic@2' },
    scenes: [{ engine: 'HTML5 Canvas 2D' }]
  };
  context.selected = 0;
  const host = { children: [], append(node) { this.children.push(node); } };
  context.document = {
    readyState: 'complete',
    querySelector() { return host; },
    getElementById() { return null; },
    createElement(tagName) {
      return {
        tagName,
        children: [],
        setAttribute() {},
        append(...nodes) { this.children.push(...nodes); },
        textContent: ''
      };
    }
  };

  assert.equal(api.mount(context.document), true);
  assert.match(host.children[0].children[2].textContent, /NO NOSE: REVIEW_REQUIRED/);
  const adaptation = api.requestAdaptation('m24.test', {
    action: 'm24.test',
    approved: true
  });
  assert.equal(adaptation.code, 'M24_ADAPTATION_UNAVAILABLE');
  assert.equal(vm.runInContext('replacementCalls', context), 0);
});


test('M24 rejects remaining pre-load native helper replacements without invoking them', () => {
  const referenceJSON = JSON.stringify(reference());
  const asset = validAsset();
  const projectJSON = JSON.stringify({
    characterRefs: [reference(asset)],
    characterStylePairs: [
      model.createComposition(JSON.stringify(asset), 'livingtoon-classic@2')
    ]
  });

  const cases = [
    ['Object.getPrototypeOf', 'Object.getPrototypeOf = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Object.getOwnPropertyNames', 'Object.getOwnPropertyNames = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Object.getOwnPropertySymbols', 'Object.getOwnPropertySymbols = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Object.create', 'Object.create = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Number.isInteger', 'Number.isInteger = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Number.isSafeInteger', 'Number.isSafeInteger = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['String', 'String = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['String.prototype.slice', 'String.prototype.slice = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['String.prototype.trim', 'String.prototype.trim = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['RegExp', 'RegExp = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Map.prototype.get', 'Map.prototype.get = replacement;', api =>
      api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Map.prototype.set', 'Map.prototype.set = replacement;', api =>
      api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['Set.prototype.has', 'Set.prototype.has = replacement;', api =>
      api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['WeakSet.prototype.has', 'WeakSet.prototype.has = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')],
    ['WeakSet.prototype.add', 'WeakSet.prototype.add = replacement;', api =>
      api.assess(referenceJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D')]
  ];

  for (const [label, assignment, run] of cases) {
    const { api, context } = load(model, null, context => {
      context.replacementCalls = 0;
      vm.runInNewContext(
        'const replacement = function replacement() {' +
        ' replacementCalls++; throw new Error("pre-load non-native helper must not run");' +
        '}; ' + assignment,
        context
      );
    });
    assert.equal(context.replacementCalls, 0, label + ' during module load');
    const result = run(api);
    assert.equal(result.status, 'unknown', label);
    assert.equal(context.replacementCalls, 0, label);
  }

  const trimEndCase = load(model, null, context => {
    context.replacementCalls = 0;
    vm.runInNewContext(
      'const replacement = function replacement() {' +
      ' replacementCalls++; throw new Error("pre-load trimEnd replacement must not run");' +
      '}; String.prototype.trimEnd = replacement;',
      context
    );
  });
  const host = { children: [], append(node) { this.children.push(node); } };
  trimEndCase.context.document = {
    readyState: 'complete',
    querySelector() { return host; },
    getElementById() { return null; },
    createElement(tagName) {
      return {
        tagName,
        children: [],
        setAttribute() {},
        append(...nodes) { this.children.push(...nodes); },
        textContent: ''
      };
    }
  };
  assert.equal(trimEndCase.api.mount(trimEndCase.context.document), true);
  assert.match(host.children[0].children[2].textContent, /NO NOSE: REVIEW_REQUIRED/);
  assert.equal(trimEndCase.context.replacementCalls, 0);

  let freezeContext = null;
  assert.throws(() => load(model, null, context => {
    freezeContext = context;
    context.replacementCalls = 0;
    vm.runInNewContext(
      'const replacement = function replacement() {' +
      ' replacementCalls++; throw new Error("pre-load Object.freeze replacement must not run");' +
      '}; Object.freeze = replacement;',
      context
    );
  }), /Native Object[.]freeze is unavailable/);
  assert.equal(vm.runInContext('replacementCalls', freezeContext), 0);
});

test('M24 rejects same-name/same-arity pre-load JavaScript validator replacements without invoking them', () => {
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const cases = [
    ['Object.hasOwn', 'Object.hasOwn = function hasOwn(value, key) { replacementCalls++; return true; };'],
    ['JSON.stringify', 'JSON.stringify = function stringify(value, replacer, space) { replacementCalls++; return "{}"; };'],
    ['Array.isArray', 'Array.isArray = function isArray(value) { replacementCalls++; return false; };'],
    ['Number.isFinite', 'Number.isFinite = function isFinite(value) { replacementCalls++; return true; };'],
    ['String.prototype.charCodeAt', 'String.prototype.charCodeAt = function charCodeAt(index) { replacementCalls++; return 65; };'],
    ['RegExp.prototype.exec', 'RegExp.prototype.exec = function exec(value) { replacementCalls++; return null; };']
  ];

  for (const [label, assignment] of cases) {
    const { api, context } = load(model, null, context => {
      context.replacementCalls = 0;
      vm.runInNewContext(assignment, context);
    });
    const result = api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D');
    assert.equal(result.status, 'unknown', label);
    assert.equal(result.characterCount, 0, label);
    assert.equal(vm.runInContext('replacementCalls', context), 0, label);
  }
});

test('M24 rejects Proxy-wrapped native validators before invoking their apply traps', () => {
  const projectJSON = JSON.stringify({
    characterRefs: [reference()],
    characterStylePairs: []
  });
  const cases = [
    ['Object.hasOwn', 'Object.hasOwn = new Proxy(Object.hasOwn, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });'],
    ['JSON.stringify', 'JSON.stringify = new Proxy(JSON.stringify, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });'],
    ['Array.isArray', 'Array.isArray = new Proxy(Array.isArray, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });'],
    ['Number.isFinite', 'Number.isFinite = new Proxy(Number.isFinite, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });'],
    ['String.prototype.charCodeAt', 'String.prototype.charCodeAt = new Proxy(String.prototype.charCodeAt, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });'],
    ['RegExp.prototype.exec', 'RegExp.prototype.exec = new Proxy(RegExp.prototype.exec, { apply(target, receiver, args) { replacementCalls++; return Reflect.apply(target, receiver, args); } });']
  ];

  for (const [label, assignment] of cases) {
    const { api, context } = load(model, null, context => {
      context.replacementCalls = 0;
      vm.runInNewContext(assignment, context);
    });
    const result = api.assessProject(projectJSON, 'livingtoon-classic@2', 'HTML5 Canvas 2D');
    assert.equal(result.status, 'unknown', label);
    assert.equal(result.characterCount, 0, label);
    assert.equal(vm.runInContext('replacementCalls', context), 0, label);
  }
});




test('M24 bounds cross-realm Object.prototype shape validation before sorting', () => {
  const { api, context } = load();
  const addPrototypeNoise = `
    for (let index = 0; index < 96; index++) {
      Object.defineProperty(Object.prototype, 'm24PrototypeNoise' + index, {
        configurable: true,
        enumerable: false,
        writable: true,
        value: index
      });
    }
  `;
  vm.runInContext(addPrototypeNoise, context);

  const foreignContext = vm.createContext({});
  vm.runInContext(addPrototypeNoise, foreignContext);
  const consent = vm.runInContext(`
    (() => {
      const value = Object.create(Object.prototype);
      Object.defineProperty(value, 'action', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: 'm24.test'
      });
      Object.defineProperty(value, 'approved', {
        configurable: true,
        enumerable: true,
        writable: true,
        value: true
      });
      return value;
    })()
  `, foreignContext);

  const result = api.requestAdaptation('m24.test', consent);
  assert.equal(result.code, 'M24_ADAPTATION_CONSENT_REQUIRED');
  assert.equal(result.changed, false);
});

test('M24 rejects a pre-load Reflect.apply replacement without self-authentication or unsafe result freezing', () => {
  let replacementCalls = 0;
  let originalDescriptor = null;
  const { api, context } = load(model, null, context => {
    const reflectObject = vm.runInContext('Reflect', context);
    originalDescriptor = Object.getOwnPropertyDescriptor(reflectObject, 'apply');
    Object.defineProperty(reflectObject, 'apply', {
      ...originalDescriptor,
      value: function apply(target, thisArg, args) {
        replacementCalls++;
        throw new Error('pre-load Reflect.apply must not authenticate itself or receive M24 calls');
      }
    });
  });

  try {
    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );
    assert.equal(api.version, 49);
    assert.equal(result.status, 'unknown');
    assert.equal(result.identity, null);
    assert.equal(result.evidence.referenceResolution, 'not-attempted');
    assert.equal(Object.isFrozen(result), true);
    assert.equal(Object.isFrozen(result.evidence), true);

    const state = api.getState();
    assert.equal(state.status, 'READ_ONLY_FAIL_CLOSED');
    assert.equal(state.noNoseStatus, 'REVIEW_REQUIRED');
    assert.equal(Object.isFrozen(state), true);

    const adaptation = api.requestAdaptation(
      'm24.test',
      { action: 'm24.test', approved: true }
    );
    assert.equal(adaptation.status, 'blocked');
    assert.equal(adaptation.code, 'M24_ADAPTATION_INVALID');
    assert.equal(Object.isFrozen(adaptation), true);
    assert.equal(replacementCalls, 0);
  } finally {
    const reflectObject = vm.runInContext('Reflect', context);
    Object.defineProperty(reflectObject, 'apply', originalDescriptor);
  }
});


test('M24 rejects same-shape Object.prototype method and descriptor tampering', () => {
  const cases = [
    {
      realm: 'current',
      mutation: 'Object.prototype.toString = function toString() { return "spoofed"; };'
    },
    {
      realm: 'foreign',
      mutation: 'Object.prototype.toString = function toString() { return "spoofed"; };'
    },
    {
      realm: 'foreign',
      mutation: "Object.defineProperty(Object.prototype, 'toString', { enumerable: true });"
    },
    {
      realm: 'foreign',
      mutation: "Object.defineProperty(Object.prototype, '__proto__', { get: function () { return null; } });"
    }
  ];

  for (const entry of cases) {
    const { api, context } = load();
    const target = entry.realm === 'current' ? context : vm.createContext({});
    vm.runInContext(entry.mutation, target);
    const consent = vm.runInContext(
      '({ action: "m24.test", approved: true })',
      target
    );
    const result = api.requestAdaptation('m24.test', consent);
    assert.equal(result.status, 'consent_required', entry.realm + ': ' + entry.mutation);
    assert.equal(result.changed, false, entry.realm + ': ' + entry.mutation);
  }
});

test('M24 prototype revalidation bypasses post-load Function.prototype.call replacement', () => {
  const { api, context } = load();
  const functionPrototype = vm.runInContext('Function.prototype', context);
  const originalCall = Object.getOwnPropertyDescriptor(functionPrototype, 'call');
  context.replacementCalls = 0;
  Object.defineProperty(functionPrototype, 'call', {
    ...originalCall,
    value: function call() {
      context.replacementCalls++;
      throw new Error('post-load Function.prototype.call replacement must not intercept M24');
    }
  });

  try {
    const foreignConsent = vm.runInNewContext(
      '({ action: "m24.test", approved: true })'
    );
    const result = api.requestAdaptation('m24.test', foreignConsent);
    assert.equal(result.code, 'M24_ADAPTATION_UNAVAILABLE');
    assert.equal(result.changed, false);
    assert.equal(context.replacementCalls, 0);
  } finally {
    Object.defineProperty(functionPrototype, 'call', originalCall);
  }
});

test('M24 skips diagnostic M23 catalog calls when WeakSet.prototype.add is untrusted', () => {
  const { api, context } = load(model, null, context => {
    context.replacementCalls = 0;
    vm.runInNewContext(
      'WeakSet.prototype.add = function add() {' +
      ' replacementCalls++; throw new Error("untrusted M23 WeakSet.add must not run");' +
      '};',
      context
    );
  });

  const availability = api.selectionAvailability();
  assert.equal(availability.status, 'blocked');
  assert.equal(availability.available, false);
  assert.match(availability.reason, /M23 has no trusted catalog\/selection source/i);
  assert.equal(context.replacementCalls, 0);
});

test('M24 skips M23 diagnostics when live WeakSet.add or Object.freeze is replaced', () => {
  const cases = [
    { target: 'WeakSet.prototype', key: 'add' },
    { target: 'Object', key: 'freeze' }
  ];

  for (const entry of cases) {
    const { api, context } = load();
    const target = vm.runInContext(entry.target, context);
    const original = Object.getOwnPropertyDescriptor(target, entry.key);
    context.replacementCalls = 0;
    Object.defineProperty(target, entry.key, {
      ...original,
      value: function replacement() {
        context.replacementCalls++;
        throw new Error('post-load M23 dependency replacement must not run');
      }
    });

    try {
      const availability = api.selectionAvailability();
      assert.equal(availability.status, 'blocked', entry.key);
      assert.equal(availability.available, false, entry.key);
      assert.match(availability.reason, /M23 has no trusted catalog\/selection source/i);
      assert.equal(context.replacementCalls, 0, entry.key);
    } finally {
      Object.defineProperty(target, entry.key, original);
    }
  }
});

test('M24 rejects symmetric cross-realm native method swaps with forged function names', () => {
  const { api, context } = load();
  const foreignContext = vm.createContext({});
  const poison = `
    Object.prototype.toString = Object.prototype.hasOwnProperty;
    Object.defineProperty(Object.prototype.toString, 'name', {
      configurable: true,
      value: 'toString'
    });
  `;

  // Both realms have the same native method at the wrong key and a forged own name.
  // Function#toString must still identify the underlying hasOwnProperty intrinsic.
  vm.runInContext(poison, context);
  vm.runInContext(poison, foreignContext);

  const consent = vm.runInContext(
    '({ action: "m24.test", approved: true })',
    foreignContext
  );
  const result = api.requestAdaptation('m24.test', consent);
  assert.equal(result.code, 'M24_ADAPTATION_CONSENT_REQUIRED');
  assert.equal(result.changed, false);
});


test('M24 skips M23 diagnostics without invoking accessor-backed live dependencies', () => {
  const cases = [
    { label: 'global Object binding', expression: 'globalThis', key: 'Object' },
    { label: 'Object.freeze', expression: 'Object', key: 'freeze' },
    { label: 'WeakSet.prototype.add', expression: 'WeakSet.prototype', key: 'add' }
  ];

  for (const entry of cases) {
    const { api, context } = load();
    const target = vm.runInContext(entry.expression, context);
    const original = Object.getOwnPropertyDescriptor(target, entry.key);
    assert.ok(original && original.configurable, entry.label + ' must be safely restorable');
    context.replacementCalls = 0;
    Object.defineProperty(target, entry.key, {
      configurable: true,
      enumerable: original.enumerable,
      get() {
        context.replacementCalls++;
        throw new Error('accessor-backed M23 dependency must not run');
      }
    });

    try {
      const availability = api.selectionAvailability();
      assert.equal(availability.status, 'blocked', entry.label);
      assert.equal(availability.available, false, entry.label);
      assert.ok(availability.reason.includes('M23 has no trusted catalog/selection source'), entry.label);
      assert.equal(context.replacementCalls, 0, entry.label);
    } finally {
      Object.defineProperty(target, entry.key, original);
    }
  }
});

test('M24 canonical JSON snapshots never invoke inherited toJSON accessors', () => {
  const cases = [
    { label: 'Array.prototype', expression: 'Array.prototype' },
    { label: 'Object.prototype', expression: 'Object.prototype' }
  ];

  for (const entry of cases) {
    const { api, context } = load();
    const target = vm.runInContext(entry.expression, context);
    const original = Object.getOwnPropertyDescriptor(target, 'toJSON');
    assert.equal(original, undefined, entry.label + ' starts without an own toJSON property');
    context.toJSONGetterCalls = 0;
    context.toJSONFunctionCalls = 0;
    Object.defineProperty(target, 'toJSON', {
      configurable: true,
      get() {
        context.toJSONGetterCalls++;
        return function () {
          context.toJSONFunctionCalls++;
          return '{"spoofed":true}';
        };
      }
    });

    try {
      const result = api.assess(
        JSON.stringify(reference()),
        'livingtoon-classic@2',
        'HTML5 Canvas 2D'
      );
      assert.equal(result.status, 'unknown', entry.label);
      assert.equal(result.identity.id, 'char_official_1', entry.label);
      assert.equal(context.toJSONGetterCalls, 0, entry.label + ' getter must not run');
      assert.equal(context.toJSONFunctionCalls, 0, entry.label + ' function must not run');
    } finally {
      if (original) Object.defineProperty(target, 'toJSON', original);
      else delete target.toJSON;
    }
  }
});


test('M24 rejects unsupported Object.prototype.toJSON descriptors without invoking conversion hooks', () => {
  const cases = [
    {
      label: 'data-valued function',
      descriptor: {
        configurable: true,
        enumerable: false,
        writable: true,
        value: function toJSON() {
          context.toJSONFunctionCalls++;
          return { spoofed: true };
        }
      }
    },
    {
      label: 'enumerable getter',
      descriptor: {
        configurable: true,
        enumerable: true,
        get() {
          context.toJSONGetterCalls++;
          return function () {
            context.toJSONFunctionCalls++;
            return { spoofed: true };
          };
        }
      }
    },
    {
      label: 'non-configurable getter',
      descriptor: {
        configurable: false,
        enumerable: false,
        get() {
          context.toJSONGetterCalls++;
          return function () {
            context.toJSONFunctionCalls++;
            return { spoofed: true };
          };
        }
      }
    },
    {
      label: 'getter and setter',
      descriptor: {
        configurable: true,
        enumerable: false,
        get() {
          context.toJSONGetterCalls++;
          return function () {
            context.toJSONFunctionCalls++;
            return { spoofed: true };
          };
        },
        set() {
          context.toJSONSetterCalls++;
        }
      }
    },
    {
      label: 'setter-only accessor',
      descriptor: {
        configurable: true,
        enumerable: false,
        set() {
          context.toJSONSetterCalls++;
        }
      }
    }
  ];

  for (const entry of cases) {
    const { api, context } = load();
    context.toJSONGetterCalls = 0;
    context.toJSONFunctionCalls = 0;
    context.toJSONSetterCalls = 0;
    const target = vm.runInContext('Object.prototype', context);
    Object.defineProperty(target, 'toJSON', entry.descriptor);

    const result = api.assess(
      JSON.stringify(reference()),
      'livingtoon-classic@2',
      'HTML5 Canvas 2D'
    );

    assert.equal(api.version, 49, entry.label);
    assert.equal(result.status, 'unknown', entry.label);
    assert.equal(result.identity, null, entry.label);
    assert.equal(result.evidence.referenceResolution, 'not-attempted', entry.label);
    assert.equal(context.toJSONGetterCalls, 0, entry.label + ' getter must not run');
    assert.equal(context.toJSONFunctionCalls, 0, entry.label + ' function must not run');
    assert.equal(context.toJSONSetterCalls, 0, entry.label + ' setter must not run');
  }
});

test('M24 array snapshots ignore inherited Array.prototype.toJSON data functions', () => {
  const { api, context } = load();
  context.toJSONFunctionCalls = 0;
  const target = vm.runInContext('Array.prototype', context);
  Object.defineProperty(target, 'toJSON', {
    configurable: true,
    enumerable: true,
    writable: true,
    value: function toJSON() {
      context.toJSONFunctionCalls++;
      return [{ spoofed: true }];
    }
  });

  const result = api.assess(
    JSON.stringify(reference()),
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(api.version, 49);
  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.id, 'char_official_1');
  assert.equal(context.toJSONFunctionCalls, 0);
});


function foreignRealmReferenceFixture(prototypeExpression) {
  const referenceJSON = JSON.stringify(reference());
  const foreignContext = vm.createContext({
    toJSONGetterCalls: 0,
    toJSONFunctionCalls: 0
  });
  vm.runInContext(`
    Object.defineProperty(${prototypeExpression}, 'toJSON', {
      configurable: true,
      enumerable: false,
      get() {
        globalThis.toJSONGetterCalls++;
        return function toJSON() {
          globalThis.toJSONFunctionCalls++;
          return { spoofed: true };
        };
      }
    });
  `, foreignContext);
  const foreignReference = vm.runInContext(
    'JSON.parse(' + JSON.stringify(referenceJSON) + ')',
    foreignContext
  );
  const foreignModel = {
    ...model,
    normalizeCharacterReference() {
      return foreignReference;
    },
    resolveProjectReference() {
      return { status: 'resolved' };
    }
  };
  return { referenceJSON, foreignContext, foreignModel };
}

test('M24 snapshots foreign-realm M20 objects without invoking inherited Object.prototype.toJSON', () => {
  const fixture = foreignRealmReferenceFixture('Object.prototype');
  const { api } = load(fixture.foreignModel);
  const result = api.assess(
    fixture.referenceJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.id, 'char_official_1');
  assert.equal(result.evidence.referenceResolution, 'resolved');
  assert.equal(fixture.foreignContext.toJSONGetterCalls, 0);
  assert.equal(fixture.foreignContext.toJSONFunctionCalls, 0);
});

test('M24 snapshots foreign-realm M20 arrays without invoking inherited Array.prototype.toJSON', () => {
  const fixture = foreignRealmReferenceFixture('Array.prototype');
  const { api } = load(fixture.foreignModel);
  const result = api.assess(
    fixture.referenceJSON,
    'livingtoon-classic@2',
    'HTML5 Canvas 2D'
  );

  assert.equal(result.status, 'unknown');
  assert.equal(result.identity.id, 'char_official_1');
  assert.equal(result.evidence.referenceResolution, 'resolved');
  assert.equal(fixture.foreignContext.toJSONGetterCalls, 0);
  assert.equal(fixture.foreignContext.toJSONFunctionCalls, 0);
});
