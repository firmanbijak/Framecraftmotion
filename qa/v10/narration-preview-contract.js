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
  const parent = fakeElement('headerActions');
  parent.insertBefore = function (child) {
    child.parentNode = this;
    this.children.push(child);
  };
  providerStatus.parentNode = parent;
  elements.voiceProviderStatus = providerStatus;
  const document = {
    getElementById: id => elements[id] || null,
    createElement: tag => fakeElement(tag, elements),
    addEventListener() {},
    head: fakeElement('head'),
    documentElement: fakeElement('html')
  };
  const utterances = [];
  const cancellations = [];
  const synthesis = supported ? {
    speak: utterance => utterances.push(utterance),
    cancel: () => cancellations.push(true),
    getVoices: () => typeof voices === 'function' ? voices() : (voices || [])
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
  return { root, elements, utterances, cancellations };
}

const localIdVoice = { name: 'Local Indonesian', lang: 'id-ID', localService: true };
const speechRuntime = createSpeechRuntime(true, [localIdVoice]);
const browserSpeech = speechRuntime.root.FramecraftBrowserSpeech;
assert.ok(browserSpeech, 'Existing browser TTS must expose a preview bridge');
assert.equal(browserSpeech.isSupported(), true);
assert.equal(browserSpeech.isMuted(), false);
assert.equal(browserSpeech.speak('Narration one'), true);
assert.equal(speechRuntime.utterances.length, 1);
assert.equal(speechRuntime.utterances[0].text, 'Narration one');
assert.equal(speechRuntime.utterances[0].voice, localIdVoice, 'Speech must bind to the enumerated local Indonesian voice');
assert.equal(browserSpeech.speak('Narration two'), true);
assert.equal(speechRuntime.utterances.length, 2, 'New speech replaces rather than duplicates prior speech');
assert.ok(speechRuntime.cancellations.length >= 2);
assert.equal(browserSpeech.speak('   '), false);
assert.equal(speechRuntime.utterances.length, 2);
speechRuntime.elements.fcBrowserSpeechMute.dispatch('click');
assert.equal(browserSpeech.isMuted(), true);
assert.equal(browserSpeech.speak('Muted narration'), false);
assert.equal(speechRuntime.utterances.length, 2, 'Mute prevents speech');
speechRuntime.elements.fcBrowserSpeechMute.dispatch('click');
assert.equal(browserSpeech.isMuted(), false);
speechRuntime.elements.storyMode = { value: 'scene' };
speechRuntime.elements.sceneNarration = { value: '' };
speechRuntime.elements.autoStory = { textContent: 'Manual preview active auto part' };
speechRuntime.elements.storyText = { value: 'Manual preview full story' };
speechRuntime.elements.fcBrowserSpeechPlay.dispatch('click');
assert.equal(speechRuntime.utterances[speechRuntime.utterances.length - 1].text, 'Manual preview active auto part');
speechRuntime.elements.storyMode.value = 'off';
speechRuntime.elements.fcBrowserSpeechPlay.dispatch('click');
assert.equal(speechRuntime.utterances.length, 3, 'storyMode=off does not submit speech');
browserSpeech.cancel();
assert.ok(speechRuntime.cancellations.length >= 4);

const unsupportedRuntime = createSpeechRuntime(false);
assert.equal(unsupportedRuntime.root.FramecraftBrowserSpeech.isSupported(), false);
assert.equal(unsupportedRuntime.root.FramecraftBrowserSpeech.speak('No browser speech'), false);
assert.equal(unsupportedRuntime.utterances.length, 0);

const remoteExactVoice = { name: 'Remote exact Indonesian', lang: 'id-ID', localService: false };
const localRegionalVoice = { name: 'Local regional Indonesian', lang: 'id-MY', localService: true };
const regionalPriorityRuntime = createSpeechRuntime(true, [remoteExactVoice, localRegionalVoice]);
assert.equal(regionalPriorityRuntime.root.FramecraftBrowserSpeech.speak('Local regional wins'), true);
assert.equal(regionalPriorityRuntime.utterances[0].voice, localRegionalVoice,
  'A local Indonesian regional voice must beat a remote exact id-ID voice');

const localExactVoice = { name: 'Local exact Indonesian', lang: 'id-ID', localService: true };
const exactPriorityRuntime = createSpeechRuntime(true, [localRegionalVoice, localExactVoice]);
assert.equal(exactPriorityRuntime.root.FramecraftBrowserSpeech.speak('Local exact wins'), true);
assert.equal(exactPriorityRuntime.utterances[0].voice, localExactVoice,
  'A local exact id-ID voice must beat a local regional Indonesian voice');

const remoteOnlyRuntime = createSpeechRuntime(true, [remoteExactVoice]);
assert.equal(remoteOnlyRuntime.root.FramecraftBrowserSpeech.speak('Do not send remotely'), false);
assert.equal(remoteOnlyRuntime.utterances.length, 0, 'Remote voice must be blocked without remote consent');
assert.match(remoteOnlyRuntime.elements.fcBrowserSpeechStatus.textContent, /Suara lokal Indonesia tidak tersedia/);

const unknownLocalityRuntime = createSpeechRuntime(true, [
  { name: 'Unknown locality', lang: 'id-ID' }
]);
assert.equal(unknownLocalityRuntime.root.FramecraftBrowserSpeech.speak('Unknown is not local'), false);
assert.equal(unknownLocalityRuntime.utterances.length, 0, 'Unknown locality must fail closed');

const emptyVoiceRuntime = createSpeechRuntime(true, []);
assert.equal(emptyVoiceRuntime.root.FramecraftBrowserSpeech.speak('No browser default'), false);
assert.equal(emptyVoiceRuntime.utterances.length, 0, 'Empty voice list must not delegate to browser default');

const throwingVoiceRuntime = createSpeechRuntime(true, () => { throw new Error('voice list unavailable'); });
assert.equal(throwingVoiceRuntime.root.FramecraftBrowserSpeech.speak('Enumeration failed'), false);
assert.equal(throwingVoiceRuntime.utterances.length, 0, 'Voice enumeration failure must fail closed');

const changingVoiceList = [localExactVoice];
const recheckedVoiceRuntime = createSpeechRuntime(true, changingVoiceList);
assert.equal(recheckedVoiceRuntime.root.FramecraftBrowserSpeech.speak('First local utterance'), true);
changingVoiceList.splice(0, 1, remoteExactVoice);
assert.equal(recheckedVoiceRuntime.root.FramecraftBrowserSpeech.speak('Second must be blocked'), false);
assert.equal(recheckedVoiceRuntime.utterances.length, 1,
  'Locality must be re-resolved immediately before every utterance');

const previewHelpers = sliceBetween(previewSource, 'let spokenPreviewScene=-1;', 'function showTime()');
function previewHarness(mode, playIndex, options) {
  const calls = [];
  const cancellations = [];
  const speech = {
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

console.log('V10 narration preview contracts passed: scene/auto/story fallback, storyMode off, TTS mute/support, Play all/scene/batch, per-scene speech, pause/stop and replay deduplication.');
