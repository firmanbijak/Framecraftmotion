'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const sourcePath = path.join(__dirname, '../../v8/voice-provider.js');
const source = fs.readFileSync(sourcePath, 'utf8');
const provider = require(sourcePath);

test('default provider truthfully reports disabled and not connected', () => {
  const status = provider.getStatus();

  assert.deepEqual(status, {
    status: 'disabled',
    connection: 'not_connected',
    enabled: false,
    connected: false,
    available: false,
    provider: null,
    reason: 'VOICE_PROVIDER_DISABLED'
  });
  assert.equal(Object.isFrozen(status), true);
});

test('provider interface is immutable and exposes no activation or credential setter', () => {
  assert.equal(provider.contractVersion, '1.0.0');
  assert.deepEqual(Object.keys(provider).sort(), [
    'cancel',
    'contractVersion',
    'dispose',
    'getStatus',
    'synthesize'
  ]);
  assert.equal(Object.isFrozen(provider), true);
  assert.equal(typeof provider.connect, 'undefined');
  assert.equal(typeof provider.configure, 'undefined');
  assert.equal(typeof provider.setCredentials, 'undefined');
  assert.equal(typeof provider.setApiKey, 'undefined');
});

test('synthesis fails closed without reading, retaining, or echoing caller input', async () => {
  let inspected = 0;
  const hostileRequest = new Proxy({}, {
    get() {
      inspected += 1;
      throw new Error('request must not be inspected');
    },
    ownKeys() {
      inspected += 1;
      throw new Error('request must not be enumerated');
    },
    getOwnPropertyDescriptor() {
      inspected += 1;
      throw new Error('request must not be inspected');
    }
  });

  const result = await provider.synthesize(hostileRequest);

  assert.equal(inspected, 0);
  assert.deepEqual(result, {
    ok: false,
    status: 'disabled',
    reason: 'VOICE_PROVIDER_DISABLED',
    audio: null
  });
  assert.equal(Object.isFrozen(result), true);
});

test('cancel and dispose preserve the disabled state', async () => {
  const cancelled = await provider.cancel();
  const disposed = provider.dispose();

  assert.equal(cancelled.status, 'disabled');
  assert.equal(cancelled.ok, false);
  assert.equal(disposed.status, 'disabled');
  assert.equal(disposed.connection, 'not_connected');
  assert.equal(provider.getStatus().enabled, false);
});

test('browser build publishes a read-only global interface', () => {
  const sandbox = {};
  vm.runInNewContext(source, sandbox);

  const browserProvider = sandbox.FramecraftVoiceProvider;
  assert.equal(typeof browserProvider.getStatus, 'function');
  assert.equal(browserProvider.getStatus().status, 'disabled');

  const descriptor = Object.getOwnPropertyDescriptor(sandbox, 'FramecraftVoiceProvider');
  assert.equal(descriptor.writable, false);
  assert.equal(descriptor.configurable, false);
  assert.equal(descriptor.enumerable, false);
  assert.equal(Object.isFrozen(browserProvider), true);
});

test('CommonJS build exports the interface without publishing a browser global', () => {
  const sandbox = { module: { exports: {} } };
  vm.runInNewContext(source, sandbox);

  assert.equal(typeof sandbox.module.exports.getStatus, 'function');
  assert.equal(sandbox.module.exports.getStatus().status, 'disabled');
  assert.equal(Object.prototype.hasOwnProperty.call(sandbox, 'FramecraftVoiceProvider'), false);
});

test('CommonJS module takes precedence even when initial exports is null', () => {
  const sandbox = { module: { exports: null } };
  vm.runInNewContext(source, sandbox);

  assert.equal(typeof sandbox.module.exports.getStatus, 'function');
  assert.equal(sandbox.module.exports.getStatus().status, 'disabled');
  assert.equal(Object.prototype.hasOwnProperty.call(sandbox, 'FramecraftVoiceProvider'), false);
});

test('browser build does not overwrite an existing global with the same name', () => {
  const existing = { owner: 'existing-module' };
  const sandbox = { FramecraftVoiceProvider: existing };

  vm.runInNewContext(source, sandbox);

  assert.equal(sandbox.FramecraftVoiceProvider, existing);
});

test('browser build does not shadow an inherited global with the same name', () => {
  const existing = { owner: 'inherited-module' };
  const sandbox = { existing };

  vm.runInNewContext(
    'Object.setPrototypeOf(globalThis, { FramecraftVoiceProvider: existing });' + source,
    sandbox
  );

  assert.equal(vm.runInNewContext('FramecraftVoiceProvider', sandbox), existing);
  assert.equal(
    vm.runInNewContext(
      "Object.prototype.hasOwnProperty.call(globalThis, 'FramecraftVoiceProvider')",
      sandbox
    ),
    false
  );
});

test('module does not call network, capture, recording, peer, speech, worker, or storage capabilities', async () => {
  const calls = { network: 0, media: 0, workers: 0, storage: 0 };
  const forbidden = group => function () {
    calls[group] += 1;
    throw new Error('forbidden capability invoked');
  };
  const sandbox = {
    fetch: forbidden('network'),
    XMLHttpRequest: forbidden('network'),
    WebSocket: forbidden('network'),
    WebTransport: forbidden('network'),
    EventSource: forbidden('network'),
    Audio: forbidden('media'),
    AudioContext: forbidden('media'),
    webkitAudioContext: forbidden('media'),
    MediaRecorder: forbidden('media'),
    RTCPeerConnection: forbidden('network'),
    SpeechSynthesisUtterance: forbidden('media'),
    speechSynthesis: { speak: forbidden('media') },
    Worker: forbidden('workers'),
    SharedWorker: forbidden('workers'),
    navigator: {
      mediaDevices: {
        getUserMedia: forbidden('media'),
        getDisplayMedia: forbidden('media'),
        enumerateDevices: forbidden('media')
      },
      sendBeacon: forbidden('network'),
      serviceWorker: { register: forbidden('network') }
    },
    localStorage: { setItem: forbidden('storage') },
    sessionStorage: { setItem: forbidden('storage') },
    indexedDB: { open: forbidden('storage') }
  };

  vm.runInNewContext(source, sandbox);
  await sandbox.FramecraftVoiceProvider.synthesize({ text: 'test' });

  assert.deepEqual(calls, { network: 0, media: 0, workers: 0, storage: 0 });
});

test('source contains no network, capture, recording, peer, worker, browser audio, or credential surface', () => {
  assert.doesNotMatch(
    source,
    /\b(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|RTCPeerConnection|Worker|SharedWorker|MediaRecorder|getUserMedia|getDisplayMedia|serviceWorker|AudioContext|webkitAudioContext|SpeechSynthesisUtterance|speechSynthesis|localStorage|sessionStorage|indexedDB)\b/
  );
  assert.doesNotMatch(source, /\b(?:apiKey|api_key|authorization|bearer|token)\b/i);
});

test('application entrypoints load the provider only for truthful disabled status display', () => {
  const entrypoints = [
    { path: '../../index.html', providerPath: 'v8/voice-provider.js', statusPath: 'v8/voice-provider-status.js' },
    { path: '../../dist/index.html', providerPath: '../v8/voice-provider.js', statusPath: '../v8/voice-provider-status.js' }
  ];

  for (const entrypoint of entrypoints) {
    const html = fs.readFileSync(path.join(__dirname, entrypoint.path), 'utf8');
    assert.ok(html.includes('id="voiceProviderStatus"'));
    assert.ok(html.includes('role="status" aria-live="polite"'));
    assert.ok(html.includes('<script src="' + entrypoint.providerPath + '"></script>'));
    assert.ok(html.includes('<script src="' + entrypoint.statusPath + '"></script>'));
    assert.ok(html.indexOf(entrypoint.providerPath) < html.indexOf(entrypoint.statusPath));
    assert.equal((html.match(/id="voiceProviderStatusBinding"/g) || []).length, 0);
  }
});;

test('browser build fails closed when global publication is blocked', () => {
  const objectShim = {
    freeze: Object.freeze,
    getOwnPropertyDescriptor: Object.getOwnPropertyDescriptor,
    defineProperty() {
      throw new Error('global publication blocked');
    }
  };
  const sandbox = { Object: objectShim };

  assert.doesNotThrow(() => vm.runInNewContext(source, sandbox));
  assert.equal(
    Object.prototype.hasOwnProperty.call(sandbox, 'FramecraftVoiceProvider'),
    false
  );
});

test('browser build fails closed when existing-global inspection is blocked', () => {
  const objectShim = {
    freeze: Object.freeze,
    getOwnPropertyDescriptor() {
      throw new Error('global inspection blocked');
    },
    defineProperty() {
      throw new Error('global publication must not be attempted');
    }
  };
  const sandbox = { Object: objectShim };

  assert.doesNotThrow(() => vm.runInNewContext(source, sandbox));
  assert.equal(
    Object.prototype.hasOwnProperty.call(sandbox, 'FramecraftVoiceProvider'),
    false
  );
});

test('browser build fails closed when immutable shell creation is blocked', () => {
  const sandbox = {
    Object: {
      freeze() {
        throw new Error('object freezing blocked');
      }
    }
  };

  assert.throws(() => vm.runInNewContext(source, sandbox), /object freezing blocked/);
  assert.equal(
    Object.prototype.hasOwnProperty.call(sandbox, 'FramecraftVoiceProvider'),
    false
  );
});


const dialogueSecurityPaths = [
  '../../js/dialogue-studio.js',
  '../../js/dialog-editor.js',
  '../../js/voice-dialog-timing-ui.js',
  '../../js/voice-dialog-timing.js',
  '../../v8/dialogue-model.js'
];

test('dialogue editor and timing remain local-only with no remote TTS or secret surface', () => {
  const networkSurface = new RegExp(
    '(?:fetch|XMLHttpRequest|WebSocket|WebTransport|EventSource|sendBeacon|RTCPeerConnection|Worker|SharedWorker)',
    'i'
  );
  const remoteEndpoint = new RegExp('https?://', 'i');
  const serverSecret = new RegExp(
    '(?:FC_SESSION_SECRET|FC_V9_DB_PASSWORD|FRAMECRAFT_V9_PROVIDER_API_KEY|apiKey|api_key|authorization|bearer)',
    'i'
  );

  for (const relativePath of dialogueSecurityPaths) {
    const source = fs.readFileSync(path.join(__dirname, relativePath), 'utf8');
    assert.doesNotMatch(source, networkSurface, relativePath + ' must not add remote network transport.');
    assert.doesNotMatch(source, remoteEndpoint, relativePath + ' must not embed a remote TTS endpoint.');
    assert.doesNotMatch(source, serverSecret, relativePath + ' must not contain server secrets or provider credentials.');
  }
});
