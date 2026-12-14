'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const entrypoints = [
  '../../index.html',
  '../../dist/index.html'
];

function bindingFor(entrypoint) {
  const html = fs.readFileSync(path.join(__dirname, entrypoint), 'utf8');
  const openTag = '<script id="voiceProviderStatusBinding">';
  const start = html.indexOf(openTag);
  const end = start < 0 ? -1 : html.indexOf('</script>', start);
  assert.ok(start >= 0 && end > start, entrypoint + ' must include the voice status binding');
  return html.slice(start + openTag.length, end);
}

function renderStatus(binding, provider) {
  const element = {
    textContent: '',
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
  };
  vm.runInNewContext(binding, {
    document: {
      getElementById(id) {
        return id === 'voiceProviderStatus' ? element : null;
      }
    },
    window: { FramecraftVoiceProvider: provider }
  });
  return element;
}

for (const entrypoint of entrypoints) {
  test(entrypoint + ' contains one status-only UI indicator', () => {
    const html = fs.readFileSync(path.join(__dirname, entrypoint), 'utf8');
    assert.equal((html.match(/id="voiceProviderStatus"/g) || []).length, 1);
    assert.equal((html.match(/id="voiceProviderStatusBinding"/g) || []).length, 1);
    assert.ok(html.includes('Suara: status unavailable · not connected'));
  });
}

test('valid provider state renders disabled and not connected', () => {
  const element = renderStatus(bindingFor(entrypoints[0]), {
    getStatus() {
      return {
        status: 'disabled',
        connection: 'not_connected',
        enabled: false,
        connected: false,
        available: false
      };
    }
  });

  assert.equal(element.textContent, 'Suara: disabled · not_connected');
  assert.equal(element.attributes['data-state'], 'disabled');
});

test('missing provider fails closed to unavailable and not connected', () => {
  const element = renderStatus(bindingFor(entrypoints[0]), undefined);
  assert.equal(element.textContent, 'Suara: unavailable · not connected');
  assert.equal(element.attributes['data-state'], 'unavailable');
});

test('unexpected enabled provider state is never presented as disabled', () => {
  const element = renderStatus(bindingFor(entrypoints[0]), {
    getStatus() {
      return {
        status: 'connected',
        connection: 'connected',
        enabled: true,
        connected: true,
        available: true
      };
    }
  });

  assert.equal(element.textContent, 'Suara: unavailable · not connected');
  assert.equal(element.attributes['data-state'], 'unavailable');
});

test('provider status exceptions fail closed', () => {
  const element = renderStatus(bindingFor(entrypoints[0]), {
    getStatus() {
      throw new Error('status unavailable');
    }
  });

  assert.equal(element.textContent, 'Suara: unavailable · not connected');
  assert.equal(element.attributes['data-state'], 'unavailable');
});
