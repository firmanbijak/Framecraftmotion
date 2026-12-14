(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root && root.document) {
    try { api.mount(root.document, root); } catch (_) {
      // A UI mount failure never activates voice, provider, or backend behavior.
    }
  }
})(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';

  const POLICY = Object.freeze({
    m20Authority: 'DENY_ALL',
    noNose: 'REVIEW_REQUIRED',
    provider: 'OFF',
    backend: 'OFF',
    payment: 'OFF'
  });

  function disabled(code, message) {
    return Object.freeze({ status: 'DISABLED', code, message });
  }

  function inspect(raw, profileApi, trustedCharacterRef) {
    if (typeof raw !== 'string' || !raw.trim()) {
      return disabled('PROFILE_MISSING',
        'NONAKTIF — profil suara belum tersedia untuk karakter.');
    }
    try {
      if (!profileApi || typeof profileApi.validate !== 'function' ||
          typeof profileApi.validateForCharacter !== 'function') {
        return disabled('MODEL_UNAVAILABLE',
          'NONAKTIF — validator profil suara V8-2 tidak tersedia.');
      }
      profileApi.validate(raw);
    } catch (_) {
      return disabled('PROFILE_INVALID',
        'NONAKTIF — profil suara tidak valid; tidak ada suara yang dijalankan.');
    }
    if (!trustedCharacterRef) {
      return disabled('CHARACTER_AUTHORITY_UNAVAILABLE',
        'PROFIL VALID SECARA STRUKTUR — NONAKTIF: M20 Character DNA authority masih DENY_ALL; karakter tepercaya belum tersedia.');
    }
    try {
      profileApi.validateForCharacter(raw, trustedCharacterRef);
    } catch (_) {
      return disabled('PROFILE_CHARACTER_MISMATCH',
        'NONAKTIF — profil tidak cocok dengan identitas dan assetVersion karakter tepercaya.');
    }
    return disabled('VOICE_PROVIDER_OFF',
      'PROFIL COCOK — NONAKTIF: provider, backend, dan payment tetap OFF; tidak ada audio dibuat.');
  }

  function mount(documentRef, hostRef) {
    const doc = documentRef;
    const host = hostRef || null;
    if (!doc || typeof doc.querySelector !== 'function' ||
        typeof doc.createElement !== 'function') return null;

    let page;
    try {
      page = doc.querySelector('[data-page="0"]');
      if (!page || typeof page.appendChild !== 'function') return null;
      if (typeof doc.getElementById === 'function' &&
          doc.getElementById('fcVoiceProfilePanel')) return null;
    } catch (_) {
      return null;
    }

    function element(tag, className, text) {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    const section = element('section', 'section panel');
    section.id = 'fcVoiceProfilePanel';
    section.setAttribute('aria-labelledby', 'fcVoiceProfileTitle');

    const head = element('div', 'head');
    const heading = element('h2', '', 'Profil suara per karakter');
    heading.id = 'fcVoiceProfileTitle';
    const badge = element('span', 'pill', 'NONAKTIF');
    head.appendChild(heading);
    head.appendChild(badge);

    const intro = element('p', 'intro',
      'Pemeriksaan profil V8-2 bersifat lokal. Profil valid belum berarti karakter terotorisasi atau suara dapat dijalankan.');
    const label = element('label', '', 'Profil karakter (JSON)');
    label.setAttribute('for', 'fcVoiceProfileInput');
    const input = element('textarea', '');
    input.id = 'fcVoiceProfileInput';
    input.rows = 6;
    input.setAttribute('spellcheck', 'false');
    input.setAttribute('autocomplete', 'off');
    input.setAttribute('aria-describedby', 'fcVoiceProfileStatus');
    input.setAttribute('placeholder',
      'Tempel JSON profil suara V8-2. Data hanya diperiksa di memori tab ini.');
    const actions = element('div', 'actions');
    const validateButton = element('button', 'small', 'Periksa profil');
    validateButton.type = 'button';
    const clearButton = element('button', 'small quiet', 'Bersihkan');
    clearButton.type = 'button';
    actions.appendChild(validateButton);
    actions.appendChild(clearButton);

    const status = element('p', 'statusline',
      'NONAKTIF — belum ada profil. M20: DENY_ALL; NO NOSE: REVIEW_REQUIRED.');
    status.id = 'fcVoiceProfileStatus';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    const policy = element('p', 'note',
      'Paid/provider/backend/payment OFF. Tidak ada TTS, jaringan, API key, atau penyimpanan profil.');

    section.appendChild(head);
    section.appendChild(intro);
    section.appendChild(label);
    section.appendChild(input);
    section.appendChild(actions);
    section.appendChild(status);
    section.appendChild(policy);
    page.appendChild(section);

    function render(state) {
      status.textContent = state.message;
      status.dataset.code = state.code;
      badge.textContent = 'NONAKTIF';
      badge.dataset.code = state.code;
    }

    validateButton.addEventListener('click', function () {
      const profileApi = host && host.FramecraftCharacterVoiceProfile;
      // No expected reference is derived from the untrusted profile. M20 currently
      // exposes no trusted active-character resolver, so this UI stays disabled.
      render(inspect(input.value, profileApi, null));
    });
    input.addEventListener('input', function () {
      render(disabled('PROFILE_CHANGED',
        'NONAKTIF — profil berubah; periksa ulang. Tidak ada audio atau layanan yang dijalankan.'));
    });
    clearButton.addEventListener('click', function () {
      input.value = '';
      render(disabled('PROFILE_MISSING',
        'NONAKTIF — profil suara belum tersedia untuk karakter.'));
    });

    return Object.freeze({
      element: section,
      input,
      validateButton,
      clearButton,
      status,
      badge
    });
  }

  return Object.freeze({ policy: POLICY, inspect, mount });
});
