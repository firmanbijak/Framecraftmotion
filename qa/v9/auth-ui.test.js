'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const ui = fs.readFileSync('js/auth-ui.js', 'utf8');
const bundle = fs.readFileSync('dist/index.html', 'utf8');
const assembler = fs.readFileSync('tools/assemble-v6-s1.py', 'utf8');

assert.ok(assembler.includes('AUTH_UI_SOURCE'), 'Assembler must include the login UI source pack.');
assert.ok(bundle.includes(ui.trim()), 'Generated static bundle must contain the exact login UI source.');
assert.ok(bundle.includes('FC_V10_AUTH_UI'), 'Generated bundle must identify the login UI module.');
assert.ok(ui.includes("const API_ROOT = '/api/v9';"), 'Only the same-origin V9 API is allowed.');
assert.ok(ui.includes('fcAuthGoogle'), 'Google sign-in button must be present in the existing account dialog.');
assert.ok(ui.includes("/auth/google/status"), 'Google availability must be checked through the same-origin V9 API.');
assert.ok(ui.includes("/auth/google/start"), 'OAuth navigation must use the same-origin V9 start route.');
assert.ok(ui.includes("/auth/google/link/start"), 'Account linking must use the authenticated same-origin V9 route.');
assert.doesNotMatch(ui, /Akun Google berhasil dihubungkan/, 'A URL query marker must never claim Google linking succeeded.');
assert.ok(ui.includes("'X-CSRF-Token': csrfToken"), 'Account linking must send the current CSRF token.');
assert.doesNotMatch(ui, /client_secret|client_id|accounts\\.google\\.com|id_token/i, 'Google credentials and tokens must never enter browser code.');
assert.ok(ui.includes("window.isSecureContext === true && window.location.protocol === 'https:'"), 'Credentials require an HTTPS secure context.');
const refreshStart = ui.indexOf('async function refreshSession()');
const refreshHttpsGuard = ui.indexOf('if (!secureOrigin)', refreshStart);
const meRequest = ui.indexOf("fetch(API_ROOT + '/me'", refreshStart);
assert.ok(refreshHttpsGuard > refreshStart && refreshHttpsGuard < meRequest, 'HTTP must be rejected before session API access.');
const submitStart = ui.indexOf("form.addEventListener('submit'");
const submitHttpsGuard = ui.indexOf('if (!secureOrigin)', submitStart);
const credentialRequest = ui.indexOf('fetch(API_ROOT + route', submitStart);
assert.ok(submitHttpsGuard > submitStart && submitHttpsGuard < credentialRequest, 'HTTP must be rejected before sending credentials.');
assert.ok(ui.includes('Login hanya tersedia melalui HTTPS.'), 'Insecure origins must show a clear HTTPS requirement.');
assert.ok(ui.includes("credentials: 'same-origin'"), 'API calls must use same-origin credentials.');
assert.ok(ui.includes("'X-CSRF-Token'"), 'Logout must send the CSRF header.');
assert.ok(ui.includes("'BACKEND_DISABLED'"), 'Backend-disabled response must be handled.');
assert.ok(ui.includes(".fc-auth-session[hidden]{display:none}"), 'Hidden account session UI must stay hidden and out of keyboard navigation.');
assert.ok(ui.includes('googleButton.disabled = busy || !secureOrigin || !apiReady;'), 'Google sign-in must be disabled until the backend is verified available.');
assert.ok(ui.includes("dialog.addEventListener('keydown'"), 'The modal must keep keyboard focus within the dialog.');
assert.ok(ui.includes('apiReady = false'), 'Account actions must default to disabled.');
assert.ok(ui.includes("if (typeof document === 'undefined') return;"), 'The browser UI must not execute in non-DOM QA runtimes.');
assert.ok(ui.includes('Login belum aktif. Backend masih OFF'), 'Disabled backend must be shown honestly.');
assert.doesNotMatch(ui, /\b(localStorage|sessionStorage|Authorization)\b/, 'No browser token storage or bearer header.');
assert.doesNotMatch(ui, /AuthMembership/, 'Server-only auth implementation must not enter the browser bundle.');
assert.doesNotMatch(ui, /https?:\/\//, 'No external service URL is permitted.');
assert.ok(ui.includes("openButton.textContent = 'Akun';"), 'The account entry must be visible in the app header.');
assert.ok(ui.includes("dialog.showModal()"), 'The account panel must use an accessible native dialog.');

assert.ok(ui.includes("hash.startsWith('#verify=')"), 'Email verification must be read from the URL fragment.');
assert.ok(ui.includes("fetch(API_ROOT + '/verify-email'"), 'Email verification must call the existing same-origin POST route.');
assert.ok(ui.includes('window.history.replaceState'), 'The one-time verification token must be removed from browser history before the request.');
assert.ok(ui.includes('JSON.stringify({ token })'), 'The verification token must be sent only in the POST JSON body.');
assert.ok(ui.includes('id="fcAuthVerifyConfirm"'), 'Email verification requires an explicit confirmation button.');
assert.ok(ui.includes("verifyConfirmButton.addEventListener('click'"), 'Only the confirmation button may submit the verification token.');
const verifyPrepareStart = ui.indexOf('function verifyEmailFromFragment()');
const verifySubmitStart = ui.indexOf('async function submitEmailVerification()', verifyPrepareStart);
assert.ok(verifyPrepareStart >= 0 && verifySubmitStart > verifyPrepareStart, 'Fragment preparation and explicit submission must be separate functions.');
assert.doesNotMatch(ui.slice(verifyPrepareStart, verifySubmitStart), /fetch\(API_ROOT \+ '\/verify-email'/, 'Page-load fragment handling must not POST the verification token.');


class MockElement {
  constructor(tagName, ownerDocument) {
    this.tagName = String(tagName).toUpperCase();
    this.ownerDocument = ownerDocument;
    this.children = [];
    this.attributes = Object.create(null);
    this.listeners = Object.create(null);
    this.dataset = Object.create(null);
    this.textContent = '';
    this.value = '';
    this.disabled = false;
    this.hidden = false;
    this.open = false;
    this.parentNode = null;
    this.id = '';
    this.className = '';
    this.minLength = 0;
    this.autocomplete = '';
    this.type = '';
    this.visibility = 'visible';
  }

  get firstChild() {
    return this.children[0] || null;
  }

  set innerHTML(value) {
    this._innerHTML = String(value);
    this.children = [];
    const matcher = /<([a-z][a-z0-9-]*)\b[^>]*\bid="([^"]+)"[^>]*>/gi;
    let match;
    while ((match = matcher.exec(this._innerHTML))) {
      const child = this.ownerDocument.createElement(match[1]);
      child.id = match[2];
      this.append(child);
    }
  }

  get innerHTML() {
    return this._innerHTML || '';
  }

  append(...nodes) {
    for (const node of nodes) {
      node.parentNode = this;
      this.children.push(node);
      this.ownerDocument.register(node);
    }
  }

  appendChild(node) {
    this.append(node);
    return node;
  }

  insertBefore(node, before) {
    node.parentNode = this;
    const index = before ? this.children.indexOf(before) : -1;
    if (index < 0) this.children.push(node);
    else this.children.splice(index, 0, node);
    this.ownerDocument.register(node);
    return node;
  }

  addEventListener(name, callback) {
    (this.listeners[name] ||= []).push(callback);
  }

  async dispatch(name, init = {}) {
    const event = {
      type: name,
      target: init.target || this,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      ...init
    };
    const callbacks = this.listeners[name] || [];
    await Promise.all(callbacks.map(callback => Promise.resolve(callback(event))));
    return event;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
  }

  getAttribute(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name)
      ? this.attributes[name]
      : null;
  }

  querySelector(selector) {
    if (!selector.startsWith('#')) return null;
    const wanted = selector.slice(1);
    const visit = node => {
      for (const child of node.children) {
        if (child.id === wanted) return child;
        const nested = visit(child);
        if (nested) return nested;
      }
      return null;
    };
    return visit(this);
  }

  querySelectorAll(selector) {
    if (!String(selector).includes('button:not([disabled])')) return [];
    const matches = [];
    const visit = node => {
      for (const child of node.children) {
        const tabIndex = child.getAttribute('tabindex');
        const eligible = ['BUTTON', 'INPUT', 'SELECT', 'TEXTAREA'].includes(child.tagName) ||
          (child.tagName === 'A' && child.getAttribute('href') !== null) ||
          (tabIndex !== null && tabIndex !== '-1');
        if (eligible && !child.disabled && child.getAttribute('disabled') === null) matches.push(child);
        visit(child);
      }
    };
    visit(this);
    return matches;
  }

  getClientRects() {
    return this.hidden ? [] : [{}];
  }

  showModal() {
    this.open = true;
  }

  close() {
    this.open = false;
    void this.dispatch('close');
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  reportValidity() {
    return true;
  }
}

class MockDocument {
  constructor() {
    this.elements = new Map();
    this.head = this.createElement('head');
    this.body = this.createElement('body');
    this.headerActions = this.createElement('div');
    this.voiceStatus = this.createElement('span');
    this.voiceStatus.id = 'voiceProviderStatus';
    this.headerActions.append(this.voiceStatus);
  }

  createElement(tagName) {
    return new MockElement(tagName, this);
  }

  register(node) {
    if (node.id) this.elements.set(node.id, node);
    for (const child of node.children) this.register(child);
  }

  getElementById(id) {
    return this.elements.get(id) || null;
  }

  querySelector(selector) {
    return selector === 'header.top .actions' ? this.headerActions : null;
  }
}

function renderAuthUi({
  secure = true,
  protocol = 'https:',
  fetchImpl,
  hash = '',
  pathname = '/',
  search = ''
} = {}) {
  const document = new MockDocument();
  const redirects = [];
  const historyCalls = [];
  const location = { protocol, hash, pathname, search, assign: url => redirects.push(url) };
  const history = {
    state: { qa: 'preserved' },
    replaceState(state, title, url) {
      historyCalls.push({ state, title, url });
      location.hash = '';
    }
  };
  const window = {
    isSecureContext: secure,
    location,
    history,
    getComputedStyle(element) {
      return { visibility: element.visibility || 'visible' };
    }
  };
  vm.runInNewContext(ui, {
    document,
    window,
    fetch: fetchImpl
  });
  return {
    document,
    window,
    historyCalls,
    openButton: document.getElementById('fcAuthOpen'),
    dialog: document.getElementById('fcAuthDialog'),
    status: document.getElementById('fcAuthStatus'),
    form: document.getElementById('fcAuthForm'),
    email: document.getElementById('fcAuthEmail'),
    password: document.getElementById('fcAuthPassword'),
    passwordHint: document.getElementById('fcAuthPasswordHint'),
    submit: document.getElementById('fcAuthSubmit'),
    loginTab: document.getElementById('fcAuthLoginTab'),
    registerTab: document.getElementById('fcAuthRegisterTab'),
    closeButton: document.getElementById('fcAuthClose'),
    googleButton: document.getElementById('fcAuthGoogle'),
    verifyButton: document.getElementById('fcAuthVerifyConfirm'),
    googleLinkPassword: document.getElementById('fcAuthGoogleLinkPassword'),
    googleLinkButton: document.getElementById('fcAuthGoogleLinkButton'),
    formView: document.getElementById('fcAuthFormView'),
    sessionView: document.getElementById('fcAuthSession'),
    sessionEmail: document.getElementById('fcAuthSessionEmail'),
    logoutButton: document.getElementById('fcAuthLogout'),
    redirects
  };
}

async function flushUiTasks() {
  await new Promise(resolve => setImmediate(resolve));
}

async function verifyAuthDialogFocusTrap() {
  const rendered = renderAuthUi({
    fetchImpl: async () => ({
      status: 503,
      ok: false,
      json: async () => ({ ok: false, code: 'BACKEND_DISABLED' })
    })
  });
  await rendered.openButton.dispatch('click');
  await flushUiTasks();
  assert.equal(rendered.dialog.open, true, 'Focus-trap test must exercise the open account dialog.');

  const dialog = rendered.dialog;
  const selector = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';
  for (const element of dialog.querySelectorAll(selector)) element.disabled = true;

  const first = rendered.document.createElement('button');
  first.id = 'qaFocusFirst';
  const middle = rendered.document.createElement('button');
  middle.id = 'qaFocusMiddle';
  const last = rendered.document.createElement('button');
  last.id = 'qaFocusLast';
  const hidden = rendered.document.createElement('button');
  hidden.id = 'qaFocusHidden';
  hidden.hidden = true;
  const disabled = rendered.document.createElement('button');
  disabled.id = 'qaFocusDisabled';
  disabled.disabled = true;
  const invisible = rendered.document.createElement('button');
  invisible.id = 'qaFocusInvisible';
  invisible.visibility = 'hidden';
  dialog.append(first, middle, last, hidden, disabled, invisible);

  const visibleFocusable = dialog.querySelectorAll(selector).filter(element =>
    !element.hidden &&
    element.getClientRects().length > 0 &&
    rendered.window.getComputedStyle(element).visibility !== 'hidden'
  );
  assert.deepEqual(
    visibleFocusable.map(element => element.id),
    ['qaFocusFirst', 'qaFocusMiddle', 'qaFocusLast'],
    'Only visible, enabled controls may define the focus-trap boundaries.'
  );

  first.focus();
  const backwards = await dialog.dispatch('keydown', { key: 'Tab', shiftKey: true });
  assert.equal(backwards.defaultPrevented, true, 'Shift+Tab on the first control must prevent leaving the dialog.');
  assert.equal(rendered.document.activeElement, last, 'Shift+Tab on the first control must wrap focus to the last.');

  last.focus();
  const forwards = await dialog.dispatch('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(forwards.defaultPrevented, true, 'Tab on the last control must prevent leaving the dialog.');
  assert.equal(rendered.document.activeElement, first, 'Tab on the last control must wrap focus to the first.');

  middle.focus();
  const forwardInside = await dialog.dispatch('keydown', { key: 'Tab', shiftKey: false });
  assert.equal(forwardInside.defaultPrevented, false, 'Tab between interior controls must retain native navigation.');
  assert.equal(rendered.document.activeElement, middle);
  const backwardInside = await dialog.dispatch('keydown', { key: 'Tab', shiftKey: true });
  assert.equal(backwardInside.defaultPrevented, false, 'Shift+Tab between interior controls must retain native navigation.');
  assert.equal(rendered.document.activeElement, middle);

  first.focus();
  const enter = await dialog.dispatch('keydown', { key: 'Enter', shiftKey: false });
  assert.equal(enter.defaultPrevented, false, 'Non-Tab keys must not be intercepted by the focus trap.');
}

async function verifyAuthUiDomInteractions() {
  const requests = [];
  const backendOffFetch = async (url, init) => {
    requests.push({ url, init });
    return {
      status: 503,
      ok: false,
      json: async () => ({ ok: false, code: 'BACKEND_DISABLED' })
    };
  };

  const secure = renderAuthUi({ fetchImpl: backendOffFetch });
  assert.ok(secure.openButton, 'Account button must be mounted in the header.');
  assert.ok(secure.dialog, 'Account dialog must be mounted in the document.');
  assert.equal(requests.length, 0, 'The UI must not contact the API before the user opens the dialog.');

  await secure.openButton.dispatch('click');
  await flushUiTasks();
  assert.equal(secure.dialog.open, true, 'Account button must open the dialog.');
  assert.equal(requests.length, 1, 'Opening the dialog performs one session check.');
  assert.equal(requests[0].url, '/api/v9/me', 'Session check must stay same-origin.');
  assert.equal(requests[0].init.method, 'GET');
  assert.equal(requests[0].init.credentials, 'same-origin');
  assert.match(secure.status.textContent, /Backend masih OFF/);
  assert.equal(secure.email.disabled, true, 'Email input remains disabled while backend is OFF.');
  assert.equal(secure.password.disabled, true, 'Password input remains disabled while backend is OFF.');
  assert.equal(secure.submit.disabled, true, 'Submit remains disabled while backend is OFF.');
  assert.ok(secure.googleButton, 'Google availability control remains visible in the account dialog.');
  assert.equal(secure.googleButton.disabled, true, 'Google sign-in must be disabled while backend is OFF.');
  assert.equal(secure.googleButton.textContent, 'Google tidak tersedia');
  assert.equal(secure.googleButton.getAttribute('aria-describedby'), 'fcAuthStatus');
  assert.equal(secure.sessionView.hidden, true, 'Unauthenticated users must not see the session panel.');

  await secure.registerTab.dispatch('click');
  assert.equal(secure.registerTab.getAttribute('aria-pressed'), 'true');
  assert.equal(secure.loginTab.getAttribute('aria-pressed'), 'false');
  assert.equal(secure.password.minLength, 12);
  assert.match(secure.passwordHint.textContent, /12–72 byte/);
  assert.equal(secure.submit.textContent, 'Buat akun Free');
  assert.equal(secure.submit.disabled, true, 'Changing tabs must not enable an unavailable backend.');

  await secure.form.dispatch('submit');
  assert.equal(requests.length, 1, 'A disabled form must not send credentials.');
  await secure.googleButton.dispatch('click');
  await flushUiTasks();
  assert.equal(requests.length, 1, 'Backend OFF must not query Google status or start OAuth.');
  assert.match(secure.status.textContent, /Backend masih OFF/);
  assert.equal(secure.redirects.length, 0, 'Backend OFF must never start OAuth navigation or fabricate a session.');
  assert.ok(requests.every(request => request.url.startsWith('/api/v9/')), 'No external endpoint may be called by browser code.');

  await secure.closeButton.dispatch('click');
  assert.equal(secure.dialog.open, false, 'Close button must close the dialog.');
  assert.equal(secure.document.activeElement, secure.openButton, 'Focus must return to the account button.');

  const insecureRequests = [];
  const insecure = renderAuthUi({
    secure: false,
    protocol: 'http:',
    fetchImpl: async (url, init) => {
      insecureRequests.push({ url, init });
      throw new Error('HTTP must not reach the account API.');
    }
  });
  await insecure.openButton.dispatch('click');
  await flushUiTasks();
  assert.equal(insecure.dialog.open, true);
  assert.equal(insecureRequests.length, 0, 'HTTP must be rejected before GET /me.');
  assert.match(insecure.status.textContent, /hanya tersedia melalui HTTPS/);
  assert.equal(insecure.email.disabled, true);
  assert.equal(insecure.password.disabled, true);
  assert.equal(insecure.googleButton.disabled, true, 'Google sign-in must be disabled on HTTP.');
  await insecure.googleButton.dispatch('click');
  assert.equal(insecureRequests.length, 0, 'HTTP must never query Google status or start OAuth.');
  await insecure.form.dispatch('submit');
  assert.equal(insecureRequests.length, 0, 'HTTP must never send login/register credentials.');

  const linkRequests = [];
  const authenticatedFetch = async (url, init) => {
    linkRequests.push({ url, init });
    if (url === '/api/v9/me') {
      return {
        status: 200,
        ok: true,
        json: async () => ({
          ok: true,
          user: { email: 'linked-user@example.test' },
          membership: { tier: 'free' },
          csrfToken: 'csrf-test-token'
        })
      };
    }
    if (url === '/api/v9/auth/google/link/start') {
      return {
        status: 200,
        ok: true,
        json: async () => ({
          ok: true,
          authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth?state=qa'
        })
      };
    }
    return { status: 503, ok: false, json: async () => ({ ok: false, code: 'BACKEND_DISABLED' }) };
  };
  const authenticated = renderAuthUi({ fetchImpl: authenticatedFetch });
  await authenticated.openButton.dispatch('click');
  await flushUiTasks();
  assert.equal(authenticated.googleLinkButton.disabled, false, 'An authenticated HTTPS session may start explicit account linking.');
  authenticated.googleLinkPassword.value = 'LinkPass12345';
  await authenticated.googleLinkButton.dispatch('click');
  await flushUiTasks();
  const linkRequest = linkRequests.find(request => request.url === '/api/v9/auth/google/link/start');
  assert.ok(linkRequest, 'Account linking must call the authenticated V9 route.');
  assert.equal(linkRequest.init.method, 'POST');
  assert.equal(linkRequest.init.credentials, 'same-origin');
  assert.equal(linkRequest.init.headers['X-CSRF-Token'], 'csrf-test-token');
  assert.deepEqual(JSON.parse(linkRequest.init.body), { password: 'LinkPass12345' });
  assert.deepEqual(authenticated.redirects, ['https://accounts.google.com/o/oauth2/v2/auth?state=qa']);
  assert.equal(authenticated.googleLinkPassword.value, '', 'Re-entered password is cleared after the link request.');

  console.log('V10 login UI DOM-interaction checks passed (mock DOM; not a real-browser certification).');
}

async function verifyV9LoginAndRegistrationFlow() {
  const requests = [];
  const fetchImpl = async (url, init = {}) => {
    requests.push({ url, init });
    if (url === '/api/v9/me') {
      return { status: 401, ok: false, json: async () => ({ ok: false, code: 'UNAUTHENTICATED' }) };
    }
    if (url === '/api/v9/login') {
      return {
        status: 200,
        ok: true,
        json: async () => ({
          ok: true,
          user: { email: 'member@example.test' },
          membership: { tier: 'free' },
          csrfToken: 'v9-csrf-token'
        })
      };
    }
    if (url === '/api/v9/logout') {
      return { status: 200, ok: true, json: async () => ({ ok: true, status: 'logged_out' }) };
    }
    if (url === '/api/v9/register') {
      return {
        status: 202,
        ok: true,
        json: async () => ({
          ok: true,
          status: 'verification_pending',
          message: 'If this address can be verified, instructions will be sent.'
        })
      };
    }
    return { status: 503, ok: false, json: async () => ({ ok: false, code: 'BACKEND_DISABLED' }) };
  };

  const ui = renderAuthUi({ fetchImpl });
  await ui.openButton.dispatch('click');
  await flushUiTasks();
  assert.equal(ui.email.disabled, false, 'A V9 UNAUTHENTICATED response enables the account form on HTTPS.');
  assert.equal(ui.password.disabled, false);
  assert.equal(requests[0].url, '/api/v9/me');

  ui.email.value = 'member@example.test';
  ui.password.value = 'CorrectPass12345';
  await ui.form.dispatch('submit');
  await flushUiTasks();
  const login = requests.find(request => request.url === '/api/v9/login');
  assert.ok(login, 'Login form must call the existing V9 login route.');
  assert.equal(login.init.method, 'POST');
  assert.equal(login.init.credentials, 'same-origin');
  assert.deepEqual(JSON.parse(login.init.body), {
    email: 'member@example.test',
    password: 'CorrectPass12345'
  });
  assert.equal(ui.formView.hidden, true, 'Successful V9 login displays the authenticated session view.');
  assert.equal(ui.sessionView.hidden, false);
  assert.equal(ui.sessionEmail.textContent, 'member@example.test');

  await ui.logoutButton.dispatch('click');
  await flushUiTasks();
  const logout = requests.find(request => request.url === '/api/v9/logout');
  assert.ok(logout, 'Logout must call the existing V9 logout route.');
  assert.equal(logout.init.method, 'POST');
  assert.equal(logout.init.headers['X-CSRF-Token'], 'v9-csrf-token');
  assert.equal(ui.formView.hidden, false, 'Successful logout returns to the login form.');
  assert.equal(ui.sessionView.hidden, true);

  await ui.registerTab.dispatch('click');
  ui.email.value = 'new-member@example.test';
  ui.password.value = 'NewMemberPass123';
  await ui.form.dispatch('submit');
  await flushUiTasks();
  const register = requests.find(request => request.url === '/api/v9/register');
  assert.ok(register, 'Registration form must call the existing V9 register route.');
  assert.equal(register.init.method, 'POST');
  assert.deepEqual(JSON.parse(register.init.body), {
    email: 'new-member@example.test',
    password: 'NewMemberPass123'
  });
  assert.match(ui.status.textContent, /Permintaan diterima/);
  assert.match(ui.status.textContent, /email terverifikasi/);
  assert.equal(ui.formView.hidden, false);
  assert.equal(ui.sessionView.hidden, true, 'HTTP 202 verification-pending must never fabricate a login session.');
  assert.equal(ui.submit.textContent, 'Masuk', 'After pending registration the dialog returns to login mode.');

  console.log('V9 login/register/logout integration checks passed (same-origin API contract mocks; backend remains OFF).');
}


async function verifyForgedGoogleLinkedQuery() {
  const disabledRequests = [];
  const disabled = renderAuthUi({
    search: '?google=linked',
    fetchImpl: async (url, init = {}) => {
      disabledRequests.push({ url, init });
      return {
        status: 503,
        ok: false,
        json: async () => ({ ok: false, code: 'BACKEND_DISABLED' })
      };
    }
  });
  await disabled.openButton.dispatch('click');
  await flushUiTasks();
  assert.deepEqual(disabledRequests.map(request => request.url), ['/api/v9/me']);
  assert.match(disabled.status.textContent, /Backend masih OFF/);
  assert.doesNotMatch(disabled.status.textContent, /Akun Google berhasil dihubungkan/);

  const authenticatedRequests = [];
  const authenticated = renderAuthUi({
    search: '?google=linked',
    fetchImpl: async (url, init = {}) => {
      authenticatedRequests.push({ url, init });
      if (url === '/api/v9/me') {
        return {
          status: 200,
          ok: true,
          json: async () => ({
            ok: true,
            user: { email: 'member@example.test' },
            membership: { tier: 'free' },
            csrfToken: 'csrf-test-token'
          })
        };
      }
      throw new Error('A forged query must not trigger a Google-link request.');
    }
  });
  await authenticated.openButton.dispatch('click');
  await flushUiTasks();
  assert.deepEqual(authenticatedRequests.map(request => request.url), ['/api/v9/me']);
  assert.match(authenticated.status.textContent, /Sesi akun aktif/);
  assert.doesNotMatch(authenticated.status.textContent, /Akun Google berhasil dihubungkan/);

  for (const search of ['?return=/account?google=linked', '?google=linkedish', '?google%3Dlinked']) {
    const variantRequests = [];
    const variant = renderAuthUi({
      search,
      fetchImpl: async (url, init = {}) => {
        variantRequests.push({ url, init });
        return { status: 401, ok: false, json: async () => ({ ok: false, code: 'UNAUTHENTICATED' }) };
      }
    });
    await variant.openButton.dispatch('click');
    await flushUiTasks();
    assert.deepEqual(variantRequests.map(request => request.url), ['/api/v9/me']);
    assert.doesNotMatch(variant.status.textContent, /Akun Google berhasil dihubungkan/);
  }

  console.log('Forged Google-linked query regression checks passed (backend OFF and authenticated session without server link state).');
}

async function verifyEmailFragmentFlow() {
  const token = 'a'.repeat(64);
  const successRequests = [];
  let resolveSuccess;
  const successResponse = new Promise(resolve => { resolveSuccess = resolve; });
  const success = renderAuthUi({
    hash: '#verify=' + token,
    pathname: '/account',
    search: '?source=email',
    fetchImpl: async (url, init = {}) => {
      successRequests.push({ url, init });
      return successResponse;
    }
  });
  await flushUiTasks();
  assert.equal(successRequests.length, 0, 'Page load must never consume an email verification token.');
  assert.equal(success.verifyButton.hidden, false, 'A valid token must show an explicit confirmation action.');
  assert.equal(success.verifyButton.disabled, false);
  assert.equal(success.formView.hidden, true, 'The confirmation view replaces the login form while a token is pending.');
  assert.equal(success.dialog.open, true);
  assert.match(success.status.textContent, /Klik tombol "Verifikasi email"/);
  assert.deepEqual(success.historyCalls.map(call => ({ title: call.title, url: call.url })), [
    { title: '', url: '/account?source=email' }
  ], 'The fragment token must be removed before any request while preserving path and query.');
  assert.equal(success.window.location.hash, '');

  const firstClick = success.verifyButton.dispatch('click');
  const duplicateClick = success.verifyButton.dispatch('click');
  await Promise.all([firstClick, duplicateClick]);
  await flushUiTasks();
  assert.equal(successRequests.length, 1, 'Only one verification POST may be in flight after duplicate clicks.');
  assert.equal(successRequests[0].url, '/api/v9/verify-email');
  assert.equal(successRequests[0].init.method, 'POST');
  assert.equal(successRequests[0].init.credentials, 'same-origin');
  assert.equal(successRequests[0].init.cache, 'no-store');
  assert.equal(successRequests[0].init.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(successRequests[0].init.body), { token });
  resolveSuccess({
    status: 200,
    ok: true,
    json: async () => ({ ok: true, status: 'verified' })
  });
  await flushUiTasks();
  assert.equal(success.verifyButton.hidden, true);
  assert.equal(success.formView.hidden, false);
  assert.equal(success.sessionView.hidden, true, 'Email verification must not create a login session.');
  assert.match(success.status.textContent, /Email berhasil diverifikasi/);
  assert.doesNotMatch(success.status.textContent, new RegExp(token));

  const failureRequests = [];
  const failure = renderAuthUi({
    hash: '#verify=' + token,
    fetchImpl: async (url, init = {}) => {
      failureRequests.push({ url, init });
      return {
        status: 400,
        ok: false,
        json: async () => ({ ok: false, code: 'VERIFICATION_INVALID' })
      };
    }
  });
  await flushUiTasks();
  assert.equal(failureRequests.length, 0, 'An expired or replayed token must not be consumed on page load.');
  await failure.verifyButton.dispatch('click');
  await flushUiTasks();
  assert.equal(failureRequests.length, 1, 'The explicit confirmation action submits an invalid token once.');
  assert.match(failure.status.textContent, /tidak valid atau kedaluwarsa/);
  assert.equal(failure.verifyButton.hidden, true);
  assert.equal(failure.window.location.hash, '');
  assert.equal(failure.historyCalls.length, 1);
  assert.doesNotMatch(failure.status.textContent, new RegExp(token));

  let invalidFetches = 0;
  const invalid = renderAuthUi({
    hash: '#verify=not-a-token',
    fetchImpl: async () => { invalidFetches += 1; throw new Error('Invalid token must not be sent.'); }
  });
  await flushUiTasks();
  assert.equal(invalidFetches, 0, 'Malformed tokens must be rejected before network access.');
  assert.equal(invalid.verifyButton.hidden, true);
  assert.equal(invalid.window.location.hash, '');
  assert.equal(invalid.historyCalls.length, 1);
  assert.match(invalid.status.textContent, /tidak valid/);

  let emptyFetches = 0;
  const empty = renderAuthUi({
    hash: '#verify=',
    fetchImpl: async () => { emptyFetches += 1; throw new Error('Empty token must not be sent.'); }
  });
  await flushUiTasks();
  assert.equal(emptyFetches, 0, 'An empty verification token must not be sent.');
  assert.equal(empty.verifyButton.hidden, true);
  assert.equal(empty.window.location.hash, '');
  assert.equal(empty.historyCalls.length, 1);
  assert.match(empty.status.textContent, /tidak valid/);

  let disabledFetches = 0;
  const disabled = renderAuthUi({
    hash: '#verify=' + token,
    fetchImpl: async () => {
      disabledFetches += 1;
      return { status: 503, ok: false, json: async () => ({ ok: false, code: 'BACKEND_DISABLED' }) };
    }
  });
  await flushUiTasks();
  assert.equal(disabledFetches, 0, 'Backend OFF must not be contacted before explicit confirmation.');
  assert.equal(disabled.verifyButton.hidden, false);
  await disabled.verifyButton.dispatch('click');
  await flushUiTasks();
  assert.equal(disabledFetches, 1);
  assert.match(disabled.status.textContent, /Backend masih OFF/);
  assert.doesNotMatch(disabled.status.textContent, /Email berhasil diverifikasi/);
  assert.equal(disabled.verifyButton.hidden, false, 'A transient OFF response keeps the explicit retry action available.');

  let insecureFetches = 0;
  const insecure = renderAuthUi({
    secure: false,
    protocol: 'http:',
    hash: '#verify=' + token,
    fetchImpl: async () => { insecureFetches += 1; throw new Error('HTTP must not send verification tokens.'); }
  });
  await flushUiTasks();
  assert.equal(insecureFetches, 0, 'Verification tokens must never be sent over HTTP.');
  assert.equal(insecure.verifyButton.hidden, true);
  assert.equal(insecure.window.location.hash, '');
  assert.match(insecure.status.textContent, /HTTPS/);

  let networkFetches = 0;
  const networkFailure = renderAuthUi({
    hash: '#verify=' + token,
    fetchImpl: async () => {
      networkFetches += 1;
      throw new Error('network unavailable');
    }
  });
  await flushUiTasks();
  assert.equal(networkFetches, 0);
  await networkFailure.verifyButton.dispatch('click');
  await flushUiTasks();
  assert.equal(networkFetches, 1);
  assert.match(networkFailure.status.textContent, /belum dapat dipastikan/);
  assert.doesNotMatch(networkFailure.status.textContent, /Email berhasil diverifikasi/);
  assert.equal(networkFailure.verifyButton.hidden, false);

  console.log('V9 email verification confirmation checks passed (zero POST on load, one same-origin no-store POST on explicit click, duplicate-click guard, invalid/OFF/HTTP/network fail-closed; backend remains OFF).');
}
(async () => {
  await verifyForgedGoogleLinkedQuery();
  await verifyEmailFragmentFlow();
  await verifyAuthDialogFocusTrap();
  await verifyAuthUiDomInteractions();
  await verifyV9LoginAndRegistrationFlow();
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
