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
  removeEventListener(name, callback) {
    this.listeners[name] = (this.listeners[name] || []).filter(item => item !== callback);
  }
  click() {
    if (this.disabled) return;
    for (const callback of this.listeners.click || []) callback({ target: this });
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
  removeEventListener(name, callback) {
    this.listeners[name] = (this.listeners[name] || []).filter(item => item !== callback);
  }
  dispatch(name, target) {
    for (const callback of [...(this.listeners[name] || [])]) callback({ type: name, target });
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
    removeEventListener(name, callback) {
      windowListeners[name] = (windowListeners[name] || []).filter(item => item !== callback);
    },
    listenerCount(name) {
      return (windowListeners[name] || []).length;
    },
    dispatch(name, event = {}) {
      for (const callback of [...(windowListeners[name] || [])]) callback({ type: name, ...event });
    }
  };
  vm.runInNewContext(source, { window });
  const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
  if (consent && options.consent !== false) {
    consent.checked = true;
    for (const callback of consent.listeners.change || []) callback({ target: consent });
  }
  return { document, synthesis, window };
}

test('root and distribution entrypoints both load the browser voice UI binding', () => {
  for (const entrypoint of entrypoints) {
    const html = fs.readFileSync(path.join(__dirname, entrypoint.path), 'utf8');
    assert.ok(html.includes('<script src="' + entrypoint.script + '"></script>'), entrypoint.path);
    assert.equal((html.match(/id="voiceProviderStatus"/g) || []).length, 1, entrypoint.path);
  }
});

test('consent is unchecked by default and blocks manual speech until explicitly granted', () => {
  const { document, synthesis, window } = render({ consent: false });
  const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
  assert.ok(consent);
  assert.equal(consent.checked, false);
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), false);
  assert.match(document.getElementById('fcBrowserSpeechConsentDisclosure').textContent, /localService=true/);
  assert.match(document.getElementById('fcBrowserSpeechConsentDisclosure').textContent, /non-lokal/);

  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent,
    'Izin suara belum diberikan · playback tetap visual');

  consent.checked = true;
  for (const callback of consent.listeners.change || []) callback({ target: consent });
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), true);
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 1);
  assert.equal(synthesis.utterances[0].voice.localService, true);

  consent.checked = false;
  for (const callback of consent.listeners.change || []) callback({ target: consent });
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), false);
  assert.equal(synthesis.pending.length, 0, 'Revoking consent cancels current speech');
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 1, 'Revoked consent prevents further speech');
});

test('browser preview controls appear while paid/provider status remains disabled', () => {
  const { document } = render();
  assert.equal(document.providerStatus.textContent, 'Suara: disabled · not_connected');
  assert.equal(document.providerStatus.getAttribute('data-state'), 'disabled');
  assert.ok(document.getElementById('fcBrowserSpeechControls'));
  assert.equal(document.getElementById('fcBrowserSpeechPlay').disabled, false);
  assert.equal(document.getElementById('fcBrowserSpeechMute').textContent, 'Mute');
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent,
    'Izin aktif · hanya suara Indonesia lokal yang diizinkan');
});

test('play uses current scene narration and reports start/end events', () => {
  const { document, synthesis } = render();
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

test('non-local and unknown Indonesian voices are blocked; local Indonesian fallback is allowed', () => {
  for (const voice of [
    { name: 'Remote Indonesian voice', lang: 'id-ID', localService: false },
    { name: 'Unknown Indonesian voice', lang: 'id-ID' }
  ]) {
    const { document, synthesis } = render({ voices: [voice] });
    document.getElementById('fcBrowserSpeechPlay').click();
    assert.equal(synthesis.utterances.length, 0);
    assert.match(document.getElementById('fcBrowserSpeechStatus').textContent, /Suara Indonesia lokal tidak tersedia/);
  }

  const localFallback = { name: 'Other local Indonesian voice', lang: 'id', localService: true };
  const { document, synthesis } = render({ voices: [localFallback] });
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 1);
  assert.equal(synthesis.utterances[0].voice, localFallback);
  assert.equal(synthesis.utterances[0].lang, 'id-ID');
});

test('empty voice list and non-Indonesian default fail closed; mute never grants consent', () => {
  for (const voices of [[], [{ name: 'English default', lang: 'en-US', default: true, localService: true }]]) {
    const { document, synthesis, window } = render({ voices, sceneNarration: 'Halo, ini uji suara Framecraft.' });
    const play = document.getElementById('fcBrowserSpeechPlay');
    const mute = document.getElementById('fcBrowserSpeechMute');
    assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), true);
    play.click();
    assert.equal(synthesis.utterances.length, 0);
    assert.match(document.getElementById('fcBrowserSpeechStatus').textContent, /Suara Indonesia lokal tidak tersedia/);
    mute.click();
    assert.equal(window.FramecraftBrowserSpeech.isMuted(), true);
    assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), true);
    mute.click();
    assert.equal(window.FramecraftBrowserSpeech.isMuted(), false);
  }
});

test('a matching local voice is selected even when remote and unknown voices are listed first', () => {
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
  const { document, synthesis } = render();
  document.getElementById('fcBrowserSpeechPlay').click();

  const switchButton = document.createElement('button');
  switchButton.id = 'dialogueSwitchButton';
  document.dispatch('click', switchButton);

  assert.equal(synthesis.pending.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Preview dihentikan · dialog/karakter berubah');
});

test('scene picker changes stop active speech and ignore stale utterance callbacks', () => {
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
  fallback.document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(fallback.synthesis.utterances[0].text, 'Naskah cerita lengkap.');
});

test('empty narration does not produce audio', () => {
  const { document, synthesis } = render({ sceneNarration: '' });
  document.getElementById('fcBrowserSpeechPlay').click();
  assert.equal(synthesis.utterances.length, 0);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Isi narasi scene atau cerita dahulu');
});

test('pagehide cancels speech, revokes consent, and removes every speech listener', () => {
  const { document, synthesis, window } = render();
  const play = document.getElementById('fcBrowserSpeechPlay');
  const mute = document.getElementById('fcBrowserSpeechMute');
  const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');

  play.click();
  assert.equal(synthesis.pending.length, 1);
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), true);
  assert.equal(window.listenerCount('pagehide'), 1);
  assert.equal((document.listeners.input || []).length, 1);
  assert.equal((document.listeners.change || []).length, 1);
  assert.equal((document.listeners.click || []).length, 1);
  assert.equal((consent.listeners.change || []).length, 1);
  assert.equal((play.listeners.click || []).length, 1);
  assert.equal((mute.listeners.click || []).length, 1);

  window.dispatch('pagehide', { persisted: false });

  assert.equal(synthesis.pending.length, 0, 'Leaving the page cancels the active utterance');
  assert.equal(consent.checked, false, 'Leaving the page clears the consent checkbox');
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), false, 'Leaving the page revokes in-page consent');
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent,
    'Izin diakhiri · halaman ditinggalkan');
  assert.equal(window.listenerCount('pagehide'), 0);
  assert.equal(window.listenerCount('pageshow'), 0);
  const cancelCallsAfterTeardown = synthesis.cancelCalls;
  window.dispatch('pagehide', { persisted: false });
  assert.equal(synthesis.cancelCalls, cancelCallsAfterTeardown,
    'The pagehide listener removed itself; repeated teardown is a no-op');
  assert.equal((document.listeners.input || []).length, 0);
  assert.equal((document.listeners.change || []).length, 0);
  assert.equal((document.listeners.click || []).length, 0);
  assert.equal((consent.listeners.change || []).length, 0);
  assert.equal((play.listeners.click || []).length, 0);
  assert.equal((mute.listeners.click || []).length, 0);
  play.click();
  assert.equal(synthesis.utterances.length, 1, 'Speech cannot restart after pagehide');
});

test('BFCache pagehide removes speech listeners and persisted pageshow restores them', () => {
  const { document, window } = render();
  const play = document.getElementById('fcBrowserSpeechPlay');
  const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');

  window.dispatch('pagehide', { persisted: true });
  assert.equal(window.listenerCount('pagehide'), 0);
  assert.equal(window.listenerCount('pageshow'), 1);
  assert.equal((document.listeners.input || []).length, 0);
  assert.equal((play.listeners.click || []).length, 0);
  assert.equal(consent.checked, false);

  window.dispatch('pageshow', { persisted: true });
  assert.equal(window.listenerCount('pagehide'), 1);
  assert.equal(window.listenerCount('pageshow'), 0);
  assert.equal((document.listeners.input || []).length, 1);
  assert.equal((document.listeners.change || []).length, 1);
  assert.equal((document.listeners.click || []).length, 1);
  assert.equal((play.listeners.click || []).length, 1);
  assert.equal((consent.listeners.change || []).length, 1);
  assert.equal(window.FramecraftBrowserSpeech.isConsentGranted(), false,
    'Restoring from BFCache still requires fresh consent');
});

test('missing browser speech API disables controls and does not enable the provider', () => {
  const { document } = render({ noSynthesis: true });
  assert.equal(document.getElementById('fcBrowserSpeechPlay').disabled, true);
  assert.equal(document.getElementById('fcBrowserSpeechMute').disabled, true);
  assert.equal(document.getElementById('fcBrowserSpeechStatus').textContent, 'Browser tidak mendukung speechSynthesis');
  assert.equal(document.providerStatus.textContent, 'Suara: disabled · not_connected');
});
