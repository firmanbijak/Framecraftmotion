'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../../..');
const sourcePath = path.join(root, 'js/voice-dialog-timing.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const api = vm.runInThisContext(
  '(function () {\n' + source + '\nreturn FramecraftV8DialogTiming;\n}())',
  { filename: 'voice-dialog-timing.js' }
);

function turn(id, speaker, text, extra) {
  return Object.assign({ id, speaker, text }, extra || {});
}

test('calculates duration, sequence and one subtitle cue for each turn', () => {
  const result = api.calculate({
    rateWpm: 120,
    gapMs: 100,
    turns: [
      turn('line-1', 'speaker-a', 'Halo dunia semua'),
      turn('line-2', 'speaker-b', 'Apa kabar?')
    ]
  });

  assert.equal(result.ok, true);
  assert.equal(result.status, 'ESTIMATED');
  assert.equal(result.method, 'whitespace-token-count/wpm');
  assert.deepEqual(result.turns.map((item) => ({
    id: item.id,
    order: item.order,
    speaker: item.speaker,
    wordCount: item.wordCount,
    startMs: item.startMs,
    endMs: item.endMs,
    durationMs: item.durationMs,
    subtitle: item.subtitle
  })), [
    {
      id: 'line-1', order: 1, speaker: 'speaker-a', wordCount: 3,
      startMs: 0, endMs: 1500, durationMs: 1500,
      subtitle: { text: 'Halo dunia semua', startMs: 0, endMs: 1500 }
    },
    {
      id: 'line-2', order: 2, speaker: 'speaker-b', wordCount: 2,
      startMs: 1600, endMs: 2600, durationMs: 1000,
      subtitle: { text: 'Apa kabar?', startMs: 1600, endMs: 2600 }
    }
  ]);
  assert.equal(result.totalDurationMs, 2600);
  assert.equal(result.audioMeasured, false);
  assert.equal(result.audioGenerated, false);
  assert.equal(result.providerConnected, false);
});

test('uses the default rate and permits a bounded per-turn rate override', () => {
  const result = api.calculate({
    turns: [
      turn('a', 'A', 'Satu dua'),
      turn('b', 'B', 'Tiga empat', { rateWpm: 120 })
    ]
  });
  assert.equal(result.ok, true);
  assert.equal(result.defaultRateWpm, 150);
  assert.equal(result.turns[0].durationMs, 800);
  assert.equal(result.turns[1].durationMs, 1000);
  assert.equal(result.turns[1].startMs, 800);
});

test('accepts inclusive rate, gap and turn-count boundaries', () => {
  const upperRate = api.calculate({
    rateWpm: 300,
    turns: [turn('upper-rate', 'A', 'One')]
  });
  assert.equal(upperRate.ok, true);
  assert.equal(upperRate.turns[0].durationMs, 200);

  const maxTurns = Array.from({ length: 100 }, (_, index) =>
    turn('line-' + index, 'speaker-a', 'One', index === 0 ? { rateWpm: 300 } : {})
  );
  const bounded = api.calculate({ rateWpm: 60, gapMs: 5000, turns: maxTurns });
  assert.equal(bounded.ok, true);
  assert.equal(bounded.turns.length, 100);
  assert.equal(bounded.turns[0].durationMs, 200);
  assert.equal(bounded.turns[1].startMs, 5200);
  assert.equal(bounded.turns[99].endMs, 594200);

  const tooMany = api.calculate({
    turns: Array.from({ length: 101 }, (_, index) => turn('line-' + index, 'speaker-a', 'One'))
  });
  assert.equal(tooMany.status, 'BLOCKED');
  assert.equal(tooMany.code, 'INVALID_TURNS');
  assert.equal(Object.prototype.hasOwnProperty.call(tooMany, 'turns'), false);
});

test('trims subtitle edges but preserves internal text and does not mutate input', () => {
  const input = { turns: [turn('line', 'A', '  Halo,\n dunia!  ')] };
  const before = JSON.stringify(input);
  const result = api.calculate(input);
  assert.equal(result.ok, true);
  assert.equal(result.turns[0].text, 'Halo,\n dunia!');
  assert.equal(result.turns[0].subtitle.text, 'Halo,\n dunia!');
  assert.equal(JSON.stringify(input), before);
});

test('allows subtitle copy to differ from dialogue without shifting following cue timing', () => {
  const result = api.calculate({
    rateWpm: 120,
    gapMs: 100,
    turns: [
      turn('line', 'speaker-a', '  Spoken words here  ', { subtitleText: '  Caption copy  ' }),
      turn('next', 'speaker-b', 'Next line')
    ]
  });

  assert.equal(result.ok, true);
  assert.equal(result.turns[0].text, 'Spoken words here');
  assert.equal(result.turns[0].wordCount, 3);
  assert.equal(result.turns[0].durationMs, 1500);
  assert.deepEqual(result.turns[0].subtitle, {
    text: 'Caption copy', startMs: 0, endMs: 1500
  });
  assert.equal(result.turns[1].startMs, 1600);
  assert.equal(result.turns[1].endMs, 2600);
  assert.deepEqual(result.turns[1].subtitle, {
    text: 'Next line', startMs: 1600, endMs: 2600
  });
  assert.equal(result.totalDurationMs, 2600);
});

test('rejects invalid subtitle text overrides atomically', () => {
  for (const subtitleText of ['', '   ', 7, 'x'.repeat(4001), 'bad\u0000text', '\uD800']) {
    const result = api.calculate({
      turns: [turn('line', 'speaker-a', 'Spoken words', { subtitleText })]
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'BLOCKED');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }
});

test('accepts the inclusive 4,000-code-unit dialogue and subtitle limits', () => {
  const dialogueText = 'd'.repeat(4000);
  const subtitleText = 'c'.repeat(4000);
  const result = api.calculate({
    turns: [turn('max-text', 'speaker-a', dialogueText, { subtitleText })]
  });

  assert.equal(result.ok, true);
  assert.equal(result.turns[0].text.length, 4000);
  assert.equal(result.turns[0].subtitle.text, subtitleText);
  assert.equal(result.turns[0].subtitle.text.length, 4000);
});

test('reports blank dialogue and blank subtitle separately', () => {
  const blankDialogue = api.calculate({
    turns: [turn('line', 'speaker-a', '   ', { subtitleText: 'Caption' })]
  });
  assert.equal(blankDialogue.status, 'BLOCKED');
  assert.equal(blankDialogue.code, 'EMPTY_DIALOGUE');
  assert.equal(Object.prototype.hasOwnProperty.call(blankDialogue, 'turns'), false);

  const blankSubtitle = api.calculate({
    turns: [turn('line', 'speaker-a', 'Spoken words', { subtitleText: '  ' })]
  });
  assert.equal(blankSubtitle.status, 'BLOCKED');
  assert.equal(blankSubtitle.code, 'EMPTY_SUBTITLE');
  assert.equal(Object.prototype.hasOwnProperty.call(blankSubtitle, 'turns'), false);
});

test('rejects empty, non-record, unknown-field and empty-turn inputs atomically', () => {
  for (const input of [null, [], {}, { turns: [] }, { turns: [turn('a', 'A', 'Hi')], audioUrl: 'x' }]) {
    const result = api.calculate(input);
    assert.equal(result.ok, false);
    assert.equal(result.status, 'BLOCKED');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }
});

test('rejects duplicate ids, invalid speakers, invalid rates and invalid gaps', () => {
  const duplicate = api.calculate({ turns: [turn('same', 'A', 'Satu'), turn('same', 'B', 'Dua')] });
  assert.equal(duplicate.code, 'DUPLICATE_TURN_ID');
  assert.equal(api.calculate({ turns: [turn('a', 'speaker with spaces', 'Hi')] }).ok, false);
  assert.equal(api.calculate({ rateWpm: 59, turns: [turn('a', 'A', 'Hi')] }).code, 'INVALID_RATE');
  assert.equal(api.calculate({ gapMs: -1, turns: [turn('a', 'A', 'Hi')] }).code, 'INVALID_GAP');
  assert.equal(api.calculate({ gapMs: 5001, turns: [turn('a', 'A', 'Hi')] }).code, 'INVALID_GAP');
  assert.equal(api.calculate({ turns: [turn('a', 'A', 'Hi', { rateWpm: 301 })] }).ok, false);
});


test('enforces inclusive turn and speaker identifier lengths', () => {
  const maxId = 'i'.repeat(64);
  const maxSpeaker = 's'.repeat(48);
  const accepted = api.calculate({
    turns: [turn(maxId, maxSpeaker, 'Hello')]
  });

  assert.equal(accepted.ok, true);
  assert.equal(accepted.turns[0].id, maxId);
  assert.equal(accepted.turns[0].speaker, maxSpeaker);

  for (const [id, speaker] of [
    ['i'.repeat(65), 'speaker-a'],
    ['valid-id', 's'.repeat(49)]
  ]) {
    const rejected = api.calculate({ turns: [turn(id, speaker, 'Hello')] });
    assert.equal(rejected.status, 'BLOCKED');
    assert.equal(rejected.code, 'INVALID_TURN');
    assert.equal(Object.prototype.hasOwnProperty.call(rejected, 'turns'), false);
  }
});


test('measures dialogue and subtitle limits in UTF-16 code units', () => {
  const maxDialogue = 'd'.repeat(3998) + '🌍';
  const maxSubtitle = 'c'.repeat(3998) + '🌍';
  assert.equal(maxDialogue.length, 4000);
  assert.equal(maxSubtitle.length, 4000);

  const accepted = api.calculate({
    turns: [turn('unicode-max', 'speaker-a', maxDialogue, { subtitleText: maxSubtitle })]
  });
  assert.equal(accepted.ok, true);
  assert.equal(accepted.turns[0].text.length, 4000);
  assert.equal(accepted.turns[0].subtitle.text.length, 4000);

  const dialogueTooLong = api.calculate({
    turns: [turn('unicode-over', 'speaker-a', 'd'.repeat(3999) + '🌍')]
  });
  assert.equal(dialogueTooLong.status, 'BLOCKED');
  assert.equal(dialogueTooLong.code, 'INVALID_TURN');
  assert.equal(Object.prototype.hasOwnProperty.call(dialogueTooLong, 'turns'), false);

  const subtitleTooLong = api.calculate({
    turns: [turn('unicode-subtitle-over', 'speaker-a', 'Spoken text', {
      subtitleText: 'c'.repeat(3999) + '🌍'
    })]
  });
  assert.equal(subtitleTooLong.status, 'BLOCKED');
  assert.equal(subtitleTooLong.code, 'INVALID_TURN');
  assert.equal(Object.prototype.hasOwnProperty.call(subtitleTooLong, 'turns'), false);
});


test('enforces the documented ASCII turn and speaker identifier character sets', () => {
  const accepted = api.calculate({
    turns: [turn('A0._:-9', 'S0._-9', 'Hello')]
  });
  assert.equal(accepted.ok, true);

  for (const id of ['-line', '.line', '_line', ':line', 'line/name', 'línea']) {
    const result = api.calculate({ turns: [turn(id, 'speaker-a', 'Hello')] });
    assert.equal(result.code, 'INVALID_TURN');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }

  for (const speaker of ['-speaker', '.speaker', '_speaker', 'speaker:1', 'speaker/name', 'spéaker']) {
    const result = api.calculate({ turns: [turn('line-a', speaker, 'Hello')] });
    assert.equal(result.code, 'INVALID_TURN');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }
});


test('rounds fractional turn durations up before placing following cues', () => {
  const result = api.calculate({
    gapMs: 25,
    turns: [
      turn('first', 'speaker-a', 'One two', { rateWpm: 180 }),
      turn('second', 'speaker-b', 'Three', { rateWpm: 180 }),
      turn('third', 'speaker-a', 'Four', { rateWpm: 300 })
    ]
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.turns.map((item) => ({
    startMs: item.startMs,
    endMs: item.endMs,
    durationMs: item.durationMs,
    subtitle: item.subtitle
  })), [
    {
      startMs: 0,
      endMs: 667,
      durationMs: 667,
      subtitle: { text: 'One two', startMs: 0, endMs: 667 }
    },
    {
      startMs: 692,
      endMs: 1026,
      durationMs: 334,
      subtitle: { text: 'Three', startMs: 692, endMs: 1026 }
    },
    {
      startMs: 1051,
      endMs: 1251,
      durationMs: 200,
      subtitle: { text: 'Four', startMs: 1051, endMs: 1251 }
    }
  ]);
  assert.equal(result.totalDurationMs, 1251);
});


test('restores the default rate after a one-turn override', () => {
  const result = api.calculate({
    rateWpm: 120,
    gapMs: 50,
    turns: [
      turn('default-before', 'speaker-a', 'One two'),
      turn('override', 'speaker-b', 'Three four', { rateWpm: 60 }),
      turn('default-after', 'speaker-a', 'Five six')
    ]
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.turns.map((item) => ({
    rateWpm: item.rateWpm,
    durationMs: item.durationMs,
    startMs: item.startMs,
    endMs: item.endMs,
    subtitle: item.subtitle
  })), [
    {
      rateWpm: 120,
      durationMs: 1000,
      startMs: 0,
      endMs: 1000,
      subtitle: { text: 'One two', startMs: 0, endMs: 1000 }
    },
    {
      rateWpm: 60,
      durationMs: 2000,
      startMs: 1050,
      endMs: 3050,
      subtitle: { text: 'Three four', startMs: 1050, endMs: 3050 }
    },
    {
      rateWpm: 120,
      durationMs: 1000,
      startMs: 3100,
      endMs: 4100,
      subtitle: { text: 'Five six', startMs: 3100, endMs: 4100 }
    }
  ]);
  assert.equal(result.defaultRateWpm, 120);
  assert.equal(result.totalDurationMs, 4100);
});


test('rejects fractional WPM and inter-turn gap values', () => {
  for (const rateWpm of [120.5, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    const result = api.calculate({
      rateWpm,
      turns: [turn('line', 'speaker-a', 'Hello')]
    });
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.code, 'INVALID_RATE');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }

  for (const gapMs of [0.5, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    const result = api.calculate({
      gapMs,
      turns: [turn('line', 'speaker-a', 'Hello')]
    });
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.code, 'INVALID_GAP');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }
});

test('rejects accessor-backed turn fields without invoking the getter', () => {
  let getterCalls = 0;
  const badTurn = { id: 'a', speaker: 'A' };
  Object.defineProperty(badTurn, 'text', {
    enumerable: true,
    get() { getterCalls += 1; return 'must not run'; }
  });
  const result = api.calculate({ turns: [badTurn] });
  assert.equal(result.ok, false);
  assert.equal(getterCalls, 0);
});

test('does not invoke proxy get traps after own-data validation', () => {
  let getCalls = 0;
  const input = new Proxy({ turns: [turn('a', 'A', 'Halo')] }, {
    getPrototypeOf(target) { return Object.getPrototypeOf(target); },
    get() { getCalls += 1; throw new Error('get trap must not run'); }
  });
  const result = api.calculate(input);
  assert.equal(result.ok, true);
  assert.equal(result.turns[0].text, 'Halo');
  assert.equal(getCalls, 0);
});


test('snapshots proxy data descriptors once instead of rereading mutable values', () => {
  let textDescriptorReads = 0;
  const proxiedTurn = new Proxy({ id: 'a', speaker: 'A', text: 'Halo' }, {
    getPrototypeOf(target) { return Object.getPrototypeOf(target); },
    ownKeys(target) { return Reflect.ownKeys(target); },
    getOwnPropertyDescriptor(target, key) {
      const descriptor = Reflect.getOwnPropertyDescriptor(target, key);
      if (key === 'text' && descriptor) {
        textDescriptorReads += 1;
        return Object.assign({}, descriptor, { value: textDescriptorReads === 1 ? 'Halo' : '' });
      }
      return descriptor;
    },
    get() { throw new Error('property getter must not run'); }
  });

  const result = api.calculate({ turns: [proxiedTurn] });
  assert.equal(result.ok, true);
  assert.equal(result.turns[0].text, 'Halo');
  assert.equal(textDescriptorReads, 1);
});

test('rejects sparse arrays, non-plain objects and unreadable proxies', () => {
  const sparse = new Array(1);
  assert.equal(api.calculate({ turns: sparse }).ok, false);
  assert.equal(api.calculate({ turns: [new Date()] }).ok, false);
  const proxy = new Proxy({ turns: [turn('a', 'A', 'Hi')] }, {
    getPrototypeOf() { throw new Error('unreadable'); }
  });
  assert.equal(api.calculate(proxy).code, 'UNREADABLE_INPUT');
});

test('enforces per-turn text/word bounds and total timeline cap', () => {
  assert.equal(api.calculate({ turns: [turn('a', 'A', 'x'.repeat(4001))] }).ok, false);
  assert.equal(api.calculate({ turns: [turn('a', 'A', Array(1002).fill('x').join(' '))] }).ok, false);
  const longText = Array(1000).fill('w').join(' ');
  const result = api.calculate({ rateWpm: 60, turns: [
    turn('a', 'A', longText), turn('b', 'B', longText),
    turn('c', 'A', longText), turn('d', 'B', longText)
  ] });
  assert.equal(result.code, 'DURATION_LIMIT');
});

test('returns immutable result, turn list and subtitle cues', () => {
  const result = api.calculate({ turns: [turn('a', 'A', 'Halo')] });
  assert.equal(Object.isFrozen(result), true);
  assert.equal(Object.isFrozen(result.turns), true);
  assert.equal(Object.isFrozen(result.turns[0]), true);
  assert.equal(Object.isFrozen(result.turns[0].subtitle), true);
});

test('module contains no provider, network, audio, browser or persistence hooks', () => {
  const forbidden = /\b(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|AudioContext|OfflineAudioContext|speechSynthesis|MediaRecorder|localStorage|sessionStorage|indexedDB|eval|Function|setTimeout|setInterval|document|window)\b/;
  const credentialBoundary = /\b(?:apiKey|api_key|authorization|bearer|endpoint|providerUrl)\b|https?:\/\//i;
  assert.equal(forbidden.test(source) || credentialBoundary.test(source), false);
});


test('rejects C0, DEL and C1 control characters while preserving line breaks', () => {
  for (const control of ['\u0000', '\u007F', '\u0085', '\u009F']) {
    const result = api.calculate({ turns: [turn('a', 'A', 'Halo' + control + 'dunia')] });
    assert.equal(result.code, 'INVALID_TURN');
  }
  const multiline = api.calculate({ turns: [turn('line', 'A', 'Halo\n dunia')] });
  assert.equal(multiline.ok, true);
});

test('rejects unpaired UTF-16 surrogates but preserves valid supplementary characters', () => {
  for (const malformed of ['\uD800', '\uDC00', 'a\uD800b', 'a\uDC00b', '\uD800\uD800']) {
    const result = api.calculate({ turns: [turn('unicode', 'A', malformed)] });
    assert.equal(result.code, 'INVALID_TURN');
    assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
  }

  const valid = api.calculate({ turns: [turn('unicode', 'A', 'Halo 🌍')] });
  assert.equal(valid.ok, true);
  assert.equal(valid.turns[0].text, 'Halo 🌍');
});

test('rejects trailing line terminators in turn and speaker identifiers', () => {
  for (const terminator of ['\n', '\r', '\u2028', '\u2029']) {
    assert.equal(
      api.calculate({ turns: [turn('line' + terminator, 'speaker-a', 'Halo')] }).code,
      'INVALID_TURN'
    );
    assert.equal(
      api.calculate({ turns: [turn('line-a', 'speaker' + terminator, 'Halo')] }).code,
      'INVALID_TURN'
    );
  }
});

test('accepts the exact timeline ceiling and blocks a schedule one gap over it', () => {
  const fullTurn = (id, words) => turn(id, id, Array(words).fill('w').join(' '));
  const turns = [
    fullTurn('a', 1000),
    fullTurn('b', 1000),
    fullTurn('c', 1000),
    fullTurn('d', 600)
  ];

  const exact = api.calculate({ rateWpm: 60, turns });
  assert.equal(exact.ok, true);
  assert.equal(exact.totalDurationMs, 3600000);
  assert.equal(exact.turns[3].endMs, 3600000);

  const over = api.calculate({ rateWpm: 60, gapMs: 1, turns });
  assert.equal(over.code, 'DURATION_LIMIT');
  assert.equal(Object.prototype.hasOwnProperty.call(over, 'turns'), false);
});


test('rejects symbol keys, non-enumerable fields and decorated turn arrays', () => {
  const symbolInput = { turns: [turn('a', 'A', 'Halo')] };
  symbolInput[Symbol('extra')] = true;
  assert.equal(api.calculate(symbolInput).code, 'INVALID_INPUT');

  const hiddenInput = {};
  Object.defineProperty(hiddenInput, 'turns', {
    value: [turn('a', 'A', 'Halo')],
    enumerable: false
  });
  assert.equal(api.calculate(hiddenInput).code, 'INVALID_INPUT');

  const hiddenTurn = { id: 'a', speaker: 'A' };
  Object.defineProperty(hiddenTurn, 'text', {
    value: 'Halo',
    enumerable: false
  });
  assert.equal(api.calculate({ turns: [hiddenTurn] }).code, 'INVALID_TURN');

  const decoratedTurns = [turn('a', 'A', 'Halo')];
  decoratedTurns.extra = true;
  assert.equal(api.calculate({ turns: decoratedTurns }).code, 'INVALID_TURNS');

  const symbolTurns = [turn('a', 'A', 'Halo')];
  symbolTurns[Symbol('extra')] = true;
  assert.equal(api.calculate({ turns: symbolTurns }).code, 'INVALID_TURNS');
});

test('rejects a later invalid turn without exposing a partial schedule', () => {
  const result = api.calculate({
    rateWpm: 120,
    turns: [
      turn('first', 'speaker-a', 'Valid first turn'),
      turn('second', 'speaker-b', 'Valid dialogue', { subtitleText: '   ' })
    ]
  });

  assert.equal(result.ok, false);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.code, 'EMPTY_SUBTITLE');
  assert.equal(Object.prototype.hasOwnProperty.call(result, 'turns'), false);
});


test('rejects accessor-backed input envelopes and array entries without invoking getters', () => {
  let envelopeGetterCalls = 0;
  const accessorInput = {};
  Object.defineProperty(accessorInput, 'turns', {
    enumerable: true,
    get() {
      envelopeGetterCalls += 1;
      return [turn('line', 'speaker-a', 'Must not be read')];
    }
  });

  const envelopeResult = api.calculate(accessorInput);
  assert.equal(envelopeResult.status, 'BLOCKED');
  assert.equal(envelopeResult.code, 'INVALID_INPUT');
  assert.equal(envelopeGetterCalls, 0);
  assert.equal(Object.prototype.hasOwnProperty.call(envelopeResult, 'turns'), false);

  let entryGetterCalls = 0;
  const accessorTurns = [];
  Object.defineProperty(accessorTurns, '0', {
    enumerable: true,
    configurable: true,
    get() {
      entryGetterCalls += 1;
      return turn('line', 'speaker-a', 'Must not be read');
    }
  });

  const entryResult = api.calculate({ turns: accessorTurns });
  assert.equal(entryResult.status, 'BLOCKED');
  assert.equal(entryResult.code, 'INVALID_TURNS');
  assert.equal(entryGetterCalls, 0);
  assert.equal(Object.prototype.hasOwnProperty.call(entryResult, 'turns'), false);
});

test('preserves tab, CR and LF whitespace inside dialogue and subtitle text', () => {
  const text = 'Halo\t dunia\r\nsemua';
  const result = api.calculate({ turns: [turn('line', 'speaker-a', text)] });

  assert.equal(result.ok, true);
  assert.equal(result.turns[0].wordCount, 3);
  assert.equal(result.turns[0].text, text);
  assert.equal(result.turns[0].subtitle.text, text);
});


test('does not append an inter-turn gap after the final subtitle cue', () => {
  const result = api.calculate({
    gapMs: 5000,
    turns: [turn('only', 'speaker-a', 'One two')]
  });

  assert.equal(result.ok, true);
  assert.equal(result.turns.length, 1);
  assert.equal(result.turns[0].startMs, 0);
  assert.equal(result.turns[0].endMs, 800);
  assert.deepEqual(result.turns[0].subtitle, {
    text: 'One two',
    startMs: 0,
    endMs: 800
  });
  assert.equal(result.totalDurationMs, 800);
});


test('uses exact integer ceiling division for non-divisible WPM durations', () => {
  const result = api.calculate({
    rateWpm: 137,
    turns: [
      turn('one-word', 'speaker-a', 'One'),
      turn('two-words', 'speaker-b', 'One two'),
      turn('three-words', 'speaker-a', 'One two three')
    ]
  });

  assert.equal(result.ok, true);
  assert.deepEqual(result.turns.map((item) => ({
    durationMs: item.durationMs,
    startMs: item.startMs,
    endMs: item.endMs,
    subtitle: item.subtitle
  })), [
    {
      durationMs: 438,
      startMs: 0,
      endMs: 438,
      subtitle: { text: 'One', startMs: 0, endMs: 438 }
    },
    {
      durationMs: 876,
      startMs: 438,
      endMs: 1314,
      subtitle: { text: 'One two', startMs: 438, endMs: 1314 }
    },
    {
      durationMs: 1314,
      startMs: 1314,
      endMs: 2628,
      subtitle: { text: 'One two three', startMs: 1314, endMs: 2628 }
    }
  ]);
  assert.equal(result.totalDurationMs, 2628);
});
