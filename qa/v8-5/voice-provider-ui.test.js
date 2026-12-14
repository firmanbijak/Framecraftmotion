'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const entrypoints = [
  { path: '../../index.html', statusScript: 'v8/voice-provider-status.js' },
  { path: '../../dist/index.html', statusScript: '../v8/voice-provider-status.js' }
];
const statusSource = fs.readFileSync(
  path.join(__dirname, '../../v8/voice-provider-status.js'),
  'utf8'
);

function bindingFor(entrypoint) {
  const html = fs.readFileSync(path.join(__dirname, entrypoint.path), 'utf8');
  const scriptTag = '<script src="' + entrypoint.statusScript + '"></script>';
  const providerTag = entrypoint.statusScript.startsWith('../')
    ? '<script src="../v8/voice-provider.js"></script>'
    : '<script src="v8/voice-provider.js"></script>';
  assert.ok(html.includes(scriptTag), entrypoint.path + ' must load the external voice status binding');
  assert.ok(html.indexOf(providerTag) < html.indexOf(scriptTag),
    entrypoint.path + ' must load the disabled provider shell before the status binding');
  assert.equal((html.match(/id="voiceProviderStatusBinding"/g) || []).length, 0,
    entrypoint.path + ' must not add a second inline application script');
  return statusSource;
}

function renderStatus(binding, provider) {
  const element = {
    textContent: '',
    attributes: {},
    setAttribute(name, value) {
      this.attributes[name] = value;
    }
  };
  const document = {
    getElementById(id) {
      return id === 'voiceProviderStatus' ? element : null;
    }
  };
  vm.runInNewContext(binding, {
    window: { FramecraftVoiceProvider: provider, document }
  });
  return element;
}

for (const entrypoint of entrypoints) {
  test(entrypoint.path + ' contains one status-only UI indicator', () => {
    const html = fs.readFileSync(path.join(__dirname, entrypoint.path), 'utf8');
    assert.equal((html.match(/id="voiceProviderStatus"/g) || []).length, 1);
    assert.ok(html.includes('Suara: status unavailable · not connected'));
    bindingFor(entrypoint);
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
