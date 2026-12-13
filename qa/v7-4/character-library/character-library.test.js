'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../../js/character-library.js'), 'utf8');

function load(model) {
  const context = { FramecraftCharacterDNA: model };
  vm.runInNewContext(source, context, { filename: 'character-library.js' });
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

function fakeModel({ read = true, use = true } = {}) {
  return {
    parse(raw) { return Object.freeze(JSON.parse(raw)); },
    authorize(asset, action) {
      return { allowed: action === 'read' ? read : use, status: 'test-authority' };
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

test('missing catalog source is explicit and empty', () => {
  const library = load(fakeModel());
  const result = library.catalog(null);
  assert.equal(result.sourceAvailable, false);
  assert.equal(result.items.length, 0);
  assert.match(result.reason, /No read-only catalog source/);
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

test('selection requires use authorization and returns only a stable reference', () => {
  const denied = load(fakeModel({ read: true, use: false }));
  const deniedResult = denied.catalog(JSON.stringify([JSON.stringify(fixture())]));
  assert.throws(() => denied.select(deniedResult.items[0]), /did not authorize use/);

  const allowed = load(fakeModel({ read: true, use: true }));
  const allowedResult = allowed.catalog(JSON.stringify([JSON.stringify(fixture())]));
  const reference = allowed.select(allowedResult.items[0]);
  assert.equal(reference.format, 'framecraft.character-ref');
  assert.equal(reference.id, 'char_official_1');
  assert.equal(Object.hasOwn(reference, 'dna'), false);
});

test('duplicate immutable asset identity is not shown twice', () => {
  const library = load(fakeModel());
  const raw = JSON.stringify(fixture());
  const result = library.catalog(JSON.stringify([raw, raw]));
  assert.equal(result.items.length, 1);
  assert.equal(result.invalid, 1);
});

test('module stays local/read-only and never executes catalog metadata', () => {
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|eval)\b/);
  assert.doesNotMatch(source, /new\s+Function|innerHTML|outerHTML|document\.write/);
  assert.match(source, /textContent/);
  assert.match(source, /model\.authorize\(asset, 'read'\)/);
  assert.match(source, /model\.authorize\(item\.asset, 'use'\)/);
});
