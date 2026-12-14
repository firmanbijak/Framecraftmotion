'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Editor = require('../../../js/dialog-editor.js');
const ROOT = path.resolve(__dirname, '../../..');
const SOURCE = fs.readFileSync(path.join(ROOT, 'js/dialog-editor.js'), 'utf8');
const PAGE = fs.readFileSync(path.join(ROOT, 'v8/dialog-editor.html'), 'utf8');

class Node {
  constructor(tag) { this.tagName = tag; this.children = []; this.attrs = {}; this.events = {}; this.parentNode = null; this.value = ''; this.textContent = ''; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  replaceChildren(...children) { this.children.forEach(child => { child.parentNode = null; }); this.children = []; children.forEach(child => this.appendChild(child)); }
  setAttribute(key, value) { this.attrs[key] = String(value); }
  getAttribute(key) { return Object.prototype.hasOwnProperty.call(this.attrs, key) ? this.attrs[key] : null; }
  addEventListener(type, fn) { (this.events[type] ||= []).push(fn); }
  removeEventListener(type, fn) { this.events[type] = (this.events[type] || []).filter(x => x !== fn); }
  dispatch(type) { const event = { target: this }; for (let n = this; n; n = n.parentNode) for (const fn of (n.events[type] || []).slice()) fn(event); }
  focus() { doc.activeElement = this; }
}
const doc = { activeElement: null, createElement: tag => new Node(tag) };
function all(root) { return [root, ...root.children.flatMap(all)]; }
function find(root, attr, value) { return all(root).filter(n => n.getAttribute(attr) === value); }
function mount() { const root = new Node('main'); const controller = Editor.mount(root, doc); return { root, controller }; }

test('V83-01 two fixed local speakers and two initial turns', () => {
  const s = Editor.createModel().getState();
  assert.equal(s.speakers.length, 2); assert.equal(s.turns.length, 2);
  assert.deepEqual(s.turns.map(t => t.speakerId), ['speaker-1', 'speaker-2']);
});
test('V83-02 mounted UI shows two name fields and selectors', () => {
  const { root, controller } = mount();
  assert.equal(controller.elements.speakerInputs.length, 2);
  assert.equal(find(root, 'data-role', 'speaker').length, 2);
  assert.equal(find(root, 'data-role', 'dialogue').length, 2);
});
test('V83-03 add appends a turn and alternates speaker', () => {
  const m = Editor.createModel(); const id = m.addTurn();
  assert.equal(id, 'turn-3'); assert.equal(m.getState().turns[2].speakerId, 'speaker-1');
});
test('V83-04 remove deletes only selected turn and permits empty list', () => {
  const m = Editor.createModel();
  assert.equal(m.removeTurn('turn-1'), true); assert.equal(m.removeTurn('turn-2'), true);
  assert.deepEqual(m.getState().turns, []); assert.equal(m.removeTurn('turn-2'), false);
});
test('V83-05 each turn can select either allowed character', () => {
  const m = Editor.createModel();
  assert.equal(m.setTurnCharacter('turn-1', 'speaker-2'), true);
  assert.equal(m.setTurnCharacter('turn-2', 'speaker-1'), true);
  assert.equal(m.setTurnCharacter('turn-1', 'speaker-3'), false);
});
test('V83-06 dialogue remains inert plain text', () => {
  const m = Editor.createModel(); const raw = '<img src=x onerror=alert(1)>';
  assert.equal(m.setTurnText('turn-1', raw), true); assert.equal(m.getState().turns[0].text, raw);
  assert.equal(m.setTurnText('turn-1', {}), false);
});
test('V83-07 blank and duplicate speaker names are rejected', () => {
  const m = Editor.createModel();
  assert.equal(m.setSpeakerName(0, ' '), false); assert.equal(m.setSpeakerName(0, 'karakter 2'), false);
  assert.equal(m.setSpeakerName(0, 'Nara'), true);
});
test('V83-08 UI add, select, edit and remove work', () => {
  const { root, controller } = mount(); controller.elements.addButton.dispatch('click');
  const turn = controller.getState().turns[2];
  const select = find(root, 'data-turn-id', turn.id).find(n => n.getAttribute('data-role') === 'speaker');
  const area = find(root, 'data-turn-id', turn.id).find(n => n.getAttribute('data-role') === 'dialogue');
  select.value = 'speaker-2'; select.dispatch('change'); area.value = 'Halo'; area.dispatch('input');
  assert.equal(controller.getState().turns[2].speakerId, 'speaker-2');
  assert.equal(controller.getState().turns[2].text, 'Halo');
  find(root, 'data-turn-id', turn.id).find(n => n.getAttribute('data-action') === 'remove-turn').dispatch('click');
  assert.equal(controller.getState().turns.length, 2);
});
test('V83-09 speaker label changes update selector options', () => {
  const { root, controller } = mount(); controller.setSpeakerName(0, 'Nara');
  assert.ok(find(root, 'data-role', 'speaker').every(n => n.children[0].textContent === 'Nara'));
});
test('V83-10 empty state offers a working add action', () => {
  const { root, controller } = mount(); controller.removeTurn('turn-1'); controller.removeTurn('turn-2');
  assert.equal(find(root, 'data-empty', 'true').length, 1);
  controller.elements.addButton.dispatch('click'); assert.equal(controller.getState().turns.length, 1);
});
test('V83-11 invalid IDs, characters and mount prerequisites fail closed', () => {
  const m = Editor.createModel();
  assert.equal(m.setTurnCharacter('missing', 'speaker-1'), false);
  assert.equal(m.setTurnText('missing', 'x'), false); assert.equal(m.removeTurn('missing'), false);
  const untouched = { children: [], replaceChildren() { this.children = []; } };
  assert.throws(() => Editor.mount(untouched, {}), /mount unavailable/); assert.deepEqual(untouched.children, []);
});
test('V83-12 destroy clears state and blocks subsequent operations', () => {
  const { root, controller } = mount(); controller.destroy(); controller.destroy();
  assert.deepEqual(root.children, []); assert.equal(controller.getState(), null);
  assert.equal(controller.addTurn(), null); assert.equal(controller.setTurnText('turn-1', 'late'), false);
});
test('V83-13 page and source deny remote, paid, storage and dynamic-code paths', () => {
  assert.doesNotMatch(SOURCE, /\b(?:fetch|XMLHttpRequest|WebSocket|EventSource|localStorage|sessionStorage|indexedDB|eval|Function)\b/);
  assert.doesNotMatch(SOURCE, /\.innerHTML\b|\.outerHTML\b|insertAdjacentHTML/);
  assert.match(PAGE, /connect-src 'none'/); assert.match(PAGE, /form-action 'none'/);
  assert.match(PAGE, /\.\.\/js\/dialog-editor\.js/);
});

test('V83-14 speaker names allow normal replacement and validate on change', () => {
  const { root, controller } = mount();
  const input = controller.elements.speakerInputs[0];
  input.value = '';
  input.dispatch('input');
  assert.equal(input.value, '');
  assert.equal(controller.getState().speakers[0].name, 'Karakter 1');
  input.value = 'Nara';
  input.dispatch('input');
  assert.equal(controller.getState().speakers[0].name, 'Karakter 1');
  input.dispatch('change');
  assert.equal(controller.getState().speakers[0].name, 'Nara');
  assert.ok(find(root, 'data-role', 'speaker').every(n => n.children[0].textContent === 'Nara'));
  input.value = ' ';
  input.dispatch('change');
  assert.equal(input.value, 'Nara');
  assert.equal(controller.getState().speakers[0].name, 'Nara');
});

test('V83-15 controller setters keep rendered controls in sync with the model', () => {
  const { root, controller } = mount();
  assert.equal(controller.setTurnCharacter('turn-1', 'speaker-2'), true);
  let select = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'speaker');
  assert.equal(select.value, 'speaker-2');
  assert.equal(controller.setTurnText('turn-1', 'Dialog dari controller'), true);
  let area = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'dialogue');
  assert.equal(area.value, 'Dialog dari controller');
  assert.equal(controller.setTurnCharacter('missing', 'speaker-1'), false);
  assert.equal(controller.setTurnText('missing', 'tidak disimpan'), false);
  assert.equal(controller.getState().turns[0].speakerId, 'speaker-2');
  assert.equal(controller.getState().turns[0].text, 'Dialog dari controller');
});

test('V83-16 removing a turn keeps keyboard focus on the next turn or add action', () => {
  const { root, controller } = mount();
  controller.elements.addButton.dispatch('click');
  let removeButtons = find(root, 'data-action', 'remove-turn');
  removeButtons[2].focus();
  removeButtons[2].dispatch('click');
  removeButtons = find(root, 'data-action', 'remove-turn');
  assert.equal(doc.activeElement, removeButtons[1]);

  removeButtons[0].focus();
  removeButtons[0].dispatch('click');
  removeButtons = find(root, 'data-action', 'remove-turn');
  assert.equal(removeButtons.length, 1);
  assert.equal(doc.activeElement, removeButtons[0]);

  removeButtons[0].focus();
  removeButtons[0].dispatch('click');
  assert.equal(find(root, 'data-action', 'remove-turn').length, 0);
  assert.equal(doc.activeElement, controller.elements.addButton);
});

test('V83-17 M20, NO NOSE and storage policy remain fail-closed', () => {
  const state = Editor.createModel().getState();
  assert.equal(state.policy.m20Authority, 'DENY_ALL');
  assert.equal(state.policy.noNose, 'REVIEW_REQUIRED');
  assert.equal(state.policy.storage, 'MEMORY_ONLY');

  const { controller } = mount();
  assert.match(controller.elements.policyStatus.textContent, /M20: DENY_ALL/);
  assert.match(controller.elements.policyStatus.textContent, /NO NOSE: REVIEW_REQUIRED/);
});

test('V83-18 accepted speaker-name edits trim the visible field and selector labels', () => {
  const { root, controller } = mount();
  const first = controller.elements.speakerInputs[0];
  first.value = '  Nara  ';
  first.dispatch('change');
  assert.equal(first.value, 'Nara');
  assert.equal(controller.getState().speakers[0].name, 'Nara');
  assert.ok(find(root, 'data-role', 'speaker').every(n => n.children[0].textContent === 'Nara'));

  const second = controller.elements.speakerInputs[1];
  second.value = '  Bima  ';
  second.dispatch('change');
  assert.equal(second.value, 'Bima');
  assert.equal(controller.getState().speakers[1].name, 'Bima');
  assert.ok(find(root, 'data-role', 'speaker').every(n => n.children[1].textContent === 'Bima'));
});

test('V83-19 controller removal restores focus to the next turn or add action', () => {
  const { root, controller } = mount();
  const firstRemove = find(root, 'data-action', 'remove-turn')[0];
  firstRemove.focus();
  assert.equal(controller.removeTurn('turn-1'), true);
  let removeButtons = find(root, 'data-action', 'remove-turn');
  assert.equal(doc.activeElement, removeButtons[0]);

  removeButtons[0].focus();
  assert.equal(controller.removeTurn('turn-2'), true);
  assert.equal(find(root, 'data-action', 'remove-turn').length, 0);
  assert.equal(doc.activeElement, controller.elements.addButton);
  assert.equal(controller.removeTurn('missing'), false);
});

test('V83-20 browser assets contain no API credentials or external resource wiring', () => {
  const browserAssets = SOURCE + '\n' + PAGE;
  assert.doesNotMatch(browserAssets, /\b(?:authorization|bearer|api[_-]?key|client[_-]?secret|access[_-]?token)\b/i);
  assert.doesNotMatch(PAGE, /\b(?:src|href)\s*=\s*["']https?:\/\//i);
  assert.match(PAGE, /default-src 'none'/);
});

test('V83-21 editor enforces V8-1 turn and dialogue text resource bounds', () => {
  const model = Editor.createModel();
  const maximumText = 'x'.repeat(2000);
  assert.equal(model.setTurnText('turn-1', maximumText), true);
  assert.equal(model.getState().turns[0].text.length, 2000);
  assert.equal(model.setTurnText('turn-1', maximumText + 'x'), false);
  assert.equal(model.getState().turns[0].text, maximumText);

  while (model.getState().turns.length < 500) assert.ok(model.addTurn());
  assert.equal(model.getState().turns.length, 500);
  assert.equal(model.addTurn(), null);
  assert.equal(model.getState().turns.length, 500);

  const { root } = mount();
  const firstArea = find(root, 'data-role', 'dialogue')[0];
  assert.equal(firstArea.maxLength, 2000);
});

test('V83-22 destroy scrubs retained DOM references to names and dialogue', () => {
  const { root, controller } = mount();
  assert.equal(controller.setSpeakerName(0, 'Nara'), true);
  assert.equal(controller.setTurnText('turn-1', 'private dialogue'), true);

  const speakerInput = controller.elements.speakerInputs[0];
  const turnList = controller.elements.turnList;
  const select = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'speaker');
  const option = select.children[0];
  const area = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'dialogue');
  assert.equal(option.textContent, 'Nara');
  assert.equal(area.value, 'private dialogue');

  controller.destroy();

  assert.equal(speakerInput.value, '');
  assert.equal(option.textContent, '');
  assert.equal(area.value, '');
  assert.equal(turnList.children.length, 0);
  assert.equal(root.children.length, 0);
});

test('V83-23 speaker labels reject unsafe text and enforce the 80-byte limit', () => {
  const model = Editor.createModel();
  const rejected = [
    '', '   ', 'x'.repeat(81), 'é'.repeat(41),
    'bad\nname', 'bad\u0085name', 'bad\u2028name', 'bad\u2029name',
    'bad\u00adname', 'bad\u034fname', 'bad\u061cname', 'bad\u200bname',
    'bad\u200ename', 'bad\u200fname', 'bad\u202ename', 'bad\u2066name', 'bad\ufeffname',
    '<b>name</b>', 'https://example.test', 'ftp://example.test',
    'http:', 'ftp:', 'mailto:', 'javascript:', 'data:',
    'mailto:user@example.test', 'javascript:alert(1)', '\uD800'
  ];
  for (const value of rejected) {
    assert.equal(model.setSpeakerName(0, value), false, JSON.stringify(value));
    assert.equal(model.getState().speakers[0].name, 'Karakter 1');
  }

  assert.equal(model.setSpeakerName(0, 'é'.repeat(40)), true);
  assert.equal(model.getState().speakers[0].name, 'é'.repeat(40));
  assert.equal(model.setSpeakerName(0, 'Voice: Warm'), true);
  assert.equal(model.setSpeakerName(0, 'Karakter 2'), false);

  const { root, controller } = mount();
  assert.equal(controller.elements.speakerInputs[0].maxLength, 80);
  const input = controller.elements.speakerInputs[0];
  input.value = 'http:';
  input.dispatch('change');
  assert.equal(input.value, 'Karakter 1');
  assert.equal(controller.getState().speakers[0].name, 'Karakter 1');
  input.value = 'https://example.test';
  input.dispatch('change');
  assert.equal(input.value, 'Karakter 1');
  assert.equal(controller.getState().speakers[0].name, 'Karakter 1');
  assert.equal(root.children.length, 1);
});


test('V83-24 speaker labels reject additional invisible format controls', () => {
  const model = Editor.createModel();
  const rejected = [
    'bad\u180ename', 'bad\u200cname', 'bad\u200dname',
    'bad\u206aname', 'bad\u206fname', 'bad\u2061name',
    'bad\u{E0001}name',
    'bad\ufff9name', 'bad\ufffaname', 'bad\ufffbname'
  ];
  for (const value of rejected) {
    assert.equal(model.setSpeakerName(0, value), false, JSON.stringify(value));
    assert.equal(model.getState().speakers[0].name, 'Karakter 1');
  }
});


test('V83-25 speaker labels reject controls and BOM before trimming', () => {
  const model = Editor.createModel();
  const rejected = [
    '\nNara', 'Nara\n', '\rNara', 'Nara\r', '\tNara', 'Nara\t',
    '\uFEFFNara', 'Nara\uFEFF'
  ];
  for (const value of rejected) {
    assert.equal(model.setSpeakerName(0, value), false, JSON.stringify(value));
    assert.equal(model.getState().speakers[0].name, 'Karakter 1');
  }
  assert.equal(model.setSpeakerName(0, '  Nara  '), true);
  assert.equal(model.getState().speakers[0].name, 'Nara');
});


test('V83-26 rerender scrubs retained references to replaced turn controls', () => {
  const { root, controller } = mount();
  assert.equal(controller.setSpeakerName(0, 'Nara'), true);
  assert.equal(controller.setTurnText('turn-1', 'dialogue private'), true);

  const oldSelect = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'speaker');
  const oldOption = oldSelect.children[0];
  const oldArea = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'dialogue');
  assert.equal(oldOption.textContent, 'Nara');
  assert.equal(oldArea.value, 'dialogue private');

  assert.equal(controller.setTurnCharacter('turn-1', 'speaker-2'), true);

  assert.equal(oldSelect.value, '');
  assert.equal(oldOption.textContent, '');
  assert.equal(oldArea.value, '');
  assert.equal(controller.getState().turns[0].text, 'dialogue private');
  const currentArea = find(root, 'data-turn-id', 'turn-1').find(n => n.getAttribute('data-role') === 'dialogue');
  assert.notEqual(currentArea, oldArea);
  assert.equal(currentArea.value, 'dialogue private');
});


test('V83-27 over-limit UI dialogue input is rejected and scrubbed', () => {
  const { root, controller } = mount();
  const originalArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');

  originalArea.value = 'Valid dialogue';
  originalArea.dispatch('input');
  assert.equal(controller.getState().turns[0].text, 'Valid dialogue');

  originalArea.value = 'x'.repeat(2001);
  originalArea.dispatch('input');

  assert.equal(controller.getState().turns[0].text, 'Valid dialogue');
  assert.equal(originalArea.value, '');
  const restoredArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  assert.notEqual(restoredArea, originalArea);
  assert.equal(restoredArea.value, 'Valid dialogue');
  assert.match(controller.elements.message.textContent, /Teks dialog tidak valid/);
});


test('V83-28 speaker labels reject canonically equivalent Unicode duplicates', () => {
  const model = Editor.createModel();
  assert.equal(model.setSpeakerName(0, 'Café'), true);
  assert.equal(model.getState().speakers[0].name, 'Café');

  assert.equal(model.setSpeakerName(1, 'Cafe\u0301'), false);
  assert.equal(model.getState().speakers[1].name, 'Karakter 2');
  assert.equal(model.setSpeakerName(1, 'CAFÉ'), false);
  assert.equal(model.getState().speakers[1].name, 'Karakter 2');

  assert.equal(model.setSpeakerName(1, 'Bima'), true);
  assert.equal(model.getState().speakers[1].name, 'Bima');
});


test('V83-29 UI rejects canonically equivalent duplicate speaker labels', () => {
  const { root, controller } = mount();
  assert.equal(controller.setSpeakerName(0, 'Café'), true);

  const second = controller.elements.speakerInputs[1];
  second.value = 'Cafe\u0301';
  second.dispatch('change');

  assert.equal(second.value, 'Karakter 2');
  assert.equal(controller.getState().speakers[1].name, 'Karakter 2');
  assert.ok(find(root, 'data-role', 'speaker').every(node =>
    node.children[0].textContent === 'Café' &&
    node.children[1].textContent === 'Karakter 2'
  ));

  second.value = 'CAFÉ';
  second.dispatch('change');
  assert.equal(second.value, 'Karakter 2');
  assert.equal(controller.getState().speakers[1].name, 'Karakter 2');
});


test('V83-30 rerender preserves focus on the same turn control', () => {
  const { root, controller } = mount();

  const originalSelect = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'speaker');
  originalSelect.focus();
  assert.equal(controller.setTurnCharacter('turn-1', 'speaker-2'), true);
  const refreshedSelect = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'speaker');
  assert.notEqual(refreshedSelect, originalSelect);
  assert.equal(doc.activeElement, refreshedSelect);

  const originalArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  originalArea.focus();
  assert.equal(controller.setTurnText('turn-1', 'Fokus tetap di sini'), true);
  const refreshedArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  assert.notEqual(refreshedArea, originalArea);
  assert.equal(doc.activeElement, refreshedArea);
});


test('V83-31 rerender does not steal focus from another editor mount', () => {
  const first = mount();
  const second = mount();
  const otherArea = find(second.root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  otherArea.focus();

  assert.equal(first.controller.setTurnText('turn-1', 'First editor update'), true);
  assert.equal(doc.activeElement, otherArea);
});

test('V83-32 rejected over-limit UI input restores focus and preserves the last valid text', () => {
  const { root, controller } = mount();
  const originalArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');

  originalArea.focus();
  originalArea.value = 'Valid dialogue';
  originalArea.dispatch('input');
  assert.equal(controller.getState().turns[0].text, 'Valid dialogue');

  originalArea.value = 'x'.repeat(2001);
  originalArea.dispatch('input');

  const restoredArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  assert.notEqual(restoredArea, originalArea);
  assert.equal(restoredArea.value, 'Valid dialogue');
  assert.equal(controller.getState().turns[0].text, 'Valid dialogue');
  assert.equal(doc.activeElement, restoredArea);
});

test('V83-33 destroy detaches listeners from retained controls', () => {
  const { root, controller } = mount();
  const retainedSpeakerInput = controller.elements.speakerInputs[0];
  const retainedAddButton = controller.elements.addButton;
  const retainedRemoveButton = find(root, 'data-action', 'remove-turn')[0];
  const retainedSelect = find(root, 'data-role', 'speaker')[0];
  const retainedArea = find(root, 'data-role', 'dialogue')[0];

  controller.destroy();

  retainedSpeakerInput.value = 'Late name';
  retainedArea.value = 'Late dialogue';
  assert.doesNotThrow(() => retainedSpeakerInput.dispatch('change'));
  assert.doesNotThrow(() => retainedAddButton.dispatch('click'));
  assert.doesNotThrow(() => retainedRemoveButton.dispatch('click'));
  assert.doesNotThrow(() => retainedSelect.dispatch('change'));
  assert.doesNotThrow(() => retainedArea.dispatch('input'));
  assert.equal(controller.getState(), null);
  assert.deepEqual(root.children, []);
});


test('V83-34 controller removal does not steal focus from another editor mount', () => {
  const first = mount();
  const second = mount();
  const otherArea = find(second.root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  otherArea.focus();

  assert.equal(first.controller.removeTurn('turn-1'), true);
  assert.equal(first.controller.getState().turns.length, 1);
  assert.equal(doc.activeElement, otherArea);
});


test('V83-35 controller removal preserves focus on a different turn in the same editor', () => {
  const { root, controller } = mount();
  const retainedTurnId = 'turn-2';
  const activeArea = find(root, 'data-turn-id', retainedTurnId)
    .find(node => node.getAttribute('data-role') === 'dialogue');
  activeArea.focus();

  assert.equal(controller.removeTurn('turn-1'), true);
  const refreshedArea = find(root, 'data-turn-id', retainedTurnId)
    .find(node => node.getAttribute('data-role') === 'dialogue');
  assert.notEqual(refreshedArea, activeArea);
  assert.equal(doc.activeElement, refreshedArea);
  assert.equal(refreshedArea.value, '');
  assert.equal(controller.getState().turns[0].id, retainedTurnId);
});


test('V83-36 add action disables at the turn limit and explains how to continue', () => {
  const { controller } = mount();

  for (let index = 0; index < 498; index++) {
    controller.elements.addButton.dispatch('click');
  }

  assert.equal(controller.getState().turns.length, 500);
  assert.equal(controller.elements.addButton.disabled, true);
  assert.match(controller.elements.message.textContent, /Batas 500 giliran tercapai/);
  assert.match(PAGE, /\.fc-dialog-add:disabled\s*\{[^}]*cursor:\s*not-allowed/);
  assert.match(PAGE, /\.fc-dialog-add:disabled\s*\{[^}]*opacity:\s*\.55/);

  assert.equal(controller.addTurn(), null);
  assert.equal(controller.getState().turns.length, 500);
  assert.equal(controller.elements.addButton.disabled, true);
});


test('V83-37 live announcements are limited to status actions, not editor rerenders', () => {
  const { root, controller } = mount();
  const turnList = find(root, 'aria-label', 'Daftar giliran bicara')[0];
  const status = controller.elements.message;
  const initialStatus = status.textContent;
  const dialogue = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');

  assert.equal(turnList.getAttribute('aria-live'), null);
  assert.doesNotMatch(PAGE, /<main\b[^>]*\baria-live=/i);
  assert.equal(status.getAttribute('aria-live'), 'polite');

  dialogue.value = 'Halo';
  dialogue.dispatch('input');
  assert.equal(controller.getState().turns[0].text, 'Halo');
  assert.equal(status.textContent, initialStatus);

  dialogue.value = 'x'.repeat(2001);
  dialogue.dispatch('input');
  assert.equal(controller.getState().turns[0].text, 'Halo');
  assert.match(status.textContent, /Teks dialog tidak valid; perubahan ditolak/);
});

test('V83-38 remounting the same root destroys and scrubs the previous editor', () => {
  const root = new Node('main');
  const first = Editor.mount(root, doc);
  assert.equal(first.setSpeakerName(0, 'Nara'), true);
  assert.equal(first.setTurnText('turn-1', 'Private dialogue'), true);

  const retainedInput = first.elements.speakerInputs[0];
  const retainedArea = find(root, 'data-turn-id', 'turn-1')
    .find(node => node.getAttribute('data-role') === 'dialogue');
  assert.equal(retainedInput.value, 'Nara');
  assert.equal(retainedArea.value, 'Private dialogue');

  const second = Editor.mount(root, doc);

  assert.equal(first.getState(), null);
  assert.equal(first.addTurn(), null);
  assert.equal(first.setSpeakerName(0, 'Late name'), false);
  assert.equal(retainedInput.value, '');
  assert.equal(retainedArea.value, '');
  assert.equal(second.getState().speakers[0].name, 'Karakter 1');
  assert.equal(second.getState().turns[0].text, '');
  assert.equal(root.children.length, 1);

  second.destroy();
});

test('V83-39 invalid remount prerequisites preserve the existing mounted editor', () => {
  const { root, controller } = mount();
  assert.equal(controller.setSpeakerName(0, 'Nara'), true);
  assert.equal(controller.setTurnText('turn-1', 'Keep this dialogue'), true);

  const originalShell = root.children[0];
  const originalTurnList = controller.elements.turnList;

  assert.throws(() => Editor.mount(root, {}), /mount unavailable/);

  assert.equal(root.children.length, 1);
  assert.equal(root.children[0], originalShell);
  assert.equal(controller.elements.turnList, originalTurnList);
  assert.equal(controller.getState().speakers[0].name, 'Nara');
  assert.equal(controller.getState().turns[0].text, 'Keep this dialogue');

  controller.destroy();
});

test('V83-40 adding a turn through the UI focuses its dialogue field', () => {
  const { root, controller } = mount();
  controller.elements.addButton.focus();
  controller.elements.addButton.dispatch('click');

  const newTurnId = controller.getState().turns[2].id;
  const newDialogue = find(root, 'data-turn-id', newTurnId)
    .find(node => node.getAttribute('data-role') === 'dialogue');

  assert.ok(newDialogue);
  assert.equal(doc.activeElement, newDialogue);
  assert.equal(newDialogue.value, '');
});
