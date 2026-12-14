(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
    return;
  }
  if (!root) return;
  try {
    const current = Object.getOwnPropertyDescriptor(root, 'FramecraftDialogueStudio');
    if (!current && !('FramecraftDialogueStudio' in root)) {
      Object.defineProperty(root, 'FramecraftDialogueStudio', {
        value: api, enumerable: false, writable: false, configurable: false
      });
    }
    const published = Object.getOwnPropertyDescriptor(root, 'FramecraftDialogueStudio');
    if (published && Object.prototype.hasOwnProperty.call(published, 'value') &&
        published.value === api && root.document) {
      const mountNode = root.document.getElementById('dialogueStudioMount');
      if (mountNode) api.mount(mountNode, root);
    }
  } catch (_) {
    // Failed publication or mounting never enables dialogue actions.
  }
})(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';

  function ownData(target, key) {
    if (!target || (typeof target !== 'object' && typeof target !== 'function')) return null;
    const descriptor = Object.getOwnPropertyDescriptor(target, key);
    if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value')) return null;
    return descriptor.value;
  }

  function blocked(code, message) {
    return Object.freeze({ ok: false, code: code, message: message });
  }

  function inspect(host) {
    try {
      const model = ownData(host, 'FramecraftDialogue');
      const validate = ownData(model, 'validate');
      if (!model || typeof validate !== 'function') {
        return blocked('DIALOGUE_MODEL_UNAVAILABLE', 'Fondasi V8-1 tidak tersedia; dialog dinonaktifkan.');
      }
      const authority = ownData(host, 'FramecraftCharacterDNA');
      if (!authority || typeof authority !== 'object' || Array.isArray(authority)) {
        return blocked(
          'DIALOGUE_AUTHORITY_UNAVAILABLE',
          'BLOCKED — M20 tidak menyediakan own-data resolver karakter tepercaya. Dialog dinonaktifkan; tidak ada fallback lokal.'
        );
      }
      const resolver = ownData(authority, 'resolveCharacterRef');
      if (typeof resolver !== 'function') {
        return blocked(
          'DIALOGUE_AUTHORITY_UNAVAILABLE',
          'BLOCKED — M20 belum menyediakan own-data resolver karakter tepercaya. Dialog dinonaktifkan; tidak ada fallback lokal.'
        );
      }
      return Object.freeze({ ok: true, model: model, validate: validate, authority: authority });
    } catch (_) {
      return blocked(
        'DIALOGUE_AUTHORITY_UNAVAILABLE',
        'BLOCKED — otoritas karakter tidak dapat diperiksa dengan aman. Dialog dinonaktifkan.'
      );
    }
  }

  function validate(raw, host) {
    const gate = inspect(host);
    if (!gate.ok) {
      const error = new Error(gate.message);
      error.code = gate.code;
      throw error;
    }
    return gate.validate.call(gate.model, raw, gate.authority);
  }

  function ownErrorText(error, key, fallback) {
    try {
      const descriptor = error && Object.getOwnPropertyDescriptor(error, key);
      return descriptor && Object.prototype.hasOwnProperty.call(descriptor, 'value') &&
        typeof descriptor.value === 'string' ? descriptor.value.slice(0, 180) : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function mount(rootElement, host) {
    try {
      if (!rootElement || typeof rootElement.querySelector !== 'function') return null;
      const input = rootElement.querySelector('#dialogueJsonInput');
      const button = rootElement.querySelector('#dialogueValidateButton');
      const status = rootElement.querySelector('#dialogueStudioStatus');
      const badge = rootElement.querySelector('#dialogueStudioState');
      if (!input || !button || !status || !badge ||
          typeof input.addEventListener !== 'function' ||
          typeof button.addEventListener !== 'function') return null;

      function show(state, message, isError) {
        badge.textContent = state;
        status.textContent = message;
        if (status.classList && typeof status.classList.toggle === 'function') {
          status.classList.toggle('error', !!isError);
        }
      }

      function applyGate() {
        const gate = inspect(host);
        input.disabled = !gate.ok;
        button.disabled = !gate.ok;
        if (gate.ok) {
          show('SIAP', 'Otoritas karakter tersedia. Tempel JSON dialog lalu validasi. Data tidak akan disimpan.', false);
        } else {
          show('NONAKTIF', gate.code + ': ' + gate.message, true);
        }
        return gate;
      }

      applyGate();

      function onInput() {
        const gate = applyGate();
        if (gate.ok) show('BELUM DIVALIDASI', 'Data berubah; validasi ulang sebelum digunakan. Tidak ada data yang disimpan.', false);
      }

      function onValidate() {
        const gate = applyGate();
        if (!gate.ok) return;
        try {
          const result = validate(input.value, host);
          show(
            'VALIDASI LOKAL',
            'Valid: 2 referensi karakter dan ' + result.lines.length +
              ' giliran. Hanya validasi lokal; belum disimpan atau dipakai untuk render. NO NOSE tetap REVIEW_REQUIRED.',
            false
          );
        } catch (error) {
          const code = ownErrorText(error, 'code', 'DIALOGUE_INVALID');
          const message = ownErrorText(error, 'message', 'Data dialog ditolak.');
          show('DITOLAK', 'BLOCKED (' + code + '): ' + message + ' Tidak ada data yang disimpan.', true);
        }
      }

      input.addEventListener('input', onInput);
      button.addEventListener('click', onValidate);
      return Object.freeze({
        inspect: function () { return inspect(host); },
        dispose: function () {
          if (typeof input.removeEventListener === 'function') input.removeEventListener('input', onInput);
          if (typeof button.removeEventListener === 'function') button.removeEventListener('click', onValidate);
          input.disabled = true;
          button.disabled = true;
          show('NONAKTIF', 'Panel dialog ditutup. Tidak ada data yang disimpan.', true);
        }
      });
    } catch (_) {
      return null;
    }
  }

  return Object.freeze({ inspect: inspect, validate: validate, mount: mount });
});
