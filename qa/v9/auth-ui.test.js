'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const ui = fs.readFileSync('js/auth-ui.js', 'utf8');
const bundle = fs.readFileSync('dist/index.html', 'utf8');
const assembler = fs.readFileSync('tools/assemble-v6-s1.py', 'utf8');

assert.ok(assembler.includes('AUTH_UI_SOURCE'), 'Assembler must include the login UI source pack.');
assert.ok(bundle.includes(ui.trim()), 'Generated static bundle must contain the exact login UI source.');
assert.ok(bundle.includes('FC_V10_AUTH_UI'), 'Generated bundle must identify the login UI module.');
assert.ok(ui.includes("const API_ROOT = '/api/v9';"), 'Only the same-origin V9 API is allowed.');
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
assert.ok(ui.includes('apiReady = false'), 'Account actions must default to disabled.');
assert.ok(ui.includes("if (typeof document === 'undefined') return;"), 'The browser UI must not execute in non-DOM QA runtimes.');
assert.ok(ui.includes('Login belum aktif. Backend masih OFF'), 'Disabled backend must be shown honestly.');
assert.doesNotMatch(ui, /\b(localStorage|sessionStorage|Authorization)\b/, 'No browser token storage or bearer header.');
assert.doesNotMatch(ui, /AuthMembership/, 'Server-only auth implementation must not enter the browser bundle.');
assert.doesNotMatch(ui, /https?:\/\//, 'No external service URL is permitted.');
assert.ok(ui.includes("openButton.textContent = 'Akun';"), 'The account entry must be visible in the app header.');
assert.ok(ui.includes("dialog.showModal()"), 'The account panel must use an accessible native dialog.');

console.log('V10 login UI static checks passed.');
