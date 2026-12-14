'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const canonical = fs.readFileSync(path.join(root, 'js/dialog-editor.js'), 'utf8');
const marker = '<script data-fc-dialog-editor="v8-3">\n';
const start = html.indexOf(marker);
const end = start < 0 ? -1 : html.indexOf('</script>', start + marker.length);
const embedded = start < 0 || end < 0 ? null : html.slice(start + marker.length, end);
test('main wizard exposes the seventh V8-3 dialog step', () => {
  assert.ok(html.includes("['Editor dialog','Percakapan dua karakter'"));
  assert.ok(html.includes('data-page="6"'));
  assert.ok(html.includes('clamp(n,0,6)'));
  assert.ok(html.includes("LANGKAH ${String(n+1).padStart(2,'0')} / 07"));
  assert.ok(html.includes('else if(uxStep===6)goStep(5)'));
});
test('the V8-3 editor mount is inside the new main-UI page', () => {
  const pageStart = html.indexOf('<div class="step-page page-dialog-editor" data-page="6"');
  const pageEnd = html.indexOf('<div class="wizard-footer">', pageStart);
  const page = pageStart < 0 || pageEnd < 0 ? '' : html.slice(pageStart, pageEnd);
  assert.ok(page.length > 0, 'V8-3 page should be present in the wizard');
  assert.ok(page.includes('id="fc-dialog-editor"'));
  assert.ok(page.includes('tidak mengubah proyek'));
  assert.ok(page.includes('Belum ada penyimpanan proyek'));
});
test('main application script closes before the embedded V8-3 module', () => {
  const appScriptStart = html.lastIndexOf('<script>', start);
  const appScriptClose = html.lastIndexOf('</script>', start);
  assert.ok(appScriptStart >= 0 && appScriptClose > appScriptStart, 'main application script must close before the V8-3 script');
});
test('main UI embeds the exact canonical V8-3 module', () => {
  assert.ok(embedded !== null, 'inline module marker and closing script should exist');
  assert.equal(embedded, canonical);
  assert.equal((html.match(/data-fc-dialog-editor="v8-3"/g) || []).length, 1);
  assert.equal(html.includes('<script src="js/dialog-editor.js"'), false);
});
test('the embedded editor keeps the existing fail-closed policy', () => {
  assert.ok(embedded.includes("m20Authority: 'DENY_ALL'"));
  assert.ok(embedded.includes("noNose: 'REVIEW_REQUIRED'"));
  assert.ok(embedded.includes("storage: 'MEMORY_ONLY'"));
  assert.ok(embedded.includes('MAX_TURNS = 500'));
  assert.ok(embedded.includes('MAX_LINE_TEXT = 2000'));
});
test('the editor module has no network, clipboard, or persistence path', () => {
  for (const forbidden of ['fetch(', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'sendBeacon', 'localStorage', 'sessionStorage', 'navigator.clipboard']) {
    assert.equal(canonical.includes(forbidden), false, 'unexpected capability: ' + forbidden);
  }
  assert.equal(/payment|billing|provider|apiKey/i.test(canonical), false);
});
test('host styling is scoped to the editor and supports narrow screens', () => {
  assert.ok(html.includes('<style id="fc-v8-dialog-host">'));
  assert.ok(html.includes('#fc-dialog-editor .fc-dialog-speakers'));
  assert.ok(html.includes('@media(max-width:560px){#fc-dialog-editor'));
});
