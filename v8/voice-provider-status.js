(function (root) {
  'use strict';

  if (!root || !root.document) return;
  var document = root.document;
  var element = document.getElementById('voiceProviderStatus');
  if (!element) return;

  function unavailable() {
    element.textContent = 'Suara: unavailable · not connected';
    element.setAttribute('data-state', 'unavailable');
  }

  try {
    var provider = root.FramecraftVoiceProvider;
    if (!provider || typeof provider.getStatus !== 'function') {
      unavailable();
    } else {
      var providerStatus = provider.getStatus();
      if (!providerStatus ||
          providerStatus.status !== 'disabled' ||
          providerStatus.connection !== 'not_connected' ||
          providerStatus.enabled !== false ||
          providerStatus.connected !== false ||
          providerStatus.available !== false) {
        unavailable();
      } else {
        element.textContent = 'Suara: disabled · not_connected';
        element.setAttribute('data-state', 'disabled');
      }
    }
  } catch (_) {
    unavailable();
  }

  // Browser-native preview is separate from the disabled provider.
  // It uses Web Speech API only after a direct user click. Non-local/default voices may use browser-managed network services; no Framecraft provider/API call.
  if (document.getElementById('fcBrowserSpeechControls') || !element.parentNode) return;

  var style = document.getElementById('fcBrowserSpeechPreviewStyle');
  if (!style) {
    style = document.createElement('style');
    style.id = 'fcBrowserSpeechPreviewStyle';
    style.textContent =
      '#fcBrowserSpeechControls{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}' +
      '#fcBrowserSpeechControls button{padding:5px 9px;font-size:12px}' +
      '#fcBrowserSpeechStatus{font-size:11px;white-space:nowrap}' +
      '#fcBrowserSpeechStatus[data-state="error"],#fcBrowserSpeechStatus[data-state="unavailable"]{color:#ffb1a9}' +
      '#fcBrowserSpeechStatus[data-state="speaking"]{color:#c3f47a}' +
      '@media(max-width:560px){#fcBrowserSpeechControls{gap:5px}#fcBrowserSpeechStatus{white-space:normal}}';
    (document.head || document.documentElement).appendChild(style);
  }

  var controls = document.createElement('div');
  controls.id = 'fcBrowserSpeechControls';
  controls.setAttribute('role', 'group');
  controls.setAttribute('aria-label', 'Preview suara browser');

  var playButton = document.createElement('button');
  playButton.id = 'fcBrowserSpeechPlay';
  playButton.type = 'button';
  playButton.className = 'small';
  playButton.textContent = '▶ Putar preview';
  playButton.setAttribute('aria-label', 'Putar narasi dengan suara bawaan browser');
  playButton.setAttribute('title', 'Gratis · suara bawaan browser · non-lokal mungkin memakai jaringan browser · tanpa provider Framecraft');

  var muteButton = document.createElement('button');
  muteButton.id = 'fcBrowserSpeechMute';
  muteButton.type = 'button';
  muteButton.className = 'small';
  muteButton.textContent = 'Mute';
  muteButton.setAttribute('aria-pressed', 'false');
  muteButton.setAttribute('aria-label', 'Mute suara preview');

  var status = document.createElement('span');
  status.id = 'fcBrowserSpeechStatus';
  status.className = 'pill';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('data-state', 'ready');
  status.textContent = 'Preview: cek suara browser saat diputar';

  controls.appendChild(playButton);
  controls.appendChild(muteButton);
  controls.appendChild(status);
  if (typeof element.parentNode.insertBefore === 'function') {
    element.parentNode.insertBefore(controls, element.nextSibling || null);
  } else {
    element.parentNode.appendChild(controls);
  }

  var synthesis = root.speechSynthesis;
  var Utterance = root.SpeechSynthesisUtterance;
  var supported = !!(synthesis && typeof synthesis.speak === 'function' &&
    typeof Utterance === 'function');
  var muted = false;
  var playbackToken = 0;
  var activeUtterance = null;

  function setStatus(message, state) {
    status.textContent = message;
    status.setAttribute('data-state', state || 'ready');
  }

  function syncMuteButton() {
    muteButton.textContent = muted ? 'Unmute' : 'Mute';
    muteButton.setAttribute('aria-pressed', muted ? 'true' : 'false');
    muteButton.setAttribute('aria-label', muted ? 'Aktifkan suara preview' : 'Mute suara preview');
  }

  function cancelActiveSpeech() {
    playbackToken += 1;
    activeUtterance = null;
    try { synthesis.cancel(); } catch (_) {}
    return playbackToken;
  }

  function hasContextMarker(node, attribute) {
    if (!node || typeof node.getAttribute !== 'function') return false;
    try {
      var value = node.getAttribute(attribute);
      return value !== null && value !== undefined;
    } catch (_) {
      return false;
    }
  }

  function speechContextChangeReason(target) {
    var node = target;
    while (node && node !== document) {
      var id = '';
      var name = '';
      var className = '';
      try {
        id = String(node.id || '').toLowerCase();
        name = String(node.name || '').toLowerCase();
        className = String(node.className || '').toLowerCase();
      } catch (_) {}

      if (id === 'scenenarration' || id === 'storymode' || id === 'storytext' ||
          id === 'dialoguejsoninput' || id.indexOf('dialog') !== -1 ||
          id.indexOf('character') !== -1 || name.indexOf('dialog') !== -1 ||
          name.indexOf('character') !== -1 ||
          hasContextMarker(node, 'data-dialogue-id') ||
          hasContextMarker(node, 'data-character-id') ||
          hasContextMarker(node, 'data-character-ref') ||
          hasContextMarker(node, 'data-speaker-character-id')) {
        return 'dialog';
      }

      var classes = className.split(/\s+/);
      if (id === 'scenepick4' || id === 'scenepick5' ||
          classes.indexOf('scene') !== -1 || classes.indexOf('clip') !== -1 ||
          hasContextMarker(node, 'data-scene-dir') ||
          hasContextMarker(node, 'data-scene-id') ||
          hasContextMarker(node, 'data-scene-index')) {
        return 'scene';
      }
      node = node.parentNode;
    }
    return '';
  }

  function onSpeechContextChange(event) {
    if (!activeUtterance || !event) return;
    var reason = speechContextChangeReason(event.target);
    if (!reason) return;
    cancelActiveSpeech();
    setStatus(reason === 'scene'
      ? 'Preview dihentikan · scene berubah'
      : 'Preview dihentikan · dialog/karakter berubah', 'ready');
  }

  if (typeof document.addEventListener === 'function') {
    document.addEventListener('input', onSpeechContextChange);
    document.addEventListener('change', onSpeechContextChange);
    document.addEventListener('click', onSpeechContextChange);
  }

  function narrationText() {
    var storyMode = document.getElementById('storyMode');
    if (storyMode && storyMode.value === 'off') return '';
    var sceneNarration = document.getElementById('sceneNarration');
    if (sceneNarration && typeof sceneNarration.value === 'string' && sceneNarration.value.trim()) return sceneNarration.value.trim();
    var autoStory = document.getElementById('autoStory');
    if (autoStory && typeof autoStory.textContent === 'string' && autoStory.textContent.trim()) return autoStory.textContent.trim();
    var storyText = document.getElementById('storyText');
    if (storyText && typeof storyText.value === 'string' && storyText.value.trim()) return storyText.value.trim();
    return '';
  }

  function speakText(value) {
    if (muted) { cancelActiveSpeech(); setStatus('Mute aktif · suara tidak diputar', 'muted'); return false; }
    var text = typeof value === 'string' ? value.trim() : '';
    var token = cancelActiveSpeech();
    if (!supported) { setStatus('Browser tidak mendukung speechSynthesis', 'unavailable'); return false; }
    if (!text) { setStatus('Isi narasi scene atau cerita dahulu', 'empty'); return false; }
    try {
      var utterance = new Utterance(text);
      utterance.lang = 'id-ID'; utterance.rate = 1; utterance.pitch = 1; utterance.volume = 1;
      var localExact = null, otherExact = null, otherIndonesian = null, selectedVoice = null;
      try {
        var voices = typeof synthesis.getVoices === 'function' ? synthesis.getVoices() : [];
        for (var i = 0; i < voices.length; i += 1) {
          var candidate = voices[i];
          if (!candidate) continue;
          var voiceLanguage = String(candidate.lang || '').toLowerCase().replace(/_/g, '-');
          if (voiceLanguage === 'id-id') {
            if (candidate.localService === true && !localExact) localExact = candidate;
            if (!otherExact) otherExact = candidate;
          } else if ((voiceLanguage === 'id' || voiceLanguage.indexOf('id-') === 0) && !otherIndonesian) otherIndonesian = candidate;
        }
        selectedVoice = localExact || otherExact || otherIndonesian;
      } catch (_) { selectedVoice = null; }
      var voiceLabel = 'default browser (id-ID diminta; suara aktual ditentukan browser)';
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        var locality = selectedVoice.localService === true ? 'lokal' : selectedVoice.localService === false ? 'non-lokal; mungkin memakai jaringan' : 'lokasi tidak diketahui';
        voiceLabel = String(selectedVoice.name || 'suara browser') + ' (' + String(selectedVoice.lang || 'id') + '; ' + locality + ')';
      }
      utterance.onstart = function () {
        if (token === playbackToken && !muted && activeUtterance === utterance) setStatus('Sedang berbicara · ' + voiceLabel, 'speaking');
      };
      utterance.onend = function () {
        if (token === playbackToken && activeUtterance === utterance) {
          activeUtterance = null;
          setStatus(muted ? 'Mute aktif' : 'Selesai · ' + voiceLabel, muted ? 'muted' : 'ready');
        }
      };
      utterance.onerror = function (event) {
        if (token === playbackToken && !muted && activeUtterance === utterance) {
          activeUtterance = null;
          var reason = event && event.error ? String(event.error) : 'tidak diketahui';
          setStatus('Preview gagal · ' + reason, 'error');
        }
      };
      activeUtterance = utterance;
      setStatus('Memulai preview · ' + voiceLabel, 'speaking');
      synthesis.speak(utterance);
      return true;
    } catch (_) {
      if (token === playbackToken) { activeUtterance = null; setStatus('Preview gagal · speechSynthesis tidak tersedia', 'error'); }
      return false;
    }
  }
  function stopSpeech() { cancelActiveSpeech(); if (!muted) setStatus('Preview dihentikan', 'ready'); }
  var browserSpeechApi = {
    speak: speakText,
    cancel: stopSpeech,
    isMuted: function () { return muted; },
    isSupported: function () { return supported; }
  };
  try { root.FramecraftBrowserSpeech = Object.freeze(browserSpeechApi); }
  catch (_) { root.FramecraftBrowserSpeech = browserSpeechApi; }

  if (!supported) {
    playButton.disabled = true;
    muteButton.disabled = true;
    setStatus('Browser tidak mendukung speechSynthesis', 'unavailable');
    return;
  }

  playButton.addEventListener('click', function () { speakText(narrationText()); });

  muteButton.addEventListener('click', function () {
    muted = !muted;
    syncMuteButton();
    if (muted) {
      cancelActiveSpeech();
      setStatus('Mute aktif · suara dihentikan', 'muted');
    } else {
      setStatus('Preview: cek suara browser saat diputar', 'ready');
    }
  });

  syncMuteButton();
})(typeof window === 'object' ? window : null);
