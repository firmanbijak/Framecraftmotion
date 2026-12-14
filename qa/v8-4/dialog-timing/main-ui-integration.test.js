'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '../../..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const UI_SOURCE = fs.readFileSync(path.join(ROOT, 'js/dialog-timing-ui.js'), 'utf8');
const editorApi = require(path.join(ROOT, 'js/dialog-editor.js'));
const ui = require(path.join(ROOT, 'js/dialog-timing-ui.js'));
const timingSource = fs.readFileSync(path.join(ROOT, 'js/voice-dialog-timing.js'), 'utf8');
const timingApi = vm.runInThisContext(
  '(function () {\n' + timingSource + '\nreturn FramecraftV8DialogTiming;\n}())',
  { filename: 'voice-dialog-timing.js' }
);

test('main UI loads V8-3 editor, V8-4 timing model and timing adapter in order', () => {
  const editor = HTML.indexOf('<script src="js/dialog-editor.js" defer></script>');
  const timing = HTML.indexOf('<script src="js/voice-dialog-timing.js" defer></script>');
  const adapter = HTML.indexOf('<script src="js/dialog-timing-ui.js" defer></script>');
  assert.ok(editor >= 0 && timing > editor && adapter > timing);
  assert.equal(HTML.split('src="js/voice-dialog-timing.js"').length - 1, 1);
  assert.equal(HTML.split('src="js/dialog-timing-ui.js"').length - 1, 1);
  assert.ok(HTML.includes('id="fc-dialog-editor"'));
});

test('maps the existing two-character editor state into V8-4 timing input', () => {
  const model = editorApi.createModel();
  assert.equal(model.setTurnText('turn-1', 'Halo dunia'), true);
  assert.equal(model.setTurnText('turn-2', 'Apa kabar'), true);
  const state = model.getState();
  const input = ui.buildInput(state.speakers, state.turns, 120, 100);
  assert.deepEqual(input, {
    rateWpm: 120,
    gapMs: 100,
    turns: [
      { id: 'turn-1', speaker: 'speaker-1', text: 'Halo dunia' },
      { id: 'turn-2', speaker: 'speaker-2', text: 'Apa kabar' }
    ]
  });
  const result = ui.calculate(state.speakers, state.turns, 120, 100, timingApi);
  assert.equal(result.ok, true);
  assert.equal(result.status, 'ESTIMATED');
  assert.equal(result.turns[0].durationMs, 1000);
  assert.equal(result.turns[1].startMs, 1100);
  assert.equal(result.totalDurationMs, 2100);
  assert.equal(result.turns[0].subtitle.text, 'Halo dunia');
  model.dispose();
});

test('rejects missing editor state and unknown speakers without partial timing output', () => {
  assert.equal(ui.buildInput(null, [], 150, 0), null);
  const invalidTurns = [{ id: 'turn-1', speakerId: 'speaker-3', text: 'Halo' }];
  const speakers = [
    { id: 'speaker-1', name: 'Karakter 1' },
    { id: 'speaker-2', name: 'Karakter 2' }
  ];
  assert.equal(ui.buildInput(speakers, invalidTurns, 150, 0), null);
  const result = ui.calculate(speakers, invalidTurns, 150, 0, timingApi);
  assert.equal(result.ok, false);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.code, 'INVALID_EDITOR_STATE');
  assert.equal(Object.hasOwn(result, 'turns'), false);
});

test('invalid dialogue remains BLOCKED and exposes no partial subtitle schedule', () => {
  const model = editorApi.createModel();
  model.setTurnText('turn-1', '   ');
  model.setTurnText('turn-2', 'valid text');
  const state = model.getState();
  const result = ui.calculate(state.speakers, state.turns, 150, 0, timingApi);
  assert.equal(result.ok, false);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.code, 'EMPTY_DIALOGUE');
  assert.equal(Object.hasOwn(result, 'turns'), false);
  model.dispose();
});

test('timing adapter is text-only and has no storage, network or audio-provider path', () => {
  assert.doesNotMatch(UI_SOURCE, /fetch\s*\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|AudioContext|speechSynthesis|api[_-]?key/i);
  assert.match(UI_SOURCE, /audio tidak diukur atau dibuat/);
  assert.match(UI_SOURCE, /NO NOSE: REVIEW_REQUIRED/);
});
