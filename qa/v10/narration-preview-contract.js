'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const narrationSource = fs.readFileSync('js/narration.js', 'utf8');
const previewSource = fs.readFileSync('js/preview.js', 'utf8');
const speechSource = fs.readFileSync('v8/voice-provider-status.js', 'utf8');

function sliceBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'Missing source range: ' + startMarker);
  return source.slice(start, end).trim();
}

const effectiveSource = sliceBetween(narrationSource, 'function effectiveNarration(', '\nfunction storyFields');
const effectiveContext = {
  project: { storyMode: 'scene', storyText: ' Whole story fallback ' },
  storyParts: () => ['Auto part one', 'Auto part two']
};
vm.createContext(effectiveContext);
vm.runInContext(effectiveSource + ';globalThis.testEffective = effectiveNarration;', effectiveContext);
assert.equal(effectiveContext.testEffective({ narration: ' Scene narration ' }, 0, ['Auto']), 'Scene narration');
assert.equal(effectiveContext.testEffective({ narration: ' ' }, 1, ['', 'Auto part two']), 'Auto part two');
assert.equal(effectiveContext.testEffective({ narration: '' }, 0, []), 'Auto part one');
effectiveContext.storyParts = () => ['', ''];
assert.equal(effectiveContext.testEffective({ narration: '' }, 0, []), 'Whole story fallback');
effectiveContext.project.storyMode = 'story';
effectiveContext.storyParts = () => ['Story-mode active part'];
assert.equal(effectiveContext.testEffective({ narration: '' }, 0, []), 'Story-mode active part');
effectiveContext.project.storyMode = 'off';
assert.equal(effectiveContext.testEffective({ narration: 'Must not speak' }, 0, ['Auto']), '');

const excerptSource = sliceBetween(narrationSource, 'function updateStoryExcerpt(', '\nfunction buildPrompt');
const excerptElements = { autoStoryWrap: { hidden: false }, autoStory: { textContent: '' } };
const excerptContext = {
  project: { storyMode: 'scene', storyText: 'Full story' },
  selected: 1,
  current: () => ({ narration: '' }),
  storyParts: () => ['Scene one auto', 'Active scene auto'],
  $: id => excerptElements[id]
};
vm.createContext(excerptContext);
vm.runInContext(excerptSource + ';globalThis.updateExcerpt = updateStoryExcerpt;', excerptContext);
excerptContext.updateExcerpt();
assert.equal(excerptElements.autoStory.textContent, 'Active scene auto');
assert.equal(excerptElements.autoStoryWrap.hidden, false);
excerptContext.project.storyMode = 'off';
excerptContext.updateExcerpt();
assert.equal(excerptElements.autoStory.textContent, '');
assert.equal(excerptElements.autoStoryWrap.hidden, true);

const narrationTextSource = sliceBetween(speechSource, '  function narrationText()', '\n\n  function speakText');
function readNarrationText(mode, scene, auto, story) {
  const nodes = {
    storyMode: { value: mode },
    sceneNarration: { value: scene },
    autoStory: { textContent: auto },
    storyText: { value: story }
  };
  const context = { document: { getElementById: id => nodes[id] || null } };
  vm.createContext(context);
  vm.runInContext(narrationTextSource + ';globalThis.read = narrationText;', context);
  return context.read();
}
assert.equal(readNarrationText('scene', ' Scene input ', 'Auto input', 'Story input'), 'Scene input');
assert.equal(readNarrationText('manual', ' ', ' Auto input ', 'Story input'), 'Auto input');
assert.equal(readNarrationText('scene', ' ', ' ', ' Story input '), 'Story input');
assert.equal(readNarrationText('off', 'Scene input', 'Auto input', 'Story input'), '');

function fakeElement(id, registry) {
  let currentId = id || '';
  const element = {
    id: currentId,
    attributes: {},
    children: [],
    listeners: {},
    parentNode: null,
    textContent: '',
    className: '',
    disabled: false,
    hidden: false,
    value: '',
    setAttribute(name, value) { this.attributes[name] = String(value); },
    appendChild(child) { child.parentNode = this; this.children.push(child); },
    addEventListener(name, callback) {
      if (!this.listeners[name]) this.listeners[name] = [];
      this.listeners[name].push(callback);
    },
    dispatch(name) {
      for (const callback of this.listeners[name] || []) callback({ target: this });
    }
  };
  Object.defineProperty(element, 'id', {
    get() { return currentId; },
    set(value) { currentId = value; if (registry) registry[value] = element; }
  });
  if (registry && currentId) registry[currentId] = element;
  return element;
}

function createSpeechRuntime(supported, voices) {
  const elements = {};
  const providerStatus = fakeElement('voiceProviderStatus', elements);
  const header = fakeElement('headerActions');
  header.insertBefore = function (child) {
    child.parentNode = this;
    this.children.push(child);
  };
  providerStatus.parentNode = header;
  elements.voiceProviderStatus = providerStatus;

  const previewSection = fakeElement('previewSection');
  const transport = fakeElement('transport');
  const playAll = fakeElement('playBtn', elements);
  const playScene = fakeElement('scenePlayBtn', elements);
  const playBatch = fakeElement('playBatchBtn', elements);
  transport.parentNode = previewSection;
  transport.children.push(playAll, playScene, playBatch);
  playAll.parentNode = transport;
  playScene.parentNode = transport;
  playBatch.parentNode = transport;
  previewSection.children.push(transport);
  previewSection.insertBefore = function (child, before) {
    child.parentNode = this;
    const index = this.children.indexOf(before);
    if (index < 0) this.children.push(child);
    else this.children.splice(index, 0, child);
  };
  elements.playBtn = playAll;
  elements.scenePlayBtn = playScene;
  elements.playBatchBtn = playBatch;

  const document = {
    getElementById: id => elements[id] || null,
    createElement: tag => fakeElement(tag, elements),
    addEventListener() {},
    head: fakeElement('head'),
    documentElement: fakeElement('html')
  };
  elements.storyMode = { value: 'scene' };
  elements.sceneNarration = { value: 'Narration consent fixture' };
  const utterances = [];
  const cancellations = [];
  const synthesis = supported ? {
    speak: utterance => utterances.push(utterance),
    cancel: () => cancellations.push(true),
    getVoices: () => voices || []
  } : null;
  function SpeechSynthesisUtterance(text) { this.text = text; }
  const root = {
    document,
    FramecraftVoiceProvider: {
      getStatus: () => ({
        status: 'disabled',
        connection: 'not_connected',
        enabled: false,
        connected: false,
        available: false
      })
    },
    speechSynthesis: synthesis,
    SpeechSynthesisUtterance: supported ? SpeechSynthesisUtterance : undefined
  };
  vm.runInNewContext(speechSource, { window: root });
  return { root, elements, utterances, cancellations, previewSection, transport };
}

const localVoice = { name: 'Indonesian Local', lang: 'id-ID', localService: true };
const remoteVoice = { name: 'Indonesian Remote', lang: 'id-ID', localService: false };
const unknownVoice = { name: 'Indonesian Unknown', lang: 'id-ID' };
const speechRuntime = createSpeechRuntime(true, [localVoice]);
const browserSpeech = speechRuntime.root.FramecraftBrowserSpeech;
assert.ok(browserSpeech, 'Existing browser TTS must expose a preview bridge');
assert.equal(browserSpeech.isSupported(), true);
assert.equal(browserSpeech.isMuted(), false);
assert.equal(browserSpeech.isConsentGranted(), false, 'Consent is unchecked by default');
assert.equal(speechRuntime.elements.fcBrowserSpeechConsentCheckbox.checked, false);
assert.ok(speechRuntime.elements.fcBrowserSpeechConsentDisclosure.textContent.includes('localService=true'));
assert.ok(speechRuntime.previewSection.children[0].id === 'fcBrowserSpeechConsent',
  'Consent disclosure is placed immediately before integrated preview controls');
assert.equal(browserSpeech.speak('Narration before consent'), false);
speechRuntime.elements.fcBrowserSpeechPlay.dispatch('click');
assert.equal(speechRuntime.utterances.length, 0, 'Manual preview cannot speak before explicit consent');
assert.equal(speechRuntime.elements.fcBrowserSpeechStatus.attributes['data-state'], 'consent');

speechRuntime.elements.fcBrowserSpeechConsentCheckbox.checked = true;
speechRuntime.elements.fcBrowserSpeechConsentCheckbox.dispatch('change');
assert.equal(browserSpeech.isConsentGranted(), true);
assert.equal(browserSpeech.speak('Narration one'), true);
assert.equal(speechRuntime.utterances.length, 1);
assert.equal(speechRuntime.utterances[0].text, 'Narration one');
assert.equal(speechRuntime.utterances[0].voice, localVoice, 'Only the explicit local Indonesian voice is selected');
assert.equal(browserSpeech.speak('Narration two'), true);
assert.equal(speechRuntime.utterances.length, 2, 'New speech replaces rather than duplicates prior speech');
assert.ok(speechRuntime.cancellations.length >= 2);
assert.equal(browserSpeech.speak('   '), false);
assert.equal(speechRuntime.utterances.length, 2);

speechRuntime.elements.storyMode = { value: 'scene' };
speechRuntime.elements.sceneNarration = { value: '' };
speechRuntime.elements.autoStory = { textContent: 'Manual preview active auto part' };
speechRuntime.elements.storyText = { value: 'Manual preview full story' };
speechRuntime.elements.fcBrowserSpeechPlay.dispatch('click');
assert.equal(speechRuntime.utterances[speechRuntime.utterances.length - 1].text, 'Manual preview active auto part');
speechRuntime.elements.storyMode.value = 'off';
speechRuntime.elements.fcBrowserSpeechPlay.dispatch('click');
assert.equal(speechRuntime.utterances.length, 3, 'storyMode=off does not submit speech');

speechRuntime.elements.fcBrowserSpeechMute.dispatch('click');
assert.equal(browserSpeech.isMuted(), true);
assert.equal(browserSpeech.isConsentGranted(), true, 'Mute is separate from consent');
assert.equal(browserSpeech.speak('Muted narration'), false);
assert.equal(speechRuntime.utterances.length, 3, 'Mute prevents speech');
speechRuntime.elements.fcBrowserSpeechMute.dispatch('click');
assert.equal(browserSpeech.isMuted(), false);

const beforeRevoke = speechRuntime.utterances.length;
speechRuntime.elements.fcBrowserSpeechConsentCheckbox.checked = false;
speechRuntime.elements.fcBrowserSpeechConsentCheckbox.dispatch('change');
assert.equal(browserSpeech.isConsentGranted(), false, 'Consent can be revoked');
assert.equal(browserSpeech.speak('Narration after revoke'), false);
assert.equal(speechRuntime.utterances.length, beforeRevoke, 'Revoked consent prevents new speech');
assert.ok(speechRuntime.cancellations.length >= 5, 'Revoking consent cancels any active utterance');

for (const [label, voices] of [
  ['non-local', [remoteVoice]],
  ['unknown locality', [unknownVoice]],
  ['empty voice list/default browser voice', []],
  ['non-Indonesian local voice', [{ name: 'English Local', lang: 'en-US', localService: true }]]
]) {
  const blockedRuntime = createSpeechRuntime(true, voices);
  blockedRuntime.elements.fcBrowserSpeechConsentCheckbox.checked = true;
  blockedRuntime.elements.fcBrowserSpeechConsentCheckbox.dispatch('change');
  assert.equal(blockedRuntime.root.FramecraftBrowserSpeech.speak('Must stay local'), false,
    label + ' voice is blocked fail-closed');
  assert.equal(blockedRuntime.utterances.length, 0, label + ' voice is never submitted to speechSynthesis');
  assert.ok(blockedRuntime.elements.fcBrowserSpeechStatus.textContent.includes('lokal tidak tersedia'));
}

const unsupportedRuntime = createSpeechRuntime(false, [localVoice]);
assert.equal(unsupportedRuntime.root.FramecraftBrowserSpeech.isSupported(), false);
assert.equal(unsupportedRuntime.root.FramecraftBrowserSpeech.speak('No browser speech'), false);
assert.equal(unsupportedRuntime.utterances.length, 0);

const previewHelpers = sliceBetween(previewSource, 'let spokenPreviewScene=-1;', 'function showTime()');
function previewHarness(mode, playIndex, options) {
  const calls = [];
  const cancellations = [];
  const speech = options && options.bridge ? options.bridge : {
    speak: text => { calls.push(text); return true; },
    cancel: () => cancellations.push(true),
    isMuted: () => options && options.muted === true,
    isSupported: () => !(options && options.supported === false)
  };
  const context = {
    playing: true,
    mode,
    playIndex,
    project: {
      storyMode: 'scene',
      storyText: '',
      scenes: [
        { narration: 'Scene one narration' },
        { narration: 'Scene two narration' },
        { narration: 'Scene three narration' }
      ]
    },
    storyParts: () => [],
    effectiveNarration: scene => scene.narration,
    window: { FramecraftBrowserSpeech: speech }
  };
  vm.createContext(context);
  vm.runInContext(
    [previewHelpers,
      'globalThis.speakScene=speakPreviewScene;',
      'globalThis.stopSpeech=stopPreviewSpeech;'].join(String.fromCharCode(10)),
    context
  );
  return { context, calls, cancellations };
}

const allPlayback = previewHarness('all', 0);
allPlayback.context.speakScene(0);
allPlayback.context.speakScene(0);
allPlayback.context.speakScene(1);
allPlayback.context.speakScene(2);
assert.deepEqual(allPlayback.calls, [
  'Scene one narration',
  'Scene two narration',
  'Scene three narration'
], 'Play all speaks once as each scene starts');
allPlayback.context.stopSpeech();
allPlayback.context.speakScene(2);
assert.equal(allPlayback.calls.length, 4, 'Replay after pause starts one fresh utterance');
assert.equal(allPlayback.cancellations.length, 1);

const scenePlayback = previewHarness('scene', 1);
scenePlayback.context.speakScene(0);
scenePlayback.context.speakScene(1);
scenePlayback.context.speakScene(2);
assert.deepEqual(scenePlayback.calls, ['Scene two narration'], 'Play scene speaks only the selected scene');

const batchPlayback = previewHarness('batch', 0);
batchPlayback.context.speakScene(0);
batchPlayback.context.speakScene(1);
batchPlayback.context.speakScene(2);
assert.deepEqual(batchPlayback.calls, [
  'Scene one narration',
  'Scene two narration',
  'Scene three narration'
], 'Play batch speaks each scene as it starts');

const mutedPlayback = previewHarness('all', 0, { muted: true });
mutedPlayback.context.speakScene(0);
assert.equal(mutedPlayback.calls.length, 0, 'Muted playback remains visual-only');
const unsupportedPlayback = previewHarness('all', 0, { supported: false });
unsupportedPlayback.context.speakScene(0);
assert.equal(unsupportedPlayback.calls.length, 0, 'Missing speech support remains visual-only');
const emptyPlayback = previewHarness('all', 0);
let emptyLookups = 0;
emptyPlayback.context.effectiveNarration = () => { emptyLookups += 1; return ''; };
emptyPlayback.context.speakScene(0);
emptyPlayback.context.speakScene(0);
assert.equal(emptyPlayback.calls.length, 0, 'Missing narration remains visual-only');
assert.equal(emptyLookups, 1, 'Missing narration is checked once per scene, not every animation frame');

// Integrated Play all / Play scene / Play batch use the same consent- and locality-gated bridge.
const integratedNoConsentRuntime = createSpeechRuntime(true, [localVoice]);
const integratedNoConsent = previewHarness('all', 0, {
  bridge: integratedNoConsentRuntime.root.FramecraftBrowserSpeech
});
integratedNoConsent.context.speakScene(0);
assert.equal(integratedNoConsentRuntime.utterances.length, 0,
  'Integrated playback remains visual-only until explicit consent');

for (const mode of ['all', 'scene', 'batch']) {
  const integratedRuntime = createSpeechRuntime(true, [localVoice]);
  integratedRuntime.elements.fcBrowserSpeechConsentCheckbox.checked = true;
  integratedRuntime.elements.fcBrowserSpeechConsentCheckbox.dispatch('change');
  const integrated = previewHarness(mode, mode === 'scene' ? 1 : 0, {
    bridge: integratedRuntime.root.FramecraftBrowserSpeech
  });
  integrated.context.speakScene(0);
  integrated.context.speakScene(1);
  integrated.context.speakScene(2);
  const expected = mode === 'scene' ? ['Scene two narration'] : [
    'Scene one narration', 'Scene two narration', 'Scene three narration'
  ];
  assert.deepEqual(integratedRuntime.utterances.map(item => item.text), expected,
    'Integrated ' + mode + ' playback speaks only after opt-in and uses local voice');
  assert.ok(integratedRuntime.utterances.every(item => item.voice === localVoice),
    'Integrated ' + mode + ' playback never selects a non-local/default voice');
}

assert.ok(previewSource.includes("$('playBtn').onclick=()=>play('all');$('scenePlayBtn').onclick=()=>play('scene');"),
  'Play all and Play scene buttons use the preview controller');
assert.ok(previewSource.includes("$('playBatchBtn').onclick=()=>{if(playing&&mode==='batch'){pause();return;}startBatchPlayback();};"),
  'Play batch uses batch playback');
assert.ok(previewSource.includes('if(playing)speakPreviewScene(i)'),
  'Every active scene is routed to its speech helper');
assert.ok(previewSource.includes('function pause(){stopPreviewSpeech();'),
  'Pause cancels speech and resets duplicate guard');
assert.ok(previewSource.includes("$('stopBtn').onclick=()=>{pause();"),
  'Stop uses pause and cancels speech');
assert.ok(previewSource.includes('function startBatchPlayback()') &&
  previewSource.slice(previewSource.indexOf('function startBatchPlayback()')).includes('showTime();'),
  'Batch playback enters the per-scene speech path');
assert.ok(previewSource.includes('function play(m){if(playing&&mode===m){pause();return;}pause();') &&
  previewSource.includes('playing=true;lastTick=performance.now();') &&
  previewSource.includes('showTime();raf=requestAnimationFrame(tick);'),
  'Replay starts from a clean speech state and keeps visual playback running');

console.log('V10 narration preview contracts passed: fallback, storyMode off, explicit consent, local-only Indonesian voice, non-local/unknown/default fail-closed, revocation, mute, manual and integrated Play all/scene/batch, pause/stop and replay deduplication.');
