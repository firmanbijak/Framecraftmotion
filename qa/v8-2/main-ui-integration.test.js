'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const voiceProfiles = require('../../js/character-voice-profile.js');
const ui = require('../../js/voice-profile-ui.js');

const profile = {
  format: 'framecraft.character-voice-profile',
  schemaVersion: 1,
  characterRef: {
    namespace: 'personal:alice',
    id: 'char_alice_1',
    assetVersion: 2
  },
  voice: {
    voiceName: 'Indonesian Warm',
    speed: 1,
    pitch: 1,
    language: 'id-ID'
  }
};
const rawProfile = JSON.stringify(profile);
const expectedRef = {
  namespace: 'personal:alice',
  id: 'char_alice_1',
  assetVersion: 2
};

test('missing profile stays disabled', () => {
  const result = ui.inspect('', voiceProfiles, null);
  assert.equal(result.status, 'DISABLED');
  assert.equal(result.code, 'PROFILE_MISSING');
});

test('invalid profile stays disabled', () => {
  const result = ui.inspect('{"format":"wrong"}', voiceProfiles, null);
  assert.equal(result.status, 'DISABLED');
  assert.equal(result.code, 'PROFILE_INVALID');
});

test('valid structure is not authorized without trusted Character DNA context', () => {
  const result = ui.inspect(rawProfile, voiceProfiles, null);
  assert.equal(result.status, 'DISABLED');
  assert.equal(result.code, 'CHARACTER_AUTHORITY_UNAVAILABLE');
  assert.match(result.message, /DENY_ALL/);
});

test('profile identity mismatch fails closed', () => {
  const result = ui.inspect(rawProfile, voiceProfiles, {
    namespace: 'personal:alice',
    id: 'char_alice_1',
    assetVersion: 3
  });
  assert.equal(result.status, 'DISABLED');
  assert.equal(result.code, 'PROFILE_CHARACTER_MISMATCH');
});

test('even a matching profile cannot activate the paid provider', () => {
  const result = ui.inspect(rawProfile, voiceProfiles, expectedRef);
  assert.equal(result.status, 'DISABLED');
  assert.equal(result.code, 'VOICE_PROVIDER_OFF');
  assert.match(result.message, /OFF/);
});

test('missing or throwing validator fails closed', () => {
  assert.equal(ui.inspect(rawProfile, null, expectedRef).code, 'MODEL_UNAVAILABLE');
  const throwing = {
    validate() { throw new Error('untrusted parser failure'); },
    validateForCharacter() { throw new Error('must not be reached'); }
  };
  assert.equal(ui.inspect(rawProfile, throwing, expectedRef).code, 'PROFILE_INVALID');
});

class FakeNode {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.attributes = Object.create(null);
    this.dataset = Object.create(null);
    this.listeners = Object.create(null);
    this.value = '';
    this.textContent = '';
  }
  appendChild(node) { this.children.push(node); return node; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  dispatch(name) { if (this.listeners[name]) this.listeners[name](); }
}

function findById(node, id) {
  if (node.id === id) return node;
  for (const child of node.children) {
    const found = findById(child, id);
    if (found) return found;
  }
  return null;
}

test('main UI mount shows safe status and never enables voice', () => {
  const page = new FakeNode('main');
  const doc = {
    querySelector(selector) {
      return selector === '[data-page="0"]' ? page : null;
    },
    createElement(tag) { return new FakeNode(tag); },
    getElementById(id) { return findById(page, id); }
  };
  const controller = ui.mount(doc, { FramecraftCharacterVoiceProfile: voiceProfiles });
  assert.ok(controller);
  assert.equal(controller.badge.textContent, 'NONAKTIF');
  controller.input.value = rawProfile;
  controller.validateButton.dispatch('click');
  assert.equal(controller.status.dataset.code, 'CHARACTER_AUTHORITY_UNAVAILABLE');
  assert.match(controller.status.textContent, /DENY_ALL/);
  assert.equal(controller.badge.textContent, 'NONAKTIF');
  controller.clearButton.dispatch('click');
  assert.equal(controller.input.value, '');
  assert.equal(controller.status.dataset.code, 'PROFILE_MISSING');
  assert.equal(ui.mount(doc, { FramecraftCharacterVoiceProfile: voiceProfiles }), null);
});

test('UI module keeps all prohibited capabilities off', () => {
  assert.deepEqual(ui.policy, {
    m20Authority: 'DENY_ALL',
    noNose: 'REVIEW_REQUIRED',
    provider: 'OFF',
    backend: 'OFF',
    payment: 'OFF'
  });
});
