'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(
  path.join(__dirname, '../../v8/voice-provider-status.js'),
  'utf8'
);
const entrypoints = [
  { path: '../../index.html', script: 'v8/voice-provider-status.js' },
  { path: '../../dist/index.html', script: '../v8/voice-provider-status.js' }
];

class MockElement {
  constructor(document, tagName) {
    this.document = document;
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.listeners = {};
    this.textContent = '';
    this.value = '';
    this.hidden = false;
    this.disabled = false;
    this.parentNode = null;
    this.nextSibling = null;
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    this.document.register(child);
    return child;
  }
  insertBefore(child, before) {
    child.parentNode = this;
    const index = before ? this.children.indexOf(before) : -1;
    if (index < 0) this.children.push(child);
    else this.children.splice(index, 0, child);
    this.document.register(child);
    return child;
  }
  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }
  getAttribute(name) {
    return this.attributes[name] ?? null;
  }
  addEventListener(name, callback) {
    (this.listeners[name] ||= []).push(callback);
  }
  dispatch(name) {
    for (const callback of this.listeners[name] || []) callback({ type: name, target: this });
  }
  click() {
    if (this.disabled) return;
    this.dispatch('click');
  }
}

class MockDocument {
  constructor(options = {}) {
    this.elements = new Map();
    this.listeners = {};
    this.documentElement = { lang: 'id' };
    this.head = new MockElement(this, 'head');
    this.headerActions = new MockElement(this, 'div');
    this.headerActions.className = 'actions';

    this.providerStatus = this.createElement('span');
    this.providerStatus.id = 'voiceProviderStatus';
    this.providerStatus.parentNode = this.headerActions;
    this.headerActions.children.push(this.providerStatus);
    this.register(this.providerStatus);

    this.sceneWrap = this.createElement('div');
    this.sceneWrap.id = 'sceneStoryWrap';
    this.sceneWrap.hidden = options.sceneHidden ?? false;
    this.register(this.sceneWrap);

    this.sceneNarration = this.createElement('textarea');
    this.sceneNarration.id = 'sceneNarration';
    this.sceneNarration.value = options.sceneNarration ?? 'Framecraft preview audio test';
    this.register(this.sceneNarration);

    this.storyMode = this.createElement('select');
    this.storyMode.id = 'storyMode';
    this.storyMode.value = options.storyMode ?? 'scene';
    this.register(this.storyMode);

    this.autoStory = this.createElement('div');
    this.autoStory.id = 'autoStory';
    this.autoStory.textContent = options.autoStory ?? '';
    this.register(this.autoStory);

    this.storyText = this.createElement('textarea');
    this.storyText.id = 'storyText';
    this.storyText.value = options.storyText ?? '';
    this.register(this.storyText);
  }
  addEventListener(name, callback) {
    (this.listeners[name] ||= []).push(callback);
  }
  dispatch(name, target) {
    for (const callback of this.listeners[name] || []) callback({ type: name, target });
  }
  createElement(tagName) {
    return new MockElement(this, tagName);
  }
  register(element) {
    if (element.id) this.elements.set(element.id, element);
    for (const child of element.children || []) this.register(child);
  }
  getElementById(id) {
    return this.elements.get(id) || null;
  }
}

function render(options = {}) {
  const document = new MockDocument(options);
  const synthesis = options.noSynthesis ? undefined : {
    utterances: [],
    pending: [],
    cancelCalls: 0,
    speak(utterance) {
      this.utterances.push(utterance);
      this.pending.push(utterance);
    },
    cancel() {
      this.cancelCalls += 1;
      this.pending = [];
    },
    getVoices() {
      return options.voices ?? [
        { name: 'Indonesian test voice', lang: 'id-ID', localService: true }
      ];
    }
  };
  function SpeechSynthesisUtterance(text) {
    this.text = text;
    this.lang = '';
  }
  const provider = {
    getStatus() {
      return {
        status: 'disabled',
        connection: 'not_connected',
        enabled: false,
        connected: false,
        available: false
      };
    },
    synthesize() {
      throw new Error('Browser preview must not call provider synthesize.');
    }
  };
  const windowListeners = {};
  const window = {
    document,
    FramecraftVoiceProvider: provider,
    speechSynthesis: synthesis,
    SpeechSynthesisUtterance,
    addEventListener(name, callback) {
      (windowListeners[name] ||= []).push(callback);
    },
    dispatch(name) {
      for (const callback of windowListeners[name] || []) callback({ type: name });
    }
  };
  vm.runInNewContext(source, { window });
  return { document, synthesis, window };
}
function grantConsent(document) {
  const checkbox = document.getElementById('fcBrowserSpeechConsentCheckbox');
  checkbox.checked = true;
  checkbox.dispatch('change');
}

test('root and distribution entrypoints both load the browser voice UI binding', () => {
  for (const entrypoint of entrypoints) {
    const html = fs.readFileSync(path.join(__dirname, entrypoint.path), 'utf8');
    assert.ok(html.includes('<script src="' + entrypoint.script + '"></script>'), entrypoint.path);
    assert.equal((html.match(/id="voiceProviderStatus"/g) || []).length, 1, entrypoint.path);
  }
});

test('browser preview controls appear while paid/provider status remains disabled', () => {
  const { document } = render();
  assert.equal(document.providerStatus.textContent, 'Suara: disabled · not_connected');
  assert.equal(document.providerStatus.getAttribute('data-state'), 'disabled');
  assert.ok(document.getElementById('fcBrowserSpeechControls'));
  assert.equal(document.getElementById('fcBrowserSpeechPlay').disabled, false);
  assert.equal(document.getElementById('fcBrowserSpeechMute').textContent, 'Mute');
  assert.ok(document.getElementById('fcBrowserSpeechConsent'));
  assert.equal(document.getElementById('fcBrowserSpeechConsentCheckbox').checked, false);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Izin suara belum diberikan · hanya suara lokal');
});

test('play uses current scene narration and reports start/end events', () => {
  const { document, synthesis } = render();
  grantConsent(document);
  document.getElementById('fcBrowserSpeechPlay').click();

  assert.equal(synthesis.utterances.length, 1);
  const utterance = synthesis.utterances[0];
  assert.equal(utterance.text, 'Framecraft preview audio test');
  assert.equal(utterance.lang, 'id-ID');
  assert.equal(utterance.rate, 1);
  assert.equal(utterance.pitch, 1);
  assert.equal(utterance.volume, 1);
  assert.equal(utterance.voice.name, 'Indonesian test voice');
  assert.equal(utterance.voice.localService, true);

  utterance.onstart();
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Sedang berbicara · Indonesian test voice (id-ID; lokal)');
  utterance.onend();
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Selesai · Indonesian test voice (id-ID; lokal)');
});

test('remote and unknown Indonesian voices are blocked; local regional Indonesian remains eligible', () => {
  for (const voice of [
    { name: 'Remote Indonesian voice', lang: 'id-ID', localService: false },
    { name: 'Unknown Indonesian voice', lang: 'id-ID' }
  ]) {
    const { document, synthesis } = render({ voices: [voice] });
    grantConsent(document);
    document.getElementById('fcBrowserSpeechPlay').click();
    assert.equal(synthesis.utterances.length, 0);
    assert.match(document.getElementById('fcBrowserSpeechStatus').textContent, /Suara Indonesia lokal tidak tersedia/);
  }

  const localRegionalVoice = { name: 'Other Indonesian voice', lang: 'id-MY', localService: true };
  const { document, synthesis } = render({ voices: [localRegionalVoice] });
  grantConsent(document);
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 1);
  assert.equal(synthesis.utterances[0].voice, localRegionalVoice);
  assert.equal(synthesis.utterances[0].lang, 'id-ID');
});

test('empty or non-Indonesian voice lists fail closed without browser-default speech', () => {
  for (const voices of [[], [{ name: 'English default', lang: 'en-US', default: true, localService: true }]]) {
    const { document, synthesis } = render({ voices, sceneNarration: 'Halo, ini uji suara Framecraft.' });
    grantConsent(document);
    document.getElementById('fcBrowserSpeechPlay').click();
    assert.equal(synthesis.utterances.length, 0);
    assert.match(document.getElementById('fcBrowserSpeechStatus').textContent, /Suara Indonesia lokal tidak tersedia/);
  }
});

test('a matching local voice is selected even when remote and unknown voices are listed first', () => {
  grantConsent(document);
  const localVoice = { name: 'Local Indonesian voice', lang: 'id-ID', localService: true };
  const { document, synthesis } = render({
    voices: [
      { name: 'Remote Indonesian voice', lang: 'id-ID', localService: false },
      { name: 'Unknown Indonesian voice', lang: 'id-ID' },
      localVoice
    ]
  });

  document.getElementById('fcBrowserSpeechPlay').click();

  assert.equal(synthesis.utterances.length, 1);
  assert.equal(synthesis.utterances[0].voice, localVoice);
  assert.equal(synthesis.utterances[0].voice.localService, true);
});

test('mute cancels current playback and prevents a new utterance until unmuted', () => {
  grantConsent(document);
  const { document, synthesis } = render();
  const play = document.getElementById('fcBrowserSpeechPlay');
  const mute = document.getElementById('fcBrowserSpeechMute');

  play.click();
  assert.equal(synthesis.utterances.length, 1);
  mute.click();
  assert.equal(synthesis.cancelCalls, 2);
  assert.equal(mute.textContent, 'Unmute');
  assert.equal(mute.getAttribute('aria-pressed'), 'true');
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Mute aktif · suara dihentikan');

  play.click();
  assert.equal(synthesis.utterances.length, 1);
  mute.click();
  assert.equal(mute.textContent, 'Mute');
  assert.equal(mute.getAttribute('aria-pressed'), 'false');
  play.click();
  assert.equal(synthesis.utterances.length, 2);
});

test('dialogue edits stop active speech and ignore stale utterance callbacks', () => {
  grantConsent(document);
  const { document, synthesis } = render();
  const play = document.getElementById('fcBrowserSpeechPlay');

  play.click();
  const staleUtterance = synthesis.utterances[0];
  assert.equal(synthesis.pending.length, 1);

  document.dispatch('input', document.sceneNarration);
  assert.equal(synthesis.cancelCalls, 2);
  assert.equal(synthesis.pending.length, 0);

  const stoppedStatus = document.getElementById('fcBrowserSpeechStatus').textContent;
  assert.equal(stoppedStatus, 'Preview dihentikan · dialog/karakter berubah');
  staleUtterance.onstart();
  staleUtterance.onend();
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, stoppedStatus);

  play.click();
  assert.equal(synthesis.utterances.length, 2);
  assert.equal(synthesis.pending.length, 1);
  assert.equal(synthesis.pending[0], synthesis.utterances[1]);
});

test('character selection changes cancel queued speech and prevent zombie audio', () => {
  grantConsent(document);
  const { document, synthesis } = render();
  const play = document.getElementById('fcBrowserSpeechPlay');

  play.click();
  const staleUtterance = synthesis.utterances[0];
  const characterPicker = document.createElement('select');
  characterPicker.id = 'characterPicker';
  document.dispatch('change', characterPicker);

  assert.equal(synthesis.cancelCalls, 2);
  assert.equal(synthesis.pending.length, 0);
  const stoppedStatus = document.getElementById('fcBrowserSpeechStatus').textContent;
  assert.equal(stoppedStatus, 'Preview dihentikan · dialog/karakter berubah');

  staleUtterance.onerror({ error: 'interrupted' });
  staleUtterance.onend();
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, stoppedStatus);
});

test('clicking a dialogue or character switch control also stops active speech', () => {
  grantConsent(document);
  const { document, synthesis } = render();
  document.getElementById('fcBrowserSpeechPlay').click();

  const switchButton = document.createElement('button');
  switchButton.id = 'dialogueSwitchButton';
  document.dispatch('click', switchButton);

  assert.equal(synthesis.pending.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Preview dihentikan · dialog/karakter berubah');
});

test('scene picker changes stop active speech and ignore stale utterance callbacks', () => {
  grantConsent(document);
  for (const id of ['scenePick4', 'scenePick5']) {
    const { document, synthesis } = render();
    document.getElementById('fcBrowserSpeechPlay').click();
    const staleUtterance = synthesis.utterances[0];
    staleUtterance.onstart();

    const picker = document.createElement('select');
    picker.id = id;
    document.dispatch('change', picker);

    assert.equal(synthesis.cancelCalls, 2, id);
    assert.equal(synthesis.pending.length, 0, id);
    const stoppedStatus = document.getElementById('fcBrowserSpeechStatus').textContent;
    assert.equal(stoppedStatus, 'Preview dihentikan · scene berubah', id);
    staleUtterance.onend();
    assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, stoppedStatus, id);
  }
});

test('scene-list, timeline, and previous/next controls stop active speech', () => {
  grantConsent(document);
  for (const targetType of ['scene', 'clip', 'direction']) {
    const { document, synthesis } = render();
    document.getElementById('fcBrowserSpeechPlay').click();
    const button = document.createElement('button');
    if (targetType === 'direction') button.setAttribute('data-scene-dir', '1');
    else button.className = targetType;
    document.dispatch('click', button);

    assert.equal(synthesis.pending.length, 0, targetType);
    assert.equal(
      document.getElementById('fcBrowserSpeechStatus').textContent,
      'Preview dihentikan · scene berubah',
      targetType
    );
  }
});

test('story mode uses the selected scene excerpt, then the full story when needed', () => {
  grantConsent(document);
  const { document, synthesis } = render({
    sceneHidden: true,
    sceneNarration: '',
    storyMode: 'story',
    autoStory: 'Potongan cerita untuk scene aktif.',
    storyText: 'Naskah cerita lengkap.'
  });
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances[0].text, 'Potongan cerita untuk scene aktif.');

  const fallback = render({
    sceneHidden: true,
    sceneNarration: '',
    storyMode: 'story',
    autoStory: '',
    storyText: 'Naskah cerita lengkap.'
  });
  grantConsent(fallback.document);
  fallback.document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(fallback.synthesis.utterances[0].text, 'Naskah cerita lengkap.');
});

test('empty narration does not produce audio', () => {
  grantConsent(document);
  const { document, synthesis } = render({ sceneNarration: '' });
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Isi narasi scene atau cerita dahulu');
});

test('consent starts unchecked and blocks manual speech until explicit opt-in; revocation cancels playback', () => {
  const { document, synthesis, window } = render();
  const checkbox = document.getElementById('fcBrowserSpeechConsentCheckbox');
  const play = document.getElementById('fcBrowserSpeechPlay');
  assert.equal(checkbox.checked, false);
  play.click();
  assert.equal(synthesis.utterances.length, 0);
  assert.equal(window.FramecraftVoiceProvider.getStatus().enabled, false);
  grantConsent(document);
  assert.equal(checkbox.checked, true);
  play.click();
  assert.equal(synthesis.utterances.length, 1);
  checkbox.checked = false;
  checkbox.dispatch('change');
  assert.equal(synthesis.pending.length, 0);
  assert.equal(synthesis.utterances.length, 1);
  play.click();
  assert.equal(synthesis.utterances.length, 1);
});

test('pagehide cancels speech and clears the in-page consent state', () => {
  const { document, synthesis, window } = render();
  grantConsent(document);
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.pending.length, 1);
  window.dispatch('pagehide');
  assert.equal(synthesis.pending.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechConsentCheckbox').checked, false);
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), false);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Izin diakhiri · halaman ditinggalkan');
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 1);
});

test('missing browser speech API disables controls and does not enable the provider', () => {
  const { document } = render({ noSynthesis: true });
  assert.equal(document.getElementById('fcBrowserSpeechPlay').disabled, true);
  assert.equal(document.getElementById('fcBrowserSpeechMute').disabled, true);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Browser tidak mendukung speechSynthesis');
  assert.equal(document.providerStatus.textContent, 'Suara: disabled · not_connected');
});
