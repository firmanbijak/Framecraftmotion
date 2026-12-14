(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  Object.defineProperty(root, 'FramecraftCharacterVoiceProfile', {
    configurable: true,
    enumerable: false,
    writable: false,
    value: api
  });
})(globalThis, function () {
  'use strict';

  const FORMAT = 'framecraft.character-voice-profile';
  const SCHEMA_VERSION = 1;
  const CHARACTER_ID = /^[a-z0-9][a-z0-9_-]{0,63}$/;
  const VOICE_ID = /^[\p{L}\p{N}][\p{L}\p{N} ._():-]{0,159}$/u;
  const BAD_IDS = new Set(['__proto__', 'prototype', 'constructor']);
  const PROFILE_KEYS = Object.freeze([
    'format', 'schemaVersion', 'characterId', 'voiceId', 'rate', 'pitch', 'volume'
  ]);
  const issued = new WeakSet();

  function fail(message, code) {
    const error = new Error('Character voice profile: ' + message);
    error.code = code || 'CHARACTER_VOICE_PROFILE_INVALID';
    throw error;
  }

  function utf8Bytes(value) {
    if (typeof value !== 'string') fail('text value expected');
    let total = 0;
    for (const character of value) {
      const point = character.codePointAt(0);
      if (point >= 0xd800 && point <= 0xdfff) fail('invalid Unicode surrogate');
      total += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    }
    return total;
  }

  function normalizeCharacterId(value) {
    if (typeof value !== 'string' || !CHARACTER_ID.test(value) || BAD_IDS.has(value)) {
      fail('characterId is invalid');
    }
    return value;
  }

  function normalizeVoiceId(value) {
    if (typeof value !== 'string' || !value || value !== value.trim() ||
        utf8Bytes(value) > 160 || !VOICE_ID.test(value) || BAD_IDS.has(value) ||
        /^(?:https?|javascript|data|file|blob):/i.test(value)) {
      fail('voiceId must be a bounded local voice identifier, not a URL or path');
    }
    return value;
  }

  function normalizeNumber(value, minimum, maximum, label) {
    if (typeof value !== 'number' || !Number.isFinite(value) ||
        Object.is(value, -0) || value < minimum || value > maximum) {
      fail(label + ' is outside its permitted range');
    }
    return value;
  }

  function issue(profile) {
    Object.freeze(profile);
    issued.add(profile);
    return profile;
  }

  function create(characterId, voiceId, rate, pitch, volume) {
    if (arguments.length > 5) fail('too many profile values');
    const id = normalizeCharacterId(characterId);
    const selectedVoice = normalizeVoiceId(voiceId === undefined ? 'system' : voiceId);
    const safeRate = normalizeNumber(rate === undefined ? 1 : rate, 0.5, 2, 'rate');
    const safePitch = normalizeNumber(pitch === undefined ? 1 : pitch, 0.5, 2, 'pitch');
    const safeVolume = normalizeNumber(volume === undefined ? 0.8 : volume, 0, 1, 'volume');

    return issue({
      format: FORMAT,
      schemaVersion: SCHEMA_VERSION,
      characterId: id,
      voiceId: selectedVoice,
      rate: safeRate,
      pitch: safePitch,
      volume: safeVolume
    });
  }

  function defaultFor(characterId) {
    return create(characterId);
  }

  function assertForCharacter(profile, expectedCharacterId) {
    if (!profile || typeof profile !== 'object' || !issued.has(profile)) {
      fail('only a profile issued by this module is accepted');
    }
    const expected = normalizeCharacterId(expectedCharacterId);
    if (profile.characterId !== expected) fail('profile belongs to a different character');
    return profile;
  }

  function serialize(profile) {
    if (!profile || typeof profile !== 'object' || !issued.has(profile)) {
      fail('only a profile issued by this module can be serialized');
    }
    return JSON.stringify(profile);
  }

  function parse(raw, expectedCharacterId) {
    if (typeof raw !== 'string' || utf8Bytes(raw) > 512) {
      fail('serialized profile must be at most 512 UTF-8 bytes');
    }

    let value;
    try {
      value = JSON.parse(raw);
    } catch (_) {
      fail('serialized profile is not valid JSON');
    }

    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      fail('serialized profile must be an object');
    }
    const keys = Object.keys(value);
    if (keys.length !== PROFILE_KEYS.length ||
        keys.some((key, index) => key !== PROFILE_KEYS[index])) {
      fail('profile fields or field order are not canonical');
    }
    if (value.format !== FORMAT || value.schemaVersion !== SCHEMA_VERSION) {
      fail('unsupported profile format or schema version');
    }

    const profile = create(
      value.characterId, value.voiceId, value.rate, value.pitch, value.volume
    );
    if (JSON.stringify(profile) !== raw) {
      fail('serialized profile must use canonical JSON without duplicate or unknown fields');
    }
    if (expectedCharacterId !== undefined) {
      assertForCharacter(profile, expectedCharacterId);
    }
    return profile;
  }

  function toUtteranceOptions(profile, expectedCharacterId) {
    const admitted = assertForCharacter(profile, expectedCharacterId);
    return Object.freeze({
      voiceId: admitted.voiceId,
      rate: admitted.rate,
      pitch: admitted.pitch,
      volume: admitted.volume
    });
  }

  return Object.freeze({
    format: FORMAT,
    schemaVersion: SCHEMA_VERSION,
    defaults: Object.freeze({ voiceId: 'system', rate: 1, pitch: 1, volume: 0.8 }),
    limits: Object.freeze({
      characterIdBytes: 64,
      voiceIdBytes: 160,
      profileBytes: 512,
      rate: Object.freeze({ min: 0.5, max: 2 }),
      pitch: Object.freeze({ min: 0.5, max: 2 }),
      volume: Object.freeze({ min: 0, max: 1 })
    }),
    create,
    defaultFor,
    assertForCharacter,
    serialize,
    parse,
    toUtteranceOptions
  });
});
