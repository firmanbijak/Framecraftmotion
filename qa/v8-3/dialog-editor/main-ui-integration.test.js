'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../../..');
const HTML = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('main workflow mounts the V8-3 editor inside the Scenes & Batch page', () => {
  const sceneStart = HTML.indexOf('data-page="3"');
  const sceneEnd = HTML.indexOf('data-page="4"', sceneStart);
  const mount = '<div id="fc-dialog-editor"></div>';
  const mountPosition = HTML.indexOf(mount);

  assert.ok(sceneStart >= 0 && sceneEnd > sceneStart, 'Scenes & Batch page must exist');
  assert.ok(mountPosition > sceneStart && mountPosition < sceneEnd,
    'V8-3 mount must be inside Scenes & Batch, not a detached page');
  assert.equal(HTML.split('id="fc-dialog-editor"').length - 1, 1,
    'there must be exactly one mount point');
});

test('main UI loads the existing V8-3 module after the mount point', () => {
  const mountPosition = HTML.indexOf('<div id="fc-dialog-editor"></div>');
  const scriptTag = '<script src="js/dialog-editor.js" defer></script>';
  const scriptPosition = HTML.indexOf(scriptTag);

  assert.ok(scriptPosition > mountPosition, 'deferred module load follows the mount markup');
  assert.equal(HTML.split('src="js/dialog-editor.js"').length - 1, 1,
    'the existing editor module must be loaded exactly once');
});

test('main UI describes the editor as page-memory-only and not project persistence', () => {
  const start = HTML.indexOf('<section class="section panel fc-dialog-integration">');
  const end = HTML.indexOf('</section>', start);
  assert.ok(start >= 0 && end > start, 'integration panel must exist');
  const panel = HTML.slice(start, end);

  assert.match(panel, /memori halaman/i);
  assert.match(panel, /tidak ditulis ke proyek/i);
  assert.doesNotMatch(panel, /fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|api[_-]?key|checkout|payment/i);
});

test('main UI keeps NO NOSE and Character DNA authority out of this editor mount', () => {
  const start = HTML.indexOf('<section class="section panel fc-dialog-integration">');
  const end = HTML.indexOf('</section>', start);
  const panel = HTML.slice(start, end);
  assert.match(panel, /V8-3/);
  assert.doesNotMatch(panel, /resolveCharacterRef|Character DNA asset|NO NOSE.*APPROVED/i);
});
