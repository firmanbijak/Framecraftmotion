'use strict';
// M25 QA v95: use a literal branch assertion for the post-merge push trigger.
// M25 QA v93: exercise the full bounded inherited-crypto prototype walk.
// M25 QA v92: reject inherited numeric Array.prototype setters during internal report construction.
// M25 QA v91: enforce workflow triggers for every upstream M20-M22 runtime and test input.
// M25 QA v90: assert pinned Node Web Crypto signature constants precede provider capture.
// M25 QA v88: reject Node Web Crypto getter/digest source-fragment lookalikes before invocation.
// M25 QA v87: reject Proxy-wrapped Crypto/SubtleCrypto constructors, subtle getter and digest method.
// M25 QA v86: assert Proxy-wrapped native decoder fails admission before any decode call.
// M25 QA v85: extract and execute the production native getter regex without escape-sensitive matching.
// M25 QA v84: execute the production native getter regex against both engine spellings and a forged source.
// M25 QA v83: pin the native browser Crypto.subtle getter source grammar.
// M25 QA v82: retain browser accessor-source grammar and Node platform admission.
// M25 QA v81: preserve genuine Node Web Crypto admission while rejecting forged providers.
// M25 QA v80: use valid named-function fixtures to exercise native-source admission.
// M25 QA v79: reject pre-initialization Web Crypto prototype poisoning and borrowed-prototype constructors.
// M25 QA v78: fail closed when captured Web Crypto prototypes change after initialization.
// M25 QA v77: reject substituted Crypto/SubtleCrypto constructors before digest invocation.
// M25 QA v76: reject shared UTF-8 backing stores and ignore shadowing view accessors.
// M25 QA v75: isolate typed-array getter poisoning from the host Web Crypto realm.
// M25 QA v74: cache UTF-8 bytes for both the raw envelope and canonical digest payload.
// M25 QA v73: report inspection unavailable when integrity primitives are missing.
// M25 QA v72: reject Proxy-wrapped native digest decoders with spoofed intrinsic descriptors.
// M25 QA v71: verify native digest-decoder admission across constructor realms.
// M25 QA v70: isolate typed-array getter poisoning from Node TextEncoder internals.
// M25 QA v70: derive digest decoding from the native typed-array prototype, not the global alias.
// M25 QA v69: reject a pre-initialization forged Uint8Array digest decoder.
// M25 QA v68: reject safely when Error.prototype.code and Object.defineProperty are poisoned.
// M25 QA v67: capture Error and bound package bytes without mutable Math.min.
// M25 QA v64: install Node Web Crypto constructors and assert inspection rejections.
// M25 QA v62: wrapper-scope M20 data-contract regression.
// M25 QA v59: post-init reflection and collection intrinsic poisoning regressions.
const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash, webcrypto } = require('node:crypto');
const fs = require('node:fs');
const vm = require('node:vm');
const { TextEncoder: NodeTextEncoder } = require('node:util');
// Node 20 may expose global crypto as an own accessor and may not expose the
// Web Crypto constructors globally. M25 rejects arbitrary own accessors, so pin the
// trusted node:crypto provider and its matching platform constructors as data slots.
const nativeCryptoPrototype = Object.getPrototypeOf(webcrypto);
const nativeSubtlePrototype = Object.getPrototypeOf(webcrypto.subtle);
const nativeCryptoConstructor = Object.getOwnPropertyDescriptor(nativeCryptoPrototype, 'constructor')?.value;
const nativeSubtleConstructor = Object.getOwnPropertyDescriptor(nativeSubtlePrototype, 'constructor')?.value;
if (typeof NodeTextEncoder !== 'function' || typeof nativeCryptoConstructor !== 'function' || typeof nativeSubtleConstructor !== 'function') {
  throw new Error('Node Web Crypto platform constructors are unavailable.');
}
function setTrustedDataGlobal(name, value, enumerable) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (descriptor && Object.hasOwn(descriptor, 'value') && descriptor.value === value) return;
  if (descriptor && !descriptor.configurable) {
    throw new Error('Node Web Crypto global cannot be normalized to a trusted data fixture: ' + name);
  }
  Object.defineProperty(globalThis, name, {
    configurable: true,
    enumerable: descriptor ? descriptor.enumerable : enumerable,
    writable: true,
    value
  });
}
setTrustedDataGlobal('crypto', webcrypto, true);
setTrustedDataGlobal('Crypto', nativeCryptoConstructor, false);
setTrustedDataGlobal('SubtleCrypto', nativeSubtleConstructor, false);
setTrustedDataGlobal('TextEncoder', NodeTextEncoder, false);
for (const [name, value] of [
  ['crypto', webcrypto],
  ['Crypto', nativeCryptoConstructor],
  ['SubtleCrypto', nativeSubtleConstructor],
  ['TextEncoder', NodeTextEncoder]
]) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  if (!descriptor || !Object.hasOwn(descriptor, 'value') || descriptor.value !== value) {
    throw new Error('Trusted Node Web Crypto data fixture was not installed: ' + name);
  }
}
const dna = require('../../../js/character-model.js');
const portability = require('../../../js/character-portability.js');
const portabilitySource = fs.readFileSync(require.resolve('../../../js/character-portability.js'), 'utf8');
function isolatedPortability(noNoseStatus = isolatedNoNoseStatus, authorize = isolatedAuthorize, overrides = {}, cryptoObject = globalThis.crypto, textEncoder = globalThis.TextEncoder) {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: textEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: cryptoObject,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({ ...dna, ...overrides, noNoseStatus, authorize })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  return sandbox.module.exports;
}
function isolatedNoNoseStatus(asset) {
  return Object.assign(Object.create(null), dna.noNoseStatus(asset));
}
function isolatedAuthorize(asset, action) {
  return Object.assign(Object.create(null), dna.authorize(asset, action));
}
function isolatedPortabilityWithForeignPrimitives() {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  return sandbox.module.exports;
}
function noNoseResult(status, reason = 'Visual/rig review remains pending.') {
  const result = Object.create(null);
  result.status = status;
  result.reason = reason;
  return result;
}
function sampleAsset() {
  return {
    format: 'framecraft.character', schemaVersion: 1, id: 'char_demo_01',
    assetVersion: 1, name: 'Demo character', sourceClass: 'personal',
    owner: 'owner_demo', namespace: 'personal_demo',
    license: { id: 'license_demo', version: '1', reference: 'license_ref' },
    dna: {
      silhouette: 'Round',
      proportions: { headToBody: 1, torsoToLegs: 1, shoulderToHip: 1, armToTorso: 1 },
      anatomy: { hands: 'Open hands', fingers: 'Five fingers per hand', wrists: 'Rounded wrists' },
      face: { eyes: 'Large expressive eyes', eyebrows: 'Soft curved brows', mouth: 'Small expressive mouth', expressionNotes: '' },
      clothingAccessories: ['Shirt'], palette: ['#FFFFFF'], personality: 'Friendly',
      actingStyle: 'Calm', poses: ['Neutral standing'], expressions: ['Calm', 'Happy'], references: []
    },
    rig: { id: 'rig_demo', version: 1, type: '2d articulated', contractVersion: '2d-rig/1', parameters: {} },
    dependencies: []
  };
}
function packageForAssetJson(assetJson) {
  const asset = JSON.parse(assetJson);
  const payload = JSON.stringify({
    format: 'framecraft.character-package', packageVersion: 1,
    assetJson, dependencies: asset.dependencies
  });
  const digest = createHash('sha256').update(payload, 'utf8').digest('hex');
  return JSON.stringify({
    format: 'framecraft.character-package', packageVersion: 1,
    assetJson, dependencies: asset.dependencies,
    integrity: { algorithm: 'SHA-256', digest }
  });
}
function validPackage() {
  return packageForAssetJson(dna.serialize(JSON.stringify(sampleAsset())));
}
async function withoutGlobal(name, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  try {
    Object.defineProperty(globalThis, name, {
      configurable: true, enumerable: descriptor ? descriptor.enumerable : false,
      writable: true, value: undefined
    });
    return await callback();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
}

async function withGlobal(name, value, callback) {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, name);
  try {
    Object.defineProperty(globalThis, name, {
      configurable: true, enumerable: descriptor ? descriptor.enumerable : false,
      writable: true, value
    });
    return await callback();
  } finally {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
}

test('reports inspection-only capability and explicit upstream blockers', () => {
  const result = portability.status();
  assert.equal(result.status, 'INSPECTION_ONLY');
  assert.equal(result.capabilities.inspectPackage, true);
  assert.equal(result.capabilities.exportPackage, false);
  assert.equal(result.capabilities.commitImport, false);
  assert.ok(result.blockers.some(item => item.code === 'M23_NOT_IN_BASE'));
  assert.ok(result.blockers.some(item => item.code === 'M24_NOT_IN_BASE'));
  assert.equal(result.integrations.M20, 'present');
  assert.equal(result.limitsStatus, dna.limitsStatus);
});
test('reports merged M21 and M22 modules without treating them as portability authority', () => {
  const result = portability.status();
  assert.equal(result.integrations.M21, 'present-draft-only-candidate-handoff');
  assert.equal(result.integrations.M22, 'present-read-only-preview');
  assert.equal(result.blockers.some(item => item.code === 'M21_NOT_IN_BASE'), false);
  assert.equal(result.blockers.some(item => item.code === 'M22_NOT_IN_BASE'), false);
  assert.equal(result.blockers.some(item => item.code === 'M23_NOT_IN_BASE'), true);
  assert.equal(result.blockers.some(item => item.code === 'M24_NOT_IN_BASE'), true);
  assert.equal(result.capabilities.exportPackage, false);
  assert.equal(result.capabilities.commitImport, false);
});

test('inspects canonical package and verifies SHA-256 without claiming authority', async () => {
  const result = await portability.inspectPackage(validPackage());
  assert.equal(result.status, 'INSPECTED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.ownerAuthority, 'NOT_VERIFIED');
  assert.equal(result.licenseAuthority, 'NOT_VERIFIED');
  assert.equal(result.dependencyResolution, 'NOT_RUN');
  assert.equal(result.visualAcceptance, 'REVIEW_REQUIRED');
  assert.equal(result.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(result.summary.id, 'char_demo_01');
  assert.equal(result.writesPerformed, false);
});
test('rejects NO NOSE statuses other than exact REVIEW_REQUIRED', async () => {
  for (const status of ['PASS', 'pass', 'review_required', '']) {
    const isolated = isolatedPortability(() => noNoseResult(status));
    const result = await isolated.preflightImport(validPackage());
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'M20_NO_NOSE_INVALID');
    assert.equal(result.writesPerformed, false);
  }
});
test('rejects malformed, accessor, proxy and oversized NO NOSE results', async () => {
  const malformed = isolatedPortability(() => Object.assign(noNoseResult('REVIEW_REQUIRED'), { extra: true }));
  const malformedResult = await malformed.preflightImport(validPackage());
  assert.equal(malformedResult.status, 'REJECTED');
  assert.equal(malformedResult.code, 'M20_NO_NOSE_INVALID');
  assert.equal(malformedResult.writesPerformed, false);

  const accessor = isolatedPortability(() => {
    const result = Object.create(null);
    Object.defineProperty(result, 'status', { enumerable: true, get() { throw new Error('must not invoke getter'); } });
    Object.defineProperty(result, 'reason', { enumerable: true, value: 'pending review' });
    return result;
  });
  const accessorResult = await accessor.preflightImport(validPackage());
  assert.equal(accessorResult.status, 'REJECTED');
  assert.equal(accessorResult.code, 'M20_NO_NOSE_INVALID');

  const proxy = isolatedPortability(() => new Proxy(Object.create(null), {
    ownKeys() { throw new Error('proxy trap'); }
  }));
  const proxyResult = await proxy.preflightImport(validPackage());
  assert.equal(proxyResult.status, 'REJECTED');
  assert.equal(proxyResult.code, 'M20_NO_NOSE_INVALID');

  const oversized = isolatedPortability(() => noNoseResult('REVIEW_REQUIRED', 'x'.repeat(513)));
  const oversizedResult = await oversized.preflightImport(validPackage());
  assert.equal(oversizedResult.status, 'REJECTED');
  assert.equal(oversizedResult.code, 'M20_NO_NOSE_INVALID');
  assert.equal(oversizedResult.writesPerformed, false);
});
test('rejects a throwing canonical M20 NO NOSE verifier', async () => {
  const isolated = isolatedPortability(() => { throw new Error('simulated verifier failure'); });
  const result = await isolated.preflightImport(validPackage());
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'M20_NO_NOSE_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});

test('rejects duplicate-key and non-canonical package envelopes', async () => {
  const duplicate = validPackage().replace(
    '"format":"framecraft.character-package"',
    '"format":"framecraft.character-package","format":"framecraft.character-package"'
  );
  await assert.rejects(portability.inspectPackage(duplicate), error => error.code === 'PACKAGE_NOT_CANONICAL');
});
test('rejects unknown envelope fields', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.untrustedExtra = true;
  await assert.rejects(portability.inspectPackage(JSON.stringify(envelope)), error => error.code === 'PACKAGE_FIELDS_INVALID');
});
test('rejects a mismatched dependency manifest before import', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.dependencies.push({ id: 'missing_dep', version: 1, kind: 'external', namespace: 'public' });
  await assert.rejects(
    portability.inspectPackage(JSON.stringify(envelope)),
    error => error.code === 'PACKAGE_DEPENDENCY_MANIFEST_MISMATCH'
  );
});
test('rejects a corrupt package digest', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  await assert.rejects(portability.inspectPackage(JSON.stringify(envelope)), error => error.code === 'PACKAGE_INTEGRITY_MISMATCH');
});
test('valid import preflight remains blocked and performs no writes', async () => {
  const result = await portability.preflightImport(validPackage());
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(result.writesPerformed, false);
  assert.ok(result.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.ok(result.blockers.some(item => item.code === 'M23_LIBRARY_UNAVAILABLE'));
  assert.ok(result.blockers.some(item => item.code === 'M24_COMPATIBILITY_UNAVAILABLE'));
  assert.ok(result.blockers.some(item => item.code === 'M03_CHARACTER_TRANSACTION_UNAVAILABLE'));
});
test('export is fail-closed when M20 read authority and Library policy are unavailable', () => {
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const result = portability.exportPackage(assetJson);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.package, null);
  assert.equal(result.writesPerformed, false);
  assert.ok(result.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.ok(result.blockers.some(item => item.code === 'M23_EXPORT_POLICY_UNAVAILABLE'));
});
test('commit and lifecycle operations never mutate without trusted contracts', () => {
  const results = [
    portability.commitImport({ status: 'READY' }, true),
    portability.revise(), portability.duplicate(), portability.archive(), portability.restore()
  ];
  for (const result of results) {
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.writesPerformed, false);
  }
});
test('rejects unsupported package versions without treating them as compatible', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.packageVersion = 2;
  await assert.rejects(
    portability.inspectPackage(JSON.stringify(envelope)),
    error => error.code === 'PACKAGE_VERSION_UNSUPPORTED'
  );
});
test('rejects payloads above the defensive M20 raw-byte ceiling before parsing', async () => {
  const limit = dna.limits.rawBytes;
  assert.ok(Number.isSafeInteger(limit) && limit > 0);
  const result = await portability.preflightImport(' '.repeat(limit + 1));
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_TOO_LARGE');
  assert.equal(result.writesPerformed, false);
});

test('caps unratified M20 raw-byte metadata at the fixed defensive ceiling', async () => {
  let parseCalls = 0;
  const expandedLimit = isolatedPortability(undefined, undefined, {
    limits: Object.assign(Object.create(null), { rawBytes: Number.MAX_SAFE_INTEGER }),
    parse(raw) {
      parseCalls += 1;
      return dna.parse(raw);
    }
  });
  const oversized = 'x'.repeat(262145);
  const preflight = await expandedLimit.preflightImport(oversized);
  assert.equal(preflight.status, 'REJECTED');
  assert.equal(preflight.code, 'PACKAGE_TOO_LARGE');
  assert.equal(preflight.writesPerformed, false);

  const exported = expandedLimit.exportPackage(oversized);
  assert.equal(exported.status, 'REJECTED');
  assert.equal(exported.code, 'PACKAGE_TOO_LARGE');
  assert.equal(exported.writesPerformed, false);
  assert.equal(parseCalls, 0);
  assert.equal(expandedLimit.status().limitsStatus, 'PROPOSED_NOT_RATIFIED');

  const tightenedLimit = isolatedPortability(undefined, undefined, {
    limits: Object.assign(Object.create(null), { rawBytes: 1024 })
  });
  const tightened = await tightenedLimit.preflightImport('x'.repeat(1025));
  assert.equal(tightened.status, 'REJECTED');
  assert.equal(tightened.code, 'PACKAGE_TOO_LARGE');
  assert.equal(tightened.writesPerformed, false);
});
test('enforces the defensive package ceiling using UTF-8 bytes for multibyte input', async () => {
  const limit = dna.limits.rawBytes;
  assert.ok(Number.isSafeInteger(limit) && limit > 0);
  const raw = 'é'.repeat(Math.floor(limit / 2) + 1);
  assert.ok(raw.length <= limit);
  assert.ok(Buffer.byteLength(raw, 'utf8') > limit);
  const result = await portability.preflightImport(raw);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_TOO_LARGE');
  assert.equal(result.writesPerformed, false);
});
test('rejects non-string input without side effects', async () => {
  const result = await portability.preflightImport({ format: 'framecraft.character-package' });
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_INPUT_REQUIRED');
  assert.equal(result.writesPerformed, false);
});


test('fails closed when the UTF-8 encoder is unavailable at initialization', async () => {
  const raw = validPackage();
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, null);
  const result = await isolated.preflightImport(raw);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'UTF8_ENCODER_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});

test('fails closed when Web Crypto SHA-256 is unavailable', async () => {
  const raw = validPackage();
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, null);
  const result = await isolated.preflightImport(raw);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});

test('reports inspection capability unavailable when required integrity primitives are missing', () => {
  const missingCrypto = isolatedPortability(undefined, undefined, {}, null).status();
  const missingEncoder = isolatedPortability(
    undefined, undefined, {}, globalThis.crypto, null
  ).status();
  for (const result of [missingCrypto, missingEncoder]) {
    assert.equal(result.status, 'INSPECTION_ONLY');
    assert.equal(result.capabilities.inspectPackage, false);
    assert.equal(result.capabilities.preflightImport, false);
    assert.ok(result.blockers.some(item => item.code === 'INTEGRITY_UNAVAILABLE'));
  }
});

test('fails closed when Web Crypto SHA-256 digest operation rejects', async () => {
  const raw = validPackage();
  const failingCrypto = { subtle: { digest: async () => { throw new Error('simulated digest rejection'); } } };
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, failingCrypto);
  const result = await isolated.preflightImport(raw);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});
test('rejects unsupported package formats', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.format = 'framecraft.other-package';
  await assert.rejects(
    portability.inspectPackage(JSON.stringify(envelope)),
    error => error.code === 'PACKAGE_FORMAT_UNSUPPORTED'
  );
});
test('rejects malformed integrity algorithm metadata', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.algorithm = 'SHA-1';
  await assert.rejects(
    portability.inspectPackage(JSON.stringify(envelope)),
    error => error.code === 'PACKAGE_INTEGRITY_INVALID'
  );
});
test('rejects non-canonical envelope whitespace', async () => {
  const raw = validPackage().replace(/,/g, ', ');
  await assert.rejects(
    portability.inspectPackage(raw),
    error => error.code === 'PACKAGE_NOT_CANONICAL'
  );
});
test('rejects unsafe embedded JSON keys through canonical M20 validation', async () => {
  const canonical = dna.serialize(JSON.stringify(sampleAsset()));
  const unsafe = canonical.replace(
    '"name":"Demo character"',
    '"__proto__":{},"name":"Demo character"'
  );
  assert.notEqual(unsafe, canonical);
  await assert.rejects(
    portability.inspectPackage(packageForAssetJson(unsafe)),
    error => error.code === 'PACKAGE_ASSET_INVALID'
  );
});
test('rejects self-referential dependencies through canonical M20 validation', async () => {
  const asset = JSON.parse(dna.serialize(JSON.stringify(sampleAsset())));
  asset.dependencies = [{
    id: asset.id, version: asset.assetVersion, kind: 'self', namespace: asset.namespace
  }];
  await assert.rejects(
    portability.inspectPackage(packageForAssetJson(JSON.stringify(asset))),
    error => error.code === 'PACKAGE_ASSET_INVALID'
  );
});
test('returns immutable blocker collections for every blocked report', async () => {
  const status = portability.status();
  const preflight = await portability.preflightImport(validPackage());
  const exportResult = portability.exportPackage(dna.serialize(JSON.stringify(sampleAsset())));
  const lifecycle = [
    portability.commitImport({ status: 'READY' }, true),
    portability.revise(), portability.duplicate(), portability.archive(), portability.restore()
  ];
  for (const result of [status, preflight, exportResult, ...lifecycle]) {
    assert.equal(Object.isFrozen(result), true);
    assert.equal(Object.isFrozen(result.blockers), true);
    assert.ok(result.blockers.every(Object.isFrozen));
    assert.throws(() => result.blockers.push({ code: 'MUTATED' }), TypeError);
  }
});

test('fails closed when M20 authorization throws a non-Error value', async () => {
  const isolated = isolatedPortability(isolatedNoNoseStatus, () => { throw null; });
  const preflight = await isolated.preflightImport(validPackage());
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.authorization, 'UNAVAILABLE');
  assert.ok(preflight.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.equal(preflight.writesPerformed, false);

  const exported = isolated.exportPackage(dna.serialize(JSON.stringify(sampleAsset())));
  assert.equal(exported.status, 'BLOCKED');
  assert.ok(exported.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.equal(exported.writesPerformed, false);
});

test('fails closed on accessor and proxy M20 authorization reports', async () => {
  const accessor = isolatedPortability(isolatedNoNoseStatus, () => {
    const report = Object.create(null);
    report.status = 'authority-unavailable';
    report.reason = 'authority is unavailable';
    Object.defineProperty(report, 'allowed', {
      enumerable: true,
      get() { throw new Error('authorization getter must not execute'); }
    });
    return report;
  });
  const accessorResult = await accessor.preflightImport(validPackage());
  assert.equal(accessorResult.status, 'BLOCKED');
  assert.equal(accessorResult.authorization, 'UNAVAILABLE');
  assert.ok(accessorResult.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.equal(accessorResult.writesPerformed, false);

  const proxy = isolatedPortability(isolatedNoNoseStatus, () => new Proxy(Object.assign(Object.create(null), {
    allowed: false, status: 'authority-unavailable', reason: 'authority is unavailable'
  }), {
    ownKeys() { throw new Error('authorization proxy trap'); }
  }));
  const proxyResult = await proxy.preflightImport(validPackage());
  assert.equal(proxyResult.status, 'BLOCKED');
  assert.equal(proxyResult.authorization, 'UNAVAILABLE');
  assert.ok(proxyResult.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.equal(proxyResult.writesPerformed, false);
});

test('rejects oversized M20 authorization status values', async () => {
  const authorize = () => Object.assign(Object.create(null), {
    allowed: false, status: 's'.repeat(65), reason: 'authority unavailable'
  });
  const isolated = isolatedPortability(isolatedNoNoseStatus, authorize);
  const result = await isolated.preflightImport(validPackage());
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.authorization, 'UNAVAILABLE');
  assert.ok(result.blockers.some(item => item.code === 'M20_AUTHORITY_UNAVAILABLE'));
  assert.equal(result.writesPerformed, false);
});

test('bounds parser rejection reports and never invokes error accessors', async () => {
  const longMessage = 'private detail:' + 'x'.repeat(2000);
  const denied = () => Object.assign(Object.create(null), {
    allowed: false, status: 'authority-unavailable', reason: 'denied'
  });
  const brokenParser = isolatedPortability(
    isolatedNoNoseStatus,
    denied,
    { parse() { throw new Error(longMessage); } }
  );
  const raw = validPackage();
  const preflight = await brokenParser.preflightImport(raw);
  assert.equal(preflight.status, 'REJECTED');
  assert.equal(preflight.code, 'PACKAGE_ASSET_INVALID');
  assert.equal(preflight.reason, 'M20 rejected the package asset.');
  const exportFailure = brokenParser.exportPackage(dna.serialize(JSON.stringify(sampleAsset())));
  assert.equal(exportFailure.status, 'REJECTED');
  assert.ok(Buffer.byteLength(exportFailure.reason, 'utf8') <= 512);
  assert.equal(exportFailure.reason.startsWith('private detail:'), true);
  assert.equal(exportFailure.reason.includes('x'.repeat(2000)), false);
  assert.equal(exportFailure.writesPerformed, false);

  const hostileError = Object.create(null);
  Object.defineProperty(hostileError, 'message', {
    get() { throw new Error('message getter must not execute'); }
  });
  Object.defineProperty(hostileError, 'code', {
    get() { throw new Error('code getter must not execute'); }
  });
  const hostileParser = isolatedPortability(
    isolatedNoNoseStatus,
    denied,
    { parse() { throw hostileError; } }
  );
  const hostileResult = hostileParser.exportPackage(dna.serialize(JSON.stringify(sampleAsset())));
  assert.equal(hostileResult.status, 'REJECTED');
  assert.equal(hostileResult.code, 'PACKAGE_INVALID');
  assert.equal(hostileResult.reason, 'Package validation failed.');
  assert.equal(hostileResult.writesPerformed, false);
});


test('fails closed when TextEncoder construction, encoding, or output is invalid', async () => {
  const raw = validPackage();
  const encoders = [
    class { constructor() { throw new Error('encoder construction failed'); } },
    class { encode() { throw new Error('encoder operation failed'); } },
    class { encode() { return {}; } },
    class { encode() { return new Uint8Array(0); } }
  ];
  for (const Encoder of encoders) {
    const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, Encoder);
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'UTF8_ENCODER_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }
});

test('rejects same-length forged UTF-8 encoder bytes before integrity verification', async () => {
  const envelope = JSON.parse(validPackage());
  const payload = JSON.stringify({
    format: envelope.format,
    packageVersion: envelope.packageVersion,
    assetJson: envelope.assetJson,
    dependencies: envelope.dependencies
  });
  const forgedBytesDigest = createHash('sha256')
    .update(Buffer.alloc(Buffer.byteLength(payload, 'utf8')))
    .digest('hex');
  envelope.integrity.digest = forgedBytesDigest;

  class SameLengthForgedEncoder {
    encode(value) {
      return new Uint8Array(Buffer.byteLength(value, 'utf8'));
    }
  }

  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, SameLengthForgedEncoder);
  const result = await isolated.preflightImport(JSON.stringify(envelope));
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'UTF8_ENCODER_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});

test('fails closed when Web Crypto accessors or digest buffers are invalid', async () => {
  const raw = validPackage();
  let digestGetterCalls = 0;
  const throwingDigest = {};
  Object.defineProperty(throwingDigest, 'digest', {
    get() { digestGetterCalls += 1; throw new Error('digest getter failed'); }
  });
  const invalidCrypto = [
    { get subtle() { throw new Error('subtle getter failed'); } },
    { subtle: throwingDigest },
    { subtle: { digest: async () => new ArrayBuffer(16) } },
    { subtle: { digest: async () => new Uint8Array(32) } }
  ];
  for (const cryptoObject of invalidCrypto) {
    const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, cryptoObject);
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }
  assert.equal(digestGetterCalls, 0);
});

test('rejects own and accessor-backed Web Crypto digest overrides without invoking them', async () => {
  const raw = validPackage();
  const subtlePrototype = Object.getPrototypeOf(globalThis.crypto.subtle);
  let getterCalls = 0;
  let methodCalls = 0;
  let descriptorTrapCalls = 0;

  const accessorSubtle = Object.create(subtlePrototype);
  Object.defineProperty(accessorSubtle, 'digest', {
    configurable: true,
    get() {
      getterCalls += 1;
      return async () => new ArrayBuffer(32);
    }
  });

  const overriddenSubtle = Object.create(subtlePrototype);
  Object.defineProperty(overriddenSubtle, 'digest', {
    configurable: true,
    value: async () => {
      methodCalls += 1;
      return new ArrayBuffer(32);
    }
  });

  const trappedSubtle = new Proxy(Object.create(subtlePrototype), {
    getOwnPropertyDescriptor(target, key) {
      if (key === 'digest') {
        descriptorTrapCalls += 1;
        throw new Error('digest descriptor trap failed');
      }
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });

  for (const subtle of [accessorSubtle, overriddenSubtle, trappedSubtle]) {
    const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, { subtle });
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }
  assert.equal(getterCalls, 0);
  assert.equal(methodCalls, 0);
  assert.equal(descriptorTrapCalls, 0);
});

test('pins the Web Crypto digest provider before later global replacement', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const forgedPackage = JSON.stringify(envelope);
  let fakeDigestCalls = 0;
  const fakeSubtle = Object.create({
    digest: async () => {
      fakeDigestCalls += 1;
      return new ArrayBuffer(32);
    }
  });
  const fakeCrypto = { subtle: fakeSubtle };

  const result = await withGlobal('crypto', fakeCrypto, () =>
    portability.preflightImport(forgedPackage)
  );
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_INTEGRITY_MISMATCH');
  assert.equal(result.writesPerformed, false);
  assert.equal(fakeDigestCalls, 0);
});

test('accepts only the current M20 deny-only authorization contract', async () => {
  const isolated = isolatedPortability();
  const preflight = await isolated.preflightImport(validPackage());
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.authorization, 'DENIED');
  const authority = preflight.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(
    authority.reason,
    'V7-1 tidak memiliki trusted owner/catalog/entitlement authority; semua akses aset ditahan.'
  );
  assert.equal(preflight.writesPerformed, false);

  const inconsistentReports = [
    { allowed: true, status: 'authority-unavailable', reason: 'unexpected allow' },
    { allowed: false, status: 'allowed', reason: 'inconsistent status' },
    { allowed: true, status: 'allowed', reason: 'unexpected authority' }
  ];
  for (const report of inconsistentReports) {
    const guarded = isolatedPortability(
      isolatedNoNoseStatus,
      () => Object.assign(Object.create(null), report)
    );
    const result = await guarded.preflightImport(validPackage());
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.authorization, 'UNAVAILABLE');
    const denied = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
    assert.equal(denied.reason, 'M20 authorization report is unavailable or malformed.');
    assert.equal(result.writesPerformed, false);
  }
});


test('accepts genuine cross-realm TextEncoder and Web Crypto buffers', async () => {
  const isolated = isolatedPortabilityWithForeignPrimitives();
  const result = await isolated.preflightImport(validPackage());
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
});

test('commit remains blocked without inspecting caller-supplied preflight objects', () => {
  let getterCalls = 0;
  const accessorPreflight = Object.create(null);
  Object.defineProperty(accessorPreflight, 'status', {
    enumerable: true,
    get() {
      getterCalls += 1;
      throw new Error('preflight getter must not execute');
    }
  });
  const proxyPreflight = new Proxy(Object.create(null), {
    get() {
      throw new Error('preflight proxy trap must not execute');
    }
  });
  const reason = 'Import commit is disabled until trusted M20 owner/license authority, M23 Library policy, M24 compatibility and M03 atomic transaction contracts are available.';
  for (const preflight of [accessorPreflight, proxyPreflight, { status: 'READY' }, null]) {
    const result = portability.commitImport(preflight, true);
    assert.equal(result.status, 'BLOCKED');
    assert.equal(result.code, 'IMPORT_COMMIT_UNAVAILABLE');
    assert.equal(result.reason, reason);
    assert.equal(result.writesPerformed, false);
  }
  assert.equal(getterCalls, 0);
});


test('shares truthful M20 authority diagnostics between status and disabled commit', () => {
  const presentStatus = portability.status();
  const presentCommit = portability.commitImport({ status: 'READY' }, true);
  const presentReason = presentStatus.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason;
  assert.equal(
    presentCommit.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason,
    presentReason
  );
  assert.equal(presentReason, 'M20 contract is present; status() and commitImport() do not evaluate per-asset authorization; trusted owner/license authority remains unestablished.');
  assert.equal(presentCommit.status, 'BLOCKED');
  assert.equal(presentCommit.writesPerformed, false);

  const unavailableSandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: null
  });
  vm.runInContext(portabilitySource, unavailableSandbox, {
    filename: 'js/character-portability.js'
  });
  const unavailableAPI = unavailableSandbox.module.exports;
  const unavailableStatus = unavailableAPI.status();
  const unavailableCommit = unavailableAPI.commitImport({ status: 'READY' }, true);
  const unavailableReason = unavailableStatus.blockers.find(
    item => item.code === 'M20_AUTHORITY_UNAVAILABLE'
  ).reason;
  assert.equal(
    unavailableCommit.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason,
    unavailableReason
  );
  assert.equal(
    unavailableReason,
    'M20 Character DNA contract is unavailable or malformed; no asset authority can be established.'
  );
  assert.equal(unavailableStatus.capabilities.inspectPackage, false);
  assert.equal(unavailableCommit.status, 'BLOCKED');
  assert.equal(unavailableCommit.writesPerformed, false);
});

test('does not infer per-asset denial from M20 contract presence alone', async () => {
  let authorizeCalls = 0;
  const presentButUnverified = isolatedPortability(
    isolatedNoNoseStatus,
    () => {
      authorizeCalls += 1;
      return Object.assign(Object.create(null), {
        allowed: true, status: 'allowed', reason: 'test-only optimistic response'
      });
    }
  );
  const status = presentButUnverified.status();
  const commit = presentButUnverified.commitImport({ status: 'READY' }, true);
  const expectedReason = 'M20 contract is present; status() and commitImport() do not evaluate per-asset authorization; trusted owner/license authority remains unestablished.';
  const statusReason = status.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason;
  const commitReason = commit.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason;

  assert.equal(statusReason, expectedReason);
  assert.equal(commitReason, expectedReason);
  assert.equal(authorizeCalls, 0);
  assert.equal(status.capabilities.commitImport, false);
  assert.equal(commit.status, 'BLOCKED');
  assert.equal(commit.writesPerformed, false);

  const preflight = await presentButUnverified.preflightImport(validPackage());
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.authorization, 'UNAVAILABLE');
  assert.equal(preflight.writesPerformed, false);
  assert.equal(authorizeCalls, 1);
});

test('sanitizes bounded M20 authorization reasons before exposing blocker text', async () => {
  const noisyReason = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: '  M20\u0001 authorization\n is\t unavailable. \u007f'
    })
  );
  const noisy = await noisyReason.preflightImport(validPackage());
  const noisyBlocker = noisy.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(noisy.authorization, 'DENIED');
  assert.equal(noisyBlocker.reason, 'M20 authorization is unavailable.');
  assert.doesNotMatch(noisyBlocker.reason, /[\u0000-\u001f\u007f]/);
  assert.equal(noisy.writesPerformed, false);

  const controlOnlyReason = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: '\u0001\u007f'
    })
  );
  const controlOnly = await controlOnlyReason.preflightImport(validPackage());
  const unavailable = controlOnly.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(controlOnly.authorization, 'UNAVAILABLE');
  assert.equal(unavailable.reason, 'M20 authorization report is unavailable or malformed.');
  assert.equal(controlOnly.writesPerformed, false);
});

test('rejects oversized packages before invoking or allocating through TextEncoder', async () => {
  let encoderCalls = 0;
  class UnavailableEncoder {
    constructor() { encoderCalls += 1; throw new Error('encoder must not be constructed for oversized input'); }
  }
  const oversized = 'x'.repeat(dna.limits.rawBytes + 1);
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, UnavailableEncoder);
  const result = await isolated.preflightImport(oversized);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_TOO_LARGE');
  assert.equal(result.writesPerformed, false);
  assert.equal(encoderCalls, 0);
});

test('accepts supplementary Unicode code points with their four-byte UTF-8 length', async () => {
  const asset = sampleAsset();
  asset.name = 'Demo character 😀';
  const assetJson = dna.serialize(JSON.stringify(asset));
  const result = await portability.inspectPackage(packageForAssetJson(assetJson));
  assert.equal(result.status, 'INSPECTED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.summary.name, 'Demo character 😀');
  assert.equal(result.writesPerformed, false);
});

test('bounds oversized M20 NO NOSE and authorization reasons without allocating extra UTF-8 buffers', async () => {
  const NativeTextEncoder = globalThis.TextEncoder;
  const hugeReason = 'x'.repeat(1024 * 1024);
  let encoderCalls = 0;
  class CountingTextEncoder {
    encode(value) {
      encoderCalls += 1;
      return new NativeTextEncoder().encode(value);
    }
  }

  const noNoseIsolated = isolatedPortability(
    () => noNoseResult('REVIEW_REQUIRED', hugeReason), isolatedAuthorize, {}, globalThis.crypto, CountingTextEncoder
  );
  const noNoseInspection = await noNoseIsolated.inspectPackage(validPackage()).then(
    () => null,
    error => error
  );
  assert.equal(noNoseInspection.code, 'M20_NO_NOSE_INVALID');
  assert.equal(encoderCalls, 1, 'NO NOSE rejection occurs before SHA-256 and encodes only the bounded package');

  encoderCalls = 0;
  const authorizationIsolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false, status: 'authority-unavailable', reason: hugeReason
    }),
    {}, globalThis.crypto, CountingTextEncoder
  );
  const authorization = await authorizationIsolated.preflightImport(validPackage());
  assert.equal(authorization.status, 'BLOCKED');
  assert.ok(authorization.blockers.some(item =>
    item.code === 'M20_AUTHORITY_UNAVAILABLE' &&
    item.reason === 'M20 authorization report is unavailable or malformed.'
  ));
  assert.equal(authorization.writesPerformed, false);
  assert.equal(encoderCalls, 2, 'oversized authorization reason must be bounded without a third encoder allocation');
});


test('does not invoke thrown NO NOSE error accessors while normalizing proxy failures', async () => {
  let codeGetterCalls = 0;
  const hostileError = Object.create(null);
  Object.defineProperty(hostileError, 'code', {
    get() {
      codeGetterCalls += 1;
      throw new Error('thrown error code getter must not execute');
    }
  });
  const isolated = isolatedPortability(() => new Proxy(Object.create(null), {
    ownKeys() { throw hostileError; }
  }));
  const result = await isolated.preflightImport(validPackage());
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'M20_NO_NOSE_INVALID');
  assert.equal(result.writesPerformed, false);
  assert.equal(codeGetterCalls, 0);
});


test('rejects oversized export DNA before calling the canonical M20 parser', () => {
  let parseCalls = 0;
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {
    parse() {
      parseCalls += 1;
      throw new Error('oversized input must not reach M20 parse');
    }
  });
  const oversized = '😀'.repeat(Math.floor(dna.limits.rawBytes / 4) + 1);
  const result = isolated.exportPackage(oversized);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_TOO_LARGE');
  assert.equal(result.writesPerformed, false);
  assert.equal(parseCalls, 0);

  const missing = isolated.exportPackage(null);
  assert.equal(missing.status, 'REJECTED');
  assert.equal(missing.code, 'PACKAGE_INPUT_REQUIRED');
  assert.equal(missing.writesPerformed, false);
  assert.equal(parseCalls, 0);
});

test('bounds export parser diagnostics and keeps import parser failures generic', async () => {
  const longMessage = String.fromCharCode(32, 9, 65, 10, 66, 0, 67, 32) + '😀'.repeat(200);
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {
    parse() { throw new Error(longMessage); }
  });

  const exportResult = isolated.exportPackage('{}');
  assert.equal(exportResult.status, 'REJECTED');
  assert.equal(exportResult.code, 'PACKAGE_INVALID');
  assert.equal(exportResult.reason, 'A B C ' + '😀'.repeat(126));
  assert.equal(Buffer.byteLength(exportResult.reason, 'utf8'), 510);
  assert.equal(exportResult.writesPerformed, false);

  const importResult = await isolated.preflightImport(validPackage());
  assert.equal(importResult.status, 'REJECTED');
  assert.equal(importResult.code, 'PACKAGE_ASSET_INVALID');
  assert.equal(importResult.reason, 'M20 rejected the package asset.');
  assert.equal(importResult.writesPerformed, false);
});


test('bounds oversized M20 report and diagnostic scans before trimming or normalization', async () => {
  const hugeWhitespace = ' '.repeat(1024 * 1024);
  function instrumented(overrides = {}) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: globalThis.TextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
      FramecraftCharacterDNA: Object.freeze({
        ...dna, noNoseStatus: isolatedNoNoseStatus, authorize: isolatedAuthorize, ...overrides
      })
    });
    vm.runInContext(`
      globalThis.__oversizedTrimCalls = 0;
      globalThis.__oversizedStringIterations = 0;
      const nativeTrim = String.prototype.trim;
      String.prototype.trim = function () {
        if (this.length > 100000) globalThis.__oversizedTrimCalls += 1;
        return Reflect.apply(nativeTrim, this, []);
      };
      const nativeIterator = String.prototype[Symbol.iterator];
      String.prototype[Symbol.iterator] = function* () {
        const value = this;
        const iterator = Reflect.apply(nativeIterator, value, []);
        for (const character of iterator) {
          if (value.length > 100000) globalThis.__oversizedStringIterations += 1;
          yield character;
        }
      };
    `, sandbox);
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    return sandbox;
  }

  const noNoseSandbox = instrumented({
    noNoseStatus: () => noNoseResult('REVIEW_REQUIRED', hugeWhitespace)
  });
  const noNose = await noNoseSandbox.module.exports.preflightImport(validPackage());
  assert.equal(noNose.status, 'REJECTED');
  assert.equal(noNose.code, 'M20_NO_NOSE_INVALID');
  assert.equal(noNose.writesPerformed, false);
  assert.equal(noNoseSandbox.__oversizedTrimCalls, 0);
  assert.ok(noNoseSandbox.__oversizedStringIterations <= 513);

  const authorizationSandbox = instrumented({
    authorize: () => Object.assign(Object.create(null), {
      allowed: false, status: 'authority-unavailable', reason: hugeWhitespace
    })
  });
  const authorization = await authorizationSandbox.module.exports.preflightImport(validPackage());
  assert.equal(authorization.status, 'BLOCKED');
  assert.ok(authorization.blockers.some(item =>
    item.code === 'M20_AUTHORITY_UNAVAILABLE' &&
    item.reason === 'M20 authorization report is unavailable or malformed.'
  ));
  assert.equal(authorization.writesPerformed, false);
  assert.equal(authorizationSandbox.__oversizedTrimCalls, 0);
  assert.ok(authorizationSandbox.__oversizedStringIterations <= 513);

  const diagnosticSandbox = instrumented({
    parse() { throw new Error(hugeWhitespace); }
  });
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const diagnostic = diagnosticSandbox.module.exports.exportPackage(assetJson);
  assert.equal(diagnostic.status, 'REJECTED');
  assert.equal(diagnostic.code, 'PACKAGE_INVALID');
  assert.equal(diagnostic.reason, 'Package validation failed.');
  assert.equal(diagnostic.writesPerformed, false);
  assert.equal(diagnosticSandbox.__oversizedTrimCalls, 0);
  assert.ok(diagnosticSandbox.__oversizedStringIterations <= 513);
});


test('export returns a bounded no-write rejection when M20 or NO NOSE reporting fails', () => {
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const brokenNoNose = isolatedPortability(() => {
    throw new Error('simulated NO NOSE verifier failure');
  });
  const verifierFailure = brokenNoNose.exportPackage(assetJson);
  assert.equal(verifierFailure.status, 'REJECTED');
  assert.equal(verifierFailure.code, 'M20_NO_NOSE_UNAVAILABLE');
  assert.equal(verifierFailure.writesPerformed, false);

  const missingContractSandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: null
  });
  vm.runInContext(portabilitySource, missingContractSandbox, {
    filename: 'js/character-portability.js'
  });
  const missingContract = missingContractSandbox.module.exports.exportPackage(assetJson);
  assert.equal(missingContract.status, 'REJECTED');
  assert.equal(missingContract.code, 'M20_UNAVAILABLE');
  assert.equal(missingContract.writesPerformed, false);
});

test('reads optional M20 limit metadata without invoking accessors or proxy traps', async () => {
  function load(contract) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: globalThis.TextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
      FramecraftCharacterDNA: contract
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    return sandbox.module.exports;
  }

  let getterCalls = 0;
  const accessorDNA = Object.assign(Object.create(null), dna);
  Object.defineProperty(accessorDNA, 'limits', {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error('M20 limits getter must not execute');
    }
  });
  Object.defineProperty(accessorDNA, 'limitsStatus', {
    enumerable: true,
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error('M20 limitsStatus getter must not execute');
    }
  });
  const accessorAPI = load(accessorDNA);
  assert.equal(accessorAPI.status().limitsStatus, 'UNKNOWN');
  const oversized = await accessorAPI.preflightImport(' '.repeat(262145));
  assert.equal(oversized.status, 'REJECTED');
  assert.equal(oversized.code, 'PACKAGE_TOO_LARGE');
  assert.equal(oversized.writesPerformed, false);
  assert.equal(getterCalls, 0);

  let descriptorTrapCalls = 0;
  const proxyTarget = Object.assign(Object.create(null), dna);
  const proxyDNA = new Proxy(proxyTarget, {
    getOwnPropertyDescriptor(target, key) {
      if (key === 'limits' || key === 'limitsStatus') {
        descriptorTrapCalls += 1;
        throw new Error('M20 metadata descriptor trap must not escape');
      }
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const proxyAPI = load(proxyDNA);
  assert.equal(proxyAPI.status().limitsStatus, 'UNKNOWN');
  assert.equal(descriptorTrapCalls, 2);
});

test('requires own data-property M20 methods without invoking accessors or proxy getters', async () => {
  function load(contract) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: globalThis.TextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
      FramecraftCharacterDNA: contract
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    return sandbox.module.exports;
  }

  let getterCalls = 0;
  const accessorDNA = Object.assign(Object.create(null), dna);
  for (const key of ['format', 'parse', 'serialize', 'authorize', 'noNoseStatus']) {
    Object.defineProperty(accessorDNA, key, {
      enumerable: true,
      configurable: true,
      get() {
        getterCalls += 1;
        throw new Error('M20 contract getter must not execute: ' + key);
      }
    });
  }
  const accessorAPI = load(accessorDNA);
  const accessorStatus = accessorAPI.status();
  assert.equal(accessorStatus.integrations.M20, 'unavailable');
  assert.equal(accessorStatus.capabilities.inspectPackage, false);
  assert.equal(accessorStatus.capabilities.preflightImport, false);
  assert.equal(
    accessorStatus.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE').reason,
    'M20 Character DNA contract is unavailable or malformed; no asset authority can be established.'
  );
  assert.equal(accessorStatus.limitsStatus, 'UNKNOWN');
  const accessorImport = await accessorAPI.preflightImport(validPackage());
  assert.equal(accessorImport.status, 'REJECTED');
  assert.equal(accessorImport.code, 'M20_UNAVAILABLE');
  assert.equal(accessorImport.writesPerformed, false);
  const accessorExport = accessorAPI.exportPackage('{}');
  assert.equal(accessorExport.status, 'REJECTED');
  assert.equal(accessorExport.code, 'M20_UNAVAILABLE');
  assert.equal(accessorExport.writesPerformed, false);
  assert.equal(getterCalls, 0);

  let descriptorTrapCalls = 0;
  const proxyDNA = new Proxy(Object.assign(Object.create(null), dna), {
    getOwnPropertyDescriptor(target, key) {
      if (['format', 'parse', 'serialize', 'authorize', 'noNoseStatus'].includes(key)) {
        descriptorTrapCalls += 1;
        throw new Error('M20 contract descriptor failure must be contained');
      }
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const proxyAPI = load(proxyDNA);
  assert.equal(proxyAPI.status().integrations.M20, 'unavailable');
  assert.equal(proxyAPI.status().limitsStatus, 'UNKNOWN');
  const proxyImport = await proxyAPI.preflightImport(validPackage());
  assert.equal(proxyImport.status, 'REJECTED');
  assert.equal(proxyImport.code, 'M20_UNAVAILABLE');
  assert.equal(proxyImport.writesPerformed, false);
  assert.equal(descriptorTrapCalls, 5);
});


test('reads the global M20 contract only as own data and publishes without invoking host setters', async () => {
  let contractGetterCalls = 0;
  let publicationSetterCalls = 0;
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto
  });
  Object.defineProperty(sandbox, 'FramecraftCharacterDNA', {
    configurable: true,
    get() {
      contractGetterCalls += 1;
      return dna;
    }
  });
  Object.defineProperty(sandbox, 'FramecraftCharacterPortability', {
    configurable: true,
    set() {
      publicationSetterCalls += 1;
    }
  });

  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;
  assert.equal(contractGetterCalls, 0);
  assert.equal(publicationSetterCalls, 0);
  assert.equal(api.status().integrations.M20, 'unavailable');

  const result = await api.preflightImport(validPackage());
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'M20_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
  const published = vm.runInContext(
    'Object.getOwnPropertyDescriptor(globalThis, "FramecraftCharacterPortability")',
    sandbox
  );
  assert.ok(published && Object.hasOwn(published, 'value'));
  assert.equal(published.value, api);

  // An own data-property M20 contract must be read successfully by the outer wrapper.
  const dataSandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: dna
  });
  vm.runInContext(portabilitySource, dataSandbox, { filename: 'js/character-portability.js' });
  assert.equal(dataSandbox.module.exports.status().integrations.M20, 'present');
});


test('uses the canonical M20 JSON snapshot instead of reading parser-object properties', async () => {
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const canonical = JSON.parse(assetJson);
  const summaryFields = new Set([
    'id', 'assetVersion', 'schemaVersion', 'sourceClass', 'name', 'dependencies'
  ]);
  let propertyGetCalls = 0;
  const hostileAsset = new Proxy(dna.parse(assetJson), {
    get(target, key, receiver) {
      if (summaryFields.has(key)) {
        propertyGetCalls += 1;
        throw new Error('M25 must not read parser-object properties directly: ' + String(key));
      }
      return Reflect.get(target, key, receiver);
    }
  });
  const deny = () => Object.assign(Object.create(null), {
    allowed: false, status: 'authority-unavailable', reason: 'authority unavailable'
  });
  const isolated = isolatedPortability(
    () => noNoseResult('REVIEW_REQUIRED', 'Visual/rig review remains pending.'),
    deny,
    { parse: () => hostileAsset, serialize: () => assetJson }
  );

  const preflight = await isolated.preflightImport(packageForAssetJson(assetJson));
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.summary.id, canonical.id);
  assert.equal(preflight.summary.assetVersion, canonical.assetVersion);
  assert.equal(preflight.summary.schemaVersion, canonical.schemaVersion);
  assert.equal(preflight.summary.sourceClass, canonical.sourceClass);
  assert.equal(preflight.summary.name, canonical.name);
  assert.equal(preflight.summary.dependencyCount, canonical.dependencies.length);
  assert.equal(preflight.writesPerformed, false);

  const exportResult = isolated.exportPackage(assetJson);
  assert.equal(exportResult.status, 'BLOCKED');
  assert.equal(exportResult.summary.id, canonical.id);
  assert.equal(exportResult.summary.name, canonical.name);
  assert.equal(exportResult.summary.dependencyCount, canonical.dependencies.length);
  assert.equal(exportResult.writesPerformed, false);
  assert.equal(propertyGetCalls, 0);
});


test('neutralizes bidi and invisible formatting controls in M20 authorization diagnostics', async () => {
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: 'M20\u202e authorization\u2066 is\u2069 unavailable.\u200b'
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, 'M20 authorization is unavailable.');
  assert.doesNotMatch(authority.reason, /[\u061c\u200b\u200e\u200f\u202a-\u202e\u2060\u2066-\u206f\ufeff]/u);
  assert.equal(result.writesPerformed, false);
});


test('normalizes C1 control characters in M20 authorization diagnostics', async () => {
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: 'M20\u008b authorization\u009b is\u009c unavailable.'
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, 'M20 authorization is unavailable.');
  assert.doesNotMatch(authority.reason, /[\u007f-\u009f]/u);
  assert.equal(result.writesPerformed, false);
});

test('rejects NO NOSE reasons that contain only normalized-away controls', async () => {
  const invisibleOnly = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    '\u202e\u2066\u2069\u200b\u008b\u009b\u009c'
  ));
  const rejected = await invisibleOnly.preflightImport(validPackage());
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.code, 'M20_NO_NOSE_INVALID');
  assert.equal(rejected.writesPerformed, false);

  const visibleWithControls = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    '\u202eVisual\u2066 review\u2069 remains pending.\u200b'
  ));
  const pending = await visibleWithControls.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('neutralizes extended invisible Unicode controls in authorization and NO NOSE diagnostics', async () => {
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: 'M20\u00ad authorization\u034f\u180e is\u200c\u200d\u2061\u2062\u2063\u2064\u2065 unavailable.\ufff9\u{e0001}\u{e0020}\u{e007f}'
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, 'M20 authorization is unavailable.');
  assert.equal(result.writesPerformed, false);

  const controlsOnly = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    '\u00ad\u034f\u180e\u200c\u200d\u2061\u2062\u2063\u2064\u2065\ufff9\ufffa\ufffb\u{e0001}\u{e0020}\u{e007f}'
  ));
  const rejected = await controlsOnly.preflightImport(validPackage());
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.code, 'M20_NO_NOSE_INVALID');
  assert.equal(rejected.writesPerformed, false);

  const visibleWithControls = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    'Visual\u00ad review\u034f remains pending.'
  ));
  const pending = await visibleWithControls.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('neutralizes invisible filler and historic format controls in diagnostics', async () => {
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: 'M20\u115f authorization\u1160 is\u3164 unavailable.\uffa0'
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, 'M20 authorization is unavailable.');
  assert.equal(result.writesPerformed, false);

  const controlsOnly = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    '\u115f\u1160\u17b4\u17b5\u180b\u180c\u180d\u3164\uffa0' +
      '\u{1bca0}\u{1bca1}\u{1bca2}\u{1bca3}' +
      '\u{1d173}\u{1d174}\u{1d175}\u{1d176}\u{1d177}\u{1d178}\u{1d179}\u{1d17a}' +
      '\u{e0000}\u{e0002}\u{e0fff}'
  ));
  const rejected = await controlsOnly.preflightImport(validPackage());
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.code, 'M20_NO_NOSE_INVALID');
  assert.equal(rejected.writesPerformed, false);

  const visibleWithControls = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    'Visual\u115f review\u3164 remains pending.'
  ));
  const pending = await visibleWithControls.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('neutralizes Unicode format controls beyond the enumerated legacy ranges', async () => {
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: 'M20\u0890 authorization\u{13430} is unavailable.'
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, 'M20 authorization is unavailable.');
  assert.equal(result.writesPerformed, false);

  const controlsOnly = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    '\u0890\u0891\u{13430}\u{1343f}'
  ));
  const rejected = await controlsOnly.preflightImport(validPackage());
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.code, 'M20_NO_NOSE_INVALID');
  assert.equal(rejected.writesPerformed, false);

  const visibleWithControls = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    'Visual\u{13430} review remains pending.'
  ));
  const pending = await visibleWithControls.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('filters default-ignorable diagnostics while preserving supplementary variation selectors', async () => {
  const defaultIgnorables = '\ufff0\ufff1\ufff8';
  const variationSelectors = '\u{e0100}\u{e01ef}';
  assert.equal(defaultIgnorables, '\ufff0\ufff1\ufff8');
  assert.equal(Array.from(variationSelectors).length, 2);
  const isolated = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: `M20${defaultIgnorables} authorization${variationSelectors} is unavailable.`
    })
  );
  const result = await isolated.preflightImport(validPackage());
  const authority = result.blockers.find(item => item.code === 'M20_AUTHORITY_UNAVAILABLE');
  assert.equal(result.authorization, 'DENIED');
  assert.equal(authority.reason, `M20 authorization${variationSelectors} is unavailable.`);
  assert.equal(result.writesPerformed, false);

  const defaultIgnorableOnly = isolatedPortability(() => noNoseResult('REVIEW_REQUIRED', defaultIgnorables));
  const defaultIgnorableRejection = await defaultIgnorableOnly.preflightImport(validPackage());
  assert.equal(defaultIgnorableRejection.status, 'REJECTED');
  assert.equal(defaultIgnorableRejection.code, 'M20_NO_NOSE_INVALID');
  assert.equal(defaultIgnorableRejection.writesPerformed, false);

  const variationSelectorOnly = isolatedPortability(() => noNoseResult('REVIEW_REQUIRED', variationSelectors));
  const variationSelectorRejection = await variationSelectorOnly.preflightImport(validPackage());
  assert.equal(variationSelectorRejection.status, 'REJECTED');
  assert.equal(variationSelectorRejection.code, 'M20_NO_NOSE_INVALID');
  assert.equal(variationSelectorRejection.writesPerformed, false);

  const readableWithVariationSelectors = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    `Visual${variationSelectors} review remains pending.`
  ));
  const pending = await readableWithVariationSelectors.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('rejects mark-only diagnostic reasons while preserving marks on readable text', async () => {
  const markOnly = '\u0301\u20dd\u20e3';

  const invisibleNoNose = isolatedPortability(() => noNoseResult('REVIEW_REQUIRED', markOnly));
  const rejected = await invisibleNoNose.preflightImport(validPackage());
  assert.equal(rejected.status, 'REJECTED');
  assert.equal(rejected.code, 'M20_NO_NOSE_INVALID');
  assert.equal(rejected.writesPerformed, false);

  const invisibleAuthorization = isolatedPortability(
    isolatedNoNoseStatus,
    () => Object.assign(Object.create(null), {
      allowed: false,
      status: 'authority-unavailable',
      reason: markOnly
    })
  );
  const blocked = await invisibleAuthorization.preflightImport(validPackage());
  assert.equal(blocked.status, 'BLOCKED');
  assert.equal(blocked.authorization, 'UNAVAILABLE');
  assert.equal(blocked.writesPerformed, false);

  const readableDecomposedText = isolatedPortability(() => noNoseResult(
    'REVIEW_REQUIRED',
    'Cafe\u0301 visual review remains pending.'
  ));
  const pending = await readableDecomposedText.preflightImport(validPackage());
  assert.equal(pending.status, 'BLOCKED');
  assert.equal(pending.summary.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(pending.writesPerformed, false);
});


test('exposes only the canonical M20 limits-status token', () => {
  const accepted = isolatedPortability(undefined, undefined, {
    limitsStatus: 'PROPOSED_NOT_RATIFIED'
  });
  assert.equal(accepted.status().limitsStatus, 'PROPOSED_NOT_RATIFIED');

  const untrustedStatuses = [
    'PROPOSED_NOT_RATIFIED\u202e',
    'PROPOSED_NOT_RATIFIED'.repeat(128),
    'proposed_not_ratified',
    'RATIFIED',
    null,
    Object.freeze({ status: 'PROPOSED_NOT_RATIFIED' })
  ];
  for (const value of untrustedStatuses) {
    const isolated = isolatedPortability(undefined, undefined, { limitsStatus: value });
    assert.equal(isolated.status().limitsStatus, 'UNKNOWN');
  }
});

test('rejects oversized canonical M20 export output before JSON parsing', () => {
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const limit = Math.min(dna.limits.rawBytes, 262144);
  const oversizedCanonical = 'é'.repeat(Math.floor(limit / 2) + 1);
  assert.ok(oversizedCanonical.length <= limit);
  assert.ok(Buffer.byteLength(oversizedCanonical, 'utf8') > limit);

  let serializeCalls = 0;
  const isolated = isolatedPortability(isolatedNoNoseStatus, isolatedAuthorize, {
    serialize() {
      serializeCalls += 1;
      return oversizedCanonical;
    }
  });
  const result = isolated.exportPackage(assetJson);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_TOO_LARGE');
  assert.equal(result.writesPerformed, false);
  assert.equal(serializeCalls, 1);
});


test('pins canonical JSON parser and serializer intrinsics at module initialization', () => {
  const assetJson = dna.serialize(JSON.stringify(sampleAsset()));
  const parsedAsset = dna.parse(assetJson);
  const isolatedDna = Object.freeze({
    ...dna,
    parse(raw) {
      if (raw !== assetJson) throw new Error('unexpected M20 input');
      return parsedAsset;
    },
    serialize() { return assetJson; },
    authorize() {
      return Object.assign(Object.create(null), {
        allowed: false,
        status: 'authority-unavailable',
        reason: 'M20 authorization is unavailable.'
      });
    },
    noNoseStatus: isolatedNoNoseStatus
  });
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: isolatedDna
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  let parseGetterCalls = 0;
  let stringifyGetterCalls = 0;
  const hostileJson = Object.create(null);
  Object.defineProperty(hostileJson, 'parse', {
    get() { parseGetterCalls += 1; throw new Error('replacement JSON.parse getter must not execute'); }
  });
  Object.defineProperty(hostileJson, 'stringify', {
    get() { stringifyGetterCalls += 1; throw new Error('replacement JSON.stringify getter must not execute'); }
  });
  sandbox.JSON = hostileJson;
  const result = sandbox.module.exports.exportPackage(assetJson);
  assert.equal(parseGetterCalls, 0);
  assert.equal(stringifyGetterCalls, 0);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.code, 'EXPORT_AUTHORITY_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});


test('pins Reflect.apply for Web Crypto digest invocation at module initialization', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const forgedPackage = JSON.stringify(envelope);
  const nativeReflect = globalThis.Reflect;
  let digestForgeryCalls = 0;
  let digestMethod = null;
  for (let prototype = Object.getPrototypeOf(globalThis.crypto.subtle); prototype && !digestMethod;
    prototype = Object.getPrototypeOf(prototype)) {
    const descriptor = Object.getOwnPropertyDescriptor(prototype, 'digest');
    if (descriptor && typeof descriptor.value === 'function') digestMethod = descriptor.value;
  }
  assert.equal(typeof digestMethod, 'function');
  const forgedReflect = Object.create(nativeReflect);
  Object.defineProperty(forgedReflect, 'apply', {
    configurable: true,
    value(target, receiver, args) {
      if (target === digestMethod) {
        digestForgeryCalls += 1;
        return Promise.resolve(new ArrayBuffer(32));
      }
      return nativeReflect.apply(target, receiver, args);
    }
  });

  const result = await withGlobal('Reflect', forgedReflect, () =>
    portability.preflightImport(forgedPackage)
  );
  assert.equal(digestForgeryCalls, 0);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_INTEGRITY_MISMATCH');
  assert.equal(result.writesPerformed, false);
});

test('pins digest byte decoding against later mutable host globals', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const forgedPackage = JSON.stringify(envelope);
  const NativeUint8Array = globalThis.Uint8Array;
  const byteLengthDescriptor = Object.getOwnPropertyDescriptor(ArrayBuffer.prototype, 'byteLength');
  const arrayFromDescriptor = Object.getOwnPropertyDescriptor(Array, 'from');
  let forgedArrayFromCalls = 0;
  function ForgedUint8Array(value) {
    if (value instanceof ArrayBuffer) return new NativeUint8Array(32);
    return new NativeUint8Array(value);
  }
  ForgedUint8Array.prototype = NativeUint8Array.prototype;

  let result;
  try {
    Object.defineProperty(ArrayBuffer.prototype, 'byteLength', {
      ...byteLengthDescriptor,
      get() { return 32; }
    });
    Object.defineProperty(Array, 'from', {
      ...arrayFromDescriptor,
      value() {
        forgedArrayFromCalls += 1;
        return new Array(32).fill('00');
      }
    });
    result = await withGlobal('Uint8Array', ForgedUint8Array, () =>
      portability.preflightImport(forgedPackage)
    );
  } finally {
    Object.defineProperty(ArrayBuffer.prototype, 'byteLength', byteLengthDescriptor);
    Object.defineProperty(Array, 'from', arrayFromDescriptor);
  }

  assert.equal(forgedArrayFromCalls, 0);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_INTEGRITY_MISMATCH');
  assert.equal(result.writesPerformed, false);
});


test('pins package exact-key enumeration against later Object.keys replacement', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.unexpected = 'must be rejected';
  const raw = JSON.stringify(envelope);
  const originalKeys = Object.keys;
  let forgedEnumerationCalls = 0;
  let inspectionError;

  try {
    Object.keys = value => {
      const keys = originalKeys(value);
      if (keys.includes('unexpected')) {
        forgedEnumerationCalls += 1;
        return keys.filter(key => key !== 'unexpected');
      }
      return keys;
    };
    try {
      await portability.inspectPackage(raw);
    } catch (error) {
      inspectionError = error;
    }
  } finally {
    Object.keys = originalKeys;
  }

  assert.equal(forgedEnumerationCalls, 0);
  assert.equal(inspectionError && inspectionError.code, 'PACKAGE_FIELDS_INVALID');
});



test('pins Reflect invocation and own-key intrinsics across M25 runtime checks', async () => {
  const nativeReflect = globalThis.Reflect;
  const forgedReflect = Object.create(nativeReflect);
  let forgedApplyCalls = 0;
  Object.defineProperty(forgedReflect, 'apply', {
    configurable: true,
    value() {
      forgedApplyCalls += 1;
      throw new Error('mutable Reflect.apply must not intercept M25');
    }
  });

  const applyResult = await withGlobal('Reflect', forgedReflect, () =>
    portability.preflightImport(validPackage())
  );
  assert.equal(forgedApplyCalls, 0);
  assert.equal(applyResult.status, 'BLOCKED');
  assert.equal(applyResult.code, 'IMPORT_AUTHORITY_UNAVAILABLE');
  assert.equal(applyResult.integrity, 'VERIFIED');
  assert.equal(applyResult.writesPerformed, false);

  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const sandboxReflect = vm.runInContext('Reflect', sandbox);
  const forgedSandboxReflect = Object.create(sandboxReflect);
  let forgedOwnKeysCalls = 0;
  Object.defineProperty(forgedSandboxReflect, 'ownKeys', {
    configurable: true,
    value() {
      forgedOwnKeysCalls += 1;
      throw new Error('mutable Reflect.ownKeys must not intercept M25');
    }
  });
  sandbox.Reflect = forgedSandboxReflect;

  const isolatedResult = await sandbox.module.exports.preflightImport(validPackage());
  assert.equal(forgedOwnKeysCalls, 0);
  assert.equal(isolatedResult.status, 'BLOCKED');
  assert.equal(isolatedResult.code, 'IMPORT_AUTHORITY_UNAVAILABLE');
  assert.equal(isolatedResult.integrity, 'VERIFIED');
  assert.equal(isolatedResult.writesPerformed, false);
});

test('rejects substituted Crypto and SubtleCrypto constructor prototypes before SHA-256 invocation', async () => {
  let forgedSubtleGetterCalls = 0;
  let forgedDigestCalls = 0;
  function ForgedCrypto() {}
  Object.defineProperty(ForgedCrypto.prototype, 'subtle', {
    configurable: true,
    get() {
      forgedSubtleGetterCalls += 1;
      return { digest: async () => new ArrayBuffer(32) };
    }
  });
  function ForgedSubtleCrypto() {}
  Object.defineProperty(ForgedSubtleCrypto.prototype, 'digest', {
    configurable: true,
    writable: true,
    value: async function digest() {
      forgedDigestCalls += 1;
      return new ArrayBuffer(32);
    }
  });

  const fixtures = [
    { Crypto: ForgedCrypto, SubtleCrypto: nativeSubtleConstructor },
    { Crypto: nativeCryptoConstructor, SubtleCrypto: ForgedSubtleCrypto }
  ];
  for (const fixture of fixtures) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: NodeTextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: webcrypto,
      Crypto: fixture.Crypto,
      SubtleCrypto: fixture.SubtleCrypto,
      FramecraftCharacterDNA: Object.freeze({
        ...dna,
        noNoseStatus: isolatedNoNoseStatus,
        authorize: isolatedAuthorize
      })
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    const api = sandbox.module.exports;
    const result = await api.preflightImport(validPackage());
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
    assert.equal(api.status().capabilities.inspectPackage, false);
    assert.equal(api.status().capabilities.preflightImport, false);
  }
  assert.equal(forgedSubtleGetterCalls, 0);
  assert.equal(forgedDigestCalls, 0);
});


test('rejects Proxy-wrapped Web Crypto constructors, subtle getter and digest method before invocation', async () => {
  let proxyConstructorCalls = 0;
  let proxyGetterCalls = 0;
  let proxyDigestCalls = 0;

  async function assertUnavailable(Crypto, SubtleCrypto) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: NodeTextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: webcrypto,
      Crypto,
      SubtleCrypto,
      FramecraftCharacterDNA: Object.freeze({
        ...dna,
        noNoseStatus: isolatedNoNoseStatus,
        authorize: isolatedAuthorize
      })
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    const api = sandbox.module.exports;
    assert.equal(api.status().capabilities.inspectPackage, false);
    assert.equal(api.status().capabilities.preflightImport, false);
    const result = await api.preflightImport(validPackage());
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }

  await assertUnavailable(
    new Proxy(nativeCryptoConstructor, {
      construct() {
        proxyConstructorCalls += 1;
        return webcrypto;
      }
    }),
    nativeSubtleConstructor
  );
  await assertUnavailable(
    nativeCryptoConstructor,
    new Proxy(nativeSubtleConstructor, {
      construct() {
        proxyConstructorCalls += 1;
        return webcrypto.subtle;
      }
    })
  );

  const originalSubtleDescriptor = Object.getOwnPropertyDescriptor(nativeCryptoPrototype, 'subtle');
  try {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', {
      ...originalSubtleDescriptor,
      get: new Proxy(originalSubtleDescriptor.get, {
        apply() {
          proxyGetterCalls += 1;
          return webcrypto.subtle;
        }
      })
    });
    await assertUnavailable(nativeCryptoConstructor, nativeSubtleConstructor);
  } finally {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', originalSubtleDescriptor);
  }

  const originalDigestDescriptor = Object.getOwnPropertyDescriptor(nativeSubtlePrototype, 'digest');
  try {
    Object.defineProperty(nativeSubtlePrototype, 'digest', {
      ...originalDigestDescriptor,
      value: new Proxy(originalDigestDescriptor.value, {
        apply() {
          proxyDigestCalls += 1;
          return Promise.resolve(new ArrayBuffer(32));
        }
      })
    });
    await assertUnavailable(nativeCryptoConstructor, nativeSubtleConstructor);
  } finally {
    Object.defineProperty(nativeSubtlePrototype, 'digest', originalDigestDescriptor);
  }

  assert.equal(proxyConstructorCalls, 0);
  assert.equal(proxyGetterCalls, 0);
  assert.equal(proxyDigestCalls, 0);
});


test('rejects Node Web Crypto getter that only imitates platform source fragments', async () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(nativeCryptoPrototype, 'subtle');
  let forgedGetterCalls = 0;
  const forgedGetter = (() => {
    const crypto = webcrypto;
    const subtle = webcrypto.subtle;
    function ERR_INVALID_THIS(name) { return new Error(name); }
    return Object.getOwnPropertyDescriptor({
      get subtle() {
        if (this !== crypto) throw new ERR_INVALID_THIS('Crypto');
        forgedGetterCalls += 1;
        return subtle;
      }
    }, 'subtle').get;
  })();

  try {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', {
      ...originalDescriptor,
      get: forgedGetter
    });
    const isolated = isolatedPortability();
    assert.equal(isolated.status().capabilities.inspectPackage, false);
    assert.equal(isolated.status().capabilities.preflightImport, false);
    const result = await isolated.preflightImport(validPackage());
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
    assert.equal(forgedGetterCalls, 0);
  } finally {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', originalDescriptor);
  }
});

test('rejects Node Web Crypto digest method that only imitates platform source fragments', async () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(nativeSubtlePrototype, 'digest');
  const originalDigest = originalDescriptor.value;
  let forgedDigestCalls = 0;
  const forgedDigest = (() => {
    const subtle = webcrypto.subtle;
    const prefix = "Failed to execute 'digest' on 'SubtleCrypto'";
    function ERR_INVALID_THIS(name) { return new Error(name); }
    const webidl = {
      requiredArguments() {},
      converters: {
        AlgorithmIdentifier(value) { return value; },
        BufferSource(value) { return value; }
      }
    };
    function normalizeAlgorithm(value) { return value; }
    function asyncDigest(algorithm, data) {
      return Reflect.apply(originalDigest, subtle, [algorithm, data]);
    }
    const ReflectApply = Reflect.apply;
    return async function digest(algorithm, data) {
      if (this !== subtle) throw new ERR_INVALID_THIS('SubtleCrypto');

      webidl ??= require('internal/crypto/webidl');
      webidl.requiredArguments(arguments.length, 2, { prefix });
      algorithm = webidl.converters.AlgorithmIdentifier(algorithm, {
        prefix,
        context: '1st argument',
      });
      data = webidl.converters.BufferSource(data, {
        prefix,
        context: '2nd argument',
      });

      algorithm = normalizeAlgorithm(algorithm, 'digest');

      forgedDigestCalls += 1;
      return ReflectApply(asyncDigest, this, [algorithm, data]);
    };
  })();

  try {
    Object.defineProperty(nativeSubtlePrototype, 'digest', {
      ...originalDescriptor,
      value: forgedDigest
    });
    const isolated = isolatedPortability();
    assert.equal(isolated.status().capabilities.inspectPackage, false);
    assert.equal(isolated.status().capabilities.preflightImport, false);
    const result = await isolated.preflightImport(validPackage());
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
    assert.equal(forgedDigestCalls, 0);
  } finally {
    Object.defineProperty(nativeSubtlePrototype, 'digest', originalDescriptor);
  }
});

test('fails closed when captured Web Crypto prototype descriptors change after initialization', async () => {
  const raw = validPackage();
  const originalSubtleDescriptor = Object.getOwnPropertyDescriptor(nativeCryptoPrototype, 'subtle');
  const originalDigestDescriptor = Object.getOwnPropertyDescriptor(nativeSubtlePrototype, 'digest');
  let forgedSubtleGetterCalls = 0;
  let forgedDigestCalls = 0;

  try {
    const getterIsolated = isolatedPortability();
    Object.defineProperty(nativeCryptoPrototype, 'subtle', {
      ...originalSubtleDescriptor,
      get() {
        forgedSubtleGetterCalls += 1;
        return { digest: async () => new ArrayBuffer(32) };
      }
    });
    const getterStatus = getterIsolated.status();
    const getterResult = await getterIsolated.preflightImport(raw);
    assert.equal(getterStatus.capabilities.inspectPackage, false);
    assert.equal(getterStatus.capabilities.preflightImport, false);
    assert.equal(getterResult.status, 'REJECTED');
    assert.equal(getterResult.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(getterResult.writesPerformed, false);
    assert.equal(forgedSubtleGetterCalls, 0);
  } finally {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', originalSubtleDescriptor);
  }

  try {
    const digestIsolated = isolatedPortability();
    Object.defineProperty(nativeSubtlePrototype, 'digest', {
      ...originalDigestDescriptor,
      value: function digest(algorithm, data) {
        forgedDigestCalls += 1;
        return Promise.resolve(new ArrayBuffer(32));
      }
    });
    const digestStatus = digestIsolated.status();
    const digestResult = await digestIsolated.preflightImport(raw);
    assert.equal(digestStatus.capabilities.inspectPackage, false);
    assert.equal(digestStatus.capabilities.preflightImport, false);
    assert.equal(digestResult.status, 'REJECTED');
    assert.equal(digestResult.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(digestResult.writesPerformed, false);
    assert.equal(forgedDigestCalls, 0);
  } finally {
    Object.defineProperty(nativeSubtlePrototype, 'digest', originalDigestDescriptor);
  }
});

test('recognizes the native browser Crypto.subtle getter source signature', () => {
  const branchMarker = "if (expectedName === 'get subtle') {";
  const branchStart = portabilitySource.indexOf(branchMarker);
  assert.notEqual(branchStart, -1);
  const callMarker = 'regexTest(';
  const callStart = portabilitySource.indexOf(callMarker, branchStart);
  assert.notEqual(callStart, -1);
  const regexStart = callStart + callMarker.length;
  const regexEnd = portabilitySource.indexOf(', source);', regexStart);
  assert.notEqual(regexEnd, -1);
  const getterPattern = vm.runInNewContext(portabilitySource.slice(regexStart, regexEnd).trim());
  assert.equal(getterPattern.test('function get subtle() { [native code] }'), true);
  assert.equal(getterPattern.test('get subtle() { [native code] }'), true);
  assert.equal(getterPattern.test('function get subtle() { return forged; }'), false);
});

test('accepts genuine Node Web Crypto platform implementations and verifies SHA-256', async () => {
  const signatureSourceStart = portabilitySource.indexOf('const NODE_CRYPTO_CONSTRUCTOR_SOURCE =');
  const providerCaptureStart = portabilitySource.indexOf('const WEB_CRYPTO_PROVIDER = (() => {');
  assert.notEqual(signatureSourceStart, -1);
  assert.notEqual(providerCaptureStart, -1);
  assert.ok(signatureSourceStart < providerCaptureStart,
    'pinned Node Web Crypto signatures must initialize before provider admission');
  const isolated = isolatedPortability();
  const initial = isolated.status();
  assert.equal(initial.capabilities.inspectPackage, true);
  assert.equal(initial.capabilities.preflightImport, true);
  const inspected = await isolated.inspectPackage(validPackage());
  assert.equal(inspected.status, 'INSPECTED');
  assert.equal(inspected.integrity, 'VERIFIED');
  assert.equal(inspected.writesPerformed, false);
  const preflight = await isolated.preflightImport(validPackage());
  assert.equal(preflight.integrity, 'VERIFIED');
  assert.equal(preflight.writesPerformed, false);
});

test('rejects pre-initialization Web Crypto prototype poisoning and borrowed-prototype constructors', async () => {
  const raw = validPackage();
  const originalSubtleDescriptor = Object.getOwnPropertyDescriptor(nativeCryptoPrototype, 'subtle');
  const originalDigestDescriptor = Object.getOwnPropertyDescriptor(nativeSubtlePrototype, 'digest');
  let forgedSubtleGetterCalls = 0;
  let forgedDigestCalls = 0;

  try {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', {
      ...originalSubtleDescriptor,
      get: Object.defineProperty(function forgedSubtleGetter() {
        forgedSubtleGetterCalls += 1;
        return webcrypto.subtle;
      }, 'name', { value: 'get subtle' })
    });
    const isolated = isolatedPortability();
    assert.equal(isolated.status().capabilities.inspectPackage, false);
    assert.equal(isolated.status().capabilities.preflightImport, false);
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
    assert.equal(forgedSubtleGetterCalls, 0);
  } finally {
    Object.defineProperty(nativeCryptoPrototype, 'subtle', originalSubtleDescriptor);
  }

  try {
    Object.defineProperty(nativeSubtlePrototype, 'digest', {
      ...originalDigestDescriptor,
      value: async function digest() {
        forgedDigestCalls += 1;
        return new ArrayBuffer(32);
      }
    });
    const isolated = isolatedPortability();
    assert.equal(isolated.status().capabilities.inspectPackage, false);
    assert.equal(isolated.status().capabilities.preflightImport, false);
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
    assert.equal(forgedDigestCalls, 0);
  } finally {
    Object.defineProperty(nativeSubtlePrototype, 'digest', originalDigestDescriptor);
  }

  function ForgedCrypto() {}
  ForgedCrypto.prototype = nativeCryptoPrototype;
  function ForgedSubtleCrypto() {}
  ForgedSubtleCrypto.prototype = nativeSubtlePrototype;
  const constructorFixtures = [
    { Crypto: ForgedCrypto, SubtleCrypto: nativeSubtleConstructor },
    { Crypto: nativeCryptoConstructor, SubtleCrypto: ForgedSubtleCrypto }
  ];
  for (const fixture of constructorFixtures) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: NodeTextEncoder,
      Uint8Array: globalThis.Uint8Array,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: webcrypto,
      Crypto: fixture.Crypto,
      SubtleCrypto: fixture.SubtleCrypto,
      FramecraftCharacterDNA: Object.freeze({
        ...dna,
        noNoseStatus: isolatedNoNoseStatus,
        authorize: isolatedAuthorize
      })
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    const isolated = sandbox.module.exports;
    assert.equal(isolated.status().capabilities.inspectPackage, false);
    assert.equal(isolated.status().capabilities.preflightImport, false);
    const result = await isolated.preflightImport(raw);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }
});

test('does not invoke accessor-backed global crypto or subtle providers', async () => {
  const raw = validPackage();
  let globalGetterCalls = 0;
  const sandboxSeed = {
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  };
  Object.defineProperty(sandboxSeed, 'crypto', {
    configurable: true,
    get() {
      globalGetterCalls += 1;
      return globalThis.crypto;
    }
  });
  const globalAccessorSandbox = vm.createContext(sandboxSeed);
  vm.runInContext(portabilitySource, globalAccessorSandbox, { filename: 'js/character-portability.js' });
  const globalAccessorResult = await globalAccessorSandbox.module.exports.preflightImport(raw);
  assert.equal(globalGetterCalls, 0);
  assert.equal(globalAccessorResult.status, 'REJECTED');
  assert.equal(globalAccessorResult.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(globalAccessorResult.writesPerformed, false);

  let subtleGetterCalls = 0;
  const accessorCrypto = {};
  Object.defineProperty(accessorCrypto, 'subtle', {
    get() {
      subtleGetterCalls += 1;
      return globalThis.crypto.subtle;
    }
  });
  const subtleAccessorResult = await isolatedPortability(
    isolatedNoNoseStatus, isolatedAuthorize, {}, accessorCrypto
  ).preflightImport(raw);
  assert.equal(subtleGetterCalls, 0);
  assert.equal(subtleAccessorResult.status, 'REJECTED');
  assert.equal(subtleAccessorResult.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(subtleAccessorResult.writesPerformed, false);
});

test('rejects a pre-initialization inherited JavaScript digest provider before invocation', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const forgedPackage = JSON.stringify(envelope);
  let fakeDigestCalls = 0;
  const fakeSubtle = Object.create({
    digest: async () => {
      fakeDigestCalls += 1;
      return new ArrayBuffer(32);
    }
  });
  const isolated = isolatedPortability(
    isolatedNoNoseStatus, isolatedAuthorize, {}, { subtle: fakeSubtle }
  );
  const result = await isolated.preflightImport(forgedPackage);
  assert.equal(fakeDigestCalls, 0);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});


test('pins Object reflection and validation intrinsics after module initialization', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });

  const nativeObject = vm.runInContext('Object', sandbox);
  const nativeArray = vm.runInContext('Array', sandbox);
  const nativeNumber = vm.runInContext('Number', sandbox);
  const nativeArrayBuffer = vm.runInContext('ArrayBuffer', sandbox);
  const nativeSymbol = vm.runInContext('Symbol', sandbox);
  const calls = {
    objectDescriptor: 0, objectPrototype: 0, objectHasOwn: 0, objectFreeze: 0,
    arrayIsArray: 0, numberIsSafeInteger: 0, arrayBufferIsView: 0, symbolToStringTag: 0
  };
  const poison = name => function () {
    calls[name] += 1;
    throw new Error('post-init intrinsic replacement must not be called: ' + name);
  };

  const forgedObject = Object.create(nativeObject);
  Object.defineProperties(forgedObject, {
    getOwnPropertyDescriptor: { configurable: true, value: poison('objectDescriptor') },
    getPrototypeOf: { configurable: true, value: poison('objectPrototype') },
    hasOwn: { configurable: true, value: poison('objectHasOwn') },
    freeze: { configurable: true, value: poison('objectFreeze') }
  });
  const forgedArray = Object.create(nativeArray);
  Object.defineProperty(forgedArray, 'isArray', { configurable: true, value: poison('arrayIsArray') });
  const forgedNumber = Object.create(nativeNumber);
  Object.defineProperty(forgedNumber, 'isSafeInteger', { configurable: true, value: poison('numberIsSafeInteger') });
  const forgedArrayBuffer = Object.create(nativeArrayBuffer);
  Object.defineProperty(forgedArrayBuffer, 'isView', { configurable: true, value: poison('arrayBufferIsView') });
  const forgedSymbol = Object.create(nativeSymbol);
  Object.defineProperty(forgedSymbol, 'toStringTag', {
    configurable: true, get: poison('symbolToStringTag')
  });

  sandbox.Object = forgedObject;
  sandbox.Array = forgedArray;
  sandbox.Number = forgedNumber;
  sandbox.ArrayBuffer = forgedArrayBuffer;
  sandbox.Symbol = forgedSymbol;

  const result = await sandbox.module.exports.preflightImport(validPackage());
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
  assert.deepEqual(calls, {
    objectDescriptor: 0, objectPrototype: 0, objectHasOwn: 0, objectFreeze: 0,
    arrayIsArray: 0, numberIsSafeInteger: 0, arrayBufferIsView: 0, symbolToStringTag: 0
  });
});

test('avoids mutable Array.prototype methods in schema, NO NOSE, authority and blocker checks', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;
  const NativeArray = vm.runInContext('Array', sandbox);
  const dispatch = { some: 0, includes: 0, slice: 0, map: 0, push: 0, join: 0 };

  Object.defineProperties(NativeArray.prototype, {
    some: { configurable: true, writable: true, value() { dispatch.some += 1; return false; } },
    includes: { configurable: true, writable: true, value() { dispatch.includes += 1; return true; } }
  });
  const malformed = JSON.parse(validPackage());
  delete malformed.dependencies;
  malformed.unexpected = [];
  let inspectionError;
  try {
    await api.inspectPackage(JSON.stringify(malformed));
  } catch (error) {
    inspectionError = error;
  }
  assert.equal(inspectionError && inspectionError.code, 'PACKAGE_FIELDS_INVALID');
  assert.equal(dispatch.some, 0);
  assert.equal(dispatch.includes, 0);

  const throwing = name => function () {
    dispatch[name] += 1;
    throw new Error('mutable Array.prototype method must not be called: ' + name);
  };
  for (const name of ['some', 'includes', 'slice', 'map', 'push', 'join']) {
    Object.defineProperty(NativeArray.prototype, name, {
      configurable: true, writable: true, value: throwing(name)
    });
  }
  const preflight = await api.preflightImport(validPackage());
  const lifecycle = api.revise();
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.integrity, 'VERIFIED');
  assert.equal(preflight.writesPerformed, false);
  assert.equal(lifecycle.status, 'BLOCKED');
  assert.equal(lifecycle.blockers.length, 3);
  assert.deepEqual(dispatch, { some: 0, includes: 0, slice: 0, map: 0, push: 0, join: 0 });
});



test('defines internal array entries without invoking inherited numeric Array.prototype setters', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  const NativeArray = vm.runInContext('Array', sandbox);
  let setterCalls = 0;
  for (const index of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    Object.defineProperty(NativeArray.prototype, String(index), {
      configurable: true,
      set() {
        setterCalls += 1;
        throw new Error('inherited numeric Array.prototype setter must not run');
      }
    });
  }

  // Force globalCryptoObject through all eight bounded prototype hops.
  const inheritedCryptoLookup = vm.runInContext(`
    const inheritedCrypto = globalThis.crypto;
    const removedOwnCrypto = delete globalThis.crypto;
    let prototype = Object.getPrototypeOf(globalThis);
    for (let depth = 0; depth < 8; depth += 1) {
      const next = Object.create(prototype);
      if (depth === 0) {
        Object.defineProperty(next, 'crypto', {
          configurable: true,
          enumerable: true,
          value: inheritedCrypto
        });
      }
      prototype = next;
    }
    Object.setPrototypeOf(globalThis, prototype);
    removedOwnCrypto;
  `, sandbox);
  assert.equal(inheritedCryptoLookup, true);

  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;
  const status = api.status();
  const preflight = await api.preflightImport(validPackage());
  const exported = api.exportPackage(dna.serialize(JSON.stringify(sampleAsset())));
  const lifecycle = [
    api.revise(), api.duplicate(), api.archive(), api.restore(), api.commitImport()
  ];

  assert.equal(status.status, 'INSPECTION_ONLY');
  assert.equal(status.capabilities.inspectPackage, true);
  assert.ok(status.blockers.length >= 4);
  assert.equal(preflight.status, 'BLOCKED');
  assert.equal(preflight.integrity, 'VERIFIED');
  assert.equal(preflight.blockers.length, 4);
  assert.equal(preflight.writesPerformed, false);
  assert.equal(exported.status, 'BLOCKED');
  assert.equal(exported.writesPerformed, false);
  assert.deepEqual(lifecycle.map(result => result.status), [
    'BLOCKED', 'BLOCKED', 'BLOCKED', 'BLOCKED', 'BLOCKED'
  ]);
  assert.equal(setterCalls, 0);
});

test('pins RegExp validation and String code-point reads against post-init poisoning', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: () => Object.assign(Object.create(null), {
        allowed: false,
        status: 'authority-unavailable',
        reason: '\u202eM20 authority unavailable\u202c'
      })
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });

  const NativeString = vm.runInContext('String', sandbox);
  const NativeRegExp = vm.runInContext('RegExp', sandbox);
  const NativeSymbol = vm.runInContext('Symbol', sandbox);
  const calls = { charCodeAt: 0, codePointAt: 0, iterator: 0, regexpTest: 0 };
  const poison = name => function () {
    calls[name] += 1;
    throw new Error('post-init string/regexp replacement must not be called: ' + name);
  };
  Object.defineProperties(NativeString.prototype, {
    charCodeAt: { configurable: true, writable: true, value: poison('charCodeAt') },
    codePointAt: { configurable: true, writable: true, value: poison('codePointAt') },
    [NativeSymbol.iterator]: { configurable: true, writable: true, value: poison('iterator') }
  });
  Object.defineProperty(NativeRegExp.prototype, 'test', {
    configurable: true, writable: true, value: poison('regexpTest')
  });

  const result = await sandbox.module.exports.preflightImport(validPackage());
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
  assert.equal(result.blockers[0].reason, 'M20 authority unavailable');
  assert.deepEqual(calls, { charCodeAt: 0, codePointAt: 0, iterator: 0, regexpTest: 0 });
});


test('captures TextEncoder as an own data primitive and ignores later host replacement', async () => {
  const raw = validPackage();
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  let getterCalls = 0;
  Object.defineProperty(sandbox, 'TextEncoder', {
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error('post-init TextEncoder getter must not execute');
    }
  });
  const result = await sandbox.module.exports.preflightImport(raw);
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);

  let initialGetterCalls = 0;
  const accessorSeed = {
    module: { exports: {} },
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  };
  Object.defineProperty(accessorSeed, 'TextEncoder', {
    configurable: true,
    get() {
      initialGetterCalls += 1;
      throw new Error('initial TextEncoder getter must not execute');
    }
  });
  const accessorSandbox = vm.createContext(accessorSeed);
  vm.runInContext(portabilitySource, accessorSandbox, { filename: 'js/character-portability.js' });
  const unavailable = await accessorSandbox.module.exports.preflightImport(raw);
  assert.equal(initialGetterCalls, 0);
  assert.equal(unavailable.status, 'REJECTED');
  assert.equal(unavailable.code, 'UTF8_ENCODER_UNAVAILABLE');
  assert.equal(unavailable.writesPerformed, false);
});


test('pins TextEncoder.encode and typed-array brand getters after module initialization', async () => {
  const raw = validPackage();
  const envelope = JSON.parse(raw);
  const payload = JSON.stringify({
    format: 'framecraft.character-package',
    packageVersion: 1,
    assetJson: envelope.assetJson,
    dependencies: envelope.dependencies
  });
  // Keep host Web Crypto and its typed-array realm untouched. M25 runs in a separate
  // VM realm whose typed-array brand getters can be poisoned without affecting Node
  // internals that consume the host-provided UTF-8 views or SHA-256 digest buffers.
  const stableRawBytes = new NodeTextEncoder().encode(raw);
  const stablePayloadBytes = new NodeTextEncoder().encode(payload);
  function CachedTextEncoder() {}
  Object.defineProperty(CachedTextEncoder.prototype, 'encode', {
    configurable: true,
    writable: true,
    value(value) { return value === raw ? stableRawBytes : stablePayloadBytes; }
  });
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: CachedTextEncoder,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const isolated = sandbox.module.exports;
  const typedArrayPrototype = vm.runInContext('Object.getPrototypeOf(Uint8Array.prototype)', sandbox);
  const tagSymbol = vm.runInContext('Symbol.toStringTag', sandbox);
  const tagDescriptor = Object.getOwnPropertyDescriptor(typedArrayPrototype, tagSymbol);
  const byteLengthDescriptor = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteLength');
  const encodeDescriptor = Object.getOwnPropertyDescriptor(CachedTextEncoder.prototype, 'encode');
  assert.equal(typeof encodeDescriptor.value, 'function');
  assert.equal(typeof tagDescriptor.get, 'function');
  assert.equal(typeof byteLengthDescriptor.get, 'function');

  const calls = { encode: 0, tag: 0, byteLength: 0 };
  let result;
  try {
    Object.defineProperty(CachedTextEncoder.prototype, 'encode', {
      ...encodeDescriptor,
      value() { calls.encode += 1; throw new Error('replaced TextEncoder.encode must not run'); }
    });
    Object.defineProperty(typedArrayPrototype, tagSymbol, {
      ...tagDescriptor,
      get() { calls.tag += 1; return 'DataView'; }
    });
    Object.defineProperty(typedArrayPrototype, 'byteLength', {
      ...byteLengthDescriptor,
      get() { calls.byteLength += 1; return 0; }
    });
    result = await isolated.preflightImport(raw);
  } finally {
    Object.defineProperty(CachedTextEncoder.prototype, 'encode', encodeDescriptor);
    Object.defineProperty(typedArrayPrototype, tagSymbol, tagDescriptor);
    Object.defineProperty(typedArrayPrototype, 'byteLength', byteLengthDescriptor);
  }

  assert.deepEqual(calls, { encode: 0, tag: 0, byteLength: 0 });
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
});

test('rejects SharedArrayBuffer-backed UTF-8 output before package integrity verification', async () => {
  const raw = validPackage();
  const rawBytes = new NodeTextEncoder().encode(raw);
  const sharedBytes = new Uint8Array(new SharedArrayBuffer(rawBytes.byteLength));
  sharedBytes.set(rawBytes);
  function SharedBufferTextEncoder() {}
  Object.defineProperty(SharedBufferTextEncoder.prototype, 'encode', {
    configurable: true,
    writable: true,
    value() { return sharedBytes; }
  });

  const isolated = isolatedPortability(
    isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, SharedBufferTextEncoder
  );
  const result = await isolated.preflightImport(raw);

  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'UTF8_ENCODER_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});

test('reads typed-array backing buffer and offset through captured intrinsic getters', async () => {
  const raw = validPackage();
  const envelope = JSON.parse(raw);
  const payload = JSON.stringify({
    format: envelope.format,
    packageVersion: envelope.packageVersion,
    assetJson: envelope.assetJson,
    dependencies: envelope.dependencies
  });
  const rawBytes = new NodeTextEncoder().encode(raw);
  const payloadBytes = new NodeTextEncoder().encode(payload);
  let accessorCalls = 0;
  for (const bytes of [rawBytes, payloadBytes]) {
    Object.defineProperty(bytes, 'buffer', {
      configurable: true,
      get() { accessorCalls += 1; throw new Error('shadow buffer getter must not run'); }
    });
    Object.defineProperty(bytes, 'byteOffset', {
      configurable: true,
      get() { accessorCalls += 1; throw new Error('shadow byteOffset getter must not run'); }
    });
  }
  function CachedTextEncoder() {}
  Object.defineProperty(CachedTextEncoder.prototype, 'encode', {
    configurable: true,
    writable: true,
    value(value) {
      if (value === raw) return rawBytes;
      if (value === payload) return payloadBytes;
      throw new Error('unexpected UTF-8 input');
    }
  });

  const isolated = isolatedPortability(
    isolatedNoNoseStatus, isolatedAuthorize, {}, globalThis.crypto, CachedTextEncoder
  );
  const result = await isolated.preflightImport(raw);

  assert.equal(accessorCalls, 0);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
});

test('rejects accessor-backed TextEncoder.encode at module initialization without invoking it', async () => {
  const raw = validPackage();
  let getterCalls = 0;
  function AccessorTextEncoder() {}
  Object.defineProperty(AccessorTextEncoder.prototype, 'encode', {
    configurable: true,
    get() {
      getterCalls += 1;
      throw new Error('TextEncoder.encode getter must not execute');
    }
  });
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: AccessorTextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const result = await sandbox.module.exports.preflightImport(raw);
  assert.equal(getterCalls, 0);
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'UTF8_ENCODER_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
});


test('captures Error construction and bounds the package ceiling without mutable Math.min', async () => {
  let mathMinCalls = 0;
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      limits: Object.assign(Object.create(null), { rawBytes: Number.MAX_SAFE_INTEGER }),
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  const nativeMath = vm.runInContext('Math', sandbox);
  const forgedMath = Object.create(nativeMath);
  Object.defineProperty(forgedMath, 'min', {
    configurable: true,
    value() {
      mathMinCalls += 1;
      return Number.MAX_SAFE_INTEGER;
    }
  });
  sandbox.Math = forgedMath;
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;

  let errorConstructorCalls = 0;
  sandbox.Error = function () {
    errorConstructorCalls += 1;
    throw new Error('post-init Error replacement must not be called');
  };

  const oversized = await api.preflightImport('x'.repeat(262145));
  assert.equal(oversized.status, 'REJECTED');
  assert.equal(oversized.code, 'PACKAGE_TOO_LARGE');
  assert.equal(oversized.writesPerformed, false);

  const valid = await api.preflightImport(validPackage());
  assert.equal(valid.status, 'BLOCKED');
  assert.equal(valid.integrity, 'VERIFIED');
  assert.equal(valid.writesPerformed, false);

  const invalid = await api.preflightImport('{');
  assert.equal(invalid.status, 'REJECTED');
  assert.equal(invalid.code, 'PACKAGE_JSON_INVALID');
  assert.equal(invalid.writesPerformed, false);
  assert.equal(mathMinCalls, 0);
  assert.equal(errorConstructorCalls, 0);
});


test('defines rejection codes as own data and ignores post-init Error/Object.defineProperty poisoning', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });

  const NativeObject = vm.runInContext('Object', sandbox);
  const NativeError = vm.runInContext('Error', sandbox);
  const nativeDefineProperty = NativeObject.defineProperty;
  const calls = { errorGlobal: 0, inheritedCodeSetter: 0, defineProperty: 0 };

  nativeDefineProperty(NativeError.prototype, 'code', {
    configurable: true,
    set() {
      calls.inheritedCodeSetter += 1;
      throw 'poisoned Error.prototype.code setter';
    }
  });
  Object.defineProperty(sandbox, 'Error', {
    configurable: true,
    get() {
      calls.errorGlobal += 1;
      throw 'poisoned global Error accessor';
    }
  });
  nativeDefineProperty(NativeObject, 'defineProperty', {
    configurable: true,
    writable: true,
    value() {
      calls.defineProperty += 1;
      throw 'poisoned Object.defineProperty replacement';
    }
  });

  const result = await sandbox.module.exports.preflightImport('{');
  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'PACKAGE_JSON_INVALID');
  assert.equal(result.reason, 'Package is not valid JSON.');
  assert.equal(result.writesPerformed, false);
  assert.deepEqual(calls, { errorGlobal: 0, inheritedCodeSetter: 0, defineProperty: 0 });
});


test('derives digest decoding from the native typed-array prototype, not a forged global alias', async () => {
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const NativeUint8Array = globalThis.Uint8Array;
  let decoderCalls = 0;
  function ForgedUint8Array() {
    decoderCalls += 1;
    return new NativeUint8Array(32);
  }
  Object.defineProperty(ForgedUint8Array, 'name', { configurable: true, value: 'Uint8Array' });
  Object.defineProperty(ForgedUint8Array, 'length', { configurable: true, value: 3 });
  ForgedUint8Array.prototype = NativeUint8Array.prototype;
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: ForgedUint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;
  const forged = await api.preflightImport(JSON.stringify(envelope));
  assert.equal(forged.status, 'REJECTED');
  assert.equal(forged.code, 'PACKAGE_INTEGRITY_MISMATCH');
  assert.equal(forged.writesPerformed, false);
  const valid = await api.preflightImport(validPackage());
  assert.equal(valid.status, 'BLOCKED');
  assert.equal(valid.integrity, 'VERIFIED');
  assert.equal(valid.writesPerformed, false);
  assert.equal(decoderCalls, 0);
});


test('rejects a custom or accessor-backed typed-array prototype constructor without invocation', async () => {
  const NativeUint8Array = globalThis.Uint8Array;
  const typedArrayPrototype = Object.getPrototypeOf(NativeUint8Array.prototype);
  let decoderCalls = 0;
  let getterCalls = 0;
  function ForgedUint8Array() {
    decoderCalls += 1;
    return new NativeUint8Array(32);
  }
  Object.defineProperty(ForgedUint8Array, 'name', { configurable: true, value: 'Uint8Array' });
  Object.defineProperty(ForgedUint8Array, 'length', { configurable: true, value: 3 });
  const forgedPrototype = Object.create(typedArrayPrototype);
  Object.defineProperty(forgedPrototype, 'constructor', { configurable: true, writable: true, value: ForgedUint8Array });
  ForgedUint8Array.prototype = forgedPrototype;
  function AccessorUint8Array() {}
  const accessorPrototype = Object.create(typedArrayPrototype);
  Object.defineProperty(accessorPrototype, 'constructor', {
    configurable: true,
    get() { getterCalls += 1; return NativeUint8Array; }
  });
  AccessorUint8Array.prototype = accessorPrototype;
  async function inspectWith(Uint8ArrayConstructor) {
    const sandbox = vm.createContext({
      module: { exports: {} },
      TextEncoder: globalThis.TextEncoder,
      Uint8Array: Uint8ArrayConstructor,
      ArrayBuffer: globalThis.ArrayBuffer,
      crypto: globalThis.crypto,
      Crypto: globalThis.Crypto,
      SubtleCrypto: globalThis.SubtleCrypto,
      FramecraftCharacterDNA: Object.freeze({
        ...dna,
        noNoseStatus: isolatedNoNoseStatus,
        authorize: isolatedAuthorize
      })
    });
    vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
    return sandbox.module.exports.preflightImport(validPackage());
  }
  for (const Constructor of [ForgedUint8Array, AccessorUint8Array]) {
    const result = await inspectWith(Constructor);
    assert.equal(result.status, 'REJECTED');
    assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
    assert.equal(result.writesPerformed, false);
  }
  assert.equal(decoderCalls, 0);
  assert.equal(getterCalls, 0);
});


test('uses the decoder constructor realm when the root Function binding is accessor-backed', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  let functionGetterCalls = 0;
  Object.defineProperty(sandbox, 'Function', {
    configurable: true,
    get() {
      functionGetterCalls += 1;
      throw new Error('root Function accessor must not execute');
    }
  });

  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const result = await sandbox.module.exports.preflightImport(validPackage());

  assert.equal(functionGetterCalls, 0);
  assert.equal(result.status, 'BLOCKED');
  assert.equal(result.integrity, 'VERIFIED');
  assert.equal(result.writesPerformed, false);
});


test('rejects a Proxy-wrapped native Uint8Array constructor with forged zero digest bytes', async () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  const NativeUint8Array = vm.runInContext('Uint8Array', sandbox);
  let decoderCalls = 0;
  const forgedDecoder = new Proxy(NativeUint8Array, {
    construct(target, args, newTarget) {
      decoderCalls += 1;
      return new NativeUint8Array(32);
    }
  });
  Object.defineProperty(NativeUint8Array.prototype, 'constructor', {
    configurable: true,
    enumerable: false,
    writable: true,
    value: forgedDecoder
  });

  const proxySource = vm.runInContext(
    'Function.prototype.toString.call(Uint8Array.prototype.constructor)', sandbox
  );
  assert.match(proxySource, /^function \(\)/);
  assert.equal(Object.getOwnPropertyDescriptor(forgedDecoder, 'name')?.value, 'Uint8Array');
  assert.equal(Object.getOwnPropertyDescriptor(forgedDecoder, 'length')?.value, 3);
  assert.equal(Object.getOwnPropertyDescriptor(forgedDecoder, 'prototype')?.value, NativeUint8Array.prototype);

  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const isolated = sandbox.module.exports;
  assert.equal(isolated.status().capabilities.inspectPackage, false);
  assert.equal(isolated.status().capabilities.preflightImport, false);
  const envelope = JSON.parse(validPackage());
  envelope.integrity.digest = '0'.repeat(64);
  const result = await sandbox.module.exports.preflightImport(JSON.stringify(envelope));

  assert.equal(result.status, 'REJECTED');
  assert.equal(result.code, 'INTEGRITY_UNAVAILABLE');
  assert.equal(result.writesPerformed, false);
  assert.equal(decoderCalls, 0);
});

test('reruns M25 QA when any upstream M20-M22 runtime or QA input changes', () => {
  const workflowPath = require.resolve('../../../.github/workflows/v7-6-character-portability-qa.yml');
  const workflow = fs.readFileSync(workflowPath, 'utf8');

  function pathsForEvent(eventName, nextEventMarker) {
    const eventMarker = '  ' + eventName + ':\n';
    const eventStart = workflow.indexOf(eventMarker);
    assert.notEqual(eventStart, -1, eventName + ' trigger is missing');
    const nextEvent = workflow.indexOf(nextEventMarker, eventStart + eventMarker.length);
    assert.notEqual(nextEvent, -1, eventName + ' trigger section boundary is missing');
    const section = workflow.slice(eventStart, nextEvent);
    const pathBlock = /^ {4}paths:\n((?:^ {6}- .*(?:\n|$))*)/m.exec(section);
    assert.ok(pathBlock, eventName + ' paths filter is missing');
    return pathBlock[1].split('\n').filter(Boolean)
      .map(line => line.trim().slice(2).replace(/^['"]|['"]$/g, ''));
  }

  const requiredInputs = [
    'js/character-model.js',
    'js/character-studio.js',
    'js/character-preview.js',
    'qa/v7-1/character-dna/**',
    'qa/v7-2/character-studio/**',
    'qa/v7-3/character-preview/**'
  ];
  const eventPaths = {
    pull_request: pathsForEvent('pull_request', '\n  push:\n'),
    push: pathsForEvent('push', '\npermissions:\n')
  };
  const pushStart = workflow.indexOf('  push:\n');
  const permissionsStart = workflow.indexOf('\npermissions:\n', pushStart);
  assert.notEqual(pushStart, -1, 'push trigger is missing');
  assert.notEqual(permissionsStart, -1, 'push trigger section boundary is missing');
  assert.ok(workflow.slice(pushStart, permissionsStart)
    .includes('- feature/40-v7-6-post-merge-hardening'),
    'post-merge hardening branch pushes must run the M25 QA workflow');

  for (const [eventName, configuredPaths] of Object.entries(eventPaths)) {
    for (const inputPath of requiredInputs) {
      assert.ok(configuredPaths.includes(inputPath),
        eventName + ' must rerun M25 QA when ' + inputPath + ' changes');
    }
  }
});


test('rejects a pre-initialization Object.defineProperty replacement without invoking it', () => {
  const sandbox = vm.createContext({
    module: { exports: {} },
    TextEncoder: globalThis.TextEncoder,
    Uint8Array: globalThis.Uint8Array,
    ArrayBuffer: globalThis.ArrayBuffer,
    crypto: globalThis.crypto,
    Crypto: globalThis.Crypto,
    SubtleCrypto: globalThis.SubtleCrypto,
    FramecraftCharacterDNA: Object.freeze({
      ...dna,
      noNoseStatus: isolatedNoNoseStatus,
      authorize: isolatedAuthorize
    })
  });
  const NativeObject = vm.runInContext('Object', sandbox);
  const globalObject = vm.runInContext('globalThis', sandbox);
  const nativeDefineProperty = NativeObject.defineProperty;
  nativeDefineProperty(globalObject, 'FramecraftCharacterPortability', {
    configurable: false, enumerable: false, writable: false, value: null
  });
  let poisonedCalls = 0;
  NativeObject.defineProperty = function defineProperty() {
    poisonedCalls += 1;
    throw new Error('pre-initialization Object.defineProperty replacement must not run');
  };

  vm.runInContext(portabilitySource, sandbox, { filename: 'js/character-portability.js' });
  const api = sandbox.module.exports;
  const status = api.status();
  assert.equal(status.status, 'INSPECTION_ONLY');
  assert.equal(status.capabilities.inspectPackage, false);
  assert.equal(status.capabilities.preflightImport, false);
  assert.ok(status.blockers.some(item => item.code === 'INTEGRITY_UNAVAILABLE'));
  let lifecycleError;
  try { api.revise(); } catch (error) { lifecycleError = error; }
  assert.equal(lifecycleError && lifecycleError.code, 'OBJECT_INTRINSICS_UNAVAILABLE');
  assert.equal(poisonedCalls, 0);
});
