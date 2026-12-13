'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Library = require('../../../js/character-library.js');
function withModel(model, run) {
  const previous = globalThis.FramecraftCharacterDNA;
  globalThis.FramecraftCharacterDNA = model;
  try { return run(); }
  finally { if (previous === undefined) delete globalThis.FramecraftCharacterDNA; else globalThis.FramecraftCharacterDNA = previous; }
}
test('M20 deny-all state keeps every asset class unavailable', () => {
  withModel({ schemaVersion: 1, server: { status: 'belum tersedia' }, authorize() { return { allowed: false, status: 'authority-unavailable' }; } }, () => {
    const state = Library.getReadiness();
    assert.equal(state.status, 'blocked'); assert.equal(state.model, 'present');
    assert.equal(state.assetAuthorization, 'deny-all'); assert.equal(state.catalogRead, 'unavailable');
    assert.equal(state.ownerAuthority, 'unavailable'); assert.equal(state.entitlementAuthority, 'unavailable');
    assert.equal(state.preview, 'not-integrated'); assert.equal(state.noNose, 'REVIEW_REQUIRED');
    assert.equal(state.canRead, false); assert.equal(state.canSearch, false); assert.equal(state.canSelect, false);
  });
});
test('list, search, and select reject without authority', async () => {
  for (const operation of ['list', 'search', 'select']) await assert.rejects(Library[operation](), error => error.code === 'CHARACTER_LIBRARY_AUTHORITY_UNAVAILABLE' && error.status === 'blocked');
});
test('missing M20 remains unavailable rather than appearing empty or compatible', () => {
  withModel(undefined, () => { const state = Library.getReadiness(); assert.equal(state.status, 'blocked'); assert.equal(state.model, 'unavailable'); assert.equal(state.canRead, false); assert.equal(state.canSelect, false); });
});
test('mount fails closed when no DOM is supplied', () => { assert.equal(Library.mount(null).status, 'unavailable'); });
test('canonical asset classes and public API are immutable', () => {
  assert.deepEqual(Library.assetClasses.map(item => item.id), ['official', 'personal', 'owned_marketplace']);
  assert.ok(Object.isFrozen(Library.assetClasses)); assert.ok(Library.assetClasses.every(Object.isFrozen)); assert.ok(Object.isFrozen(Library));
});
test('M23 contains no storage, network, or active-markup execution primitive', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-library.js'), 'utf8');
  assert.doesNotMatch(source, /\b(?:fetch|XMLHttpRequest|WebSocket|indexedDB|localStorage|sessionStorage)\b|\beval\s*\(|\bFunction\s*\(|\binnerHTML\b|\bouterHTML\b|sendBeacon/);
});
