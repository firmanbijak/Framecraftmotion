'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../../js/character-library.js'), 'utf8');
const realModel = require('../../../js/character-model.js');

function load(model, _metrics, document) {
  // Keep realm intrinsics native during bootstrap. M23 intentionally rejects
  // pre-load replacements, so reason-boundary tests inspect the guard order
  // rather than poisoning String.prototype.trim before initialization.
  const context = vm.createContext({ FramecraftCharacterDNA: model, document });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  return context.FramecraftCharacterLibrary;
}

function fixture(overrides = {}) {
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
    ...overrides
  };
}

function validM20Fixture(sourceClass = 'official', id = 'char_official_1', owner = 'framecraft', namespace = 'official') {
  return {
    ...fixture({ sourceClass, id, owner, namespace }),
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
    dependencies: []
  };
}

function fakeModel({ read = true, use = true, noNose = 'REVIEW_REQUIRED' } = {}) {
  return {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      return { allowed: action === 'read' ? read : use, status: 'test-authority' };
    },
    noNoseStatus() {
      return {
        status: noNose,
        reason: noNose === 'PASS' ? 'Test-only visual and rig verification passed.' : 'Visual and rig verification remains required.'
      };
    },
    createProjectReference(asset) {
      return Object.freeze({
        format: 'framecraft.character-ref',
        schemaVersion: 1,
        id: asset.id,
        assetVersion: asset.assetVersion,
        sourceClass: asset.sourceClass,
        owner: asset.owner,
        namespace: asset.namespace
      });
    }
  };
}

test('M20 global accessor is never invoked and leaves the Library unavailable', () => {
  const metrics = { getterCalls: 0 };
  const context = vm.createContext({ metrics });
  vm.runInContext("Object.defineProperty(globalThis, 'FramecraftCharacterDNA', { configurable: true, get() { metrics.getterCalls++; throw new Error('M20 global getter must not run'); } });", context);
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);
  const result = library.catalog(null);
  assert.equal(metrics.getterCalls, 0);
  assert.equal(result.sourceAvailable, false);
  assert.match(result.reason, /M20 Character DNA is unavailable/);
});

test('M20 contract accessors and descriptor traps fail closed without invoking getters', () => {
  let getterCalls = 0;
  const accessorModel = fakeModel();
  Object.defineProperty(accessorModel, 'parse', { configurable: true, enumerable: true, get() { getterCalls++; throw new Error('M20 parse getter must not run'); } });
  const accessorLibrary = load(accessorModel);
  const accessorResult = accessorLibrary.catalog(null);
  assert.equal(getterCalls, 0);
  assert.equal(accessorResult.sourceAvailable, false);

  const proxyModel = new Proxy(fakeModel(), {
    getOwnPropertyDescriptor(target, key) {
      if (key === 'authorize') throw new Error('M20 descriptor trap');
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const proxyLibrary = load(proxyModel);
  const proxyResult = proxyLibrary.catalog(null);
  assert.equal(proxyResult.sourceAvailable, false);
  assert.match(proxyResult.reason, /M20 Character DNA is unavailable/);
});

test('M20 contract data objects from another realm remain supported', () => {
  const foreignModel = vm.runInNewContext("({\n" +
    "  parse(raw) { return Object.freeze(JSON.parse(raw)); },\n" +
    "  authorize(asset, action) { return { allowed: action === 'read' }; },\n" +
    "  createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); },\n" +
    "  noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason: 'Cross-realm M20 review remains required.' }; }\n" +
    "})");
  const library = load(foreignModel);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.sourceAvailable, true);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].permissionStatus, 'Use not authorized by M20');
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);
});

test('an accessor-backed optional M20 NO NOSE verifier is not invoked and remains review-required', () => {
  let getterCalls = 0;
  const model = fakeModel({ read: true, use: true });
  Object.defineProperty(model, 'noNoseStatus', { configurable: true, enumerable: true, get() { getterCalls++; throw new Error('M20 NO NOSE getter must not run'); } });
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(getterCalls, 0);
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.match(result.items[0].noNoseReason, /M20 NO NOSE status is unavailable/);
  assert.equal(result.items[0].selectable, false);
});

test('missing catalog source is explicit and empty', () => {
  const library = load(fakeModel());
  const result = library.catalog(null);
  assert.equal(result.sourceAvailable, false);
  assert.equal(result.items.length, 0);
  assert.match(result.reason, /No read-only catalog source/);
});

test('mount shows an explicit unavailable state when M20 is missing', () => {
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    focus() { this.focused = true; }
    close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
  }
  const navSummary = new FakeNode('nav');
  const document = {
    readyState: 'complete',
    head: new FakeNode('head'),
    body: new FakeNode('body'),
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };
  const library = load(null, undefined, document);
  assert.equal(library.catalog(null).sourceAvailable, false);

  const opener = navSummary.children.find(node => node.id === 'fcCharacterLibraryOpen');
  assert.ok(opener, 'the Library entry remains mounted without M20');
  opener.listeners.click();

  function findById(node, id) {
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = findById(child, id);
      if (found) return found;
    }
    return null;
  }
  const dialog = findById(document.body, 'fcCharacterLibraryDialog');
  const list = findById(dialog, 'fcLibraryList');
  assert.equal(dialog.opened, true);
  assert.equal(list.children.length, 1);
  assert.match(list.children[0].textContent, /M20 Character DNA is unavailable/);
});


test('dialog fallback focuses its close control, handles Escape and restores focus without native dialog methods', () => {
  class FakeFallbackNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(listener);
    }
    focus() { this.focused = true; }
    click() { for (const listener of this.listeners.click || []) listener.call(this, { target: this }); }
    keyDown(key) {
      const event = { key, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; } };
      for (const listener of this.listeners.keydown || []) listener.call(this, event);
      return event;
    }
  }
  const elements = [];
  const createElement = tag => {
    const node = new FakeFallbackNode(tag);
    elements.push(node);
    return node;
  };
  const navSummary = createElement('nav');
  const document = {
    readyState: 'complete',
    head: createElement('head'),
    body: createElement('body'),
    createElement,
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById(id) { return elements.find(node => node.id === id) || null; }
  };
  load(fakeModel(), undefined, document);
  const opener = navSummary.children.find(node => node.id === 'fcCharacterLibraryOpen');
  const dialog = elements.find(node => node.id === 'fcCharacterLibraryDialog');
  const close = elements.find(node => node.tagName === 'button' && node.textContent === 'Tutup');
  assert.ok(opener);
  assert.ok(dialog);
  assert.ok(close);
  opener.click();
  assert.equal(dialog.attributes.open, '');
  assert.equal(close.focused, true, 'fallback open moves keyboard focus into the dialog');
  const escape = dialog.keyDown('Escape');
  assert.equal(escape.defaultPrevented, true);
  assert.equal(Object.hasOwn(dialog.attributes, 'open'), false);
  assert.equal(opener.focused, true, 'Escape restores focus to the opener');

  opener.click();
  assert.equal(dialog.attributes.open, '');
  close.click();
  assert.equal(Object.hasOwn(dialog.attributes, 'open'), false);
  assert.equal(opener.focused, true, 'close button restores focus to the opener');
});
// M23 v37 — library error codes bypass inherited Error.prototype setters.
test('library errors define own code data properties without invoking inherited Error.prototype setters', () => {
  const metrics = { setterCalls: 0 };
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), metrics });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);

  vm.runInContext(`
    Object.defineProperty(Error.prototype, 'code', {
      configurable: true,
      set() {
        metrics.setterCalls += 1;
        throw 1;
      }
    });
  `, context);

  let capturedError;
  assert.throws(() => library.catalog({}), error => {
    capturedError = error;
    const descriptor = Object.getOwnPropertyDescriptor(error, 'code');
    return !!(descriptor &&
      Object.prototype.hasOwnProperty.call(descriptor, 'value') &&
      descriptor.value === 'CHARACTER_LIBRARY_INPUT' &&
      descriptor.enumerable === true &&
      descriptor.writable === true &&
      descriptor.configurable === true);
  });
  assert.equal(metrics.setterCalls, 0);
  assert.equal(capturedError.message, 'Character Library: catalog must be a bounded JSON string.');
});

test('catalog rejects malformed input and non-canonical records without throwing', () => {
  const library = load(fakeModel());
  assert.throws(() => library.catalog({}), /bounded JSON string/);
  const malformed = library.catalog('{bad json');
  assert.equal(malformed.invalid, 1);
  const mixed = library.catalog(JSON.stringify([JSON.stringify(fixture()), 12, '{bad']));
  assert.equal(mixed.items.length, 1);
  assert.equal(mixed.invalid, 2);
});

test('M20 read denial withholds records and records their source class', () => {
  const library = load(fakeModel({ read: false }));
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 0);
  assert.equal(result.restricted, 1);
  assert.equal(result.withheldByClass.official, 1);
});

test('M20 parser output accessors are rejected without invoking getters or authorization', () => {
  for (const field of ['sourceClass', 'license.id']) {
    let getterCalls = 0;
    let authorizeCalls = 0;
    const model = {
      parse(raw) {
        const asset = JSON.parse(raw);
        const target = field === 'license.id' ? asset.license : asset;
        const key = field === 'license.id' ? 'id' : 'sourceClass';
        Object.defineProperty(target, key, {
          enumerable: true,
          configurable: true,
          get() {
            getterCalls++;
            throw new Error('M20 parsed-asset getter must not run');
          }
        });
        return asset;
      },
      authorize() {
        authorizeCalls++;
        return { allowed: false };
      },
      noNoseStatus() {
        return { status: 'REVIEW_REQUIRED', reason: 'Visual and rig review remains required.' };
      },
      createProjectReference() {
        throw new Error('Invalid parsed metadata must not create a reference.');
      }
    };
    const library = load(model);
    const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
    assert.equal(result.items.length, 0, field);
    assert.equal(result.invalid, 1, field);
    assert.equal(result.restricted, 0, field);
    assert.equal(getterCalls, 0, field);
    assert.equal(authorizeCalls, 0, field);
  }
});

test('M20 parsed-asset proxy get traps are not invoked during read-denial classification', () => {
  let getCalls = 0;
  const model = {
    parse(raw) {
      return new Proxy(JSON.parse(raw), {
        get() {
          getCalls++;
          throw new Error('M20 parsed-asset property read must not run');
        }
      });
    },
    authorize() {
      return { allowed: false };
    },
    noNoseStatus() {
      return { status: 'REVIEW_REQUIRED', reason: 'Visual and rig review remains required.' };
    },
    createProjectReference() {
      throw new Error('Read denial must prevent reference creation.');
    }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 0);
  assert.equal(result.invalid, 0);
  assert.equal(result.restricted, 1);
  assert.equal(result.withheldByClass.official, 1);
  assert.equal(getCalls, 0);
});

test('catalog size limit counts UTF-8 bytes rather than UTF-16 code units', () => {
  let parseCalls = 0;
  const library = load({
    parse() { parseCalls++; throw new Error('must not parse oversized input'); },
    authorize() { return { allowed: false }; },
    createProjectReference() { throw new Error('must not create a reference'); }
  });
  const oversized = JSON.stringify(['😀'.repeat(262145)]);
  assert.ok(oversized.length < 1048576);
  assert.throws(() => library.catalog(oversized), /bounded JSON string/);
  assert.equal(parseCalls, 0);
});

test('composite identity includes source class and owner as well as namespace, ID and version', () => {
  const library = load(fakeModel());
  const official = fixture({ id: 'shared_id', name: 'Founder Character', sourceClass: 'official', owner: 'framecraft', namespace: 'shared' });
  const personal = fixture({ id: 'shared_id', name: 'Personal Character', sourceClass: 'personal', owner: 'alice', namespace: 'shared' });
  const result = library.catalog(JSON.stringify([JSON.stringify(official), JSON.stringify(personal)]));
  assert.equal(result.items.length, 2);
  assert.notEqual(result.items[0].key, result.items[1].key);
});

test('real M20 remains deny-all for read/use across the three canonical classes', () => {
  const library = load(realModel);
  const assets = [
    validM20Fixture('official', 'official_1', 'framecraft', 'official'),
    validM20Fixture('personal', 'personal_1', 'alice', 'personal-alice'),
    validM20Fixture('owned_marketplace', 'owned_1', 'alice', 'owned-alice')
  ];
  const result = library.catalog(JSON.stringify(assets.map(asset => JSON.stringify(asset))));
  assert.equal(result.items.length, 0);
  assert.equal(result.restricted, 3);
  assert.equal(result.withheldByClass.official, 1);
  assert.equal(result.withheldByClass.personal, 1);
  assert.equal(result.withheldByClass.owned_marketplace, 1);
  const parsed = realModel.parse(JSON.stringify(assets[0]));
  assert.equal(realModel.authorize(parsed, 'read').allowed, false);
  assert.equal(realModel.authorize(parsed, 'use').allowed, false);
  assert.equal(realModel.noNoseStatus(parsed).status, 'REVIEW_REQUIRED');
});

test('selection revalidates use authorization at the moment of selection', () => {
  let useAllowed = true;
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) { return { allowed: action === 'read' || useAllowed }; },
    noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason: 'Visual and rig review remains required.' }; },
    createProjectReference(asset) { return Object.freeze({ format: 'framecraft.character-ref', id: asset.id, assetVersion: asset.assetVersion }); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);
  useAllowed = false;
  assert.throws(() => library.select(result.items[0]), /did not authorize use/);
});

test('selection revalidates read authorization at the moment of selection', () => {
  let readAllowed = true;
  let useCalls = 0;
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      if (action === 'read') return { allowed: readAllowed };
      useCalls++;
      return { allowed: true };
    },
    noNoseStatus() {
      return { status: 'REVIEW_REQUIRED', reason: 'Visual and rig review remains required.' };
    },
    createProjectReference() {
      throw new Error('A revoked read permission must prevent selection.');
    }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 1);
  assert.equal(useCalls, 1);

  readAllowed = false;
  assert.throws(() => library.select(result.items[0]), /M20 did not authorize read/);
  assert.equal(useCalls, 1, 'use authorization is not consulted after read access is revoked');
});

test('malformed M20 read decisions with accessors or proxy traps are withheld fail-closed', () => {
  const decisions = [
    ['throwing allowed getter', () => Object.defineProperty({}, 'allowed', {
      enumerable: true,
      get() { throw new Error('untrusted authorization getter'); }
    })],
    ['non-enumerable allowed', () => {
      const value = {};
      Object.defineProperty(value, 'allowed', { value: true, enumerable: false });
      return value;
    }],
    ['missing allowed', () => ({ status: 'allowed' })],
    ['array response', () => ({ allowed: true, asArray: true }) && [true]],
    ['throwing proxy descriptor trap', () => new Proxy(
      { allowed: true },
      { getOwnPropertyDescriptor() { throw new Error('authorization descriptor trap'); } }
    )]
  ];
  for (const [label, makeDecision] of decisions) {
    const model = {
      parse(raw) { return Object.freeze(JSON.parse(raw)); },
      authorize() { return makeDecision(); },
      noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason: 'Visual review remains required.' }; },
      createProjectReference() { throw new Error('Read denial must prevent selection.'); }
    };
    const library = load(model);
    const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
    assert.equal(result.items.length, 0, label);
    assert.equal(result.restricted, 1, label);
    assert.equal(result.withheldByClass.official, 1, label);
  }
});

test('malformed M20 use decisions cannot authorize selection or leak unsafe reasons', () => {
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      if (action === 'read') return { allowed: true };
      return Object.defineProperties({}, {
        allowed: { enumerable: true, get() { throw new Error('use getter'); } },
        reason: { enumerable: true, get() { throw new Error('reason getter'); } }
      });
    },
    noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason: 'Visual review remains required.' }; },
    createProjectReference() { throw new Error('Malformed authorization must never create a reference.'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].permissionStatus, 'Use not authorized by M20');
  assert.equal(result.items[0].selectable, false);
  assert.equal(result.items[0].selectReason, 'M20 did not authorize use.');
  assert.throws(() => library.select(result.items[0]), /M20 did not authorize use/);
});

test('oversized M20 NO NOSE and authorization reasons are rejected before trim scans them', () => {
  const reason = ' '.repeat(1024 * 1024);
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      return { allowed: action === 'read', reason };
    },
    noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason }; },
    createProjectReference() { throw new Error('Selection remains blocked.'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].permissionStatus, 'Use not authorized by M20');
  assert.equal(result.items[0].selectReason, 'M20 did not authorize use.');
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.match(result.items[0].noNoseReason, /M20 NO NOSE status is unavailable/);

  // The oversized byte bound must short-circuit before trim for both external
  // reason channels. The runtime fixture above verifies both bounded fallbacks.
  const noNoseGuard = source.match(/function noNoseReview\(asset\) \{[\s\S]*?\n  \}/);
  const authorizationGuard = source.match(/function authorizationReason\(decision\) \{[\s\S]*?\n  \}/);
  assert.ok(noNoseGuard, 'NO NOSE reason validator must be present');
  assert.ok(authorizationGuard, 'authorization reason validator must be present');
  for (const [label, guard] of [['NO NOSE', noNoseGuard[0]], ['authorization', authorizationGuard[0]]]) {
    const byteBound = guard.indexOf('utf8ByteLength(');
    const trim = guard.indexOf('stringTrim(');
    assert.ok(byteBound >= 0 && trim > byteBound, label + ' reason byte bound must precede trim');
  }
});

test('M20 authorization data objects from another realm remain readable but NO NOSE still blocks selection', () => {
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize() {
      return vm.runInNewContext('({ allowed: true, status: "authorized", reason: "Cross-realm authority." })');
    },
    noNoseStatus() {
      return vm.runInNewContext('({ status: "REVIEW_REQUIRED", reason: "Cross-realm visual review remains required." })');
    },
    createProjectReference() { throw new Error('NO NOSE must prevent reference creation.'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].permissionStatus, 'Use authorized by M20');
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);
  assert.throws(() => library.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/);
});

test('NO NOSE remains REVIEW_REQUIRED and blocks selection without an M20 PASS', () => {
  const library = load(fakeModel({ read: true, use: true, noNose: 'REVIEW_REQUIRED' }));
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  const item = result.items[0];
  assert.equal(item.noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(item.selectable, false);
  assert.throws(() => library.select(item), /NO NOSE remains REVIEW_REQUIRED/);
});

test('NO NOSE rejects PASS, lowercase, missing, malformed and throwing M20 responses', () => {
  const cases = [
    ['PASS', () => ({ status: 'PASS', reason: 'Claimed visual and rig pass.' })],
    ['lowercase', () => ({ status: 'review_required', reason: 'Wrong case.' })],
    ['missing verifier', null],
    ['missing', () => undefined],
    ['null', () => null],
    ['array', () => ['REVIEW_REQUIRED', 'not a contract object']],
    ['missing reason', () => ({ status: 'REVIEW_REQUIRED' })],
    ['extra field', () => ({ status: 'REVIEW_REQUIRED', reason: 'Review pending.', verified: true })],
    ['custom prototype', () => Object.assign(
      Object.create(Object.create(null)),
      { status: 'REVIEW_REQUIRED', reason: 'Review pending.' }
    )],
    ['custom prototype with fake Object constructor', () => {
      const prototype = Object.create(null);
      function ObjectConstructor() {}
      Object.defineProperty(ObjectConstructor, 'name', { value: 'Object' });
      ObjectConstructor.prototype = prototype;
      Object.defineProperty(prototype, 'constructor', { value: ObjectConstructor });
      return Object.assign(Object.create(prototype), {
        status: 'REVIEW_REQUIRED',
        reason: 'Review pending.'
      });
    }],
    ['symbol key', () => {
      const result = { status: 'REVIEW_REQUIRED', reason: 'Review pending.' };
      result[Symbol('extra')] = true;
      return result;
    }],
    ['non-enumerable status', () => {
      const result = { status: 'REVIEW_REQUIRED', reason: 'Review pending.' };
      Object.defineProperty(result, 'status', { enumerable: false });
      return result;
    }],
    ['blank reason', () => ({ status: 'REVIEW_REQUIRED', reason: '   ' })],
    ['oversized reason', () => ({ status: 'REVIEW_REQUIRED', reason: 'x'.repeat(513) })],
    ['throwing getter', () => Object.defineProperties({}, {
      status: { enumerable: true, get() { throw new Error('untrusted getter'); } },
      reason: { enumerable: true, value: 'Review pending.' }
    })],
    ['throwing verifier', () => { throw new Error('M20 verifier unavailable'); }],
    ['proxy trap', () => new Proxy(
      { status: 'REVIEW_REQUIRED', reason: 'Review pending.' },
      { ownKeys() { throw new Error('proxy trap'); } }
    )]
  ];
  for (const [label, noNoseStatus] of cases) {
    const model = {
      parse(raw) { return Object.freeze(JSON.parse(raw)); },
      authorize() { return { allowed: true }; },
      ...(noNoseStatus ? { noNoseStatus } : {}),
      createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); }
    };
    const library = load(model);
    const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
    assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED', label);
    assert.equal(result.items[0].selectable, false, label);
    assert.throws(() => library.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/, label);
  }
});

test('NO NOSE accepts ordinary M20 response objects from another realm', () => {
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize() { return { allowed: true }; },
    noNoseStatus() {
      return vm.runInNewContext(
        '({ status: "REVIEW_REQUIRED", reason: "Cross-realm M20 response." })'
      );
    },
    createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].noNoseReason, 'Cross-realm M20 response.');
  assert.equal(result.items[0].selectable, false);
  assert.throws(() => library.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/);
});

test('NO NOSE accepts null-prototype M20 response data without enabling selection', () => {
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize() { return { allowed: true }; },
    noNoseStatus() {
      const response = Object.create(null);
      response.status = 'REVIEW_REQUIRED';
      response.reason = 'Null-prototype M20 response.';
      return response;
    },
    createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items[0].noNoseReason, 'Null-prototype M20 response.');
  assert.equal(result.items[0].selectable, false);
});

test('NO NOSE accepts the exact 512-byte UTF-8 reason boundary without enabling selection', () => {
  const reason = 'é'.repeat(256);
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize() { return { allowed: true }; },
    noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason }; },
    createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(new TextEncoder().encode(reason).length, 512);
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);
  assert.throws(() => library.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/);
});

test('NO NOSE cannot be promoted to PASS between catalog and selection', () => {
  let status = 'REVIEW_REQUIRED';
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize() { return { allowed: true }; },
    noNoseStatus() { return { status, reason: 'Visual and rig review remains required.' }; },
    createProjectReference() { throw new Error('NO NOSE must prevent reference creation'); }
  };
  const library = load(model);
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items[0].selectable, false);
  status = 'PASS';
  assert.throws(() => library.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/);
});

test('empty-state messages only reflect restrictions for the active source class', () => {
  const model = {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      return { allowed: action === 'read' && asset.sourceClass === 'official' };
    },
    noNoseStatus() {
      return { status: 'REVIEW_REQUIRED', reason: 'Visual and rig review remains required.' };
    },
    createProjectReference() { throw new Error('Selection remains blocked.'); }
  };
  const library = load(model);
  const personal = fixture({
    id: 'char_personal_hidden',
    name: 'Private Personal Character',
    sourceClass: 'personal',
    owner: 'alice',
    namespace: 'personal:alice'
  });
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture()), JSON.stringify(personal)]));

  assert.equal(result.restricted, 1);
  assert.equal(result.withheldByClass.personal, 1);
  assert.equal(result.withheldByClass.owned_marketplace, 0);
  assert.match(library.emptyStateMessage(result, 'personal', ''), /otorisasi baca M20 tidak tersedia/);
  const ownedMessage = library.emptyStateMessage(result, 'owned_marketplace', '');
  assert.match(ownedMessage, /Belum ada aset yang dapat ditampilkan/);
  assert.doesNotMatch(ownedMessage, /otorisasi baca M20 tidak tersedia/);
  assert.match(library.emptyStateMessage(result, 'owned_marketplace', 'missing'), /Tidak ada aset berizin/);
  assert.throws(() => library.emptyStateMessage({ items: [] }, 'owned_marketplace', ''), /snapshot was not issued/);
});

test('empty-state does not attribute catalog-wide invalid records to an empty source class', () => {
  const library = load(fakeModel());
  const mixed = library.catalog(JSON.stringify([JSON.stringify(fixture()), '{bad json']));
  assert.equal(mixed.items.length, 1);
  assert.equal(mixed.invalid, 1);
  const personalMessage = library.emptyStateMessage(mixed, 'personal', '');
  assert.match(personalMessage, /Belum ada aset yang dapat ditampilkan/);
  assert.doesNotMatch(personalMessage, /Data katalog yang tidak valid ditolak/);

  const invalidOnly = library.catalog(JSON.stringify(['{bad json']));
  assert.equal(invalidOnly.items.length, 0);
  assert.equal(invalidOnly.invalid, 1);
  assert.match(library.emptyStateMessage(invalidOnly, 'personal', ''), /Data katalog yang tidak valid ditolak/);
});

test('search and source-class filtering are local and only return issued items', () => {
  const library = load(fakeModel());
  const personal = fixture({
    id: 'char_personal_1',
    name: 'Personal Character',
    sourceClass: 'personal',
    owner: 'alice',
    namespace: 'personal:alice'
  });
  const result = library.catalog(JSON.stringify([JSON.stringify(fixture()), JSON.stringify(personal)]));
  assert.equal(library.filter(result, 'official', 'official').length, 1);
  assert.equal(library.filter(result, 'alice', 'personal').length, 1);
  assert.equal(library.filter(result, 'missing', 'all').length, 0);
  assert.throws(() => library.filter({ items: result.items }, '', 'all'), /snapshot was not issued/);
});

test('selection requires M20 use authorization and remains blocked by NO NOSE review', () => {
  const denied = load(fakeModel({ read: true, use: false }));
  const deniedResult = denied.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.throws(() => denied.select(deniedResult.items[0]), /did not authorize use/);

  const authorizedButReviewRequired = load(fakeModel({ read: true, use: true, noNose: 'PASS' }));
  const result = authorizedButReviewRequired.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items[0].permissionStatus, 'Use authorized by M20');
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);
  assert.throws(() => authorizedButReviewRequired.select(result.items[0]), /NO NOSE remains REVIEW_REQUIRED/);
});

test('duplicate immutable asset identity is not shown twice', () => {
  const library = load(fakeModel());
  const raw = JSON.stringify(fixture());
  const result = library.catalog(JSON.stringify([raw, raw]));
  assert.equal(result.items.length, 1);
  assert.equal(result.invalid, 1);
});

test('UI copy never presents NO NOSE PASS as a selection path', () => {
  assert.doesNotMatch(source, /NO NOSE.{0,120}\bPASS\b/i);
  assert.match(source, /NO NOSE: REVIEW_REQUIRED; seleksi tetap dinonaktifkan\./);
});

test('module stays local/read-only and never executes catalog metadata', () => {
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|eval)\b/);
  assert.doesNotMatch(source, /new\s+Function|innerHTML|outerHTML|document\.write/);
  assert.match(source, /textContent/);
  assert.match(source, /m20\.authorize\(asset, 'read'\)/);
  assert.match(source, /m20\.authorize\(item\.asset, 'use'\)/);
  assert.doesNotMatch(source, /model\.authorize/);
});


// M23 v12 — protect host globals during browser API publication.
test('global API publication never invokes an existing host accessor', () => {
  const metrics = { getterCalls: 0, setterCalls: 0 };
  const context = vm.createContext({ __metrics: metrics });
  vm.runInContext(`
    Object.defineProperty(globalThis, 'FramecraftCharacterLibrary', {
      configurable: true,
      enumerable: true,
      get() { __metrics.getterCalls += 1; return null; },
      set() { __metrics.setterCalls += 1; }
    });
  `, context);
  vm.runInContext(source, context, { filename: 'character-library.js' });

  assert.equal(metrics.getterCalls, 0);
  assert.equal(metrics.setterCalls, 0);
  assert.equal(
    vm.runInContext(
      'typeof Object.getOwnPropertyDescriptor(globalThis, "FramecraftCharacterLibrary").get',
      context
    ),
    'function'
  );
});

test('global API publication preserves a pre-existing non-configurable host value', () => {
  const context = vm.createContext({ __sentinel: Object.freeze({ owner: 'host' }) });
  vm.runInContext(`
    Object.defineProperty(globalThis, 'FramecraftCharacterLibrary', {
      value: __sentinel,
      configurable: false,
      enumerable: true,
      writable: false
    });
  `, context);
  vm.runInContext(source, context, { filename: 'character-library.js' });

  assert.equal(
    vm.runInContext(
      'Object.getOwnPropertyDescriptor(globalThis, "FramecraftCharacterLibrary").value === __sentinel',
      context
    ),
    true
  );
});


// M23 v13 — inherited host globals must not be shadowed.
test('global API publication preserves an inherited host accessor without invoking it', () => {
  const metrics = { getterCalls: 0 };
  const context = vm.createContext({ __metrics: metrics });
  vm.runInContext(`
    const hostPrototype = Object.create(Object.getPrototypeOf(globalThis));
    Object.defineProperty(hostPrototype, 'FramecraftCharacterLibrary', {
      configurable: true,
      enumerable: true,
      get() { __metrics.getterCalls += 1; return null; }
    });
    Object.setPrototypeOf(globalThis, hostPrototype);
  `, context);
  vm.runInContext(source, context, { filename: 'character-library.js' });

  assert.equal(metrics.getterCalls, 0);
  assert.equal(
    vm.runInContext(
      'Object.getOwnPropertyDescriptor(globalThis, "FramecraftCharacterLibrary")',
      context
    ),
    undefined
  );
  assert.equal(
    vm.runInContext(
      'typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(globalThis), "FramecraftCharacterLibrary").get',
      context
    ),
    'function'
  );
});

test('global API publication does not shadow an inherited host data value', () => {
  const context = vm.createContext({ __sentinel: Object.freeze({ owner: 'host' }) });
  vm.runInContext(`
    const hostPrototype = Object.create(Object.getPrototypeOf(globalThis));
    Object.defineProperty(hostPrototype, 'FramecraftCharacterLibrary', {
      value: __sentinel,
      configurable: true,
      enumerable: true,
      writable: false
    });
    Object.setPrototypeOf(globalThis, hostPrototype);
  `, context);
  vm.runInContext(source, context, { filename: 'character-library.js' });

  assert.equal(
    vm.runInContext(
      'Object.getOwnPropertyDescriptor(globalThis, "FramecraftCharacterLibrary")',
      context
    ),
    undefined
  );
  assert.equal(
    vm.runInContext('globalThis.FramecraftCharacterLibrary === __sentinel', context),
    true
  );
});


// M23 v14 — dialog methods that exist but throw must still use the accessible fallback.
test('dialog falls back when native showModal and close methods throw', () => {
  class FakeNativeFailureNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(listener);
    }
    focus() { this.focused = true; }
    showModal() { throw new Error('native showModal blocked'); }
    close() { throw new Error('native close blocked'); }
    click() {
      for (const listener of this.listeners.click || []) {
        listener.call(this, { target: this });
      }
    }
    keyDown(key) {
      const event = {
        key,
        defaultPrevented: false,
        preventDefault() { this.defaultPrevented = true; }
      };
      for (const listener of this.listeners.keydown || []) listener.call(this, event);
      return event;
    }
  }
  const elements = [];
  const createElement = tag => {
    const node = new FakeNativeFailureNode(tag);
    elements.push(node);
    return node;
  };
  const navSummary = createElement('nav');
  const document = {
    readyState: 'complete',
    head: createElement('head'),
    body: createElement('body'),
    createElement,
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById(id) { return elements.find(node => node.id === id) || null; }
  };
  load(fakeModel(), undefined, document);
  const opener = navSummary.children.find(node => node.id === 'fcCharacterLibraryOpen');
  const dialog = elements.find(node => node.id === 'fcCharacterLibraryDialog');
  const close = elements.find(node => node.tagName === 'button' && node.textContent === 'Tutup');
  assert.ok(opener);
  assert.ok(dialog);
  assert.ok(close);

  opener.click();
  assert.equal(dialog.attributes.open, '');
  assert.equal(close.focused, true, 'native showModal failure opens the accessible fallback');
  const escape = dialog.keyDown('Escape');
  assert.equal(escape.defaultPrevented, true);
  assert.equal(Object.hasOwn(dialog.attributes, 'open'), false);
  assert.equal(opener.focused, true, 'native close failure still restores focus after Escape');

  opener.click();
  assert.equal(dialog.attributes.open, '');
  close.click();
  assert.equal(Object.hasOwn(dialog.attributes, 'open'), false);
  assert.equal(opener.focused, true, 'the close button also uses the fallback after native failure');
});


// M23 v15 — repeated script evaluation must not duplicate Character Library DOM.
test('mount remains idempotent when the Library module is evaluated twice', () => {
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(listener);
    }
    focus() { this.focused = true; }
    showModal() { this.opened = true; }
    close() { this.opened = false; }
  }
  const createElement = tag => new FakeNode(tag);
  const navSummary = createElement('nav');
  const head = createElement('head');
  const body = createElement('body');
  function findById(node, id) {
    if (node.id === id) return node;
    for (const child of node.children) {
      const found = findById(child, id);
      if (found) return found;
    }
    return null;
  }
  const document = Object.assign(Object.create({
    getElementById(id) {
      return findById(navSummary, id) || findById(head, id) || findById(body, id);
    }
  }), {
    readyState: 'complete',
    head,
    body,
    createElement,
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; }
  });

  const first = load(fakeModel(), undefined, document);
  const firstOpener = findById(navSummary, 'fcCharacterLibraryOpen');
  const firstDialog = findById(body, 'fcCharacterLibraryDialog');
  assert.ok(firstOpener);
  assert.ok(firstDialog);
  assert.equal(head.children.filter(node => node.tagName === 'style').length, 1);

  const second = load(fakeModel(), undefined, document);
  assert.ok(second);
  assert.equal(second.mount(), false, 'a second module instance must leave the existing mount untouched');
  assert.equal(navSummary.children.filter(node => node.id === 'fcCharacterLibraryOpen').length, 1);
  assert.equal(body.children.filter(node => node.id === 'fcCharacterLibraryDialog').length, 1);
  assert.equal(head.children.filter(node => node.tagName === 'style').length, 1);
  assert.equal(findById(navSummary, 'fcCharacterLibraryOpen'), firstOpener);
  assert.equal(findById(body, 'fcCharacterLibraryDialog'), firstDialog);
});


// M23 v16 — duplicate-mount detection must fail closed without invoking host accessors.
test('mount fails closed when the document has no ID lookup method', () => {
  let created = 0;
  const navSummary = {
    children: [],
    append(...nodes) { this.children.push(...nodes); },
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
  };
  const document = {
    readyState: 'complete',
    head: {
      children: [],
      append(...nodes) { this.children.push(...nodes); },
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
    },
    body: {
      children: [],
      append(...nodes) { this.children.push(...nodes); },
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
    },
    createElement() { created++; return {}; },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; }
  };
  const library = load(fakeModel(), undefined, document);
  assert.equal(library.mount(), false);
  assert.equal(created, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});

test('mount rejects an accessor-backed ID lookup without invoking its getter', () => {
  let getterCalls = 0;
  let created = 0;
  const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
  const document = {
    readyState: 'complete',
    head: { children: [], append(...nodes) { this.children.push(...nodes); } },
    body: { children: [], append(...nodes) { this.children.push(...nodes); } },
    createElement() { created++; return {}; },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; }
  };
  Object.defineProperty(document, 'getElementById', {
    configurable: true,
    get() { getterCalls++; return () => null; }
  });
  const library = load(fakeModel(), undefined, document);
  assert.equal(library.mount(), false);
  assert.equal(getterCalls, 0);
  assert.equal(created, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});


// M23 v38 — custom global document accessors are rejected without invocation.
test('automatic mount does not invoke a custom global document getter', () => {
  const metrics = { getterCalls: 0 };
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), __metrics: metrics });
  vm.runInContext(`
    const host = {
      get document() {
        __metrics.getterCalls += 1;
        throw new Error('host document getter blocked');
      }
    };
    const descriptor = Object.getOwnPropertyDescriptor(host, 'document');
    Object.defineProperty(globalThis, 'document', {
      configurable: true,
      get: descriptor.get
    });
  `, context);
  assert.doesNotThrow(() => vm.runInContext(source, context, { filename: 'character-library.js' }));
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library, 'the API remains published when a custom DOM accessor is present');
  assert.equal(metrics.getterCalls, 0, 'the untrusted global document getter is never invoked');
  assert.equal(library.mount(), false, 'automatic and explicit no-argument mounts fail closed');
  assert.equal(metrics.getterCalls, 0);
  assert.equal(library.catalog(null).sourceAvailable, false);
});

test('mount rejects an accessor-backed querySelector without invoking its getter', () => {
  let getterCalls = 0;
  let created = 0;
  const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
  const document = {
    readyState: 'complete',
    head: { children: [], append(...nodes) { this.children.push(...nodes); } },
    body: { children: [], append(...nodes) { this.children.push(...nodes); } },
    createElement() { created++; return {}; },
    getElementById() { return null; }
  };
  Object.defineProperty(document, 'querySelector', {
    configurable: true,
    get() { getterCalls++; throw new Error('querySelector getter must not run'); }
  });
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(getterCalls, 0);
  assert.equal(created, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});

test('mount catches a throwing querySelector data method before creating DOM nodes', () => {
  let created = 0;
  const document = {
    readyState: 'complete',
    head: { children: [], append(...nodes) { this.children.push(...nodes); } },
    body: { children: [], append(...nodes) { this.children.push(...nodes); } },
    createElement() { created++; return {}; },
    querySelector() { throw new Error('host querySelector failed'); },
    getElementById() { return null; }
  };
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(created, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});


// M23 v18 — DOM element creation must use a safe data-method factory.
test('mount fails closed when the document has no element factory', () => {
  const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
  const document = {
    readyState: 'complete',
    head: { children: [] },
    body: { children: [] },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});

test('mount rejects an accessor-backed element factory without invoking its getter', () => {
  let getterCalls = 0;
  const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
  const document = {
    readyState: 'complete',
    head: { children: [] },
    body: { children: [] },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };
  Object.defineProperty(document, 'createElement', {
    configurable: true,
    get() {
      getterCalls++;
      return () => ({});
    }
  });
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(getterCalls, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});

test('mount catches a throwing element factory before changing the DOM', () => {
  let calls = 0;
  const navSummary = {
    children: [],
    append(...nodes) { this.children.push(...nodes); },
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
  };
  const document = {
    readyState: 'complete',
    head: {
      children: [],
      append(...nodes) { this.children.push(...nodes); },
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
    },
    body: {
      children: [],
      append(...nodes) { this.children.push(...nodes); },
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
    },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; },
    createElement() {
      calls++;
      throw new Error('host createElement blocked');
    }
  };
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(calls, 2);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});

 
// M23 v19 — host prototype traversal must be cycle-safe and bounded.
test('mount fails closed on a cyclic host prototype proxy without looping', () => {
  let descriptorReads = 0;
  let prototypeReads = 0;
  let document;
  document = new Proxy({}, {
    getOwnPropertyDescriptor() {
      descriptorReads++;
      return undefined;
    },
    getPrototypeOf() {
      prototypeReads++;
      return document;
    }
  });
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(descriptorReads, 3);
  assert.equal(prototypeReads, 3);
});

test('mount stops before traversing an excessive host prototype chain', () => {
  let created = 0;
  let queryCalls = 0;
  const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
  let prototype = {
    querySelector() {
      queryCalls++;
      return navSummary;
    }
  };
  for (let depth = 0; depth < 40; depth++) {
    prototype = Object.create(prototype);
  }
  const document = Object.assign(Object.create(prototype), {
    readyState: 'complete',
    head: { children: [], append(...nodes) { this.children.push(...nodes); } },
    body: { children: [], append(...nodes) { this.children.push(...nodes); } },
    createElement() {
      created++;
      return {};
    }
  });
  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.mount(), false);
  assert.equal(queryCalls, 0);
  assert.equal(created, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(document.head.children.length, 0);
  assert.equal(document.body.children.length, 0);
});


function makeDialogAccessorFixture(accessorName, descriptorTrap = false) {
  let getterCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() {
      this.opened = false;
      if (this.listeners.close) this.listeners.close();
    }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const document = {
    readyState: 'complete',
    head: new FakeNode('head'),
    body: new FakeNode('body'),
    createElement(tag) {
      const node = new FakeNode(tag);
      if (tag === 'dialog') {
        if (descriptorTrap) {
          return new Proxy(node, {
            getOwnPropertyDescriptor(target, property) {
              if (property === accessorName) {
                getterCalls++;
                throw new Error('host dialog descriptor trap must not escape');
              }
              return Reflect.getOwnPropertyDescriptor(target, property);
            }
          });
        }
        Object.defineProperty(node, accessorName, {
          configurable: true,
          get() {
            getterCalls++;
            throw new Error('host dialog accessor must not run');
          }
        });
      }
      return node;
    },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };
  const library = load(fakeModel(), undefined, document);
  function findById(node, id) {
    if (node.id === id) return node;
    for (const child of node.children || []) {
      const found = findById(child, id);
      if (found) return found;
    }
    return null;
  }
  const opener = navSummary.children.find(node => node.id === 'fcCharacterLibraryOpen');
  const dialog = findById(document.body, 'fcCharacterLibraryDialog');
  const closeButton = dialog.children[0].children[0].children[1];
  return {
    library,
    document,
    opener,
    dialog,
    closeButton,
    getterCalls: () => getterCalls
  };
}

test('dialog showModal accessor is not invoked and accessible fallback opens', () => {
  const fixture = makeDialogAccessorFixture('showModal');
  assert.ok(fixture.library);
  fixture.opener.listeners.click();
  assert.equal(fixture.getterCalls(), 0);
  assert.equal(fixture.dialog.attributes.open, '');
  assert.equal(fixture.closeButton.focused, true);
});

test('dialog close accessor is not invoked and fallback restores opener focus', () => {
  const fixture = makeDialogAccessorFixture('close');
  assert.ok(fixture.library);
  fixture.opener.listeners.click();
  assert.equal(fixture.dialog.opened, true);
  fixture.closeButton.listeners.click();
  assert.equal(fixture.getterCalls(), 0);
  assert.equal(fixture.dialog.attributes.open, undefined);
  assert.equal(fixture.opener.focused, true);
});

 
// M23 v21 — throwing host Proxy descriptor traps make dialog methods unavailable without escaping UI handlers.
test('dialog showModal descriptor trap is contained and accessible fallback opens', () => {
  const fixture = makeDialogAccessorFixture('showModal', true);
  assert.ok(fixture.library);
  assert.doesNotThrow(() => fixture.opener.listeners.click());
  assert.equal(fixture.getterCalls(), 1);
  assert.equal(fixture.dialog.attributes.open, '');
  assert.equal(fixture.closeButton.focused, true);
});

test('dialog close descriptor trap is contained and fallback restores opener focus', () => {
  const fixture = makeDialogAccessorFixture('close', true);
  assert.ok(fixture.library);
  fixture.opener.listeners.click();
  assert.equal(fixture.dialog.opened, true);
  assert.doesNotThrow(() => fixture.closeButton.listeners.click());
  assert.equal(fixture.getterCalls(), 1);
  assert.equal(fixture.dialog.attributes.open, undefined);
  assert.equal(fixture.opener.focused, true);
});


// M23 v22 — unsafe external container append methods must be rejected before UI creation.
test('mount preflights external container append methods without invoking accessors', () => {
  for (const targetName of ['navSummary', 'head', 'body']) {
    let getterCalls = 0;
    let created = 0;
    const navSummary = { children: [], append(...nodes) { this.children.push(...nodes); } };
    const head = { children: [], append(...nodes) { this.children.push(...nodes); } };
    const body = { children: [], append(...nodes) { this.children.push(...nodes); } };
    const target = targetName === 'navSummary' ? navSummary : targetName === 'head' ? head : body;
    Object.defineProperty(target, 'append', {
      configurable: true,
      get() {
        getterCalls++;
        return function (...nodes) { this.children.push(...nodes); };
      }
    });
    const document = {
      readyState: 'complete',
      head,
      body,
      createElement() { created++; return {}; },
      querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
      getElementById() { return null; }
    };
    const library = load(fakeModel(), undefined, document);
    assert.ok(library);
    assert.equal(library.mount(), false, targetName);
    assert.equal(getterCalls, 0, targetName);
    assert.equal(created, 0, targetName);
    assert.equal(navSummary.children.length, 0, targetName);
    assert.equal(head.children.length, 0, targetName);
    assert.equal(body.children.length, 0, targetName);
  }
});

 
// M23 v23 — native Document accessors are resolved through querySelector; readiness retries avoid readyState.
test('bootstrap retries DOMContentLoaded without reading readyState, head, or body accessors', () => {
  let readyStateReads = 0;
  let headReads = 0;
  let bodyReads = 0;
  let domContentLoaded = null;
  let ready = false;

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = value; }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const headNode = new FakeNode('head');
  const bodyNode = new FakeNode('body');
  const document = {
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) {
      if (!ready) return null;
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return headNode;
      if (selector === 'body') return bodyNode;
      return null;
    },
    getElementById() { return null; },
    addEventListener(type, listener) {
      if (type === 'DOMContentLoaded') domContentLoaded = listener;
    }
  };
  Object.defineProperty(document, 'readyState', {
    configurable: true,
    get() { readyStateReads++; throw new Error('readyState accessor must not run'); }
  });
  Object.defineProperty(document, 'head', {
    configurable: true,
    get() { headReads++; throw new Error('head accessor must not run'); }
  });
  Object.defineProperty(document, 'body', {
    configurable: true,
    get() { bodyReads++; throw new Error('body accessor must not run'); }
  });

  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.version, 24);
  assert.equal(typeof domContentLoaded, 'function');
  assert.equal(readyStateReads, 0);
  assert.equal(headReads, 0);
  assert.equal(bodyReads, 0);
  assert.equal(navSummary.children.length, 0);

  ready = true;
  assert.doesNotThrow(() => domContentLoaded());
  assert.equal(readyStateReads, 0);
  assert.equal(headReads, 0);
  assert.equal(bodyReads, 0);
  assert.equal(navSummary.children.length, 1);
  assert.equal(headNode.children.length, 1);
  assert.equal(bodyNode.children.length, 1);
});


// M23 v24 — late element construction failure must not leave orphaned host DOM nodes.
test('mount stages the complete UI before attaching any host DOM containers', () => {
  let createCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.attributes = Object.create(null);
      this.dataset = Object.create(null);
      this.listeners = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    setAttribute(name, value) { this.attributes[name] = value; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
  }
  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    createElement(tag) {
      createCalls++;
      if (createCalls === 4 || createCalls === 8) {
        throw new Error('late host element factory failure');
      }
      return new FakeNode(tag);
    },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById() { return null; }
  };

  const library = load(fakeModel(), undefined, document);
  assert.ok(library);
  assert.equal(library.version, 24);
  assert.equal(createCalls, 4, 'bootstrap stops at the deliberately failing fourth node');
  assert.equal(library.mount(), false, 'a later explicit mount contains the same host failure');
  assert.equal(createCalls, 8);
  assert.equal(head.children.length, 0, 'no orphaned style is attached');
  assert.equal(navSummary.children.length, 0, 'no orphaned opener is attached');
  assert.equal(body.children.length, 0, 'no partial dialog is attached');
});
// M23 v25 — internal append accessors and Proxy descriptor traps fail before host insertion.
test('mount rejects unsafe append methods on detached Library nodes without changing host containers', () => {
  for (const hostileMode of ['accessor', 'descriptor-trap']) {
    let getterCalls = 0;
    let descriptorTrapCalls = 0;

    class FakeNode {
      constructor(tag) {
        this.tagName = tag;
        this.children = [];
        this.listeners = Object.create(null);
        this.dataset = Object.create(null);
        this.attributes = Object.create(null);
        this.textContent = '';
        this.value = '';
      }
      append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
      replaceChildren(...nodes) { this.children = [...nodes]; }
      setAttribute(name, value) { this.attributes[name] = String(value); }
      removeAttribute(name) { delete this.attributes[name]; }
      addEventListener(type, listener) { this.listeners[type] = listener; }
      focus() { this.focused = true; }
    }

    const createElement = tag => {
      const node = new FakeNode(tag);
      if (tag !== 'div') return node;
      if (hostileMode === 'accessor') {
        Object.defineProperty(node, 'append', {
          configurable: true,
          get() {
            getterCalls++;
            throw new Error('Library node append accessor must not run');
          }
        });
        return node;
      }
      return new Proxy(node, {
        getOwnPropertyDescriptor(target, property) {
          if (property === 'append') {
            descriptorTrapCalls++;
            throw new Error('Library node append descriptor trap');
          }
          return Reflect.getOwnPropertyDescriptor(target, property);
        }
      });
    };

    const navSummary = new FakeNode('nav');
    const headNode = new FakeNode('head');
    const bodyNode = new FakeNode('body');
    const document = {
      head: headNode,
      body: bodyNode,
      createElement,
      querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
      getElementById() { return null; }
    };

    const library = load(fakeModel());
    assert.equal(library.mount(document), false, hostileMode);
    assert.equal(getterCalls, 0, hostileMode);
    if (hostileMode === 'descriptor-trap') assert.equal(descriptorTrapCalls, 1);
    assert.equal(navSummary.children.length, 0, hostileMode);
    assert.equal(headNode.children.length, 0, hostileMode);
    assert.equal(bodyNode.children.length, 0, hostileMode);
  }
});


// M23 v26 — host DOM attribute/listener methods must be own/inherited data methods.
test('mount rejects accessor-backed and Proxy-trapped attribute/listener methods before host insertion', () => {
  for (const methodName of ['setAttribute', 'addEventListener']) {
    for (const hostileMode of ['accessor', 'descriptor-trap']) {
      let getterCalls = 0;
      let descriptorTrapCalls = 0;

      class FakeNode {
        constructor(tag) {
          this.tagName = tag;
          this.children = [];
          this.listeners = Object.create(null);
          this.attributes = Object.create(null);
          this.dataset = Object.create(null);
          this.textContent = '';
          this.value = '';
        }
        append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
        replaceChildren(...nodes) { this.children = [...nodes]; }
        setAttribute(name, value) { this.attributes[name] = String(value); }
        removeAttribute(name) { delete this.attributes[name]; }
        addEventListener(type, listener) { this.listeners[type] = listener; }
        focus() { this.focused = true; }
      }

      const createElement = tag => {
        const node = new FakeNode(tag);
        if (tag !== 'button') return node;
        if (hostileMode === 'accessor') {
          Object.defineProperty(node, methodName, {
            configurable: true,
            get() {
              getterCalls++;
              throw new Error('host DOM accessor must not run');
            }
          });
          return node;
        }
        return new Proxy(node, {
          getOwnPropertyDescriptor(target, property) {
            if (property === methodName) {
              descriptorTrapCalls++;
              throw new Error('host DOM descriptor trap');
            }
            return Reflect.getOwnPropertyDescriptor(target, property);
          }
        });
      };

      const navSummary = new FakeNode('nav');
      const head = new FakeNode('head');
      const body = new FakeNode('body');
      const document = {
        head,
        body,
        createElement,
        querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
        getElementById() { return null; }
      };

      const library = load(fakeModel());
      assert.equal(library.mount(document), false, methodName + ':' + hostileMode);
      assert.equal(getterCalls, 0, methodName + ':' + hostileMode);
      if (hostileMode === 'descriptor-trap') {
        assert.equal(descriptorTrapCalls, 1, methodName + ':' + hostileMode);
      }
      assert.equal(navSummary.children.length, 0, methodName + ':' + hostileMode);
      assert.equal(head.children.length, 0, methodName + ':' + hostileMode);
      assert.equal(body.children.length, 0, methodName + ':' + hostileMode);
    }
  }
});

// M23 v26 — list clearing is descriptor-safe and fails closed at render time.
test('render contains an accessor-backed replaceChildren method without invoking it', () => {
  let getterCalls = 0;

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.dataset = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    focus() { this.focused = true; }
  }

  const createElement = tag => {
    const node = new FakeNode(tag);
    if (tag === 'div') {
      Object.defineProperty(node, 'replaceChildren', {
        configurable: true,
        get() {
          getterCalls++;
          throw new Error('replaceChildren accessor must not run');
        }
      });
    }
    return node;
  };
  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement,
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  assert.equal(typeof opener.listeners.click, 'function');
  assert.doesNotThrow(() => opener.listeners.click());
  assert.equal(getterCalls, 0);
  const dialog = body.children[0];
  const shell = dialog.children[0];
  const status = shell.children[4];
  assert.match(status.textContent, /metode DOM host tidak aman/);
});


// M23 v27 — hostile or oversized input values fail closed before catalog filtering.
test('search input accessors fail closed without invoking getters', () => {
  for (const hostileMode of ['throws', 'oversized', 'non-string']) {
    let getterCalls = 0;
    class FakeNode {
      constructor(tag) {
        this.tagName = tag;
        this.children = [];
        this.listeners = Object.create(null);
        this.dataset = Object.create(null);
        this.attributes = Object.create(null);
        this.textContent = '';
        this.value = '';
      }
      append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
      replaceChildren(...nodes) { this.children = [...nodes]; }
      setAttribute(name, value) { this.attributes[name] = String(value); }
      removeAttribute(name) { delete this.attributes[name]; }
      addEventListener(type, listener) { this.listeners[type] = listener; }
      showModal() { this.opened = true; }
      close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
      focus() { this.focused = true; }
    }

    const navSummary = new FakeNode('nav');
    const headNode = new FakeNode('head');
    const bodyNode = new FakeNode('body');
    const document = {
      head: headNode,
      body: bodyNode,
      createElement(tag) { return new FakeNode(tag); },
      querySelector(selector) {
        if (selector === '.nav-summary') return navSummary;
        if (selector === 'head') return headNode;
        if (selector === 'body') return bodyNode;
        return null;
      },
      getElementById() { return null; }
    };

    const library = load(fakeModel());
    assert.equal(library.mount(document), true);
    const shell = bodyNode.children[0].children[0];
    const search = shell.children[2].children[1];
    const status = shell.children[4];
    const list = shell.children[5];
    Object.defineProperty(search, 'value', {
      configurable: true,
      get() {
        getterCalls++;
        if (hostileMode === 'throws') throw new Error('search value getter failed');
        if (hostileMode === 'oversized') return 'x'.repeat(161);
        return 42;
      }
    });

    assert.doesNotThrow(() => search.listeners.input());
    assert.equal(getterCalls, 0, hostileMode);
    assert.equal(list.children.length, 0, hostileMode);
    assert.match(status.textContent, /Pencarian tidak tersedia/, hostileMode);
  }
});


// M23 v28 — render uses the private tab registry rather than host children/dataset accessors.
test('render does not read host tab children or dataset accessors', () => {
  let childrenGetterCalls = 0;
  let datasetGetterCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.dataset = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const headNode = new FakeNode('head');
  const bodyNode = new FakeNode('body');
  const document = {
    head: headNode,
    body: bodyNode,
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return headNode;
      if (selector === 'body') return bodyNode;
      return null;
    },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  const shell = bodyNode.children[0].children[0];
  const tabs = shell.children[1];
  const firstTab = tabs.children[0];
  Object.defineProperty(tabs, 'children', {
    configurable: true,
    get() {
      childrenGetterCalls++;
      throw new Error('tabs children accessor must not run during render');
    }
  });
  Object.defineProperty(firstTab, 'dataset', {
    configurable: true,
    get() {
      datasetGetterCalls++;
      throw new Error('tab dataset accessor must not run during render');
    }
  });

  assert.doesNotThrow(() => opener.listeners.click());
  assert.equal(childrenGetterCalls, 0);
  assert.equal(datasetGetterCalls, 0);
});


// M23 v29 — DOM dispatch remains bound to the captured native Reflect.apply.
test('DOM dispatch remains functional after the host replaces global Reflect.apply', () => {
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), __poisonCalls: 0 });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);
  vm.runInContext(
    "Reflect.apply = function () { __poisonCalls += 1; throw new Error('poisoned Reflect.apply must not run'); };",
    context
  );

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById() { return null; }
  };

  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  const dialog = body.children[0];
  const shell = dialog.children[0];
  const close = shell.children[0].children[1];
  assert.doesNotThrow(() => opener.listeners.click());
  assert.equal(dialog.opened, true);
  assert.doesNotThrow(() => close.listeners.click());
  assert.equal(dialog.opened, false);
  assert.equal(opener.focused, true);
  assert.equal(context.__poisonCalls, 0);
});


// M23 v30 — reflected DOM properties use attributes and custom input accessors are never invoked.
test('mount avoids reflected DOM property accessors and rejects inherited search accessors', () => {
  let getterCalls = 0;
  let setterCalls = 0;

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    focus() { this.focused = true; }
  }
  for (const property of ['className', 'id', 'type', 'maxLength', 'placeholder', 'disabled', 'title', 'dataset']) {
    Object.defineProperty(FakeNode.prototype, property, {
      configurable: true,
      get() { getterCalls++; throw new Error(property + ' getter must not run'); },
      set() { setterCalls++; throw new Error(property + ' setter must not run'); }
    });
  }
  Object.defineProperty(FakeNode.prototype, 'value', {
    configurable: true,
    get() { getterCalls++; throw new Error('inherited input value getter must not run'); },
    set() { setterCalls++; throw new Error('inherited input value setter must not run'); }
  });

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  assert.equal(opener.attributes.id, 'fcCharacterLibraryOpen');
  opener.listeners.click();
  const search = body.children[0].children[0].children[2].children[1];
  search.listeners.input();
  assert.equal(getterCalls, 0);
  assert.equal(setterCalls, 0);
  assert.match(body.children[0].children[0].children[4].textContent, /Pencarian tidak tersedia/);
});


// M23 v30 — inherited textContent accessors are bypassed with descriptor-safe text nodes.
test('mount uses text nodes instead of invoking inherited textContent accessors', () => {
  let accessorCalls = 0;

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    focus() { this.focused = true; }
  }
  Object.defineProperty(FakeNode.prototype, 'textContent', {
    configurable: true,
    get() { accessorCalls++; throw new Error('inherited textContent getter must not run'); },
    set() { accessorCalls++; throw new Error('inherited textContent setter must not run'); }
  });
  class FakeTextNode {
    constructor(data) { this.nodeType = 3; this.data = data; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    createTextNode(data) { return new FakeTextNode(data); },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), true);
  assert.match(head.children[0].children[0].data, /\.fc-library-dialog/);
  navSummary.children[0].listeners.click();
  const status = body.children[0].children[0].children[4];
  assert.ok(status.children[0].data.length > 0);
  assert.equal(accessorCalls, 0);
});


// M23 v30 — own accessor-backed textContent fails closed before external insertion.
test('mount rejects an own textContent accessor without invoking it or attaching nodes', () => {
  let getterCalls = 0;
  let setterCalls = 0;

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    addEventListener(type, listener) { this.listeners[type] = listener; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) {
      const node = new FakeNode(tag);
      if (tag === 'style') {
        Object.defineProperty(node, 'textContent', {
          configurable: true,
          get() { getterCalls++; throw new Error('own textContent getter must not run'); },
          set() { setterCalls++; throw new Error('own textContent setter must not run'); }
        });
      }
      return node;
    },
    querySelector(selector) { return selector === '.nav-summary' ? navSummary : null; },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), false);
  assert.equal(getterCalls, 0);
  assert.equal(setterCalls, 0);
  assert.equal(navSummary.children.length, 0);
  assert.equal(head.children.length, 0);
  assert.equal(body.children.length, 0);
});


// M23 v31 — global API publication must not depend on mutable Reflect.has.
test('global API publication does not invoke an accessor-backed Reflect.has', () => {
  const metrics = { getterCalls: 0 };
  const context = vm.createContext({ __metrics: metrics });
  vm.runInContext(`
    Object.defineProperty(Reflect, 'has', {
      configurable: true,
      get() {
        __metrics.getterCalls += 1;
        throw new Error('Reflect.has accessor must not run');
      }
    });
  `, context);

  assert.doesNotThrow(() => vm.runInContext(source, context, { filename: 'character-library.js' }));
  assert.equal(metrics.getterCalls, 0);
  assert.ok(context.FramecraftCharacterLibrary);
});

test('global API publication preserves an existing host value when Reflect.has is falsified', () => {
  const sentinel = Object.freeze({ owner: 'host' });
  const metrics = { calls: 0 };
  const context = vm.createContext({ __sentinel: sentinel, __metrics: metrics });
  vm.runInContext(`
    Object.defineProperty(globalThis, 'FramecraftCharacterLibrary', {
      configurable: true,
      enumerable: true,
      writable: true,
      value: __sentinel
    });
    Object.defineProperty(Reflect, 'has', {
      configurable: true,
      writable: true,
      value() {
        __metrics.calls += 1;
        return false;
      }
    });
  `, context);

  assert.doesNotThrow(() => vm.runInContext(source, context, { filename: 'character-library.js' }));
  assert.equal(metrics.calls, 0);
  assert.equal(
    vm.runInContext('globalThis.FramecraftCharacterLibrary === __sentinel', context),
    true
  );
});


// M23 v32 — runtime trust checks use snapshotted native descriptor/reflection primitives.
test('runtime trust checks remain functional after host replaces captured native intrinsics', () => {
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), __poisonCalls: 0 });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);
  vm.runInContext(`
    const poison = function () {
      __poisonCalls += 1;
      throw new Error('poisoned native intrinsic must not run');
    };
    Object.getOwnPropertyDescriptor = poison;
    Object.getPrototypeOf = poison;
    Object.hasOwn = poison;
    Object.defineProperty = poison;
    Object.freeze = poison;
    Object.values = poison;
    Array.isArray = poison;
    Reflect.apply = poison;
    Reflect.ownKeys = poison;
    Function.prototype.toString = poison;
    Function.prototype.bind = poison;
  `, context);

  const result = library.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.items[0].selectable, false);

  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById() { return null; }
  };

  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  const dialog = body.children[0];
  const shell = dialog.children[0];
  const close = shell.children[0].children[1];
  assert.doesNotThrow(() => opener.listeners.click());
  assert.equal(dialog.opened, true);
  assert.doesNotThrow(() => close.listeners.click());
  assert.equal(dialog.opened, false);
  assert.equal(opener.focused, true);
  assert.equal(context.__poisonCalls, 0);
});


// M23 v34 — captured Error and indexed iteration survive hostile post-init replacement.
test('runtime helpers survive poisoned Error, Array iteration and captured intrinsics after initialization', () => {
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), __poisonCalls: 0 });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);

  vm.runInContext(`
    const poison = function () {
      __poisonCalls += 1;
      throw 1;
    };
    String.prototype.charCodeAt = poison;
    String.prototype.trim = poison;
    String.prototype.toLocaleLowerCase = poison;
    String.prototype.includes = poison;
    String.prototype.indexOf = poison;
    Array.prototype.includes = poison;
    Array.prototype.filter = poison;
    Array.prototype.push = poison;
    Array.prototype.join = poison;
    Array.prototype[Symbol.iterator] = poison;
    Set.prototype.has = poison;
    Set.prototype.add = poison;
    WeakSet.prototype.has = poison;
    WeakSet.prototype.add = poison;
    JSON.parse = poison;
    JSON.stringify = poison;
    Number.isSafeInteger = poison;
    String = poison;
    Set = poison;
    WeakSet = poison;
    Error = poison;
  `, context);

  const raw = JSON.stringify([JSON.stringify(fixture())]);
  const snapshot = library.catalog(raw);
  assert.equal(snapshot.items.length, 1);
  assert.equal(snapshot.items[0].noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(snapshot.items[0].selectable, false);
  const filtered = library.filter(snapshot, ' official ', 'official');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].name, 'Official Character');

  const empty = library.catalog('[]');
  assert.match(library.emptyStateMessage(empty, 'official', '   '), /Belum ada aset/);

  let valueGetterCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
    }
    append(...nodes) { this.children.push(...nodes); }
    removeChild(node) {
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() { this.opened = false; if (this.listeners.close) this.listeners.close(); }
    focus() { this.focused = true; }
  }
  Object.defineProperty(FakeNode.prototype, 'value', {
    configurable: true,
    get() {
      valueGetterCalls++;
      return 'official';
    }
  });
  class FakeTextNode {
    constructor(data) { this.nodeType = 3; this.data = data; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    createTextNode(data) { return new FakeTextNode(data); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById() { return null; }
  };

  assert.equal(library.mount(document), true);
  const opener = navSummary.children[0];
  assert.doesNotThrow(() => opener.listeners.click());
  const shell = body.children[0].children[0];
  const search = shell.children[2].children[1];
  assert.doesNotThrow(() => search.listeners.input());
  assert.equal(valueGetterCalls, 0);
  assert.throws(
    () => library.catalog({}),
    error => error && error.code === 'CHARACTER_LIBRARY_INPUT'
  );
  assert.equal(context.__poisonCalls, 0);
});

// M23 v35 — bootstrap refuses replaced intrinsics before the Library factory runs.
test('bootstrap rejects pre-load replacements across captured intrinsic families', () => {
  const patches = [
    `
      const original = Object.getOwnPropertyDescriptor;
      Object.getOwnPropertyDescriptor = function getOwnPropertyDescriptor(target, key) {
        __metrics.calls += 1;
        return original(target, key);
      };
    `,
    `
      const original = Reflect.apply;
      Reflect.apply = function apply(target, receiver, args) {
        __metrics.calls += 1;
        return original(target, receiver, args);
      };
    `,
    `
      const original = Function.prototype.toString;
      Function.prototype.toString = function toString() {
        __metrics.calls += 1;
        return original.call(this);
      };
    `,
    `
      const original = Array.isArray;
      Array.isArray = function isArray(value) {
        __metrics.calls += 1;
        return original(value);
      };
    `,
    `
      const original = String.prototype.trim;
      String.prototype.trim = function trim() {
        __metrics.calls += 1;
        return original.call(this);
      };
    `,
    `
      const original = Number.isSafeInteger;
      Number.isSafeInteger = function isSafeInteger(value) {
        __metrics.calls += 1;
        return original(value);
      };
    `,
    `
      const original = JSON.parse;
      JSON.parse = function parse(value) {
        __metrics.calls += 1;
        return original(value);
      };
    `,
    `
      const original = Set.prototype.has;
      Set.prototype.has = function has(value) {
        __metrics.calls += 1;
        return original.call(this, value);
      };
    `,
    `
      const original = WeakSet.prototype.add;
      WeakSet.prototype.add = function add(value) {
        __metrics.calls += 1;
        return original.call(this, value);
      };
    `,
    `
      const original = Error;
      Error = function Error(message) {
        __metrics.calls += 1;
        return original(message);
      };
    `,
    `
      const original = Error;
      Error = function Error(message) {
        __metrics.errorCalls += 1;
        return original(message);
      };
      Function.prototype.toString = undefined;
    `
  ];

  for (const patch of patches) {
    const context = vm.createContext({ __metrics: { calls: 0, errorCalls: 0 } });
    vm.runInContext(patch, context);
    assert.doesNotThrow(() => vm.runInContext(source, context, { filename: 'character-library.js' }));
    assert.equal(
      context.FramecraftCharacterLibrary,
      undefined,
      'a pre-load replacement must not be accepted as a trusted intrinsic'
    );
    assert.equal(
      context.__metrics.errorCalls,
      0,
      'bootstrap validation must not construct an error with an untrusted Error global'
    );
  }
});


// M23 v40 — a failed host append rolls back every attempted external insertion.
test('mount rolls back partial host insertion when a later container append throws', () => {
  for (const failureTarget of ['head', 'nav', 'body']) {
    class FakeNode {
      constructor(tag) {
        this.tagName = tag;
        this.children = [];
        this.listeners = Object.create(null);
        this.attributes = Object.create(null);
        this.textContent = '';
        this.value = '';
      }
      append(...nodes) {
        this.children.push(...nodes);
        if (this.failAfterAppend) throw new Error('host append failed after mutation');
      }
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
      replaceChildren(...nodes) { this.children = [...nodes]; }
      setAttribute(name, value) { this.attributes[name] = String(value); }
      removeAttribute(name) { delete this.attributes[name]; }
      addEventListener(type, listener) { this.listeners[type] = listener; }
      showModal() { this.opened = true; }
      close() { this.opened = false; }
      focus() { this.focused = true; }
    }

    const navSummary = new FakeNode('nav');
    const head = new FakeNode('head');
    const body = new FakeNode('body');
    if (failureTarget === 'nav') navSummary.failAfterAppend = true;
    if (failureTarget === 'head') head.failAfterAppend = true;
    if (failureTarget === 'body') body.failAfterAppend = true;

    const document = {
      head,
      body,
      createElement(tag) { return new FakeNode(tag); },
      querySelector(selector) {
        if (selector === '.nav-summary') return navSummary;
        if (selector === 'head') return head;
        if (selector === 'body') return body;
        return null;
      },
      getElementById() { return null; }
    };

    const library = load(fakeModel());
    assert.equal(library.mount(document), false, failureTarget);
    assert.equal(head.children.length, 0, failureTarget + ' head rollback');
    assert.equal(navSummary.children.length, 0, failureTarget + ' nav rollback');
    assert.equal(body.children.length, 0, failureTarget + ' body rollback');
  }
});


// M23 v40 — rollback capability is mandatory before the first host mutation.
test('mount refuses containers without rollback support before creating UI', () => {
  for (const failureTarget of ['head', 'nav', 'body']) {
    class FakeNode {
      constructor(tag) {
        this.tagName = tag;
        this.children = [];
        this.listeners = Object.create(null);
        this.attributes = Object.create(null);
        this.textContent = '';
        this.value = '';
      }
      append(...nodes) { this.children.push(...nodes); }
      removeChild(node) {
        const index = this.children.indexOf(node);
        if (index < 0) throw new Error('node is not attached to this container');
        this.children.splice(index, 1);
        return node;
      }
      replaceChildren(...nodes) { this.children = [...nodes]; }
      setAttribute(name, value) { this.attributes[name] = String(value); }
      removeAttribute(name) { delete this.attributes[name]; }
      addEventListener(type, listener) { this.listeners[type] = listener; }
      showModal() { this.opened = true; }
      close() { this.opened = false; }
      focus() { this.focused = true; }
    }

    const navSummary = new FakeNode('nav');
    const head = new FakeNode('head');
    const body = new FakeNode('body');
    const unavailable = failureTarget === 'head' ? head :
      failureTarget === 'nav' ? navSummary : body;
    unavailable.removeChild = undefined;
    let createCalls = 0;
    const document = {
      head,
      body,
      createElement(tag) { createCalls++; return new FakeNode(tag); },
      querySelector(selector) {
        if (selector === '.nav-summary') return navSummary;
        if (selector === 'head') return head;
        if (selector === 'body') return body;
        return null;
      },
      getElementById() { return null; }
    };

    const library = load(fakeModel());
    assert.equal(library.mount(document), false, failureTarget);
    assert.equal(createCalls, 0, failureTarget + ' no UI created');
    assert.equal(head.children.length, 0, failureTarget + ' head untouched');
    assert.equal(navSummary.children.length, 0, failureTarget + ' nav untouched');
    assert.equal(body.children.length, 0, failureTarget + ' body untouched');
  }
});

// M23 v40 — an incomplete rollback permanently blocks remount attempts in this realm.
test('mount blocks retries after a host rollback operation fails', () => {
  let appendCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) {
      appendCalls++;
      this.children.push(...nodes);
      if (this.failAfterAppend) throw new Error('host append failed after mutation');
    }
    removeChild(node) {
      if (this.failRemoval) throw new Error('host removal failed');
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) { this.listeners[type] = listener; }
    showModal() { this.opened = true; }
    close() { this.opened = false; }
    focus() { this.focused = true; }
  }

  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  navSummary.failRemoval = true;
  body.failAfterAppend = true;
  const document = {
    head,
    body,
    createElement(tag) { return new FakeNode(tag); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById() { return null; }
  };

  const library = load(fakeModel());
  assert.equal(library.mount(document), false);
  assert.equal(head.children.length, 0, 'rollback continues after a failed middle removal');
  assert.equal(navSummary.children.length, 1, 'failed removal is contained and reported by blocked retry state');
  assert.equal(body.children.length, 0, 'the throwing final append is rolled back');
  const callsAfterFailure = appendCalls;
  assert.equal(library.mount(document), false, 'a partial host mount is never retried');
  assert.equal(appendCalls, callsAfterFailure, 'retry performs no further host mutation');
});


// M23 v41 — a leftover style node blocks remount after failed rollback across script evaluations.
test('mount detects an orphaned style node after rollback failure across module re-evaluation', () => {
  let appendCalls = 0;
  let factoryCalls = 0;
  class FakeNode {
    constructor(tag) {
      this.tagName = tag;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.textContent = '';
      this.value = '';
    }
    append(...nodes) {
      appendCalls += 1;
      this.children.push(...nodes);
      if (this.failAfterAppend) throw new Error('host append failed after mutation');
    }
    removeChild(node) {
      if (this.failRemoval) throw new Error('host removal failed');
      const index = this.children.indexOf(node);
      if (index < 0) throw new Error('node is not attached to this container');
      this.children.splice(index, 1);
      return node;
    }
    replaceChildren(...nodes) { this.children = [...nodes]; }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    removeAttribute(name) { delete this.attributes[name]; }
    addEventListener(type, listener) {
      if (!this.listeners[type]) this.listeners[type] = [];
      this.listeners[type].push(listener);
    }
    showModal() { this.opened = true; }
    close() { this.opened = false; }
    focus() { this.focused = true; }
  }
  class FakeTextNode {
    constructor(data) { this.nodeType = 3; this.data = data; }
  }
  const navSummary = new FakeNode('nav');
  const head = new FakeNode('head');
  const body = new FakeNode('body');
  head.failRemoval = true;
  body.failAfterAppend = true;
  function findById(root, id) {
    if (root.id === id) return root;
    for (const child of root.children) {
      const found = findById(child, id);
      if (found) return found;
    }
    return null;
  }
  const document = {
    head,
    body,
    createElement(tag) {
      factoryCalls += 1;
      return new FakeNode(tag);
    },
    createTextNode(data) { return new FakeTextNode(data); },
    querySelector(selector) {
      if (selector === '.nav-summary') return navSummary;
      if (selector === 'head') return head;
      if (selector === 'body') return body;
      return null;
    },
    getElementById(id) {
      return findById(head, id) || findById(navSummary, id) || findById(body, id);
    }
  };
  const context = vm.createContext({ FramecraftCharacterDNA: fakeModel(), document });
  vm.runInContext(source, context, { filename: 'character-library.js' });
  const library = context.FramecraftCharacterLibrary;
  assert.ok(library);
  assert.equal(head.children.length, 1, 'failed rollback leaves the style node in head');
  assert.equal(head.children[0].id, 'fcCharacterLibraryStyle');
  assert.equal(navSummary.children.length, 0, 'navigation rollback succeeded');
  assert.equal(body.children.length, 0, 'body rollback succeeded');
  const appendCallsAfterFailure = appendCalls;
  const factoryCallsAfterFailure = factoryCalls;

  vm.runInContext(source, context, { filename: 'character-library-reload.js' });
  assert.equal(appendCalls, appendCallsAfterFailure, 're-evaluation performs no host append');
  assert.equal(factoryCalls, factoryCallsAfterFailure, 'orphan detection runs before new node creation');
  assert.equal(head.children.length, 1, 'the orphaned style is not duplicated');
  assert.equal(navSummary.children.length, 0);
  assert.equal(body.children.length, 0);
  assert.equal(library.mount(document), false, 'the original realm remains mount-blocked');
});
