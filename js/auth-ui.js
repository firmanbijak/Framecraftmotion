/* FC_V10_AUTH_UI: simple same-origin account dialog, fail-closed by default. */
(() => {
  'use strict';
  if (typeof document === 'undefined') return;

  const AUTH_UI_MARKER = 'FC_V10_AUTH_UI';
  const API_ROOT = '/api/v9';
  const secureOrigin = window.isSecureContext === true && window.location.protocol === 'https:';
  const httpsRequiredMessage = 'Login hanya tersedia melalui HTTPS. Masuk dan daftar dinonaktifkan.';
  const headerActions = document.querySelector('header.top .actions');

  if (!headerActions || document.getElementById('fcAuthDialog')) return;

  const style = document.createElement('style');
  style.id = 'fcAuthStyles';
  style.textContent = [
    '#fcAuthDialog{width:min(430px,calc(100vw - 24px));max-width:430px;max-height:calc(100vh - 24px);margin:auto;padding:0;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--text);box-shadow:0 20px 60px #0009}',
    '#fcAuthDialog::backdrop{background:#05070acc;backdrop-filter:blur(3px)}',
    '.fc-auth-shell{display:grid;gap:14px;padding:20px}',
    '.fc-auth-head{display:flex;align-items:center;justify-content:space-between;gap:12px}',
    '.fc-auth-head h2{font-size:18px}',
    '.fc-auth-head p,.fc-auth-foot{color:var(--muted);font-size:12px}',
    '.fc-auth-close{width:38px;min-width:38px;padding:5px;font-size:19px}',
    '.fc-auth-status{min-height:20px;color:var(--muted);font-size:12px;overflow-wrap:anywhere}',
    '.fc-auth-status[data-kind="warning"]{color:#f5cf88}',
    '.fc-auth-status[data-kind="error"]{color:#ffb4ba}',
    '.fc-auth-status[data-kind="success"]{color:#a8e6be}',
    '.fc-auth-tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.fc-auth-tabs button[aria-pressed="true"]{background:var(--accent);color:var(--ink);border-color:var(--accent)}',
    '.fc-auth-form{display:grid;gap:12px}',
    '.fc-auth-field{display:grid;gap:5px}',
    '.fc-auth-field label{margin:0}',
    '.fc-auth-field input{width:100%}',
    '.fc-auth-submit{width:100%}',
    '.fc-auth-google{width:100%;background:var(--surface);border:1px solid var(--line)}',
    '.fc-auth-google-link{display:grid;gap:8px;padding-top:8px;border-top:1px solid var(--line)}',
    '.fc-auth-session{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--surface)}',
    '.fc-auth-session[hidden]{display:none}',
    '.fc-auth-session strong{overflow-wrap:anywhere}',
    '.fc-auth-foot{line-height:1.5}',
    '#fcAuthDialog :focus-visible{outline:2px solid var(--accent);outline-offset:3px}',
    '@media(max-width:520px){#fcAuthDialog{width:calc(100vw - 20px)}.fc-auth-shell{padding:16px}}'
  ].join('\n');
  document.head.append(style);

  const openButton = document.createElement('button');
  openButton.id = 'fcAuthOpen';
  openButton.type = 'button';
  openButton.className = 'small';
  openButton.textContent = 'Akun';
  openButton.setAttribute('aria-haspopup', 'dialog');
  openButton.setAttribute('aria-controls', 'fcAuthDialog');

  const voiceStatus = headerActions.querySelector('#voiceProviderStatus');
  headerActions.insertBefore(openButton, voiceStatus || headerActions.firstChild);

  const dialog = document.createElement('dialog');
  dialog.id = 'fcAuthDialog';
  dialog.dataset.build = AUTH_UI_MARKER;
  dialog.setAttribute('aria-labelledby', 'fcAuthTitle');
  dialog.innerHTML = [
    '<div class="fc-auth-shell">',
    '  <div class="fc-auth-head">',
    '    <div><h2 id="fcAuthTitle">Akun Framecraft</h2><p>Masuk atau buat akun Free.</p></div>',
    '    <button id="fcAuthClose" class="fc-auth-close" type="button" aria-label="Tutup">×</button>',
    '  </div>',
    '  <p id="fcAuthStatus" class="fc-auth-status" role="status" aria-live="polite">Login belum diperiksa.</p>',
    '  <button id="fcAuthVerifyConfirm" class="primary fc-auth-submit" type="button" hidden>Verifikasi email</button>',
    '  <section id="fcAuthFormView">',
    '    <div class="fc-auth-tabs" role="group" aria-label="Pilihan akun">',
    '      <button id="fcAuthLoginTab" type="button" aria-pressed="true">Masuk</button>',
    '      <button id="fcAuthRegisterTab" type="button" aria-pressed="false">Daftar</button>',
    '    </div>',
    '    <form id="fcAuthForm" class="fc-auth-form">',
    '      <div class="fc-auth-field"><label for="fcAuthEmail">Email</label><input id="fcAuthEmail" name="email" type="email" maxlength="254" autocomplete="email" required></div>',
    '      <div class="fc-auth-field"><label for="fcAuthPassword">Kata sandi</label><input id="fcAuthPassword" name="password" type="password" autocomplete="current-password" required></div>',
    '      <p id="fcAuthPasswordHint" class="fc-auth-foot">Gunakan kata sandi akunmu.</p>',
    '      <button id="fcAuthSubmit" class="primary fc-auth-submit" type="submit" disabled>Masuk</button>',
    '    </form>',
    '    <button id="fcAuthGoogle" class="fc-auth-google" type="button">Lanjutkan dengan Google</button>',
    '  </section>',
    '  <section id="fcAuthSession" class="fc-auth-session" hidden>',
    '    <p>Anda masuk sebagai</p><strong id="fcAuthSessionEmail"></strong>',
    '    <p id="fcAuthPlan">Paket Free</p>',
    '    <div class="fc-auth-google-link">',
    '      <label for="fcAuthGoogleLinkPassword">Masukkan ulang kata sandi untuk menghubungkan Google</label>',
    '      <input id="fcAuthGoogleLinkPassword" type="password" autocomplete="current-password" maxlength="72" disabled>',
    '      <button id="fcAuthGoogleLinkButton" class="fc-auth-google" type="button" disabled>Hubungkan Google</button>',
    '    </div>',
    '    <button id="fcAuthLogout" type="button">Keluar</button>',
    '  </section>',
    '  <p class="fc-auth-foot">Akun standar menggunakan paket Free. Fitur berbayar dan penyedia eksternal tidak diaktifkan di sini.</p>',
    '</div>'
  ].join('');
  document.body.append(dialog);

  const statusNode = dialog.querySelector('#fcAuthStatus');
  const verifyConfirmButton = dialog.querySelector('#fcAuthVerifyConfirm');
  verifyConfirmButton.hidden = true;
  const formView = dialog.querySelector('#fcAuthFormView');
  const sessionView = dialog.querySelector('#fcAuthSession');
  const form = dialog.querySelector('#fcAuthForm');
  const emailInput = dialog.querySelector('#fcAuthEmail');
  const passwordInput = dialog.querySelector('#fcAuthPassword');
  const passwordHint = dialog.querySelector('#fcAuthPasswordHint');
  const submitButton = dialog.querySelector('#fcAuthSubmit');
  const googleButton = dialog.querySelector('#fcAuthGoogle');
  const googleLinkPassword = dialog.querySelector('#fcAuthGoogleLinkPassword');
  const googleLinkButton = dialog.querySelector('#fcAuthGoogleLinkButton');
  const loginTab = dialog.querySelector('#fcAuthLoginTab');
  const registerTab = dialog.querySelector('#fcAuthRegisterTab');
  const logoutButton = dialog.querySelector('#fcAuthLogout');
  const closeButton = dialog.querySelector('#fcAuthClose');
  const sessionEmail = dialog.querySelector('#fcAuthSessionEmail');
  const membershipLabel = dialog.querySelector('#fcAuthPlan');

  let mode = 'login';
  let apiReady = false;
  let busy = false;
  let csrfToken = '';
  let pendingVerificationToken = '';
  let verificationSubmitting = false;

  function setStatus(message, kind) {
    statusNode.textContent = message;
    statusNode.dataset.kind = kind || 'info';
  }

  function renderMode() {
    const registering = mode === 'register';
    loginTab.setAttribute('aria-pressed', String(!registering));
    registerTab.setAttribute('aria-pressed', String(registering));
    passwordInput.autocomplete = registering ? 'new-password' : 'current-password';
    passwordInput.minLength = registering ? 12 : 0;
    passwordHint.textContent = registering
      ? 'Kata sandi pendaftaran harus 12–72 byte.'
      : 'Gunakan kata sandi akunmu.';
    submitButton.textContent = registering ? 'Buat akun Free' : 'Masuk';
    emailInput.disabled = !apiReady || busy;
    passwordInput.disabled = !apiReady || busy;
    submitButton.disabled = !apiReady || busy;
    googleButton.disabled = busy || !secureOrigin || !apiReady;
    googleButton.textContent = apiReady ? 'Lanjutkan dengan Google' : 'Google tidak tersedia';
    googleButton.setAttribute('aria-describedby', 'fcAuthStatus');
    googleLinkPassword.disabled = !apiReady || busy || !csrfToken;
    googleLinkButton.disabled = !apiReady || busy || !csrfToken || !secureOrigin;
    loginTab.disabled = busy;
    registerTab.disabled = busy;
  }

  function showForm() {
    formView.hidden = false;
    sessionView.hidden = true;
    googleLinkPassword.value = '';
    renderMode();
  }

  function showSession(payload) {
    formView.hidden = true;
    sessionView.hidden = false;
    sessionEmail.textContent = payload.user && typeof payload.user.email === 'string'
      ? payload.user.email
      : 'Akun aktif';
    const tier = payload.membership && typeof payload.membership.tier === 'string'
      ? payload.membership.tier
      : 'free';
    membershipLabel.textContent = 'Paket ' + tier.toUpperCase();
  }

  function setBusy(value) {
    busy = value;
    renderMode();
    logoutButton.disabled = busy;
  }

  async function readPayload(response) {
    try {
      return await response.json();
    } catch {
      return null;
    }
  }

  function isUnavailable(response, payload) {
    const code = payload && payload.code;
    return response.status === 503 ||
      ['BACKEND_DISABLED', 'HTTPS_REQUIRED', 'BACKEND_NOT_CONFIGURED', 'BACKEND_UNAVAILABLE', 'GOOGLE_OAUTH_NOT_CONFIGURED'].includes(code);
  }

  function disableAccount(message) {
    apiReady = false;
    csrfToken = '';
    mode = 'login';
    showForm();
    setStatus(message, 'warning');
  }

  async function refreshSession() {
    if (busy) return;
    if (!secureOrigin) {
      disableAccount(httpsRequiredMessage);
      return;
    }
    setBusy(true);
    setStatus('Memeriksa status akun…', 'info');
    try {
      const response = await fetch(API_ROOT + '/me', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      const payload = await readPayload(response);

      if (response.ok && payload && payload.ok === true &&
          payload.user && typeof payload.csrfToken === 'string' && payload.csrfToken.length > 0) {
        apiReady = true;
        csrfToken = payload.csrfToken;
        showSession(payload);
        setStatus('Sesi akun aktif.', 'success');
        return;
      }

      if (response.status === 401 && payload && payload.code === 'UNAUTHENTICATED') {
        apiReady = true;
        csrfToken = '';
        mode = 'login';
        showForm();
        setStatus('Belum masuk. Silakan masuk atau daftar.', 'info');
        return;
      }

      if (isUnavailable(response, payload)) {
        disableAccount('Login belum aktif. Backend masih OFF; masuk dan daftar dinonaktifkan.');
        return;
      }

      disableAccount('Status akun belum dapat diverifikasi. Login tetap dinonaktifkan.');
    } catch {
      disableAccount('Layanan akun belum tersedia. Login dan daftar dinonaktifkan.');
    } finally {
      setBusy(false);
    }
  }


  function verifyEmailFromFragment() {
    const hash = typeof window.location.hash === 'string' ? window.location.hash : '';
    if (!hash.startsWith('#verify=')) return;

    const token = hash.slice('#verify='.length);
    try {
      if (!window.history || typeof window.history.replaceState !== 'function') {
        throw new Error('history unavailable');
      }
      const pathname = typeof window.location.pathname === 'string' ? window.location.pathname : '/';
      const search = typeof window.location.search === 'string' ? window.location.search : '';
      window.history.replaceState(window.history.state, '', pathname + search);
    } catch {
      if (!dialog.open) dialog.showModal();
      setStatus('Tautan verifikasi tidak dapat diproses. Buka ulang email melalui HTTPS.', 'error');
      return;
    }

    if (!/^[a-f0-9]{64}$/.test(token)) {
      if (!dialog.open) dialog.showModal();
      setStatus('Tautan verifikasi tidak valid atau kedaluwarsa. Minta tautan baru.', 'error');
      return;
    }
    if (!secureOrigin) {
      if (!dialog.open) dialog.showModal();
      setStatus(httpsRequiredMessage, 'warning');
      return;
    }

    pendingVerificationToken = token;
    if (!dialog.open) dialog.showModal();
    formView.hidden = true;
    sessionView.hidden = true;
    verifyConfirmButton.hidden = false;
    verifyConfirmButton.disabled = false;
    setStatus('Tautan siap diverifikasi. Klik tombol "Verifikasi email" untuk melanjutkan.', 'info');
  }

  async function submitEmailVerification() {
    if (!pendingVerificationToken || verificationSubmitting || !secureOrigin) return;

    verificationSubmitting = true;
    const token = pendingVerificationToken;
    verifyConfirmButton.disabled = true;
    setBusy(true);
    setStatus('Memverifikasi email…', 'info');
    try {
      const response = await fetch(API_ROOT + '/verify-email', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ token })
      });
      const payload = await readPayload(response);

      if (response.status === 200 && response.ok && payload &&
          payload.ok === true && payload.status === 'verified') {
        pendingVerificationToken = '';
        verifyConfirmButton.hidden = true;
        mode = 'login';
        passwordInput.value = '';
        showForm();
        setStatus('Email berhasil diverifikasi. Silakan masuk.', 'success');
        return;
      }
      if (response.status === 400 && payload && payload.code === 'VERIFICATION_INVALID') {
        pendingVerificationToken = '';
        verifyConfirmButton.hidden = true;
        showForm();
        setStatus('Tautan verifikasi tidak valid atau kedaluwarsa. Minta tautan baru.', 'error');
      } else if (isUnavailable(response, payload)) {
        setStatus('Verifikasi email belum tersedia. Backend masih OFF; tidak ada sesi dibuat.', 'warning');
      } else {
        setStatus('Verifikasi email belum berhasil. Silakan coba lagi atau minta tautan baru.', 'error');
      }
    } catch {
      setStatus('Koneksi layanan akun gagal. Status verifikasi belum dapat dipastikan.', 'error');
    } finally {
      verificationSubmitting = false;
      setBusy(false);
      verifyConfirmButton.disabled = !pendingVerificationToken;
    }
  }

  verifyConfirmButton.addEventListener('click', () => {
    void submitEmailVerification();
  });

  loginTab.addEventListener('click', () => {
    mode = 'login';
    renderMode();
  });

  registerTab.addEventListener('click', () => {
    mode = 'register';
    renderMode();
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!secureOrigin) {
      disableAccount(httpsRequiredMessage);
      return;
    }
    if (!apiReady || busy || !form.reportValidity()) return;

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const registering = mode === 'register';
    const route = registering ? '/register' : '/login';

    setBusy(true);
    setStatus(registering ? 'Membuat akun Free…' : 'Memeriksa akun…', 'info');
    try {
      const response = await fetch(API_ROOT + route, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ email, password })
      });
      const payload = await readPayload(response);

      if (isUnavailable(response, payload)) {
        disableAccount('Login belum aktif. Backend masih OFF; tidak ada sesi yang dibuat.');
        return;
      }

      if (registering && response.status === 202 && payload && payload.ok === true &&
          payload.status === 'verification_pending') {
        mode = 'login';
        passwordInput.value = '';
        apiReady = true;
        showForm();
        setStatus('Permintaan diterima. Jika alamat dapat diverifikasi, instruksi akan dikirim. Masuk setelah email terverifikasi.', 'info');
        return;
      }

      if (!registering && response.ok && payload && payload.ok === true &&
          payload.user && typeof payload.csrfToken === 'string' && payload.csrfToken.length > 0) {
        csrfToken = payload.csrfToken;
        passwordInput.value = '';
        showSession(payload);
        setStatus('Berhasil masuk.', 'success');
        return;
      }

      const code = payload && payload.code;
      if (code === 'INVALID_INPUT') {
        setStatus('Periksa email dan kata sandi. Pendaftaran memakai kata sandi 12–72 byte.', 'error');
      } else if (code === 'EMAIL_UNAVAILABLE') {
        setStatus('Email sudah terdaftar atau tidak dapat digunakan.', 'error');
      } else if (code === 'UNAUTHENTICATED' || code === 'INVALID_CREDENTIALS') {
        setStatus('Email atau kata sandi belum sesuai.', 'error');
      } else {
        setStatus('Permintaan akun belum berhasil. Status masuk tidak berubah.', 'error');
      }
    } catch {
      disableAccount('Koneksi layanan akun gagal. Login dan daftar dinonaktifkan.');
    } finally {
      setBusy(false);
    }
  });

  googleButton.addEventListener('click', async () => {
    if (!secureOrigin) {
      disableAccount(httpsRequiredMessage);
      return;
    }
    if (!apiReady || busy) return;

    setBusy(true);
    setStatus('Memeriksa ketersediaan Google Login…', 'info');
    try {
      const response = await fetch(API_ROOT + '/auth/google/status', {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: { Accept: 'application/json' }
      });
      const payload = await readPayload(response);

      if (response.ok && payload && payload.ok === true && payload.enabled === true) {
        setStatus('Mengalihkan ke Google…', 'info');
        window.location.assign(API_ROOT + '/auth/google/start');
        return;
      }
      if (isUnavailable(response, payload)) {
        setStatus('Login Google belum aktif. Backend atau konfigurasi Google belum tersedia. Tidak ada sesi dibuat.', 'warning');
        return;
      }
      setStatus('Login Google belum dapat diverifikasi. Tidak ada sesi dibuat.', 'warning');
    } catch {
      setStatus('Login Google belum tersedia. Tidak ada sesi dibuat.', 'warning');
    } finally {
      setBusy(false);
    }
  });

  googleLinkButton.addEventListener('click', async () => {
    if (!secureOrigin) {
      disableAccount(httpsRequiredMessage);
      return;
    }
    if (!apiReady || busy || !csrfToken) return;

    const password = googleLinkPassword.value;
    if (!password) {
      setStatus('Masukkan ulang kata sandi untuk melanjutkan.', 'warning');
      return;
    }

    setBusy(true);
    setStatus('Memverifikasi akun untuk menghubungkan Google…', 'info');
    try {
      const response = await fetch(API_ROOT + '/auth/google/link/start', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-CSRF-Token': csrfToken
        },
        body: JSON.stringify({ password })
      });
      const payload = await readPayload(response);
      const authorizationUrl = payload && typeof payload.authorizationUrl === 'string'
        ? payload.authorizationUrl
        : '';

      if (response.ok && payload && payload.ok === true && authorizationUrl !== '') {
        setStatus('Mengalihkan ke Google untuk menghubungkan akun…', 'info');
        window.location.assign(authorizationUrl);
        return;
      }
      if (isUnavailable(response, payload)) {
        setStatus('Login Google belum aktif. Tidak ada perubahan akun.', 'warning');
      } else if (response.status === 401 || response.status === 403) {
        setStatus('Verifikasi sesi atau kata sandi gagal. Tidak ada akun yang dihubungkan.', 'error');
      } else {
        setStatus('Google belum dapat dihubungkan. Tidak ada perubahan akun.', 'warning');
      }
    } catch {
      setStatus('Koneksi layanan akun gagal. Tidak ada akun yang dihubungkan.', 'warning');
    } finally {
      googleLinkPassword.value = '';
      setBusy(false);
    }
  });

  logoutButton.addEventListener('click', async () => {
    if (!apiReady || busy || !csrfToken) return;
    setBusy(true);
    setStatus('Memproses keluar…', 'info');
    try {
      const response = await fetch(API_ROOT + '/logout', {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'X-CSRF-Token': csrfToken
        }
      });
      const payload = await readPayload(response);

      if (response.ok && payload && payload.ok === true) {
        csrfToken = '';
        mode = 'login';
        showForm();
        setStatus('Berhasil keluar.', 'success');
      } else if (response.status === 401 && payload && payload.code === 'UNAUTHENTICATED') {
        csrfToken = '';
        mode = 'login';
        showForm();
        setStatus('Sesi sudah tidak aktif.', 'info');
      } else if (isUnavailable(response, payload)) {
        setStatus('Status keluar belum dapat dipastikan. Sesi belum dinyatakan keluar.', 'error');
      } else {
        setStatus('Keluar belum berhasil. Sesi belum dinyatakan keluar.', 'error');
      }
    } catch {
      setStatus('Koneksi terputus. Status keluar belum dapat dipastikan.', 'error');
    } finally {
      setBusy(false);
    }
  });

  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  dialog.addEventListener('close', () => openButton.focus());
  dialog.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab') return;
    const focusable = Array.from(dialog.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )).filter((element) => !element.hidden && element.getClientRects().length > 0 &&
      window.getComputedStyle(element).visibility !== 'hidden');
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  openButton.addEventListener('click', async () => {
    if (!dialog.open) dialog.showModal();
    if (pendingVerificationToken) {
      setStatus('Tautan siap diverifikasi. Klik tombol "Verifikasi email" untuk melanjutkan.', 'info');
      return;
    }
    await refreshSession();
    const search = typeof window.location.search === 'string' ? window.location.search : '';
    if (search.includes('google=done')) {
      setStatus('Proses Google selesai. Gunakan status sesi akun untuk melanjutkan.', 'info');
    }
  });

  void verifyEmailFromFragment();
})();