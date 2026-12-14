'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '../../..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const UI_SOURCE = fs.readFileSync(path.join(ROOT, 'js/voice-dialog-timing-ui.js'), 'utf8');
const UI = require(path.join(ROOT, 'js/voice-dialog-timing-ui.js'));

function loadIntegratedUI() {
  const timingSource = fs.readFileSync(path.join(ROOT, 'js/voice-dialog-timing.js'), 'utf8');
  const sandbox = vm.createContext({ module: { exports: {} } });
  vm.runInContext(timingSource, sandbox, { timeout: 1000 });
  vm.runInContext(UI_SOURCE, sandbox, { timeout: 1000 });
  return { ui: sandbox.module.exports, timing: sandbox.FramecraftV8DialogTiming };
}

function editorTurn(id, speaker, text) {
  const dialogue = { value: text };
  const speakerSelect = { value: speaker };
  return {
    getAttribute(name) {
      return name === 'data-turn-id' ? id : null;
    },
    querySelector(selector) {
      if (selector === 'textarea[data-role="dialogue"]') return dialogue;
      if (selector === 'select[data-role="speaker"]') return speakerSelect;
      return null;
    }
  };
}

function editorRoot(turns) {
  return {
    id: 'fc-dialog-editor',
    querySelectorAll(selector) {
      assert.equal(selector, '.fc-dialog-turn');
      return turns;
    }
  };
}

test('root main UI loads the timing model before its deferred timing adapter', () => {
  const coreTag = '<script src="js/voice-dialog-timing.js"></script>';
  const uiTag = '<script src="js/voice-dialog-timing-ui.js" defer></script>';
  const corePosition = HTML.indexOf(coreTag);
  const uiPosition = HTML.indexOf(uiTag);

  assert.ok(corePosition >= 0, 'timing model must be loaded by the root application');
  assert.ok(uiPosition > corePosition, 'UI adapter must load after the timing model');
  assert.equal(HTML.split(coreTag).length - 1, 1, 'timing model must load exactly once');
  assert.equal(HTML.split(uiTag).length - 1, 1, 'timing UI adapter must load exactly once');
  assert.match(HTML, /class="step-page page-scenes" data-page="3"/);
});

test('timing adapter reads ordered turns and speaker IDs from the existing V8-3 editor', () => {
  const built = UI.buildTurnsFromEditor(editorRoot([
    editorTurn('turn-1', 'speaker-1', 'Halo dunia.'),
    editorTurn('turn-2', 'speaker-2', 'Apa kabar?')
  ]));

  assert.equal(built.ok, true);
  assert.deepEqual(
    built.turns.map((turn) => [turn.id, turn.speaker, turn.text]),
    [
      ['turn-1', 'speaker-1', 'Halo dunia.'],
      ['turn-2', 'speaker-2', 'Apa kabar?']
    ]
  );
});

test('timing calculation uses existing editor turns and the existing V8-4 engine', () => {
  const integrated = loadIntegratedUI();
  const result = integrated.ui.calculateFromEditor(editorRoot([
    editorTurn('turn-1', 'speaker-1', 'One two'),
    editorTurn('turn-2', 'speaker-2', 'Three four')
  ]), 120, 500, integrated.timing);

  assert.equal(result.ok, true);
  assert.equal(result.status, 'ESTIMATED');
  assert.equal(result.turns[0].startMs, 0);
  assert.equal(result.turns[0].endMs, 1000);
  assert.equal(result.turns[1].startMs, 1500);
  assert.equal(result.turns[1].endMs, 2500);
  assert.equal(result.turns[0].speaker, 'speaker-1');
  assert.equal(result.turns[1].speaker, 'speaker-2');
  assert.equal(result.totalDurationMs, 2500);
  assert.equal(result.audioMeasured, false);
  assert.equal(result.audioGenerated, false);
  assert.equal(result.providerConnected, false);
});

test('missing editor, blank turns and over-limit turns fail closed without partial output', () => {
  const integrated = loadIntegratedUI();

  const missing = integrated.ui.calculateFromEditor(null, 150, 0, integrated.timing);
  assert.equal(missing.status, 'BLOCKED');
  assert.equal(missing.code, 'EDITOR_UNAVAILABLE');
  assert.equal(Object.hasOwn(missing, 'turns'), false);

  for (const turns of [
    [editorTurn('turn-1', 'speaker-1', ''), editorTurn('turn-2', 'speaker-2', 'Third line')],
    [editorTurn('turn-1', 'speaker-1', 'First line'), editorTurn('turn-2', 'speaker-2', '')],
    [editorTurn('turn-1', 'speaker-1', '   ')]
  ]) {
    const result = integrated.ui.calculateFromEditor(editorRoot(turns), 150, 0, integrated.timing);
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.code, 'EMPTY_DIALOGUE');
    assert.equal(Object.hasOwn(result, 'turns'), false);
  }

  const empty = integrated.ui.calculateFromEditor(editorRoot([]), 150, 0, integrated.timing);
  assert.equal(empty.status, 'BLOCKED');
  assert.equal(empty.code, 'EMPTY_DIALOGUE');

  const tooMany = integrated.ui.calculateFromEditor(editorRoot(
    Array.from({ length: 101 }, (_, i) => editorTurn('turn-' + (i + 1), 'speaker-1', 'Line ' + (i + 1)))
  ), 150, 0, integrated.timing);
  assert.equal(tooMany.status, 'BLOCKED');
  assert.equal(tooMany.code, 'TURN_LIMIT');
  assert.equal(Object.hasOwn(tooMany, 'turns'), false);
});

test('timing adapter does not create a second dialogue editor or textarea', () => {
  assert.match(UI_SOURCE, /fc-dialog-editor/);
  assert.doesNotMatch(UI_SOURCE, /fc-v8-4-dialogue|createElement\(doc,\s*['"]textarea['"]/);
});

test('time formatting is stable and bounded', () => {
  assert.equal(UI.formatTime(61001), '00:01:01,001');
  assert.equal(UI.formatTime(3600000), '01:00:00,000');
  assert.equal(UI.formatTime(-1), '');
  assert.equal(UI.formatTime(1.5), '');
});

test('UI adapter has no network, audio, provider, browser-storage or payment path', () => {
  assert.doesNotMatch(UI_SOURCE, /\bfetch\s*\(|XMLHttpRequest|WebSocket|AudioContext|new Audio|localStorage|sessionStorage|indexedDB|api[_-]?key|payment|checkout/i);
  assert.match(UI_SOURCE, /ESTIMATED/);
  assert.match(UI_SOURCE, /tidak menyimpan dialog ke proyek atau browser/i);
});
