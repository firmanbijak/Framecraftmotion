(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (!root) return;
  try {
    if (!Object.getOwnPropertyDescriptor(root, 'FramecraftCharacterVoiceProfile')) {
      Object.defineProperty(root, 'FramecraftCharacterVoiceProfile', {
        value: api, enumerable: false, writable: false, configurable: false
      });
    }
  } catch (_) {
    // A failed browser-global publication never enables any voice capability.
  }
})(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';
  const FORMAT = 'framecraft.character-voice-profile';
  const SCHEMA_VERSION = 1;
  const LIMITS = Object.freeze({
    rawBytes: 2048, aggregateStringBytes: 512, voiceNameBytes: 80,
    languageBytes: 35, namespaceBytes: 128, speedMin: 0.5, speedMax: 2, pitchMin: 0.5, pitchMax: 2
  });
  const BAD_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
  const VALIDATION_ERRORS = new WeakSet();
  const CHARACTER_ID = /^[a-z0-9][a-z0-9_-]{0,63}(?![\s\S])/;
  const CHARACTER_NAMESPACE = /^[a-z0-9][a-z0-9._:-]{0,127}(?![\s\S])/i;
  const LANGUAGE = /^[A-Za-z]{2,3}(?:-[A-Za-z]{4})?(?:-(?:[A-Za-z]{2}|[0-9]{3}))?(?![\s\S])/;

  function fail(message) {
    const error = new Error('Character voice profile: ' + message);
    error.code = 'CHARACTER_VOICE_PROFILE_INVALID';
    VALIDATION_ERRORS.add(error);
    throw error;
  }
  function utf8Bytes(value) {
    if (typeof value !== 'string') fail('string expected');
    let total = 0;
    for (const character of value) {
      const point = character.codePointAt(0);
      if (point >= 0xd800 && point <= 0xdfff) fail('invalid Unicode surrogate');
      total += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    }
    return total;
  }
  function scanJSON(raw) {
    if (typeof raw !== 'string' || raw.length > LIMITS.rawBytes || utf8Bytes(raw) > LIMITS.rawBytes) {
      fail('raw input is missing, invalid, or exceeds the byte limit');
    }
    if (raw.charCodeAt(0) === 0xfeff) fail('UTF-8 BOM is not accepted');
    const state = { index: 0, nodes: 0, stringBytes: 0 };
    function whitespace() {
      while (state.index < raw.length && /[ \r\n\t]/.test(raw[state.index])) state.index += 1;
    }
    function stringToken() {
      const start = state.index;
      if (raw[state.index] !== '"') fail('malformed JSON string');
      state.index += 1;
      let closed = false;
      while (state.index < raw.length) {
        const character = raw[state.index++];
        if (character === '"') { closed = true; break; }
        if (character === '\\') {
          if (state.index >= raw.length) fail('malformed JSON escape');
          const escaped = raw[state.index++];
          if (escaped === 'u') state.index += 4;
          else if (!'"\\/bfnrt'.includes(escaped)) fail('malformed JSON escape');
        } else if (character.charCodeAt(0) < 0x20) {
          fail('control character in JSON string');
        }
      }
      if (!closed) fail('unterminated JSON string');
      let value;
      try { value = JSON.parse(raw.slice(start, state.index)); }
      catch (_) { fail('malformed JSON string'); }
      state.stringBytes += utf8Bytes(value);
      if (state.stringBytes > LIMITS.aggregateStringBytes) fail('aggregate string limit exceeded');
      return value;
    }
    function value(depth) {
      whitespace();
      if (depth > 6 || ++state.nodes > 32) fail('JSON complexity limit exceeded');
      const nextChar = raw[state.index];
      if (nextChar === '{') {
        state.index += 1;
        whitespace();
        const keys = new Set();
        if (raw[state.index] === '}') { state.index += 1; return; }
        for (;;) {
          whitespace();
          const key = stringToken();
          if (BAD_KEYS.has(key) || keys.has(key)) fail('duplicate or unsafe object key');
          keys.add(key);
          whitespace();
          if (raw[state.index++] !== ':') fail('expected object colon');
          value(depth + 1);
          whitespace();
          const end = raw[state.index++];
          if (end === '}') return;
          if (end !== ',') fail('expected object comma');
        }
      }
      if (nextChar === '[') {
        state.index += 1;
        whitespace();
        let items = 0;
        if (raw[state.index] === ']') { state.index += 1; return; }
        for (;;) {
          if (++items > 8) fail('JSON array limit exceeded');
          value(depth + 1);
          whitespace();
          const end = raw[state.index++];
          if (end === ']') return;
          if (end !== ',') fail('expected array comma');
        }
      }
      if (nextChar === '"') { stringToken(); return; }
      for (const literal of ['true', 'false', 'null']) {
        if (raw.startsWith(literal, state.index)) { state.index += literal.length; return; }
      }
      const number = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(raw.slice(state.index));
      if (!number) fail('invalid JSON value');
      state.index += number[0].length;
    }
    value(1);
    whitespace();
    if (state.index !== raw.length) fail('trailing JSON content');
    try { return JSON.parse(raw); }
    catch (_) { fail('malformed JSON input'); }
  }
  function record(input, fields, label) {
    try {
      if (!input || typeof input !== 'object' || Array.isArray(input)) fail(label + ' must be an object');
      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null) fail(label + ' must be a plain object');
      const keys = Reflect.ownKeys(input);
      if (keys.length !== fields.length || keys.some(key => typeof key !== 'string' || !fields.includes(key))) {
        fail(label + ' has missing or unknown fields');
      }
      const output = Object.create(null);
      for (const key of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
          fail(label + ' fields must be enumerable data properties');
        }
        output[key] = descriptor.value;
      }
      return output;
    } catch (error) {
      if (error && (typeof error === 'object' || typeof error === 'function') &&
          VALIDATION_ERRORS.has(error)) throw error;
      fail(label + ' cannot be inspected safely');
    }
  }
  function boundedText(value, maxBytes, label) {
    if (typeof value !== 'string' || !value || value !== value.trim()) {
      fail(label + ' must be a non-empty trimmed string');
    }
    const size = utf8Bytes(value);
    if (size > maxBytes || /[\u0000-\u001f\u007f-\u009f\u061c\u200e\u200f\u2028\u2029\u202a-\u202e\u2066-\u2069]/.test(value)) fail(label + ' is outside its allowed text format');
    return value;
  }
  function normalizeCharacterRef(value) {
    const characterRef = record(value, ['namespace', 'id', 'assetVersion'], 'characterRef');
    if (typeof characterRef.namespace !== 'string' ||
        utf8Bytes(characterRef.namespace) > LIMITS.namespaceBytes ||
        !CHARACTER_NAMESPACE.test(characterRef.namespace) ||
        /^(?:https?|javascript|data|file|blob|ftp|mailto):/i.test(characterRef.namespace)) {
      fail('character namespace is invalid');
    }
    if (typeof characterRef.id !== 'string' || !CHARACTER_ID.test(characterRef.id)) fail('character id is invalid');
    if (!Number.isSafeInteger(characterRef.assetVersion) || characterRef.assetVersion < 1) {
      fail('character assetVersion must be a positive safe integer');
    }
    return { namespace: characterRef.namespace, id: characterRef.id, assetVersion: characterRef.assetVersion };
  }
  function normalizeVoice(value) {
    const voice = record(value, ['voiceName', 'speed', 'pitch', 'language'], 'voice settings');
    const voiceName = boundedText(voice.voiceName, LIMITS.voiceNameBytes, 'voiceName');
    const descriptiveLabel = /^voice:\s+(.+)$/i.exec(voiceName);
    const schemeCandidate = descriptiveLabel ? descriptiveLabel[1] : voiceName;
    const hasUriScheme = /^[a-z][a-z0-9+.-]*:(?=\S|$)/i;
    const hasReservedUriScheme = /^(?:https?|javascript|data|file|blob|ftp|mailto):/i;
    const embeddedUriScheme = /(?:^|[^a-z0-9+.-])[a-z][a-z0-9+.-]*:(?=\S|$)/i;
    if (hasUriScheme.test(schemeCandidate) ||
        hasReservedUriScheme.test(schemeCandidate) ||
        embeddedUriScheme.test(schemeCandidate) ||
        /[<>]/.test(voiceName)) {
      fail('voiceName must be an inert name, not markup or a URL');
    }
    if (typeof voice.speed !== 'number' || !Number.isFinite(voice.speed) ||
        voice.speed < LIMITS.speedMin || voice.speed > LIMITS.speedMax || Object.is(voice.speed, -0)) {
      fail('speed must be a finite number from 0.5 through 2');
    }
    if (typeof voice.pitch !== 'number' || !Number.isFinite(voice.pitch) ||
        voice.pitch < LIMITS.pitchMin || voice.pitch > LIMITS.pitchMax || Object.is(voice.pitch, -0)) {
      fail('pitch must be a finite number from 0.5 through 2');
    }
    const language = boundedText(voice.language, LIMITS.languageBytes, 'language');
    if (!LANGUAGE.test(language)) fail('language must use the supported BCP-47 language-tag format');
    return { voiceName, speed: voice.speed, pitch: voice.pitch, language };
  }
  function deepFreeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      for (const key of Object.keys(value)) deepFreeze(value[key]);
      Object.freeze(value);
    }
    return value;
  }
  function validate(input) {
    const candidate = typeof input === 'string' ? scanJSON(input) : input;
    const envelope = record(candidate, ['format', 'schemaVersion', 'characterRef', 'voice'], 'profile envelope');
    if (envelope.format !== FORMAT || envelope.schemaVersion !== SCHEMA_VERSION) {
      fail('unsupported format or schemaVersion');
    }
    return deepFreeze({
      format: FORMAT, schemaVersion: SCHEMA_VERSION,
      characterRef: normalizeCharacterRef(envelope.characterRef),
      voice: normalizeVoice(envelope.voice)
    });
  }
  function validateForCharacter(input, expectedCharacterRef) {
    const profile = validate(input);
    const expected = normalizeCharacterRef(expectedCharacterRef);
    if (profile.characterRef.namespace !== expected.namespace ||
        profile.characterRef.id !== expected.id ||
        profile.characterRef.assetVersion !== expected.assetVersion) {
      fail('profile does not match the requested character revision');
    }
    return profile;
  }
  function parse(raw) {
    if (typeof raw !== 'string') fail('parse input must be a JSON string');
    return validate(raw);
  }
  function serialize(input) {
    return JSON.stringify(validate(input));
  }
  return Object.freeze({ format: FORMAT, schemaVersion: SCHEMA_VERSION, limits: LIMITS, validate, validateForCharacter, parse, serialize });
});
