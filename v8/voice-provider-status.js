(function (root) {
  'use strict';

  if (!root || !root.document) return;
  var element = root.document.getElementById('voiceProviderStatus');
  if (!element) return;

  function unavailable() {
    element.textContent = 'Suara: unavailable · not connected';
    element.setAttribute('data-state', 'unavailable');
  }

  try {
    var provider = root.FramecraftVoiceProvider;
    if (!provider || typeof provider.getStatus !== 'function') {
      unavailable();
      return;
    }

    var status = provider.getStatus();
    if (!status ||
        status.status !== 'disabled' ||
        status.connection !== 'not_connected' ||
        status.enabled !== false ||
        status.connected !== false ||
        status.available !== false) {
      unavailable();
      return;
    }

    element.textContent = 'Suara: disabled · not_connected';
    element.setAttribute('data-state', 'disabled');
  } catch (_) {
    unavailable();
  }
})(typeof window === 'object' ? window : null);
