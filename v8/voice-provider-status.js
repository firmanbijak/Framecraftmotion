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
  // It uses Web Speech API only after a direct user click; no network/provider call.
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
  playButton.setAttribute('title', 'Gratis · suara lokal bawaan browser · tanpa provider');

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
  status.textContent = 'Preview: cek suara lokal saat diputar';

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
    var sceneWrap = document.getElementById('sceneStoryWrap');
    var sceneNarration = document.getElementById('sceneNarration');
    if (sceneNarration && (!sceneWrap || !sceneWrap.hidden) &&
        typeof sceneNarration.value === 'string' && sceneNarration.value.trim()) {
      return sceneNarration.value.trim();
    }

    var storyMode = document.getElementById('storyMode');
    if (storyMode && storyMode.value === 'story') {
      var autoStory = document.getElementById('autoStory');
      if (autoStory && typeof autoStory.textContent === 'string' && autoStory.textContent.trim()) {
        return autoStory.textContent.trim();
      }
      var storyText = document.getElementById('storyText');
      if (storyText && typeof storyText.value === 'string' && storyText.value.trim()) {
        return storyText.value.trim();
      }
    }
    return '';
  }

  function pageLanguage() {
    var language = document.documentElement && document.documentElement.lang
      ? String(document.documentElement.lang).trim()
      : 'id';
    if (!language || language.toLowerCase() === 'id') return 'id-ID';
    return language;
  }

  if (!supported) {
    playButton.disabled = true;
    muteButton.disabled = true;
    setStatus('Browser tidak mendukung speechSynthesis', 'unavailable');
    return;
  }

  playButton.addEventListener('click', function () {
    if (muted) {
      setStatus('Mute aktif · suara tidak diputar', 'muted');
      return;
    }

    var token = cancelActiveSpeech();
    var text = narrationText();
    if (!text) {
      setStatus('Isi narasi scene atau cerita dahulu', 'empty');
      return;
    }

    try {
      var utterance = new Utterance(text);
      utterance.lang = pageLanguage();
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      var selectedVoice = null;
      var languageMatch = null;
      try {
        var voices = typeof synthesis.getVoices === 'function' ? synthesis.getVoices() : [];
        var requestedLanguage = utterance.lang.toLowerCase();
        var languagePrefix = requestedLanguage.split('-')[0];
        for (var i = 0; i < voices.length; i += 1) {
          var candidate = voices[i];
          if (!candidate || candidate.localService !== true) continue;
          var voiceLanguage = candidate.lang ? String(candidate.lang).toLowerCase() : '';
          if (!voiceLanguage) continue;
          if (voiceLanguage === requestedLanguage) {
            selectedVoice = candidate;
            break;
          }
          if (!languageMatch &&
              (voiceLanguage === languagePrefix ||
               voiceLanguage.indexOf(languagePrefix + '-') === 0)) {
            languageMatch = candidate;
          }
        }
        if (!selectedVoice) selectedVoice = languageMatch;
      } catch (_) {
        selectedVoice = null;
      }

      // Never let speechSynthesis silently fall back to a remote or unknown voice.
      if (!selectedVoice) {
        setStatus('Suara lokal tidak tersedia', 'unavailable');
        return;
      }
      utterance.voice = selectedVoice;

      utterance.onstart = function () {
        if (token === playbackToken && !muted && activeUtterance === utterance) {
          setStatus('Sedang berbicara · suara lokal', 'speaking');
        }
      };
      utterance.onend = function () {
        if (token === playbackToken && activeUtterance === utterance) {
          activeUtterance = null;
          setStatus(muted ? 'Mute aktif' : 'Selesai · suara lokal', muted ? 'muted' : 'ready');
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
      setStatus('Memulai preview · suara lokal', 'speaking');
      synthesis.speak(utterance);
    } catch (_) {
      if (token === playbackToken) {
        activeUtterance = null;
        setStatus('Preview gagal · speechSynthesis tidak tersedia', 'error');
      }
    }
  });

  muteButton.addEventListener('click', function () {
    muted = !muted;
    syncMuteButton();
    if (muted) {
      cancelActiveSpeech();
      setStatus('Mute aktif · suara dihentikan', 'muted');
    } else {
      setStatus('Preview: cek suara lokal saat diputar', 'ready');
    }
  });

  syncMuteButton();
})(typeof window === 'object' ? window : null);
