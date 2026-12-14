'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '../../../js/character-voice-profile.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const profileModel = require(sourcePath);

function profile(characterId = 'char_alice_1', namespace = 'personal:alice') {
  return {
    format: 'framecraft.character-voice-profile',
    schemaVersion: 1,
    character: { id: characterId, assetVersion: 2, namespace },
    voice: { voiceName: 'Indonesian Warm', speed: 1, pitch: 1, language: 'id-ID' }
  };
}

test('valid voice profiles remain isolated and pinned to each character identity', () => {
  const alice = profile();
  const bob = profile('char_bob_1', 'personal:bob');
  bob.voice = { voiceName: 'English Clear', speed: 1.1, pitch: 0.9, language: 'en-US' };
  const aliceResult = profileModel.validate(alice);
  const bobResult = profileModel.validate(bob);
  assert.equal(aliceResult.character.id, 'char_alice_1');
  assert.equal(aliceResult.character.assetVersion, 2);
  assert.equal(aliceResult.character.namespace, 'personal:alice');
  assert.equal(aliceResult.voice.voiceName, 'Indonesian Warm');
  assert.equal(aliceResult.voice.language, 'id-ID');
  assert.equal(bobResult.character.id, 'char_bob_1');
  assert.equal(bobResult.voice.voiceName, 'English Clear');
  assert.equal(bobResult.voice.language, 'en-US');
  assert.equal(aliceResult.voice.speed, 1);
  assert.equal(bobResult.voice.speed, 1.1);
  assert.notEqual(aliceResult.voice, bobResult.voice);
  assert.equal(Object.isFrozen(aliceResult), true);
  assert.equal(Object.isFrozen(aliceResult.character), true);
  assert.equal(Object.isFrozen(aliceResult.voice), true);
  assert.deepEqual(alice, profile());
});

test('parse and serialize preserve the complete explicit profile without defaults', () => {
  const input = profile();
  const parsed = profileModel.parse(JSON.stringify(input));
  assert.equal(profileModel.serialize(parsed), JSON.stringify(parsed));
  assert.deepEqual(profileModel.parse(profileModel.serialize(input)), parsed);
  assert.equal(profileModel.format, 'framecraft.character-voice-profile');
  assert.equal(profileModel.schemaVersion, 1);
  assert.throws(() => profileModel.validate(undefined), /must be an object|missing|invalid/i);
  assert.throws(() => profileModel.parse(undefined), /JSON string/);
});

test('explicit default factory supplies neutral speed and pitch but requires voice, language and character', () => {
  const character = { id: 'char_default_1', assetVersion: 3, namespace: 'personal:default' };
  const created = profileModel.createDefault(character, 'System Default', 'id-ID');
  assert.deepEqual(created.voice, {
    voiceName: 'System Default', speed: 1, pitch: 1, language: 'id-ID'
  });
  assert.equal(created.character.id, 'char_default_1');
  assert.equal(Object.isFrozen(created), true);
  assert.throws(() => profileModel.createDefault(character, undefined, 'id-ID'));
  assert.throws(() => profileModel.createDefault(character, 'System Default', undefined));
  assert.throws(() => profileModel.createDefault(undefined, 'System Default', 'id-ID'));
});

test('missing required envelope, identity, or voice fields are rejected', () => {
  const missingEnvelope = profile();
  delete missingEnvelope.voice;
  assert.throws(() => profileModel.validate(missingEnvelope), /missing or unknown fields/);
  const missingIdentity = profile();
  delete missingIdentity.character.assetVersion;
  assert.throws(() => profileModel.validate(missingIdentity), /missing or unknown fields/);
  const missingVoiceName = profile();
  delete missingVoiceName.voice.voiceName;
  assert.throws(() => profileModel.validate(missingVoiceName), /missing or unknown fields/);
  for (const field of ['speed', 'pitch', 'language']) {
    const missing = profile();
    delete missing.voice[field];
    assert.throws(() => profileModel.validate(missing), /missing or unknown fields/);
  }
});

test('unknown fields are rejected at every schema level', () => {
  const rootExtra = profile();
  rootExtra.extra = true;
  assert.throws(() => profileModel.validate(rootExtra), /missing or unknown fields/);
  const characterExtra = profile();
  characterExtra.character.owner = 'alice';
  assert.throws(() => profileModel.validate(characterExtra), /missing or unknown fields/);
  const voiceExtra = profile();
  voiceExtra.voice.provider = 'unexpected';
  assert.throws(() => profileModel.validate(voiceExtra), /missing or unknown fields/);
});

test('profile format and character identity types are strict', () => {
  for (const [pathParts, value] of [
    [['format'], 7], [['schemaVersion'], '1'], [['character'], null],
    [['character', 'id'], 42], [['character', 'id'], 'Alice/1'],
    [['character', 'assetVersion'], '2'], [['character', 'assetVersion'], 0],
    [['character', 'assetVersion'], 1.5], [['character', 'namespace'], ''],
    [['character', 'namespace'], 'https://example.test/owner']
  ]) {
    const input = profile();
    let target = input;
    for (const part of pathParts.slice(0, -1)) target = target[part];
    target[pathParts[pathParts.length - 1]] = value;
    assert.throws(() => profileModel.validate(input));
  }
});

test('voice name and language reject missing, empty, malformed, or unsafe values', () => {
  for (const voiceName of ['', '   ', 12, null, '<b>voice</b>', 'https://voice.example/name', 'x'.repeat(81)]) {
    const input = profile();
    input.voice.voiceName = voiceName;
    assert.throws(() => profileModel.validate(input));
  }
  for (const language of ['', '   ', 'english', 'en_US', 'id-ID-', 'x', 12, null, 'a'.repeat(36)]) {
    const input = profile();
    input.voice.language = language;
    assert.throws(() => profileModel.validate(input));
  }
  for (const language of ['id-ID', 'en-US', 'zh-Hant-TW', 'fil-PH']) {
    const input = profile();
    input.voice.language = language;
    assert.equal(profileModel.validate(input).voice.language, language);
  }
});

test('speed and pitch require finite numeric values inside the inclusive safe range', () => {
  for (const field of ['speed', 'pitch']) {
    for (const value of [null, '1', NaN, Infinity, -Infinity, -1, 0, 0.49, 2.01, 3, -0]) {
      const input = profile();
      input.voice[field] = value;
      assert.throws(() => profileModel.validate(input), new RegExp(field));
    }
    for (const value of [0.5, 1, 1.5, 2]) {
      const input = profile();
      input.voice[field] = value;
      assert.equal(profileModel.validate(input).voice[field], value);
    }
  }
});

test('raw JSON rejects duplicate and unsafe keys, malformed input, BOM, and oversized payloads', () => {
  const valid = JSON.stringify(profile());
  assert.throws(() => profileModel.parse(valid.replace('"schemaVersion":1', '"schemaVersion":1,"schemaVersion":1')), /duplicate or unsafe/);
  assert.throws(() => profileModel.parse(valid.replace('"voiceName":"Indonesian Warm"', '"voiceName":"Indonesian Warm","provider":"x"')), /missing or unknown/);
  assert.throws(() => profileModel.parse('{"__proto__":{},"format":"framecraft.character-voice-profile"}'), /duplicate or unsafe/);
  assert.throws(() => profileModel.parse('{broken'), /malformed|invalid|expected/i);
  assert.throws(() => profileModel.parse('\uFEFF' + valid), /BOM/);
  assert.throws(() => profileModel.parse(' '.repeat(profileModel.limits.rawBytes + 1)), /byte limit/);
});

test('direct object validation rejects accessors, inherited objects, symbols, and hidden fields without invoking getters', () => {
  let getterCalls = 0;
  const accessor = profile();
  Object.defineProperty(accessor.voice, 'speed', {
    enumerable: true,
    get() { getterCalls += 1; return 1; }
  });
  assert.throws(() => profileModel.validate(accessor), /data properties/);
  assert.equal(getterCalls, 0);
  const inherited = Object.assign(Object.create({ inherited: true }), profile());
  assert.throws(() => profileModel.validate(inherited), /plain object/);
  const symbolExtended = profile();
  symbolExtended[Symbol('extra')] = true;
  assert.throws(() => profileModel.validate(symbolExtended), /missing or unknown/);
  const hidden = profile();
  Object.defineProperty(hidden.voice, 'hidden', { value: true, enumerable: false });
  assert.throws(() => profileModel.validate(hidden), /missing or unknown/);
});

test('browser global is read-only, does not overwrite an existing global, and remains inert', () => {
  const calls = { network: 0, media: 0, storage: 0 };
  const blocked = group => function () {
    calls[group] += 1;
    throw new Error('forbidden capability invoked');
  };
  const sandbox = {
    fetch: blocked('network'), XMLHttpRequest: blocked('network'),
    WebSocket: blocked('network'), WebTransport: blocked('network'),
    EventSource: blocked('network'), Audio: blocked('media'),
    AudioContext: blocked('media'), SpeechSynthesisUtterance: blocked('media'),
    speechSynthesis: { speak: blocked('media') },
    localStorage: { setItem: blocked('storage') },
    sessionStorage: { setItem: blocked('storage') },
    indexedDB: { open: blocked('storage') }
  };
  vm.runInNewContext(source, sandbox);
  const browserModel = sandbox.FramecraftCharacterVoiceProfile;
  assert.equal(typeof browserModel.validate, 'function');
  assert.equal(browserModel.validate(JSON.stringify(profile())).voice.voiceName, 'Indonesian Warm');
  const descriptor = Object.getOwnPropertyDescriptor(sandbox, 'FramecraftCharacterVoiceProfile');
  assert.equal(descriptor.writable, false);
  assert.equal(descriptor.configurable, false);
  assert.equal(descriptor.enumerable, false);
  assert.deepEqual(calls, { network: 0, media: 0, storage: 0 });
  const existing = { owner: 'existing-module' };
  const secondSandbox = { FramecraftCharacterVoiceProfile: existing };
  vm.runInNewContext(source, secondSandbox);
  assert.equal(secondSandbox.FramecraftCharacterVoiceProfile, existing);
});

test('source has no network, browser audio/TTS, storage, or credential activation surface', () => {
  assert.doesNotMatch(
    source,
    /\b(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|AudioContext|SpeechSynthesisUtterance|speechSynthesis|localStorage|sessionStorage|indexedDB)\b/
  );
  assert.doesNotMatch(source, /\b(?:apiKey|api_key|authorization|bearer|token|secret)\b/i);
});
