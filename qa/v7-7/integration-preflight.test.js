'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const preflight = require('./integration-preflight');
const report = preflight.createReport(preflight.ROOT);
const DNA = require('../../js/character-model.js');

function matchesWorkflowPathFilter(filter, target) {
  return filter.endsWith('/**') ? target.startsWith(filter.slice(0, -2)) : target === filter;
}

test('official Python assembler ORDER assignment is parsed', () => {
  const source = fs.readFileSync(path.join(preflight.ROOT, 'tools/assemble-v6-s1.py'), 'utf8');
  const entries = preflight.parseAssemblerOrder(source);
  assert.ok(entries.length > 0);
  assert.equal(entries.filter(entry => entry.path === 'js/character-model.js').length, 1);
});

test('M20 exposes the canonical DNA and project-reference surface', () => {
  assert.equal(report.m20.status, 'AVAILABLE');
  assert.deepEqual(report.m20.missing, []);
  assert.equal(report.m20.compatibility, 'unavailable');
  assert.equal(report.m20.limitsStatus, 'PROPOSED_NOT_RATIFIED');
  assert.equal(report.m20.noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(report.m20.noNoseStatusOk, true);
  assert.equal(report.m20.authorityStatus, 'DENIED');
});

test('assembler ORDER consumes every source-pack byte exactly', () => {
  assert.equal(report.sourcePacks.ok, true,
    JSON.stringify(report.sourcePacks.files.filter(file => file.status !== 'MATCH'), null, 2));
});

test('official assembler rebuild is byte-identical to committed distribution', () => {
  assert.equal(report.assemblerParity.ok, true, JSON.stringify(report.assemblerParity));
  assert.equal(report.assemblerParity.committedBytes, report.assemblerParity.rebuiltBytes);
});

test('missing upstream modules remain BLOCKED and never become acceptance PASS', () => {
  assert.equal(report.acceptanceStatus, 'NOT_RUN');
  assert.notEqual(report.status, 'PASS');
  assert.equal(report.safety.noNose, 'REVIEW_REQUIRED');
  assert.equal(report.safety.paidProvider, 'OFF');
  assert.equal(report.safety.writesPerformed, false);
  assert.equal(report.safety.upstreamBranchCodeImported, false);
  const incomplete = report.modules.filter(module => module.status !== 'REGISTERED');
  if (incomplete.length) {
    assert.equal(report.status, 'BLOCKED');
    assert.ok(report.blockers.length > 0);
  } else {
    assert.equal(report.status, 'READY_FOR_E2E_NOT_ACCEPTANCE');
  }
});

test('14-step user journey stays blocked/not-run until real modules are integrated', () => {
  assert.equal(report.journey.length, 14);
  assert.ok(report.journey.every(step =>
    step.acceptance === 'NOT_RUN' &&
    ['BLOCKED_MISSING_MODULES', 'NOT_RUN'].includes(step.status)
  ));
  assert.ok(report.journey.some(step => step.status === 'BLOCKED_MISSING_MODULES'));
});

test('registered module requires file, IDENTITY, assembler entry, source global and one dist global', () => {
  const m20 = report.modules.find(module => module.id === 'M20');
  assert.equal(m20.status, 'REGISTERED');
  assert.ok(m20.identityVersion);
  assert.ok(m20.assemblerEntries > 0);
  assert.equal(m20.sourceExportsExpectedGlobal, true);
  assert.equal(m20.distributionSymbols, 1);
  for (const module of report.modules.filter(item => item.status === 'MISSING_UPSTREAM')) {
    assert.equal(module.identityVersion, null);
    assert.equal(module.assemblerEntries, 0);
    assert.equal(module.distributionSymbols, null);
    assert.equal(module.sourceExportsExpectedGlobal, null);
  }
});


function characterAsset(id, owner = 'qa-owner', assetVersion = 1) {
  return {
    format: 'framecraft.character', schemaVersion: 1, id, assetVersion,
    name: 'V7-7 QA Character ' + id,
    sourceClass: 'personal', owner, namespace: 'personal:' + owner,
    license: { id: 'custom-license', version: '1', reference: 'license:custom-v1' },
    dna: {
      silhouette: 'Rounded head, compact torso, tapered limbs',
      proportions: { headToBody: 3.2, torsoToLegs: 0.8, shoulderToHip: 1.1, armToTorso: 0.9 },
      anatomy: {
        hands: 'Hands with clear palm structure',
        fingers: 'Five fingers per hand',
        wrists: 'Continuous narrow wrists'
      },
      face: {
        eyes: 'Large expressive eyes',
        eyebrows: 'Soft curved brows',
        mouth: 'Small expressive mouth',
        expressionNotes: 'No additional facial protrusion'
      },
      clothingAccessories: ['Blue jacket', 'Simple boots'],
      palette: ['#123456', '#ABCDEF'],
      personality: 'Curious and thoughtful',
      actingStyle: 'Eye-led gestures with deliberate holds',
      poses: ['Neutral standing', 'Three-quarter turn'],
      expressions: ['Calm', 'Surprised'],
      references: []
    },
    rig: {
      id: 'rig-2d-basic', version: 1, type: '2d articulated',
      contractVersion: '2d-rig/1',
      parameters: { arm_bend: 0.5, hand_mode: 'five-finger' }
    },
    dependencies: []
  };
}

test('module API probe recognizes merged M20-M22 contracts and leaves M24 unspecified', () => {
  const api = report.apiReports;
  for (const id of ['M20', 'M21', 'M22']) {
    assert.equal(api.find(item => item.id === id).status, 'API_SURFACE_PRESENT', id);
    assert.equal(api.find(item => item.id === id).contractStatus, 'MERGED_BASELINE', id);
  }
  assert.equal(api.find(item => item.id === 'M21').binding, 'COMMONJS_MODULE_EXPORT');
  assert.equal(api.find(item => item.id === 'M21').freezeStrategy, 'CAPTURED_M21_FREEZE_HELPER');
  assert.equal(api.find(item => item.id === 'M22').binding, 'UMD_GLOBAL');
  assert.equal(api.find(item => item.id === 'M22').freezeStrategy, 'CAPTURED_FREEZE_HELPER');
  for (const id of ['M23', 'M25']) {
    const apiReport = api.find(item => item.id === id);
    const module = preflight.MODULES.find(item => item.id === id);
    const presentOnHead = fs.existsSync(path.join(preflight.ROOT, module.path));
    assert.equal(apiReport.status === 'MISSING_UPSTREAM', !presentOnHead, id);
    assert.equal(apiReport.contractStatus, 'OBSERVED_CANDIDATE_SURFACE', id);
    if (presentOnHead) {
      assert.notEqual(report.modules.find(item => item.id === id).status, 'REGISTERED', id);
    }
  }
  const m24 = api.find(item => item.id === 'M24');
  const m24Module = preflight.MODULES.find(item => item.id === 'M24');
  const m24PresentOnHead = fs.existsSync(path.join(preflight.ROOT, m24Module.path));
  assert.equal(m24.status, m24PresentOnHead ? 'CONTRACT_UNSPECIFIED' : 'MISSING_UPSTREAM');
  assert.equal(m24.contractStatus, 'UNSPECIFIED');
  assert.deepEqual(m24.required, []);
});

test('unmerged M23/M25 candidate APIs never gain registration without Scans remapping', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-upstream-candidates-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    for (const id of ['M23', 'M25']) {
      const module = preflight.MODULES.find(item => item.id === id);
      const methods = preflight.API_CONTRACTS[id].map(name => name + '() {}').join(', ');
      const source = [
        '(function (root, factory) {',
        '  const api = factory();',
        '  root.' + module.candidateGlobal + ' = api;',
        '})(globalThis, function () {',
        '  return Object.freeze({ ' + methods + ' });',
        '});',
        ''
      ].join('\n');
      fs.writeFileSync(path.join(root, module.path), source);
    }

    const identity = new Map([
      ['js/character-library.js', '1'],
      ['js/character-portability.js', '1']
    ]);
    const entries = [
      { path: 'js/character-library.js', bytes: 1 },
      { path: 'js/character-portability.js', bytes: 1 }
    ];
    const distribution = [
      'root.FramecraftCharacterLibrary = api;',
      'root.FramecraftCharacterPortability = api;'
    ].join('\n');
    const apiReports = preflight.inspectModuleApis(root);
    const modules = preflight.inspectModules(root, identity, entries, distribution, apiReports);

    for (const id of ['M23', 'M25']) {
      const api = apiReports.find(item => item.id === id);
      const module = modules.find(item => item.id === id);
      assert.equal(api.status, 'API_SURFACE_PRESENT', id);
      assert.equal(api.contractStatus, 'OBSERVED_CANDIDATE_SURFACE', id);
      assert.equal(module.upstreamState, 'NOT_MERGED', id);
      assert.equal(module.registrationAuthority, 'POST_MERGE_SCANS_REMAP', id);
      assert.equal(module.status, 'SCANS_REMAP_REQUIRED', id);
    }
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('merged M21/M22 files are accounted but not registered without Scans remapping', () => {
  for (const id of ['M21', 'M22']) {
    const module = report.modules.find(item => item.id === id);
    assert.equal(module.upstreamState, 'MERGED_BASELINE');
    assert.equal(module.status, 'SCANS_REMAP_REQUIRED');
    assert.ok(module.identityVersion);
    assert.equal(module.assemblerEntries, 1);
    assert.equal(module.distributionSymbols, null);
    assert.equal(module.sourceExportsExpectedGlobal, null);
  }
});

test('merged M21 panel exposes the immutable candidate handoff consumed by M22', () => {
  const studio = fs.readFileSync(path.join(preflight.ROOT, 'js/character-studio.js'), 'utf8');
  const preview = fs.readFileSync(path.join(preflight.ROOT, 'js/character-preview.js'), 'utf8');
  const shell = fs.readFileSync(path.join(preflight.ROOT, 'src/index.html'), 'utf8');
  assert.match(shell, /id=["']characterStudioMount["']/);
  assert.match(studio, /getPreviewCandidate:\s*session\.getPreviewCandidate/);
  assert.match(studio, /const PANEL_HOST_PROPERTY = ['"]FramecraftCharacterStudioPanel['"]/);
  assert.match(studio, /function publishPanel\(host,\s*panel\)/);
  assert.match(studio, /const newDescriptor = createObject\(null\)/);
  assert.match(studio, /newDescriptor\.value = panel/);
  assert.match(studio, /intrinsicObjectDefineProperty\(host,\s*PANEL_HOST_PROPERTY,\s*newDescriptor\)/);
  assert.match(studio, /const published = ownDescriptor\(host,\s*PANEL_HOST_PROPERTY\)/);
  assert.match(studio, /descriptorHasValue\(published\)\s*&&\s*published\.value === panel/);
  assert.match(studio, /publishPanel\(host,\s*panel\)/);
  assert.doesNotMatch(studio, /FramecraftCharacterStudioPanel\s*=\s*panel/);
  assert.match(preview, /FramecraftCharacterStudioPanel/);
  assert.match(preview, /getPreviewCandidate/);
  assert.match(preview, /assetJSON/);
});


test('candidate API inspection reads only a public UMD export and never executes candidate code', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-static-api-'));
  const marker = '__framecraft_v77_candidate_was_executed__';
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    delete globalThis[marker];
    fs.writeFileSync(
      path.join(root, 'js/character-studio.js'),
      [
        '(function (root, factory) {',
        '  const api = factory();',
        '  root.FramecraftCharacterStudio = api;',
        '})(globalThis, function () {',
        '  globalThis.' + marker + ' = true;',
        '  return Object.freeze({ buildPrompt, createSession, mount });',
        '});',
        ''
      ].join('\n')
    );
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_SURFACE_PRESENT');
    assert.equal(globalThis[marker], undefined);
  } finally {
    delete globalThis[marker];
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe accepts M22 captured Object.freeze helper but rejects an identity lookalike', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-freeze-helper-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-preview.js'), [
      '(function (root, factory) {',
      '  const api = factory(root);',
      '  root.FramecraftCharacterPreview = api;',
      '})(globalThis, function (root) {',
      '  const NativeObject = Object;',
      '  const NativeReflect = Reflect;',
      '  const objectFreezeMethod = NativeObject.freeze;',
      '  const reflectApply = NativeReflect.apply;',
      '  function invoke(method, receiver, args) { return reflectApply(method, receiver, args); }',
      '  function freezeValue(value) { return invoke(objectFreezeMethod, NativeObject, [value]); }',
      '  const api = freezeValue({ createController, mount });',
      '  return api;',
      '});'
    ].join(String.fromCharCode(10)));
    const accepted = preflight.inspectModuleApis(root).find(item => item.id === 'M22');
    assert.equal(accepted.status, 'API_SURFACE_PRESENT');
    assert.equal(accepted.binding, 'UMD_GLOBAL');
    assert.equal(accepted.freezeStrategy, 'CAPTURED_FREEZE_HELPER');

    fs.writeFileSync(path.join(root, 'js/character-preview.js'), [
      '(function (root, factory) {',
      '  const api = factory(root);',
      '  root.FramecraftCharacterPreview = api;',
      '})(globalThis, function (root) {',
      '  function freezeValue(value) { return value; }',
      '  const api = freezeValue({ createController, mount });',
      '  return api;',
      '});'
    ].join(String.fromCharCode(10)));
    const rejected = preflight.inspectModuleApis(root).find(item => item.id === 'M22');
    assert.equal(rejected.status, 'API_EXPORT_NOT_FOUND');
    assert.equal(rejected.binding, 'UMD_GLOBAL');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe accepts M21 captured native freeze and rejects lookalikes', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m21-freeze-helper-'));
  const file = path.join(root, 'js/character-studio.js');
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(file, [
      '(function (root, factory) {',
      '  const api = factory(root);',
      "  if (typeof module !== 'undefined' && module.exports) module.exports = api;",
      '})(globalThis, function (root) {',
      '  function nativeFunctionMatches(candidate, expectedName, expectedLength) {',
      '    try {',
      "      if (!intrinsicFunctionSource || typeof candidate !== 'function') return false;",
      "      const nameDescriptor = ownDescriptor(candidate, 'name');",
      "      const lengthDescriptor = ownDescriptor(candidate, 'length');",
      '      if (!descriptorHasValue(nameDescriptor) || !descriptorHasValue(lengthDescriptor)) return false;',
      '      return nameDescriptor.value === expectedName &&',
      '        lengthDescriptor.value === expectedLength &&',
      "        intrinsicFunctionSource(candidate) === 'function ' + expectedName + '() { [native code] }';",
      '    } catch (_) { return false; }',
      '  }',
      "  const objectConstructorTrusted = nativeFunctionMatches(Object, 'Object', 1);",
      '  let intrinsicObjectFreeze = null;',
      '  try {',
      '    if (objectConstructorTrusted) {',
      "      const freezeDescriptor = ownDescriptor(Object, 'freeze');",
      "      if (freezeDescriptor && descriptorHasValue(freezeDescriptor) && nativeFunctionMatches(freezeDescriptor.value, 'freeze', 1)) {",
      '        intrinsicObjectFreeze = freezeDescriptor.value;',
      '      }',
      '    }',
      '  } catch (_) { intrinsicObjectFreeze = null; }',
      '  function freezeValue(value) {',
      "    if (typeof intrinsicObjectFreeze !== 'function') throw new Error('unavailable');",
      '    return intrinsicObjectFreeze(value);',
      '  }',
      '  return freezeValue({ buildPrompt, createSession, mount });',
      '});'
    ].join(String.fromCharCode(10)));

    const accepted = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(accepted.status, 'API_SURFACE_PRESENT');
    assert.equal(accepted.binding, 'COMMONJS_MODULE_EXPORT');
    assert.equal(accepted.freezeStrategy, 'CAPTURED_M21_FREEZE_HELPER');

    fs.writeFileSync(file, [
      '(function (root, factory) {',
      '  const api = factory(root);',
      "  if (typeof module !== 'undefined' && module.exports) module.exports = api;",
      '})(globalThis, function (root) {',
      '  function nativeFunctionMatches() { return true; }',
      "  const objectConstructorTrusted = nativeFunctionMatches(Object, 'Object', 1);",
      '  let intrinsicObjectFreeze = Object.freeze;',
      '  function freezeValue(value) { return intrinsicObjectFreeze(value); }',
      '  return freezeValue({ buildPrompt, createSession, mount });',
      '});'
    ].join(String.fromCharCode(10)));

    const rejected = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(rejected.status, 'API_EXPORT_NOT_FOUND');
    assert.equal(rejected.binding, 'COMMONJS_MODULE_EXPORT');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe ignores comments, strings and nested object properties', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-decoys-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
      '(globalThis, function () {',
      '  return Object.freeze({',
      '    nested: { buildPrompt },',
      '    createSession,',
      "    note: 'mount'",
      '  });',
      '});'
    ].join('\n'));
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_INCOMPLETE');
    assert.deepEqual(m21.missing, ['buildPrompt', 'mount']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe recognizes direct method, quoted and shorthand export keys', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-keys-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'js/character-studio.js'),
      [
        '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
        '(globalThis, function () {',
        '  return Object.freeze({ buildPrompt() {}, "createSession": function () {}, mount });',
        '});'
      ].join('\n')
    );
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_SURFACE_PRESENT');
    assert.deepEqual(m21.missing, []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('static API probe rejects accessor-backed required exports', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-accessor-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
      '(globalThis, function () {',
      '  return Object.freeze({',
      '    get buildPrompt() { return function () {}; },',
      '    createSession, mount',
      '  });',
      '});'
    ].join('\n'));
    const api = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(api.status, 'API_UNSAFE_PROPERTIES');
    assert.deepEqual(api.missing, ['buildPrompt']);
    assert.equal(api.unsafeProperties, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe rejects duplicate required keys whose later accessor overrides data', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-duplicate-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
      '(globalThis, function () {',
      '  return Object.freeze({',
      '    buildPrompt, createSession, mount,',
      '    get buildPrompt() { return function () {}; }',
      '  });',
      '});'
    ].join('\n'));
    const api = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(api.status, 'API_UNSAFE_PROPERTIES');
    assert.deepEqual(api.missing, ['buildPrompt']);
    assert.equal(api.unsafeProperties, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe rejects computed and spread properties that can conceal API overrides', () => {
  for (const extra of ['...extra', '[dynamicName]: extra']) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-dynamic-'));
    try {
      fs.mkdirSync(path.join(root, 'js'), { recursive: true });
      fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
        '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
        '(globalThis, function () {',
        '  return Object.freeze({ buildPrompt, createSession, mount, ' + extra + ' });',
        '});'
      ].join('\n'));
      const api = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
      assert.equal(api.status, 'API_UNSAFE_PROPERTIES');
      assert.equal(api.unsafeProperties, true);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('static API probe ignores frozen-object lookalikes in comments, strings and regex literals', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-marker-decoys-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '// return Object.freeze({ buildPrompt, createSession, mount });',
      'const quoted = "return Object.freeze({ buildPrompt, createSession, mount })";',
      'const pattern = /return Object\\\\.freeze\\\\(\\\\{ buildPrompt, createSession, mount \\\\}\\\\)/;'
    ].join('\n'));
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_EXPORT_NOT_FOUND');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('static API probe reads const api Object.freeze exports from the opening brace', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-const-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(
      path.join(root, 'js/character-studio.js'),
      [
        '(function (root, factory) {',
        '  const api = factory();',
        '  root.FramecraftCharacterStudio = api;',
        '})(globalThis, function () {',
        '  const api = Object.freeze({ buildPrompt, "createSession": function () {}, mount });',
        '  return api;',
        '});'
      ].join('\n')
    );
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_SURFACE_PRESENT');
    assert.deepEqual(m21.missing, []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('nested helper return is not mistaken for the exported API object', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-api-nested-return-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '(function (root, factory) { const api = factory(); root.FramecraftCharacterStudio = api; })',
      '(globalThis, function () {',
      '  function helper() {',
      '    return Object.freeze({ buildPrompt, createSession, mount });',
      '  }',
      '  return Object.freeze({ helper });',
      '});'
    ].join('\n'));
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_INCOMPLETE');
    assert.deepEqual(m21.missing, ['buildPrompt', 'createSession', 'mount']);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('duplicate IDENTITY paths are rejected instead of silently overwritten', () => {
  assert.throws(
    () => preflight.parseIdentity('js/one.js — v1\njs/one.js — v2'),
    /Duplicate IDENTITY entry/
  );
});

test('duplicate assembler registration is rejected even when the source global exists', () => {
  const identitySource = fs.readFileSync(path.join(preflight.ROOT, 'IDENTITY.txt'), 'utf8');
  const assemblerSource = fs.readFileSync(path.join(preflight.ROOT, 'tools/assemble-v6-s1.py'), 'utf8');
  const distribution = fs.readFileSync(path.join(preflight.ROOT, 'dist/index.html'), 'utf8');
  const entries = preflight.parseAssemblerOrder(assemblerSource);
  entries.push({ path: 'js/character-model.js', bytes: 0 });
  const modules = preflight.inspectModules(
    preflight.ROOT, preflight.parseIdentity(identitySource), entries, distribution, report.apiReports
  );
  assert.equal(modules.find(item => item.id === 'M20').status, 'DUPLICATE_ASSEMBLER_REGISTRATION');
});

test('a present upstream module cannot pass registration before Scans remaps its merged contract', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-contract-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), 'module.exports = Object.freeze({ buildPrompt, createSession, mount });');
    const modules = preflight.inspectModules(
      root,
      new Map([['js/character-studio.js', '1']]),
      [{ path: 'js/character-studio.js', bytes: 1 }],
      '',
      report.apiReports
    );
    const m21 = modules.find(item => item.id === 'M21');
    assert.equal(m21.status, 'SCANS_REMAP_REQUIRED');
    assert.equal(m21.registrationAuthority, 'POST_MERGE_SCANS_REMAP');
    assert.equal(m21.sourceExportsExpectedGlobal, null);
    assert.equal(m21.distributionSymbols, null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('dependency and classic-script order stays NOT MAPPED while observed assembler order is informational', () => {
  assert.equal(report.dependencyOrder.status, 'NOT_MAPPED');
  assert.match(report.dependencyOrder.source, /Scans post-merge/);
  assert.deepEqual(report.dependencyOrder.observedAssemblerOrder.map(item => item.id), ['M20', 'M21', 'M22', 'M23', 'M24']);
  assert.ok(report.blockers.some(item => item.includes('dependency/classic-script order map')));
});

test('M20 probe rejects unsafe candidate-tree shapes before policy calls', () => {
  const fixtures = [
    {
      name: 'root accessor',
      setup: [
        'const candidate = {};',
        "Object.defineProperty(candidate, 'dna', { enumerable: true, get() { throw new Error('root candidate getter invoked'); } });"
      ]
    },
    {
      name: 'nested accessor',
      setup: [
        'const candidate = { dna: {} };',
        "Object.defineProperty(candidate.dna, 'face', { enumerable: true, get() { throw new Error('nested candidate getter invoked'); } });"
      ]
    },
    {
      name: 'nested Proxy',
      setup: [
        "const candidate = { dna: new Proxy({}, {",
        "  getOwnPropertyDescriptor() { throw new Error('candidate Proxy descriptor trap invoked'); },",
        "  ownKeys() { throw new Error('candidate Proxy ownKeys trap invoked'); },",
        "  getPrototypeOf() { throw new Error('candidate Proxy prototype trap invoked'); }",
        '}) };'
      ]
    },
    {
      name: 'symbol key',
      setup: [
        'const candidate = { dna: {} };',
        "candidate.dna[Symbol('hidden')] = 'unsafe';"
      ]
    },
    {
      name: 'symbol value',
      setup: [
        'const candidate = { dna: {} };',
        "candidate.dna.marker = Symbol('unsafe');"
      ]
    },
    {
      name: 'custom prototype',
      setup: [
        'const candidate = { dna: {} };',
        'Object.setPrototypeOf(candidate.dna, { inherited: true });'
      ]
    },
    {
      name: 'Date instance',
      setup: [
        'const candidate = { dna: { date: new Date(0) } };'
      ]
    },
    {
      name: 'non-enumerable data property',
      setup: [
        'const candidate = { dna: {} };',
        "Object.defineProperty(candidate.dna, 'hidden', { value: true, enumerable: false });"
      ]
    },
    {
      name: 'sparse array',
      setup: [
        'const candidate = { dna: {} };',
        'candidate.dna.references = new Array(1);'
      ]
    },
    {
      name: 'extended array',
      setup: [
        'const candidate = { dna: {} };',
        "candidate.dna.references = [1]; candidate.dna.references.extra = 'unsafe';"
      ]
    },
    {
      name: 'oversized array',
      setup: [
        'const candidate = { dna: {} };',
        'candidate.dna.references = new Array(10001);'
      ]
    },
    {
      name: 'non-finite numbers',
      setup: [
        'const candidate = { dna: { nan: Number.NaN, infinity: Number.POSITIVE_INFINITY } };'
      ]
    },
    {
      name: 'function value',
      setup: [
        'const candidate = { dna: { transform() {} } };'
      ]
    },
    {
      name: 'bigint value',
      setup: [
        'const candidate = { dna: { amount: 1n } };'
      ]
    },
    {
      name: 'cycle',
      setup: [
        'const candidate = { dna: {} };',
        'candidate.dna.self = candidate.dna;'
      ]
    },
    {
      name: 'repeated reference',
      setup: [
        "const shared = { label: 'shared' };",
        'const candidate = { dna: { first: shared, second: shared } };'
      ]
    },
    {
      name: 'excessive depth',
      setup: [
        'const candidate = { dna: {} };',
        'let cursor = candidate.dna;',
        'for (let depth = 0; depth < 66; depth += 1) { cursor.next = {}; cursor = cursor.next; }'
      ]
    },
    {
      name: 'excessive property count',
      setup: [
        'const candidate = { dna: {} };',
        "for (let index = 0; index < 10001; index += 1) candidate.dna['property' + index] = index;"
      ]
    }
  ];

  for (const fixture of fixtures) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-candidate-tree-'));
    try {
      fs.mkdirSync(path.join(root, 'js'), { recursive: true });
      const source = [
        "'use strict';",
        ...fixture.setup,
        'module.exports = {',
        '  parse() {}, validate() { return candidate; }, serialize() {},',
        "  authorize() { throw new Error('authority must not run for unsafe candidate data'); },",
        '  createProjectReference() {}, normalizeProjectContract() {},',
        '  validateProjectContract() {}, resolveProjectReference() {},',
        "  noNoseStatus() { throw new Error('NO NOSE method must not run for unsafe candidate data'); },",
        "  compatibility: 'unavailable', limitsStatus: 'PROPOSED_NOT_RATIFIED'",
        '};',
        ''
      ].join('\n');
      fs.writeFileSync(path.join(root, 'js/character-model.js'), source);
      const result = preflight.inspectM20(root);
      assert.equal(result.status, 'PROBE_FAILED', fixture.name);
      assert.equal(result.noNoseStatus, 'UNAVAILABLE', fixture.name);
      assert.equal(result.authorityStatus, 'UNVERIFIED', fixture.name);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('M20 probe accepts null-prototype data while preserving deny-only policy', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-null-prototype-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    const source = [
      "'use strict';",
      'const candidate = Object.create(null);',
      'candidate.dna = Object.create(null);',
      "candidate.dna.label = 'plain data';",
      'module.exports = {',
      '  parse() {}, validate() { return candidate; }, serialize() {},',
      "  authorize() { return { allowed: false, status: 'authority-unavailable', reason: 'authority withheld' }; },",
      '  createProjectReference() {}, normalizeProjectContract() {},',
      '  validateProjectContract() {}, resolveProjectReference() {},',
      "  noNoseStatus() { return { status: 'REVIEW_REQUIRED', reason: 'visual review remains required' }; },",
      "  compatibility: 'unavailable', limitsStatus: 'PROPOSED_NOT_RATIFIED'",
      '};',
      ''
    ].join('\n');
    fs.writeFileSync(path.join(root, 'js/character-model.js'), source);
    const result = preflight.inspectM20(root);
    assert.equal(result.status, 'AVAILABLE');
    assert.equal(result.noNoseStatus, 'REVIEW_REQUIRED');
    assert.equal(result.noNoseStatusOk, true);
    assert.equal(result.authorityStatus, 'DENIED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
test('M20 NO NOSE probe reads the real method result and detects policy drift', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-drift-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-model.js'), [
      'module.exports = {',
      '  parse() {}, validate() { return {}; }, serialize() {},',
      '  authorize() { return { allowed: false, status: "authority-unavailable", reason: "authority withheld" }; },',
      '  createProjectReference() {}, normalizeProjectContract() {},',
      '  validateProjectContract() {}, resolveProjectReference() {},',
      '  noNoseStatus() { return { status: "PASS", reason: "test-only drift" }; },',
      '  compatibility: "unavailable", limitsStatus: "PROPOSED_NOT_RATIFIED"',
      '};',
      ''
    ].join('\n'));
    const result = preflight.inspectM20(root);
    assert.equal(result.noNoseStatus, 'PASS');
    assert.equal(result.noNoseStatusOk, false);
    assert.equal(result.authorityStatus, 'DENIED');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('M20 access authority stays denied and NO NOSE stays REVIEW_REQUIRED', () => {
  const candidate = DNA.validate(JSON.stringify(characterAsset('char_v7_7_authority')));
  assert.equal(DNA.noNoseStatus(candidate).status, 'REVIEW_REQUIRED');
  for (const action of ['read', 'use', 'modify', 'revise', 'delete']) {
    const result = DNA.authorize(candidate, action);
    assert.equal(result.allowed, false, action);
    assert.equal(result.status, 'authority-unavailable', action);
  }
  const reference = DNA.createProjectReference(candidate);
  assert.equal(DNA.resolveProjectReference(reference).status, 'unavailable');
  assert.equal(DNA.compatibility, 'unavailable');
  assert.equal(DNA.limitsStatus, 'PROPOSED_NOT_RATIFIED');
});

test('M20 project references preserve exact versions and reject silent version substitution', () => {
  const versionOne = DNA.validate(JSON.stringify(characterAsset('char_v7_7_pin', 'qa-owner', 1)));
  const versionTwo = DNA.validate(JSON.stringify(characterAsset('char_v7_7_pin', 'qa-owner', 2)));
  const referenceOne = DNA.createProjectReference(versionOne);
  assert.equal(referenceOne.id, 'char_v7_7_pin');
  assert.equal(referenceOne.assetVersion, 1);

  const project = DNA.addCharacterReference('{}', versionOne);
  assert.equal(project.characterRefs[0].assetVersion, 1);
  assert.throws(
    () => DNA.addCharacterReference(JSON.stringify(project), versionTwo),
    /already pins this character ID/
  );

  const pairForVersionTwo = DNA.createComposition(versionTwo, 'livingtoon-classic@2');
  assert.throws(
    () => DNA.normalizeProjectContract(JSON.stringify({
      characterRefs: [referenceOne],
      characterStylePairs: [pairForVersionTwo]
    })),
    /missing or unpinned character version/
  );
  assert.equal(DNA.normalizeProjectContract('{}'), null);
});

test('workflow path filters cover every assembler source and preflight input', () => {
  const expectedFilters = [
    'qa/v7-7/**',
    '.github/workflows/v7-7-integration-preflight.yml',
    'IDENTITY.txt',
    'dist/index.html',
    'src/**',
    'css/**',
    'js/**',
    'v8/dialogue-model.js',
    'tools/assemble-v6-s1.py'
  ];
  assert.deepEqual(preflight.WORKFLOW_PATH_FILTERS, expectedFilters);
  const workflow = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const actualFilters = workflow.split(/\r?\n/)
    .map(line => line.match(/^      - '(.+)'$/))
    .filter(Boolean)
    .map(match => match[1]);
  assert.deepEqual(actualFilters, expectedFilters);
  const assembler = fs.readFileSync(path.join(preflight.ROOT, 'tools/assemble-v6-s1.py'), 'utf8');
  const sourcePaths = preflight.parseAssemblerOrder(assembler).map(entry => entry.path);
  const requiredInputs = new Set([
    ...sourcePaths,
    ...preflight.MODULES.map(module => module.path),
    'IDENTITY.txt',
    'dist/index.html',
    'tools/assemble-v6-s1.py'
  ]);
  for (const target of requiredInputs) {
    assert.equal(
      expectedFilters.some(filter => matchesWorkflowPathFilter(filter, target)),
      true,
      'workflow path filters omit preflight input: ' + target
    );
  }
});

test('V7-7 workflow is SHA-pinned, least-privilege and exact-head only', () => {
  assert.equal(report.workflow.ok, true, JSON.stringify(report.workflow, null, 2));
  assert.equal(report.workflow.status, 'SAFE');
  assert.deepEqual(report.workflow.permissions, ['contents: read']);
  assert.equal(report.workflow.actions.length, 3);
  assert.ok(report.workflow.actions.every(action => action.pinned));
});

test('workflow inspector fails closed on mutable actions, write permissions, credential persistence and non-PR triggers', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-workflow-policy-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const source = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8')
      .replace('actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683', 'actions/checkout@v4')
      .replace('contents: read', 'contents: write')
      .replace('persist-credentials: false', 'persist-credentials: true')
      .replace('  pull_request:', '  push:');
    fs.writeFileSync(workflowPath, source);
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.includes('full-SHA')));
    assert.ok(result.errors.some(error => error.includes('contents: read')));
    assert.ok(result.errors.some(error => error.includes('credential persistence')));
    assert.ok(result.errors.some(error => error.includes('only on pull_request')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('workflow inspector rejects job-level permission overrides', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-job-permissions-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
    const source = original.replace(
      '  integration-preflight:\n    name:',
      '  integration-preflight:\n    permissions:\n      contents: write\n    name:'
    );
    assert.notEqual(source, original, 'test fixture must inject a job-level permission override');
    fs.writeFileSync(workflowPath, source);
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.includes('per-job permission overrides')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('workflow inspector rejects duplicate top-level trigger declarations', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-duplicate-triggers-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
    fs.writeFileSync(workflowPath, original + '\non:\n  push:\n    branches: [main]\n');
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.includes('exactly one top-level on: block')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('workflow inspector rejects extra jobs and unreviewed steps', () => {
  const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const cases = [
    {
      source: original.replace(
        '      - name: Set up Node',
        '      - run: echo unreviewed\n      - name: Set up Node'
      ),
      expected: 'exactly the four reviewed steps'
    },
    {
      source: original.replace(
        'jobs:\n  integration-preflight:',
        'jobs:\n  unreviewed:\n    runs-on: ubuntu-latest\n    steps: []\n  integration-preflight:'
      ),
      expected: 'exactly the reviewed integration-preflight job'
    }
  ];
  for (const fixture of cases) {
    assert.notEqual(fixture.source, original, 'fixture must modify the workflow');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-workflow-extra-'));
    try {
      const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
      fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
      fs.writeFileSync(workflowPath, fixture.source);
      const result = preflight.inspectWorkflow(root);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some(error => error.includes(fixture.expected)), result.errors.join('\\n'));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('workflow inspector rejects inline extra jobs, trigger events and paths', () => {
  const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const cases = [
    {
      source: original.replace('  pull_request:\n', '  push: {}\n  pull_request:\n'),
      expected: 'only on pull_request'
    },
    {
      source: original.replace('  integration-preflight:\n', '  unreviewed: { runs-on: ubuntu-latest, steps: [] }\n  integration-preflight:\n'),
      expected: 'exactly the reviewed integration-preflight job'
    },
    {
      source: original.replace(
        "      - '.github/workflows/v7-7-integration-preflight.yml'",
        "      - '.github/workflows/v7-7-integration-preflight.yml'\n      - '**'"
      ),
      expected: 'preflight inputs'
    },
    {
      source: original.replace("      - 'js/**'\n", ''),
      expected: 'preflight inputs'
    },
    {
      source: original.replace('  group: v7-7-preflight-${{ github.event.pull_request.number }}', '  group: shared'),
      expected: 'PR-scoped group'
    }
  ];
  for (const fixture of cases) {
    assert.notEqual(fixture.source, original, 'fixture must modify the workflow');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-inline-workflow-'));
    try {
      const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
      fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
      fs.writeFileSync(workflowPath, fixture.source);
      const result = preflight.inspectWorkflow(root);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some(error => error.includes(fixture.expected)), result.errors.join('\\n'));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});
test('workflow inspector rejects unreviewed job and step properties', () => {
  const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const cases = [
    {
      source: original.replace(
        '    runs-on: ubuntu-latest',
        '    runs-on: ubuntu-latest\n    env:\n      UNREVIEWED: value'
      ),
      expected: 'job must contain only'
    },
    {
      source: original.replace(
        '      - name: Set up Node\n        uses:',
        '      - name: Set up Node\n        env:\n          UNREVIEWED: value\n        uses:'
      ),
      expected: 'has unreviewed properties'
    },
    {
      source: original.replace("          node-version: '22'", "          node-version: '24'"),
      expected: 'Node 22 runtime input'
    },
    {
      source: original.replace('    runs-on: ubuntu-latest', '    runs-on: self-hosted'),
      expected: 'runner must be ubuntu-latest'
    },
    {
      source: original.replace('    timeout-minutes: 5', '    timeout-minutes: 10'),
      expected: 'timeout must be exactly five minutes'
    },
    {
      source: original.replace('          ref: ${{ github.event.pull_request.head.sha }}', '          ref: develop'),
      expected: 'exact PR-head inputs'
    }
  ];
  for (const fixture of cases) {
    assert.notEqual(fixture.source, original, 'fixture must modify the workflow');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-workflow-properties-'));
    try {
      const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
      fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
      fs.writeFileSync(workflowPath, fixture.source);
      const result = preflight.inspectWorkflow(root);
      assert.equal(result.ok, false);
      assert.ok(result.errors.some(error => error.includes(fixture.expected)), result.errors.join('\\n'));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('workflow inspector rejects extra commands in the exact-head shell block', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-workflow-extra-command-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
    const source = original.replace(
      '          node --test qa/v7-7/integration-preflight.test.js',
      '          echo unreviewed\n          node --test qa/v7-7/integration-preflight.test.js'
    );
    assert.notEqual(source, original, 'fixture must add an unreviewed shell command');
    fs.writeFileSync(workflowPath, source);
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.includes('only the reviewed exact-head preflight commands')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('static API probe ignores regex literals after control-flow and block boundaries', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-control-regex-decoy-'));
  try {
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-studio.js'), [
      '(function () {',
      '  if (true) /root\\.FramecraftCharacterStudio = api; return Object\\.freeze\\(\\{ buildPrompt, createSession, mount \\}\\);/.test("condition-decoy");',
      '  if (false) {} else /root\\.FramecraftCharacterStudio = api; return Object\\.freeze\\(\\{ buildPrompt, createSession, mount \\}\\);/.test("else-decoy");',
      '  do /root\\.FramecraftCharacterStudio = api; return Object\\.freeze\\(\\{ buildPrompt, createSession, mount \\}\\);/.test("do-decoy"); while (false);',
      '  if (true) {} /root\\.FramecraftCharacterStudio = api; return Object\\.freeze\\(\\{ buildPrompt, createSession, mount \\}\\);/.test("block-close-decoy");',
      '})();'
    ].join('\n'));
    const m21 = preflight.inspectModuleApis(root).find(item => item.id === 'M21');
    assert.equal(m21.status, 'API_EXPORT_NOT_FOUND');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('workflow inspector ignores action-shaped text inside YAML block scalars', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-workflow-scalar-decoy-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
    const source = original.replace(
      [
        '        uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683',
        '        with:',
        '          ref: ${{ github.event.pull_request.head.sha }}',
        '          fetch-depth: 0',
        '          persist-credentials: false'
      ].join('\n'),
      [
        '        run: |',
        '          uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683',
        '          ref: ${{ github.event.pull_request.head.sha }}',
        '          fetch-depth: 0',
        '          persist-credentials: false'
      ].join('\n')
    );
    assert.notEqual(source, original, 'fixture must replace the real checkout action');
    fs.writeFileSync(workflowPath, source);
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.includes('exactly the reviewed full-SHA pins')));
    assert.ok(result.errors.some(error => error.includes('Checkout must pin the exact PR head')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('M20 API accessor properties are rejected without invoking their getters', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-api-accessor-'));
  const marker = '__framecraft_v77_m20_api_getter_called__';
  try {
    delete globalThis[marker];
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-model.js'), [
      'const model = {',
      '  parse() {},',
      '  get validate() { globalThis.' + marker + ' = true; return function () {}; },',
      '  serialize() {}, authorize() {}, createProjectReference() {},',
      '  normalizeProjectContract() {}, validateProjectContract() {},',
      '  resolveProjectReference() {}, noNoseStatus() {},',
      '  compatibility: "unavailable", limitsStatus: "PROPOSED_NOT_RATIFIED"',
      '};',
      'module.exports = model;'
    ].join('\n'));
    const result = preflight.inspectM20(root);
    assert.equal(result.status, 'API_INCOMPLETE');
    assert.ok(result.missing.includes('validate'));
    assert.equal(globalThis[marker], undefined);
  } finally {
    delete globalThis[marker];
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('M20 NO NOSE and authority response accessors are rejected without getter execution', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-result-accessor-'));
  const marker = '__framecraft_v77_m20_result_getter_called__';
  try {
    delete globalThis[marker];
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-model.js'), [
      'function validate() { return {}; }',
      'function noNoseStatus() { return {',
      '  get status() { globalThis.' + marker + ' = true; return "REVIEW_REQUIRED"; },',
      '  reason: "visual review pending"',
      '}; }',
      'function authorize() { return {',
      '  get allowed() { globalThis.' + marker + ' = true; return false; },',
      '  status: "authority-unavailable", reason: "authority withheld"',
      '}; }',
      'module.exports = Object.freeze({',
      '  parse() {}, validate, serialize() {}, authorize, createProjectReference() {},',
      '  normalizeProjectContract() {}, validateProjectContract() {}, resolveProjectReference() {},',
      '  noNoseStatus, compatibility: "unavailable", limitsStatus: "PROPOSED_NOT_RATIFIED"',
      '});'
    ].join('\n'));
    const result = preflight.inspectM20(root);
    assert.equal(result.status, 'AVAILABLE');
    assert.equal(result.noNoseStatus, 'UNAVAILABLE');
    assert.equal(result.noNoseStatusOk, false);
    assert.equal(result.authorityStatus, 'UNVERIFIED');
    assert.equal(globalThis[marker], undefined);
  } finally {
    delete globalThis[marker];
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('M20 proxy exports and proxy response records fail closed without invoking proxy traps', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-m20-proxy-'));
  const marker = '__framecraft_v77_m20_proxy_trap_called__';
  try {
    delete globalThis[marker];
    fs.mkdirSync(path.join(root, 'js'), { recursive: true });
    fs.writeFileSync(path.join(root, 'js/character-model.js'), [
      'const target = {',
      '  parse() {}, validate() { return {}; }, serialize() {}, authorize() {},',
      '  createProjectReference() {}, normalizeProjectContract() {},',
      '  validateProjectContract() {}, resolveProjectReference() {},',
      '  noNoseStatus() { return new Proxy({ status: "REVIEW_REQUIRED", reason: "pending" }, {',
      '    getOwnPropertyDescriptor(target, key) { globalThis.' + marker + ' = true; return Reflect.getOwnPropertyDescriptor(target, key); }',
      '  }); },',
      '  compatibility: "unavailable", limitsStatus: "PROPOSED_NOT_RATIFIED"',
      '};',
      'module.exports = new Proxy(target, {',
      '  getOwnPropertyDescriptor(target, key) { globalThis.' + marker + ' = true; return Reflect.getOwnPropertyDescriptor(target, key); }',
      '});'
    ].join('\n'));
    const result = preflight.inspectM20(root);
    assert.equal(result.status, 'UNSAFE_EXPORT');
    assert.equal(result.noNoseStatus, 'UNAVAILABLE');
    assert.equal(result.authorityStatus, 'UNVERIFIED');
    assert.equal(globalThis[marker], undefined);
  } finally {
    delete globalThis[marker];
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('workflow inspector rejects YAML composition features that can inject unreviewed properties', () => {
  const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const anchored = original.replace(
    "          node-version: '22'",
    "          node-version: &nodeRuntime '22'"
  );
  const fixtures = [
    { name: 'anchor', source: anchored },
    {
      name: 'alias',
      source: anchored.replace("          python-version: '3.12'", '          python-version: *nodeRuntime')
    },
    {
      name: 'merge key',
      source: original.replace(
        '    timeout-minutes: 5',
        '    timeout-minutes: 5\n    <<: { env: { UNREVIEWED: value } }'
      )
    },
    {
      name: 'explicit tag',
      source: original.replace("          node-version: '22'", "          node-version: !!str '22'")
    },
    { name: 'document directive', source: '%YAML 1.2\n' + original }
  ];

  for (const fixture of fixtures) {
    assert.notEqual(fixture.source, original, fixture.name + ' fixture must modify the workflow');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-yaml-composition-'));
    try {
      const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
      fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
      fs.writeFileSync(workflowPath, fixture.source);
      const result = preflight.inspectWorkflow(root);
      assert.equal(result.ok, false, fixture.name);
      assert.ok(
        result.errors.some(error => error.includes('YAML anchors, aliases, merge keys, explicit tags and document directives')),
        fixture.name + ': ' + result.errors.join('\n')
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});


test('workflow inspector rejects quoted and explicit YAML mapping keys', () => {
  const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
  const fixtures = [
    {
      name: 'double-quoted job property',
      source: original.replace(
        '    timeout-minutes: 5',
        '    timeout-minutes: 5\n    "env": { UNREVIEWED: "1" }'
      )
    },
    {
      name: 'single-quoted step property',
      source: original.replace(
        '        shell: bash',
        "        'env': { NODE_OPTIONS: '--require ./unreviewed.js' }\n        shell: bash"
      )
    },
    {
      name: 'quoted action input',
      source: original.replace(
        "          node-version: '22'",
        "          node-version: '22'\n          'node-version-file': '.nvmrc'"
      )
    },
    {
      name: 'flow mapping quoted key',
      source: original.replace(
        '  group: v7-7-preflight-\${{ github.event.pull_request.number }}',
        '  group: { "unreviewed": "value" }'
      )
    },
    {
      name: 'explicit mapping key',
      source: original.replace(
        '    timeout-minutes: 5',
        '    timeout-minutes: 5\n    ? env\n    : { UNREVIEWED: "1" }'
      )
    }
  ];

  for (const fixture of fixtures) {
    assert.notEqual(fixture.source, original, fixture.name + ' fixture must modify the workflow');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-quoted-yaml-key-'));
    try {
      const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
      fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
      fs.writeFileSync(workflowPath, fixture.source);
      const result = preflight.inspectWorkflow(root);
      assert.equal(result.ok, false, fixture.name);
      assert.ok(
        result.errors.some(error => error.includes('Quoted or explicit YAML mapping keys are not permitted')),
        fixture.name + ': ' + result.errors.join('\n')
      );
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  }
});

test('workflow inspector ignores quoted mapping-key decoys inside comments', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-quoted-yaml-comment-'));
  try {
    const workflowPath = path.join(root, preflight.WORKFLOW_PATH);
    fs.mkdirSync(path.dirname(workflowPath), { recursive: true });
    const original = fs.readFileSync(path.join(preflight.ROOT, preflight.WORKFLOW_PATH), 'utf8');
    const source = original.replace(
      'name: V7-7 integration preflight',
      'name: V7-7 integration preflight # {"env": "comment decoy"}'
    );
    assert.notEqual(source, original, 'fixture must add a quoted-key-shaped comment');
    fs.writeFileSync(workflowPath, source);
    const result = preflight.inspectWorkflow(root);
    assert.equal(result.ok, true, result.errors.join('\n'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});


test('legacy QA bridge on loopback dist root exposes only five read-only helpers', () => {
  const vm = require('node:vm');
  const distribution = fs.readFileSync(path.join(preflight.ROOT, 'dist/index.html'), 'utf8');
  assert.ok(distribution.includes('</a><style>#videoDownloadFallback[hidden]'), 'fallback anchor closes before injected CSS');
  assert.ok(distribution.includes('</style></div><style>#fcDeviceAudit'), 'diagnostic wrapper closes before injected CSS');
  assert.doesNotMatch(distribution, /<\/a<style|<\/div<style/, 'assembler CSS boundaries must remain valid HTML');
  const marker = '// Legacy QA compatibility: expose only the five approved helpers on loopback root pages.';
  const endMarker = '})(); // End Framecraft private scope';
  const start = distribution.lastIndexOf(marker);
  const end = distribution.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, 'dist must contain the legacy QA bridge');
  const bridge = '(()=>{' + distribution.slice(start, end + endMarker.length);
  const allowed = ['freshProject', 'goStep', 'project', 'fcAuditCapabilities', 'options'];
  const liveProject = { name: 'QA fixture', scenes: [{ id: 'scene-1', title: 'Original' }] };

  const bridgeTestData = new WeakMap();
  function runBridge(hostname, pathname) {
    const targetWindow = {};
    const selects = {
      contentType: { id: 'contentType', options: [{ value: 'Motivasi' }, { value: 'Fakta Unik' }] },
      ratio: { id: 'ratio', options: [{ value: '16:9' }, { value: '9:16' }] }
    };
    const internalOptions = id => [...(selects[id]?.options || [])].map(option => option.value);
    internalOptions.marker = 'internal';
    vm.runInNewContext(bridge, {
      window: targetWindow,
      location: { hostname, pathname },
      document: { querySelectorAll(selector) { assert.equal(selector, 'select[id]'); return Object.values(selects); } },
      freshProject() { return { name: 'New project' }; },
      goStep() {},
      project: liveProject,
      fcAuditCapabilities() { return { available: true }; },
      options: internalOptions
    }, { timeout: 1000 });
    bridgeTestData.set(targetWindow, { selects, internalOptions });
    return targetWindow;
  }

  // A dist artifact served as the loopback web root has pathname '/', not '/dist/'.
  const rootWindow = runBridge('127.0.0.1', '/');
  assert.deepEqual(Object.getOwnPropertyNames(rootWindow).sort(), [...allowed].sort());
  for (const name of allowed) {
    const descriptor = Object.getOwnPropertyDescriptor(rootWindow, name);
    assert.equal(descriptor.enumerable, false, name);
    assert.equal(descriptor.configurable, false, name);
    assert.equal(typeof descriptor.get, 'function', name);
    assert.equal(descriptor.set, undefined, name);
  }

  const snapshot = rootWindow.project;
  assert.notEqual(snapshot, liveProject);
  assert.notEqual(snapshot.scenes, liveProject.scenes);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.scenes), true);
  assert.equal(Object.isFrozen(snapshot.scenes[0]), true);
  assert.equal(Reflect.set(snapshot.scenes[0], 'title', 'Tampered'), false);
  assert.equal(liveProject.scenes[0].title, 'Original');
  assert.notEqual(rootWindow.project, snapshot, 'each project read returns a detached snapshot');

  const optionSnapshot = rootWindow.options;
  const { selects, internalOptions } = bridgeTestData.get(rootWindow);
  assert.equal(typeof optionSnapshot, 'function');
  assert.notEqual(optionSnapshot, internalOptions, 'the bridge must not return the internal options function');
  assert.equal(Object.isFrozen(optionSnapshot), true, 'options wrapper is read-only');
  assert.equal(internalOptions.marker, 'internal');
  const contentTypes = optionSnapshot('contentType');
  assert.deepEqual([...contentTypes], ['Motivasi', 'Fakta Unik']);
  assert.equal(Object.isFrozen(contentTypes), true, 'option values are a frozen snapshot');
  assert.equal(Reflect.set(optionSnapshot, 'marker', 'tampered'), false);
  assert.equal(Reflect.set(contentTypes, 0, 'Tampered'), false);
  selects.contentType.options[0].value = 'Mutated DOM';
  assert.equal(contentTypes[0], 'Motivasi', 'existing snapshot is detached from later DOM mutation');
  assert.equal(rootWindow.options('contentType')[0], 'Mutated DOM', 'a new getter read captures a fresh snapshot');
  assert.equal(internalOptions.marker, 'internal', 'window.options mutation cannot alter internal function state');
  selects.contentType.options[0].value = 'Motivasi';
  assert.notEqual(rootWindow.options, optionSnapshot, 'each getter read returns a detached wrapper');

  for (const name of [
    'replace', 'parseProjectRaw', 'serializeProject', 'save', 'scheduleSave',
    'storageLocked', 'editorProject', 'captureSession', 'runVideoExport',
    'recoveryRaw', 'lastPersistedRaw', 'projectIO', 'KEY', 'frameToken'
  ]) {
    assert.equal(Object.hasOwn(rootWindow, name), false, name);
  }

  assert.deepEqual(Object.getOwnPropertyNames(runBridge('example.com', '/')), []);
  assert.deepEqual(Object.getOwnPropertyNames(runBridge('127.0.0.1', '/dist/index.html')), []);
});
