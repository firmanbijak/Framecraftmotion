'use strict';

/* M26 v1.0.4 — deterministic, text-only dialogue timing and subtitle cues. */
var FramecraftV8DialogTiming = (function () {
  'use strict';

  var DEFAULT_RATE_WPM = 150;
  var MIN_RATE_WPM = 60;
  var MAX_RATE_WPM = 300;
  var MAX_TURNS = 100;
  var MAX_TEXT_LENGTH = 4000;
  var MAX_WORDS_PER_TURN = 1000;
  var MAX_GAP_MS = 5000;
  var MAX_TOTAL_DURATION_MS = 3600000;
  var ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}(?![\s\S])/;
  var SPEAKER_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,47}(?![\s\S])/;
  var CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/;

  function hasUnpairedSurrogate(value) {
    for (var i = 0; i < value.length; i += 1) {
      var code = value.charCodeAt(i);
      if (code >= 0xD800 && code <= 0xDBFF) {
        if (i + 1 >= value.length) return true;
        var next = value.charCodeAt(i + 1);
        if (next < 0xDC00 || next > 0xDFFF) return true;
        i += 1;
      } else if (code >= 0xDC00 && code <= 0xDFFF) {
        return true;
      }
    }
    return false;
  }

  function blocked(code) {
    return Object.freeze({ ok: false, status: 'BLOCKED', code: code });
  }

  function isPlainRecord(value) {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return false;
    var prototype = Object.getPrototypeOf(value);
    return prototype === Object.prototype || prototype === null;
  }

  function readOwnDataProperties(record, allowed, required) {
    if (!isPlainRecord(record)) return null;

    var keys = Reflect.ownKeys(record);
    var values = Object.create(null);

    for (var i = 0; i < keys.length; i += 1) {
      var name = keys[i];
      if (typeof name !== 'string') return null;

      var allowedName = false;
      for (var j = 0; j < allowed.length; j += 1) {
        if (allowed[j] === name) {
          allowedName = true;
          break;
        }
      }
      if (!allowedName) return null;

      var descriptor = Object.getOwnPropertyDescriptor(record, name);
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
      values[name] = descriptor.value;
    }

    for (var k = 0; k < required.length; k += 1) {
      if (!Object.prototype.hasOwnProperty.call(values, required[k])) return null;
    }
    return values;
  }

  function readDenseArray(value) {
    if (!Array.isArray(value)) return null;

    var lengthDescriptor = Object.getOwnPropertyDescriptor(value, 'length');
    if (!lengthDescriptor || !Object.prototype.hasOwnProperty.call(lengthDescriptor, 'value')) return null;
    var length = lengthDescriptor.value;
    if (!Number.isSafeInteger(length) || length < 1 || length > MAX_TURNS) return null;

    var keys = Reflect.ownKeys(value);
    if (keys.length !== length + 1) return null;
    for (var keyIndex = 0; keyIndex < keys.length; keyIndex += 1) {
      var key = keys[keyIndex];
      if (typeof key !== 'string') return null;
      if (key !== 'length') {
        var numericIndex = Number(key);
        if (!Number.isSafeInteger(numericIndex) || numericIndex < 0 ||
            numericIndex >= length || String(numericIndex) !== key) return null;
      }
    }

    var items = new Array(length);
    for (var i = 0; i < length; i += 1) {
      var descriptor = Object.getOwnPropertyDescriptor(value, String(i));
      if (!descriptor || descriptor.enumerable !== true ||
          !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
      items[i] = descriptor.value;
    }
    return items;
  }

  function isRate(value) {
    return Number.isSafeInteger(value) && value >= MIN_RATE_WPM && value <= MAX_RATE_WPM;
  }

  function calculate(input) {
    try {
      var inputValues = readOwnDataProperties(input, ['turns', 'rateWpm', 'gapMs'], ['turns']);
      if (!inputValues) return blocked('INVALID_INPUT');

      var rawTurns = readDenseArray(inputValues.turns);
      if (!rawTurns) return blocked('INVALID_TURNS');

      var defaultRate = Object.prototype.hasOwnProperty.call(inputValues, 'rateWpm')
        ? inputValues.rateWpm
        : DEFAULT_RATE_WPM;
      if (!isRate(defaultRate)) return blocked('INVALID_RATE');

      var gapMs = Object.prototype.hasOwnProperty.call(inputValues, 'gapMs')
        ? inputValues.gapMs
        : 0;
      if (!Number.isSafeInteger(gapMs) || gapMs < 0 || gapMs > MAX_GAP_MS) {
        return blocked('INVALID_GAP');
      }

      var resultTurns = [];
      var cursorMs = 0;
      var lastEndMs = 0;

      for (var i = 0; i < rawTurns.length; i += 1) {
        var turn = rawTurns[i];
        var turnValues = readOwnDataProperties(
          turn,
          ['id', 'speaker', 'text', 'subtitleText', 'rateWpm'],
          ['id', 'speaker', 'text']
        );
        if (!turnValues) return blocked('INVALID_TURN');

        var id = turnValues.id;
        var speaker = turnValues.speaker;
        var rawText = turnValues.text;
        var rawSubtitleText = Object.prototype.hasOwnProperty.call(turnValues, 'subtitleText')
          ? turnValues.subtitleText
          : rawText;
        var rateWpm = Object.prototype.hasOwnProperty.call(turnValues, 'rateWpm')
          ? turnValues.rateWpm
          : defaultRate;

        if (typeof id !== 'string' || !ID_PATTERN.test(id) ||
            typeof speaker !== 'string' || !SPEAKER_PATTERN.test(speaker) ||
            typeof rawText !== 'string' || rawText.length > MAX_TEXT_LENGTH ||
            typeof rawSubtitleText !== 'string' || rawSubtitleText.length > MAX_TEXT_LENGTH ||
            CONTROL_PATTERN.test(rawText) || CONTROL_PATTERN.test(rawSubtitleText) ||
            hasUnpairedSurrogate(rawText) || hasUnpairedSurrogate(rawSubtitleText) || !isRate(rateWpm)) {
          return blocked('INVALID_TURN');
        }

        for (var seen = 0; seen < i; seen += 1) {
          if (resultTurns[seen].id === id) return blocked('DUPLICATE_TURN_ID');
        }

        var dialogueText = rawText.trim();
        var subtitleText = rawSubtitleText.trim();
        if (!dialogueText) return blocked('EMPTY_DIALOGUE');
        if (!subtitleText) return blocked('EMPTY_SUBTITLE');

        var wordCount = dialogueText.split(/\s+/u).length;
        if (wordCount < 1 || wordCount > MAX_WORDS_PER_TURN) return blocked('LIMIT_EXCEEDED');

        var durationMs = Math.floor((wordCount * 60000 + rateWpm - 1) / rateWpm);
        var startMs = cursorMs;
        var endMs = startMs + durationMs;
        if (!Number.isSafeInteger(durationMs) || !Number.isSafeInteger(endMs) ||
            endMs > MAX_TOTAL_DURATION_MS) return blocked('DURATION_LIMIT');

        var subtitle = Object.freeze({
          text: subtitleText,
          startMs: startMs,
          endMs: endMs
        });
        resultTurns.push(Object.freeze({
          id: id,
          order: i + 1,
          speaker: speaker,
          text: dialogueText,
          wordCount: wordCount,
          rateWpm: rateWpm,
          startMs: startMs,
          endMs: endMs,
          durationMs: durationMs,
          subtitle: subtitle
        }));

        lastEndMs = endMs;
        cursorMs = endMs;
        if (i < rawTurns.length - 1) {
          cursorMs += gapMs;
          if (!Number.isSafeInteger(cursorMs) || cursorMs > MAX_TOTAL_DURATION_MS) {
            return blocked('DURATION_LIMIT');
          }
        }
      }

      return Object.freeze({
        ok: true,
        status: 'ESTIMATED',
        method: 'whitespace-token-count/wpm',
        unit: 'ms',
        defaultRateWpm: defaultRate,
        gapMs: gapMs,
        turns: Object.freeze(resultTurns),
        totalDurationMs: lastEndMs,
        audioMeasured: false,
        audioGenerated: false,
        providerConnected: false
      });
    } catch (error) {
      return blocked('UNREADABLE_INPUT');
    }
  }

  return Object.freeze({
    version: '1.0.4',
    calculate: calculate
  });
}());
