'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Dialogue = require('../../v8/dialogue-model.js');
const Studio = require('../../js/dialogue-studio.js');

const dialogue = JSON.stringify({
  format: 'framecraft.dialogue',
  schemaVersion: 1,
  language: 'id-ID',
  participants: [
    { characterRef: { id: 'char_a', assetVersion: 1 } },
    { characterRef: { id: 'char_b', assetVersion: 2 } }
  ],
  lines: [
    { id: 'line_1', sceneId: 'scene_1', order: 1, speakerCharacterId: 'char_a', text: 'Halo.' },
    { id: 'line_2', sceneId: 'scene_1', order: 2, speakerCharacterId: 'char_b', text: 'Hai.' }
  ]
});

function authority() {
  return {
    resolveCharacterRef(reference) {
      return { status: 'resolved', id: reference.id, assetVersion: reference.assetVersion };
    }
  };
}

function element() {
  return {
    disabled: false,
    value: '',
    textContent: '',
    handlers: Object.create(null),
    classList: { toggle() {} },
    addEventListener(name, handler) { this.handlers[name] = handler; },
    removeEventListener(name) { delete this.handlers[name]; }
  };
}

function panel() {
  const elements = {
    '#dialogueJsonInput': element(),
    '#dialogueValidateButton': element(),
    '#dialogueStudioStatus': element(),
    '#dialogueStudioState': element()
  };
  return {
    elements,
    root: { querySelector(selector) { return elements[selector] || null; } }
  };
}

test('M20 authority must expose an own data resolver; inherited and accessor resolvers are denied', () => {
  const inherited = Object.create({ resolveCharacterRef: authority().resolveCharacterRef });
  assert.equal(Studio.inspect({ FramecraftDialogue: Dialogue, FramecraftCharacterDNA: inherited }).code,
    'DIALOGUE_AUTHORITY_UNAVAILABLE');

  let getterCalls = 0;
  const accessor = {};
  Object.defineProperty(accessor, 'resolveCharacterRef', {
    get() { getterCalls += 1; return authority().resolveCharacterRef; }
  });
  assert.equal(Studio.inspect({ FramecraftDialogue: Dialogue, FramecraftCharacterDNA: accessor }).code,
    'DIALOGUE_AUTHORITY_UNAVAILABLE');
  assert.equal(getterCalls, 0);
});

test('missing resolver blocks validation without constructing a local substitute', () => {
  assert.throws(
    () => Studio.validate(dialogue, { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: {} }),
    error => error.code === 'DIALOGUE_AUTHORITY_UNAVAILABLE'
  );
});

test('valid dialogue is checked only through the supplied trusted resolver', () => {
  const calls = [];
  const trusted = { resolveCharacterRef(reference) {
    calls.push(reference);
    return { status: 'resolved', id: reference.id, assetVersion: reference.assetVersion };
  } };
  const result = Studio.validate(dialogue, { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: trusted });
  assert.equal(result.participants.length, 2);
  assert.equal(result.lines.length, 2);
  assert.equal(calls.length, 2);
  assert.ok(Object.isFrozen(result));
});

test('invalid dialogue is rejected and never reaches the character resolver', () => {
  let calls = 0;
  const trusted = { resolveCharacterRef(reference) {
    calls += 1;
    return { status: 'resolved', id: reference.id, assetVersion: reference.assetVersion };
  } };
  assert.throws(
    () => Studio.validate('{bad json', { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: trusted }),
    error => error.code === 'DIALOGUE_INVALID'
  );
  assert.equal(calls, 0);
});

test('main UI disables input and action when M20 resolver is unavailable', () => {
  const ui = panel();
  Studio.mount(ui.root, { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: {} });
  assert.equal(ui.elements['#dialogueJsonInput'].disabled, true);
  assert.equal(ui.elements['#dialogueValidateButton'].disabled, true);
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /DIALOGUE_AUTHORITY_UNAVAILABLE/);
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /tidak ada fallback lokal/i);
});

test('main UI validates locally when authority exists, but never claims persistence or NO NOSE approval', () => {
  const ui = panel();
  Studio.mount(ui.root, { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: authority() });
  const input = ui.elements['#dialogueJsonInput'];
  const button = ui.elements['#dialogueValidateButton'];
  assert.equal(input.disabled, false);
  assert.equal(button.disabled, false);
  input.value = dialogue;
  button.handlers.click();
  assert.equal(ui.elements['#dialogueStudioState'].textContent, 'VALIDASI LOKAL');
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /belum disimpan/i);
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /REVIEW_REQUIRED/);
});

test('main UI reports malformed data as BLOCKED and leaves no accepted state', () => {
  const ui = panel();
  Studio.mount(ui.root, { FramecraftDialogue: Dialogue, FramecraftCharacterDNA: authority() });
  ui.elements['#dialogueJsonInput'].value = '{bad json';
  ui.elements['#dialogueValidateButton'].handlers.click();
  assert.equal(ui.elements['#dialogueStudioState'].textContent, 'DITOLAK');
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /BLOCKED \(DIALOGUE_INVALID\)/);
  assert.match(ui.elements['#dialogueStudioStatus'].textContent, /Tidak ada data yang disimpan/);
});

test('main UI shell contains a disabled-by-default V8-1 panel and assembler registers both modules', () => {
  const root = path.resolve(__dirname, '../..');
  const shell = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
  const assembler = fs.readFileSync(path.join(root, 'tools/assemble-v6-s1.py'), 'utf8');
  assert.match(shell, /id="dialogueStudioMount"/);
  assert.match(shell, /id="dialogueJsonInput"[^>]*disabled/);
  assert.match(shell, /id="dialogueValidateButton"[^>]*disabled/);
  assert.match(assembler, /"v8\/dialogue-model\.js"/);
  assert.match(assembler, /"js\/dialogue-studio\.js"/);
});
