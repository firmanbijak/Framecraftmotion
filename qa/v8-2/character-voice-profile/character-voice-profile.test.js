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
    characterRef: { namespace, id: characterId, assetVersion: 2 },
    voice: { voiceName: 'Indonesian Warm', speed: 1, pitch: 1, language: 'id-ID' }
  };
}

test('valid voice profiles remain isolated and pinned to each character identity', () => {
  const alice = profile();
  const bob = profile('char_bob_1', 'personal:bob');
  bob.voice = { voiceName: 'English Clear', speed: 1.1, pitch: 0.9, language: 'en-US' };
  const aliceResult = profileModel.validate(alice);
  const bobResult = profileModel.validate(bob);
  assert.equal(aliceResult.characterRef.namespace, 'personal:alice');
  assert.equal(aliceResult.characterRef.id, 'char_alice_1');
  assert.equal(aliceResult.characterRef.assetVersion, 2);
  assert.equal(aliceResult.voice.voiceName, 'Indonesian Warm');
  assert.equal(aliceResult.voice.language, 'id-ID');
  assert.equal(bobResult.characterRef.namespace, 'personal:bob');
  assert.equal(bobResult.characterRef.id, 'char_bob_1');
  assert.equal(bobResult.voice.voiceName, 'English Clear');
  assert.equal(bobResult.voice.language, 'en-US');
  assert.equal(aliceResult.voice.speed, 1);
  assert.equal(bobResult.voice.speed, 1.1);
  assert.notEqual(aliceResult.voice, bobResult.voice);
  assert.equal(Object.isFrozen(aliceResult), true);
  assert.equal(Object.isFrozen(aliceResult.characterRef), true);
  assert.equal(Object.isFrozen(aliceResult.voice), true);
  assert.deepEqual(alice, profile());
});

test('validateForCharacter accepts only the exact character namespace, ID and asset revision', () => {
  for (const namespace of ['official', 'marketplace:publisher_a']) {
    const candidate = profile();
    candidate.characterRef.namespace = namespace;
    assert.equal(profileModel.validate(candidate).characterRef.namespace, namespace);
  }

  const input = profile('char_alice_1');
  const expected = { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: 2 };
  const validated = profileModel.validateForCharacter(input, expected);
  assert.equal(validated.characterRef.id, expected.id);
  assert.equal(validated.characterRef.assetVersion, expected.assetVersion);
  assert.equal(Object.isFrozen(validated), true);
  const rawInput = JSON.stringify(input);
  const validatedRaw = profileModel.validateForCharacter(rawInput, expected);
  assert.deepEqual(validatedRaw, validated);
  assert.equal(Object.isFrozen(validatedRaw), true);
  assert.throws(
    () => profileModel.validateForCharacter(
      rawInput.replace('"assetVersion":2', '"assetVersion":3'),
      expected
    ),
    /requested character revision/
  );
  assert.throws(
    () => profileModel.validateForCharacter(
      rawInput.replace('"assetVersion":2', '"assetVersion":2,"assetVersion":2'),
      expected
    ),
    /duplicate or unsafe/
  );
  assert.throws(
    () => profileModel.validateForCharacter(input, { namespace: 'personal:bob', id: 'char_alice_1', assetVersion: 2 }),
    /requested character revision/
  );
  assert.throws(
    () => profileModel.validateForCharacter(input, { namespace: 'personal:alice', id: 'char_bob_1', assetVersion: 2 }),
    /requested character revision/
  );
  assert.throws(
    () => profileModel.validateForCharacter(input, { namespace: 'personal:bob', id: 'char_alice_1', assetVersion: 2 }),
    /requested character revision/
  );
  assert.throws(
    () => profileModel.validateForCharacter(input, { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: 3 }),
    /requested character revision/
  );
  assert.throws(() => profileModel.validateForCharacter(input, null));
  assert.throws(
    () => profileModel.validateForCharacter(input, { id: 'char_alice_1', assetVersion: 2 }),
    /missing or unknown fields/
  );
  assert.throws(() => profileModel.validateForCharacter(input, { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: '2' }));
});

test('validateForCharacter rejects accessor-backed and inherited expected references without reading getters', () => {
  const input = profile();
  let getterCalls = 0;
  const accessorRef = { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: 2 };
  Object.defineProperty(accessorRef, 'id', {
    enumerable: true,
    get() {
      getterCalls += 1;
      return 'char_alice_1';
    }
  });
  assert.throws(
    () => profileModel.validateForCharacter(input, accessorRef),
    /data properties/
  );
  assert.equal(getterCalls, 0);

  const inheritedRef = Object.assign(
    Object.create({ owner: 'untrusted' }),
    { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: 2 }
  );
  assert.throws(
    () => profileModel.validateForCharacter(input, inheritedRef),
    /plain object/
  );

  const extendedRef = { namespace: 'personal:alice', id: 'char_alice_1', assetVersion: 2, fallback: true };
  assert.throws(
    () => profileModel.validateForCharacter(input, extendedRef),
    /missing or unknown fields/
  );
});

test('parse and serialize preserve the complete explicit profile without defaults', () => {
  const input = profile();
  const raw = JSON.stringify(input);
  const parsed = profileModel.parse(raw);
  const validatedRaw = profileModel.validate(raw);
  assert.deepEqual(validatedRaw, parsed);
  assert.equal(Object.isFrozen(validatedRaw), true);
  assert.throws(
    () => profileModel.validate(raw.replace('"speed":1', '"speed":1,"speed":1')),
    /duplicate or unsafe/
  );
  assert.throws(() => profileModel.validate(raw.slice(0, -1)), /malformed|invalid|expected/i);
  assert.equal(profileModel.serialize(parsed), JSON.stringify(parsed));
  assert.equal(profileModel.serialize(raw), JSON.stringify(parsed));
  assert.throws(
    () => profileModel.serialize(raw.replace('"speed":1', '"speed":1,"speed":1')),
    /duplicate or unsafe/
  );
  assert.deepEqual(profileModel.parse(profileModel.serialize(input)), parsed);
  assert.equal(profileModel.format, 'framecraft.character-voice-profile');
  assert.equal(profileModel.schemaVersion, 1);
  assert.throws(() => profileModel.validate(undefined), /must be an object|missing|invalid/i);
  assert.throws(() => profileModel.parse(undefined), /JSON string/);
});

test('missing required envelope, identity, or voice fields are rejected', () => {
  const missingEnvelope = profile();
  delete missingEnvelope.voice;
  assert.throws(() => profileModel.validate(missingEnvelope), /missing or unknown fields/);
  const missingCharacterRef = profile();
  delete missingCharacterRef.characterRef;
  assert.throws(() => profileModel.validate(missingCharacterRef), /missing or unknown fields/);
  const missingNamespace = profile();
  delete missingNamespace.characterRef.namespace;
  assert.throws(() => profileModel.validate(missingNamespace), /missing or unknown fields/);
  const missingIdentity = profile();
  delete missingIdentity.characterRef.assetVersion;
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
  characterExtra.characterRef.owner = 'alice';
  assert.throws(() => profileModel.validate(characterExtra), /missing or unknown fields/);
  const voiceExtra = profile();
  voiceExtra.voice.provider = 'unexpected';
  assert.throws(() => profileModel.validate(voiceExtra), /missing or unknown fields/);
});

test('profile format and character identity types are strict', () => {
  for (const [pathParts, value] of [
    [['format'], 7], [['schemaVersion'], '1'], [['characterRef'], null],
    [['characterRef', 'id'], 42], [['characterRef', 'id'], 'Alice/1'],
    [['characterRef', 'namespace'], ''], [['characterRef', 'namespace'], 'personal/alice'],
    [['characterRef', 'namespace'], 'https://example.test'],
    ...['http:', 'https:', 'javascript:', 'data:', 'file:', 'blob:', 'ftp:', 'mailto:'].map(value => [['characterRef', 'namespace'], value]),
    [['characterRef', 'namespace'], 'personal:alice\n'],
    ...['\n', '\r', '\u2028', '\u2029'].map(suffix => [['characterRef', 'id'], 'char_alice_1' + suffix]),
    [['characterRef', 'assetVersion'], '2'], [['characterRef', 'assetVersion'], 0],
    [['characterRef', 'assetVersion'], 1.5]
  ]) {
    const input = profile();
    let target = input;
    for (const part of pathParts.slice(0, -1)) target = target[part];
    target[pathParts[pathParts.length - 1]] = value;
    assert.throws(() => profileModel.validate(input));
  }
});


test('opaque namespace identifiers are not rejected for reserved-scheme substrings', () => {
  for (const namespace of ['metadata:alice', 'myjavascript:alice', 'myhttps:owner']) {
    const candidate = profile();
    candidate.characterRef.namespace = namespace;
    assert.equal(profileModel.validate(candidate).characterRef.namespace, namespace);
  }
});

test('character identity accepts canonical size and revision boundaries but rejects overflow', () => {
  const maximum = profile('c'.repeat(64), 'n'.repeat(128));
  maximum.characterRef.assetVersion = Number.MAX_SAFE_INTEGER;
  const accepted = profileModel.validate(maximum);
  assert.equal(accepted.characterRef.id.length, 64);
  assert.equal(accepted.characterRef.namespace.length, 128);
  assert.equal(accepted.characterRef.assetVersion, Number.MAX_SAFE_INTEGER);

  for (const [field, value] of [
    ['id', 'c'.repeat(65)],
    ['namespace', 'n'.repeat(129)],
    ['assetVersion', Number.MAX_SAFE_INTEGER + 1]
  ]) {
    const invalid = profile();
    invalid.characterRef[field] = value;
    assert.throws(() => profileModel.validate(invalid));
  }
});

test('voice name and language reject missing, empty, malformed, or unsafe values', () => {
  for (const voiceName of ['', '   ', 12, null, '<b>voice</b>', 'https://voice.example/name', 'ftp://voice.example/name', 'mailto:voice@example.com', 'http:', 'javascript: alert(1)', 'data: text/plain', 'file: /tmp/voice', 'Voice: https://voice.example/name', 'Voice: javascript: alert(1)', 'Voice: http:', 'Voice: Warm https://voice.example/name', 'Voice: Warm ftp://voice.example/name', 'Voice: Warm custom+v1://voice.example/name', 'Voice: Warm custom:payload', 'Voice: Warm javascript: alert(1)', 'Voice: Warm (custom:payload)', 'voice\u2028name', 'voice\u2029name', 'voice\u0085name', 'voice\u009fname', 'voice\u061cname', 'voice\u200ename', 'voice\u200fname', 'voice\u202ename', 'voice\u202dname', 'voice\u2066name', 'voice\u2069name', 'é'.repeat(41), 'x'.repeat(81)]) {
    const input = profile();
    input.voice.voiceName = voiceName;
    assert.throws(() => profileModel.validate(input));
  }
  const maxByteVoiceName = profile();
  maxByteVoiceName.voice.voiceName = 'é'.repeat(40);
  assert.equal(profileModel.validate(maxByteVoiceName).voice.voiceName, 'é'.repeat(40));
  const descriptiveName = profile();
  descriptiveName.voice.voiceName = 'Voice: Warm';
  assert.equal(profileModel.validate(descriptiveName).voice.voiceName, 'Voice: Warm');
  descriptiveName.voice.voiceName = 'Voice: Warm: clear';
  assert.equal(profileModel.validate(descriptiveName).voice.voiceName, 'Voice: Warm: clear');
  for (const language of ['', '   ', 'english', 'en_US', 'id-ID-', 'x', 12, null, 'a'.repeat(36), 'en-12', 'en-abc', 'en-1234', 'en-US-extra', 'zh-Hant-12', 'id-ID-USA', 'en-US\n', 'en-US\r', 'en-US\u2028', 'en-US\u2029']) {
    const input = profile();
    input.voice.language = language;
    assert.throws(() => profileModel.validate(input));
  }
  for (const language of ['id-ID', 'en-US', 'zh-Hant-TW', 'fil-PH', 'fr-FR', 'es-419', 'zh-Hant', 'de']) {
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
  const nestedDuplicate = valid.replace(
    '"voiceName":"Indonesian Warm"',
    '"voiceName":"Indonesian Warm","voice\\u004eame":"Other"'
  );
  assert.throws(() => profileModel.parse(nestedDuplicate), /duplicate or unsafe/);
  assert.throws(() => profileModel.parse(valid.replace('"voiceName":"Indonesian Warm"', '"voiceName":"Indonesian Warm","provider":"x"')), /missing or unknown/);
  assert.throws(() => profileModel.parse('{"__proto__":{},"format":"framecraft.character-voice-profile"}'), /duplicate or unsafe/);
  assert.throws(() => profileModel.parse('{broken'), /malformed|invalid|expected/i);
  assert.throws(() => profileModel.parse('\uFEFF' + valid), /BOM/);
  for (const escaped of ['Voice\\u2028Name', 'Voice\\u2029Name', 'Voice\\u202eName', 'Voice\\u000aName', 'Voice\\ud800']) {
    const escapedControl = valid.replace('"Indonesian Warm"', `"${escaped}"`);
    assert.throws(() => profileModel.parse(escapedControl));
  }
  assert.throws(() => profileModel.parse(' '.repeat(profileModel.limits.rawBytes + 1)), /byte limit/);
});

test('raw JSON complexity and aggregate string budgets fail closed', () => {
  const valid = JSON.stringify(profile());
  const deep = valid.replace(
    '"voice":{',
    '"ignored":{"a":{"b":{"c":{"d":{"e":{"f":0}}}}}},"voice":{'
  );
  assert.throws(() => profileModel.parse(deep), /complexity limit/);
  const wide = valid.replace(
    '"voice":{',
    '"ignored":[0,1,2,3,4,5,6,7,8],"voice":{'
  );
  assert.throws(() => profileModel.parse(wide), /array limit/);
  const longStrings = valid.replace(
    '"voice":{',
    `"ignored":"${'x'.repeat(513)}","voice":{`
  );
  assert.throws(() => profileModel.parse(longStrings), /aggregate string limit/);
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

test('hostile proxy inspection failures are normalized without reading thrown accessors', () => {
  let getterCalls = 0;
  const thrown = {};
  Object.defineProperty(thrown, 'code', {
    get() {
      getterCalls += 1;
      throw new Error('unexpected thrown-object getter');
    }
  });
  const hostile = new Proxy(profile(), {
    getPrototypeOf() { throw thrown; }
  });
  assert.throws(() => profileModel.validate(hostile), /cannot be inspected safely/);

  const revoked = Proxy.revocable(profile(), {});
  revoked.revoke();
  assert.throws(() => profileModel.validate(revoked.proxy), /cannot be inspected safely/);
  assert.equal(getterCalls, 0);
});

test('browser global does not shadow an inherited module global', () => {
  const existing = { owner: 'inherited-module' };
  const sandbox = { existing };

  vm.runInNewContext(
    'Object.setPrototypeOf(globalThis, { FramecraftCharacterVoiceProfile: existing });' +
      source +
      "globalThis.__inheritedGlobalCheck = { value: FramecraftCharacterVoiceProfile, own: Object.prototype.hasOwnProperty.call(globalThis, 'FramecraftCharacterVoiceProfile') };",
    sandbox
  );

  assert.equal(sandbox.__inheritedGlobalCheck.value, existing);
  assert.equal(sandbox.__inheritedGlobalCheck.own, false);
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
