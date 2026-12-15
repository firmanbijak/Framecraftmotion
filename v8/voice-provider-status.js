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
  // It requires explicit in-page consent and only uses Indonesian voices with localService === true.
  // Non-local, unknown and default voices fail closed; no Framecraft provider/API call.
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
      '#fcBrowserSpeechStatus[data-state="consent"]{color:#f0d58c}' +
      '#fcBrowserSpeechConsent{display:flex;align-items:flex-start;gap:8px;flex-wrap:wrap;margin:8px 0;padding:9px 11px;border:1px solid #ffffff24;border-radius:8px;font-size:11px;line-height:1.45}' +
      '#fcBrowserSpeechConsent input{width:auto;flex:0 0 auto;margin:2px 0 0}' +
      '#fcBrowserSpeechConsent label{font-size:12px;font-weight:650;cursor:pointer}' +
      '#fcBrowserSpeechConsent span{flex-basis:100%;margin-left:22px;color:#a1a1aa}' +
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
  playButton.setAttribute('aria-label', 'Putar narasi dengan suara lokal browser setelah izin eksplisit');
  playButton.setAttribute('title', 'Perlu izin eksplisit. Hanya suara Indonesia yang browser tandai lokal (localService=true); suara non-lokal, tidak diketahui, dan default diblokir. Tanpa provider Framecraft.');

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

  // One explicit, unchecked-by-default consent gate is shared by manual and integrated playback.
  var consentPanel = document.createElement('div');
  consentPanel.id = 'fcBrowserSpeechConsent';
  consentPanel.setAttribute('role', 'group');
  consentPanel.setAttribute('aria-label', 'Izin narasi suara lokal');
  var consentCheckbox = document.createElement('input');
  consentCheckbox.id = 'fcBrowserSpeechConsentCheckbox';
  consentCheckbox.type = 'checkbox';
  consentCheckbox.checked = false;
  consentCheckbox.setAttribute('aria-describedby', 'fcBrowserSpeechConsentDisclosure');
  var consentLabel = document.createElement('label');
  consentLabel.setAttribute('for', 'fcBrowserSpeechConsentCheckbox');
  consentLabel.textContent = 'Izinkan narasi dibacakan dengan suara lokal';
  var consentDisclosure = document.createElement('span');
  consentDisclosure.id = 'fcBrowserSpeechConsentDisclosure';
  consentDisclosure.textContent = 'Hanya suara Indonesia yang browser tandai lokal (localService=true) yang boleh dipakai. Suara non-lokal, lokasi tidak diketahui, dan suara default diblokir. Izin tidak disimpan, berlaku selama tab ini terbuka, dan dapat dicabut kapan saja.';
  consentPanel.appendChild(consentCheckbox);
  consentPanel.appendChild(consentLabel);
  consentPanel.appendChild(consentDisclosure);

  var integratedPlayButton = document.getElementById('playBtn');
  var integratedTransport = integratedPlayButton && integratedPlayButton.parentNode;
  var integratedContainer = integratedTransport && integratedTransport.parentNode;
  if (integratedContainer && typeof integratedContainer.insertBefore === 'function') {
    integratedContainer.insertBefore(consentPanel, integratedTransport);
  } else {
    controls.appendChild(consentPanel);
  }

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
  var consentGranted = false;
  var playbackToken = 0;
  var activeUtterance = null;
  var listenersAttached = false;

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
  function fcVoiceOnPageHide(event) {
    consentGranted = false;
    consentCheckbox.checked = false;
    cancelActiveSpeech();
    setStatus('Izin diakhiri · halaman ditinggalkan', 'consent');
    detachSpeechListeners();
    if (event && event.persisted === true) {
      root.addEventListener('pageshow', fcVoiceOnPageShow);
    } else if (typeof root.removeEventListener === 'function') {
      root.removeEventListener('pageshow', fcVoiceOnPageShow);
    }
  }

  function fcVoiceOnPageShow(event) {
    if (!event || event.persisted !== true) return;
    root.removeEventListener('pageshow', fcVoiceOnPageShow);
    attachSpeechListeners();
    setStatus('Izin suara belum diberikan · hanya suara lokal', 'consent');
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

  function fcVoiceOnSpeechContextChange(event) {
    if (!activeUtterance || !event) return;
    var reason = speechContextChangeReason(event.target);
    if (!reason) return;
    cancelActiveSpeech();
    setStatus(reason === 'scene'
      ? 'Preview dihentikan · scene berubah'
      : 'Preview dihentikan · dialog/karakter berubah', 'ready');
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
    if (!supported) { cancelActiveSpeech(); setStatus('Browser tidak mendukung speechSynthesis', 'unavailable'); return false; }
    var text = typeof value === 'string' ? value.trim() : '';
    if (!text) { cancelActiveSpeech(); setStatus('Isi narasi scene atau cerita dahulu', 'empty'); return false; }
    if (!consentGranted) { cancelActiveSpeech(); setStatus('Izin suara belum diberikan · playback tetap visual', 'consent'); return false; }
    if (muted) { cancelActiveSpeech(); setStatus('Mute aktif · suara tidak diputar', 'muted'); return false; }
    var token = cancelActiveSpeech();
    try {
      var selectedVoice = null, localExact = null, localIndonesian = null;
      try {
        var voices = typeof synthesis.getVoices === 'function' ? synthesis.getVoices() : [];
        var voiceCount = voices && Number.isSafeInteger(voices.length) ? voices.length : 0;
        for (var i = 0; i < voiceCount; i += 1) {
          var candidate = voices[i];
          if (!candidate || candidate.localService !== true) continue;
          var voiceLanguage = String(candidate.lang || '').toLowerCase().replace(/_/g, '-');
          if (voiceLanguage === 'id-id' && !localExact) localExact = candidate;
          else if ((voiceLanguage === 'id' || voiceLanguage.indexOf('id-') === 0) && !localIndonesian) localIndonesian = candidate;
        }
        selectedVoice = localExact || localIndonesian;
      } catch (_) { selectedVoice = null; }
      if (!selectedVoice) {
        setStatus('Suara Indonesia lokal tidak tersedia · suara non-lokal/tidak diketahui/default diblokir', 'unavailable');
        return false;
      }

      var utterance = new Utterance(text);
      utterance.lang = 'id-ID'; utterance.rate = 1; utterance.pitch = 1; utterance.volume = 1;
      utterance.voice = selectedVoice;
      var voiceLabel = String(selectedVoice.name || 'suara lokal') + ' (' + String(selectedVoice.lang || 'id') + '; lokal)';
      utterance.onstart = function () {
        if (token === playbackToken && !muted && consentGranted && activeUtterance === utterance) setStatus('Sedang berbicara · ' + voiceLabel, 'speaking');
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
  function fcVoiceOnConsentChange() {
    consentGranted = consentCheckbox.checked === true;
    if (!consentGranted) {
      cancelActiveSpeech();
      setStatus('Izin dicabut · suara dihentikan', 'consent');
    } else {
      setStatus('Izin aktif · hanya suara Indonesia lokal yang diizinkan', 'ready');
    }
  }

  function fcVoiceOnPlayClick() { speakText(narrationText()); }

  function fcVoiceOnMuteClick() {
    muted = !muted;
    syncMuteButton();
    if (muted) {
      cancelActiveSpeech();
      setStatus('Mute aktif · suara dihentikan', 'muted');
    } else {
      setStatus(consentGranted ? 'Izin aktif · hanya suara Indonesia lokal' : 'Izin suara belum diberikan · hanya suara lokal', consentGranted ? 'ready' : 'consent');
    }
  }

  function attachSpeechListeners() {
    if (listenersAttached) return;
    if (typeof root.addEventListener === 'function') {
      root.addEventListener('pagehide', fcVoiceOnPageHide);
    }
    if (typeof document.addEventListener === 'function') {
      document.addEventListener('input', fcVoiceOnSpeechContextChange);
      document.addEventListener('change', fcVoiceOnSpeechContextChange);
      document.addEventListener('click', fcVoiceOnSpeechContextChange);
    }
    if (supported) {
      consentCheckbox.addEventListener('change', fcVoiceOnConsentChange);
      playButton.addEventListener('click', fcVoiceOnPlayClick);
      muteButton.addEventListener('click', fcVoiceOnMuteClick);
    }
    listenersAttached = true;
  }

  function detachSpeechListeners() {
    if (!listenersAttached) return;
    // Mark detached first so a re-entrant pagehide cannot repeat teardown.
    listenersAttached = false;
    if (typeof root.removeEventListener === 'function') {
      root.removeEventListener('pagehide', fcVoiceOnPageHide);
    }
    if (typeof document.removeEventListener === 'function') {
      document.removeEventListener('input', fcVoiceOnSpeechContextChange);
      document.removeEventListener('change', fcVoiceOnSpeechContextChange);
      document.removeEventListener('click', fcVoiceOnSpeechContextChange);
    }
    if (supported) {
      consentCheckbox.removeEventListener('change', fcVoiceOnConsentChange);
      playButton.removeEventListener('click', fcVoiceOnPlayClick);
      muteButton.removeEventListener('click', fcVoiceOnMuteClick);
    }
  }

  function stopSpeech() { cancelActiveSpeech(); if (!muted) setStatus('Preview dihentikan', 'ready'); }
  var browserSpeechApi = {
    speak: speakText,
    cancel: stopSpeech,
    isMuted: function () { return muted; },
    isSupported: function () { return supported; },
    isConsentGranted: function () { return consentGranted; }
  };
  try { root.FramecraftBrowserSpeech = Object.freeze(browserSpeechApi); }
  catch (_) { root.FramecraftBrowserSpeech = browserSpeechApi; }

  attachSpeechListeners();

  if (!supported) {
    playButton.disabled = true;
    muteButton.disabled = true;
    setStatus('Browser tidak mendukung speechSynthesis', 'unavailable');
    return;
  }

  syncMuteButton();
  setStatus('Izin suara belum diberikan · hanya suara lokal', 'consent');
})(typeof window === 'object' ? window : null);
