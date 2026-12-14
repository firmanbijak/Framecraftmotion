(function (root, factory) {
  'use strict';

  const api = factory();

  if (typeof module === 'object' && module) {
    module.exports = api;
    return;
  }

  if (!root) return;
  try {
    if (
      !Object.getOwnPropertyDescriptor(root, 'FramecraftVoiceProvider') &&
      !('FramecraftVoiceProvider' in root)
    ) {
      Object.defineProperty(root, 'FramecraftVoiceProvider', {
        value: api,
        enumerable: false,
        writable: false,
        configurable: false
      });
    }
  } catch (_) {
    // A failed browser-global publication never enables a provider.
  }
})(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';

  const STATUS = Object.freeze({
    status: 'disabled',
    connection: 'not_connected',
    enabled: false,
    connected: false,
    available: false,
    provider: null,
    reason: 'VOICE_PROVIDER_DISABLED'
  });

  const DISABLED_RESULT = Object.freeze({
    ok: false,
    status: 'disabled',
    reason: 'VOICE_PROVIDER_DISABLED',
    audio: null
  });

  function getStatus() {
    return STATUS;
  }

  function synthesize() {
    return Promise.resolve(DISABLED_RESULT);
  }

  function cancel() {
    return Promise.resolve(DISABLED_RESULT);
  }

  function dispose() {
    return STATUS;
  }

  return Object.freeze({
    contractVersion: '1.0.0',
    getStatus,
    synthesize,
    cancel,
    dispose
  });
});
