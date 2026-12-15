'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const ROOT = path.resolve(__dirname, '../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const readme = read('deploy/cpanel/README.md');
const ht = read('deploy/cpanel/public_html/.htaccess');
const config = read('deploy/cpanel/config.env.example');
const dist = read('dist/index.html');
const provider = read('v8/voice-provider.js');
const status = read('v8/voice-provider-status.js');

test('exact four-file static manifest; no config template upload', () => {
  const rows = readme.split(/\r?\n/).filter(x => /^\|\s*[1-4]\s*\|/.test(x)).map(x => {
    const c = x.split('|').map(y => y.trim());
    return [c[2].replaceAll(String.fromCharCode(96), ''), c[3].replaceAll(String.fromCharCode(96), '')];
  });
  assert.deepEqual(rows, [
    ['dist/index.html', '<DOCROOT>/index.html'],
    ['v8/voice-provider.js', '<DOCROOT>/v8/voice-provider.js'],
    ['v8/voice-provider-status.js', '<DOCROOT>/v8/voice-provider-status.js'],
    ['deploy/cpanel/public_html/.htaccess', '<DOCROOT>/.htaccess']
  ]);
  assert.match(readme, /Package type: \*\*static-only\*\*/);
  assert.ok(readme.includes('develop@5e3d0b8849febcf3c4665511aab9644e51a338c8'));
  assert.ok(readme.includes('deploy/cpanel/config.env.example'));
  assert.match(readme, /not an upload item/);
});

test('pinned package baseline excludes login #119 and speech preview #117; current bundle has no server secrets', () => {
  const baseline = execFileSync('git', ['show', '5e3d0b8849febcf3c4665511aab9644e51a338c8:dist/index.html'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  assert.doesNotMatch(baseline, /fcAuthDialog|fcAuthOpen|fc-v9-auth-ui|\/api\/v9\/(?:login|register)|fcBrowserSpeechPlay/);
  assert.doesNotMatch(dist, /FC_GOOGLE_CLIENT_SECRET|FC_SESSION_SECRET|FC_V9_DB_PASSWORD/);
  assert.match(dist, /src=["']\.\.\/v8\/voice-provider\.js["']/);
  assert.match(dist, /src=["']\.\.\/v8\/voice-provider-status\.js["']/);
});

test('provider dependencies are hard-disabled and do not call network APIs', () => {
  assert.match(provider, /status: 'disabled'/);
  assert.match(provider, /connection: 'not_connected'/);
  assert.match(provider, /enabled: false/);
  assert.match(provider, /reason: 'VOICE_PROVIDER_DISABLED'/);
  assert.match(status, /providerStatus\.status !== 'disabled'/);
  assert.doesNotMatch(provider, /\bfetch\s*\(|XMLHttpRequest|WebSocket|EventSource/);
});

test('Apache rules protect dotfiles, server/API paths and PHP without blocking required assets', () => {
  assert.match(ht, /Options -Indexes/);
  assert.match(ht, /RewriteRule \^\\\.well-known/);
  assert.match(ht, /RewriteRule \(\^\|\/\)\\\.\(\?!well-known/);
  assert.ok(ht.includes('RewriteRule \\.php$ - [F,L,NC]'));
  assert.ok(ht.includes('RewriteRule ^(?:api|backend|server|qa'));
  assert.match(ht, /FilesMatch/);
  const blocked = /^(?:api|backend|server|qa|tests|reports|docs|src|tools|\.github|\.git|node_modules|vendor)(?:\/|$)/i;
  const sensitive = /(^\.|.*\.(?:env|ini|log|sql|bak|old|orig|example|md|ya?ml|toml|sh|pem|key|crt))$/i;
  for (const asset of ['index.html', 'v8/voice-provider.js', 'v8/voice-provider-status.js']) {
    assert.equal(blocked.test(asset), false);
    assert.equal(/\.php$/i.test(asset), false);
    assert.equal(sensitive.test(asset.split('/').pop()), false);
  }
  assert.equal(blocked.test('api/v9/index.php'), true);
  assert.equal(blocked.test('server/v9/provider-config.php'), true);
  assert.equal(sensitive.test('.env'), true);
  assert.equal(sensitive.test('config.env.example'), true);
});

test('HTTPS redirect stays disabled until verified TLS and README states the condition', () => {
  assert.match(readme, /TLS status is not verified by this PR/);
  assert.match(readme, /Only after TLS is verified/);
  const active = ht.split(/\r?\n/).filter(x => !x.trim().startsWith('#') && /RewriteCond\s+%\{HTTPS\}/.test(x));
  assert.equal(active.length, 0);
  assert.match(ht, /^#\s+RewriteCond %\{HTTPS\} !=on$/m);
});

test('config template is placeholder-only and install steps match the manifest', () => {
  assert.match(config, /REFERENCE ONLY — NOT USED BY THE STATIC-ONLY PACKAGE/);
  assert.match(config, /DO NOT UPLOAD/);
  assert.match(config, /FC_V9_DB_PASSWORD=SET_ONLY_IN_SERVER_ENV/);
  assert.match(config, /FC_SESSION_SECRET=GENERATE_RANDOM_VALUE_AT_LEAST_32_BYTES/);
  assert.match(config, /FRAMECRAFT_V9_PROVIDER_API_KEY=$/m);
  assert.match(readme, /## Short cPanel install procedure/);
  assert.match(readme, /upload exactly the four manifest files/);
  assert.match(readme, /Backend, Paid API and Provider remain \*\*OFF\*\*/);
  assert.match(readme, /NO NOSE remains REVIEW_REQUIRED/);
});
