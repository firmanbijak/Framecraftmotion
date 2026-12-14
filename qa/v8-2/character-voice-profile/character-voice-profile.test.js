'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const VoiceProfile = require('../../../js/character-voice-profile.js');

test('default profile is conservative, immutable and bound to one character', () => {
  const profile = VoiceProfile.defaultFor('char_alice_1');
  assert.deepEqual(profile, {
    format: 'framecraft.character-voice-profile',
    schemaVersion: 1,
    characterId: 'char_alice_1',
    voiceId: 'system',
    rate: 1,
    pitch: 1,
    volume: 0.8
  });
  assert.equal(Object.isFrozen(profile), true);
  assert.equal(VoiceProfile.assertForCharacter(profile, 'char_alice_1'), profile);
});

test('a selected local voice and bounded speech settings are retained exactly', () => {
  const profile = VoiceProfile.create(
    'char_bob_2',
    'Microsoft Zira Desktop - English (United States)',
    1.2,
    0.9,
    0.65
  );
  assert.equal(profile.voiceId, 'Microsoft Zira Desktop - English (United States)');
  assert.deepEqual(VoiceProfile.toUtteranceOptions(profile, 'char_bob_2'), {
    voiceId: profile.voiceId,
    rate: 1.2,
    pitch: 0.9,
    volume: 0.65
  });
});

test('canonical serialization round-trips and binds the expected character', () => {
  const profile = VoiceProfile.create('char_alice_1', 'Google US English', 1.1, 1, 0.7);
  const raw = VoiceProfile.serialize(profile);
  const parsed = VoiceProfile.parse(raw, 'char_alice_1');
  assert.deepEqual(parsed, profile);
  assert.equal(VoiceProfile.serialize(parsed), raw);
  assert.throws(() => VoiceProfile.parse(raw, 'char_bob_2'), /different character/);
});

test('invalid character and voice identifiers fail closed without coercion', () => {
  for (const id of ['', '../alice', 'char alice', '__proto__', 'a'.repeat(65), 12, null]) {
    assert.throws(() => VoiceProfile.defaultFor(id));
  }
  for (const voice of [
    '', ' https voice ', 'https://example.test/voice', 'javascript:alert(1)',
    'data:audio/wav;base64,AA==', '../voice', '<script>', 'voice\\name',
    'x'.repeat(161), 7, null
  ]) {
    assert.throws(() => VoiceProfile.create('char_alice_1', voice));
  }
});

test('rate, pitch and volume enforce finite conservative ranges', () => {
  for (const rate of [0.49, 2.01, NaN, Infinity, -0, '1']) {
    assert.throws(() => VoiceProfile.create('char_a', 'system', rate, 1, 0.8));
  }
  for (const pitch of [0.49, 2.01, NaN, Infinity, -0, '1']) {
    assert.throws(() => VoiceProfile.create('char_a', 'system', 1, pitch, 0.8));
  }
  for (const volume of [-0.01, 1.01, NaN, Infinity, -0, '0.8']) {
    assert.throws(() => VoiceProfile.create('char_a', 'system', 1, 1, volume));
  }
  assert.equal(VoiceProfile.create('char_a', 'system', 0.5, 0.5, 0).volume, 0);
  assert.equal(VoiceProfile.create('char_a', 'system', 2, 2, 1).rate, 2);
});

test('parser rejects duplicate keys, whitespace variants and non-canonical schemas', () => {
  const raw = VoiceProfile.serialize(VoiceProfile.create('char_a', 'system', 1.2, 1, 0.8));
  assert.throws(() => VoiceProfile.parse(' ' + raw));
  assert.throws(() => VoiceProfile.parse(raw.replace('"rate":1.2', '"rate":1.2,"rate":1.2')));
  const extra = JSON.stringify({
    format: 'framecraft.character-voice-profile',
    schemaVersion: 1,
    characterId: 'char_a',
    voiceId: 'system',
    rate: 1,
    pitch: 1,
    volume: 0.8,
    provider: 'remote'
  });
  assert.throws(() => VoiceProfile.parse(extra));
  assert.throws(() => VoiceProfile.parse('{}'));
  assert.throws(() => VoiceProfile.parse('null'));
  assert.throws(() => VoiceProfile.parse('x'.repeat(513)));
});

test('foreign mutable objects cannot cross the issued-profile boundary', () => {
  const profile = VoiceProfile.defaultFor('char_a');
  const foreign = { ...profile };
  assert.throws(() => VoiceProfile.serialize(foreign));
  assert.throws(() => VoiceProfile.assertForCharacter(foreign, 'char_a'));
  assert.throws(() => VoiceProfile.toUtteranceOptions(foreign, 'char_a'));
  assert.throws(() => VoiceProfile.assertForCharacter(profile, 'char_b'));
});

test('module stays local and does not implement playback, persistence or provider calls', () => {
  const source = fs.readFileSync(
    path.join(__dirname, '../../../js/character-voice-profile.js'),
    'utf8'
  );
  assert.doesNotMatch(
    source,
    /\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|apiKey|api_key)\b/i
  );
  assert.doesNotMatch(source, /speechSynthesis|SpeechSynthesisUtterance|\.speak\s*\(/i);
});
