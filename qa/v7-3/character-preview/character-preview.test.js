'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const DNA = require('../../../js/character-model.js');
const Preview = require('../../../js/character-preview.js');
const Studio = require('../../../js/character-studio.js');

function asset(extra) {
  return Object.assign({
    format: 'framecraft.character',
    schemaVersion: 1,
    id: 'char-qa-1',
    assetVersion: 1,
    name: 'QA Character',
    sourceClass: 'personal',
    owner: 'owner-a',
    namespace: 'namespace-a',
    license: { id: 'license-a', version: '1', reference: 'license-ref-a' },
    dna: {
      silhouette: 'Round',
      proportions: { headToBody: 1, torsoToLegs: 1, shoulderToHip: 1, armToTorso: 1 },
      anatomy: { hands: 'Open hands', fingers: 'Four fingers per hand', wrists: 'Rounded wrists' },
      face: { eyes: 'Round eyes', eyebrows: 'Straight brows', mouth: 'Curved mouth', expressionNotes: '' },
      clothingAccessories: ['Shirt'],
      palette: ['#112233'],
      personality: 'Friendly',
      actingStyle: 'Calm',
      poses: ['Neutral standing', 'Walking'],
      expressions: ['Neutral', 'Happy'],
      references: []
    },
    rig: {
      id: 'rig-unverified',
      version: 1,
      type: '2d articulated',
      contractVersion: '2d-rig/1',
      parameters: { arm_bend: 0.5, hand_mode: 'four-finger' }
    },
    dependencies: []
  }, extra || {});
}

function candidate(value) {
  return {
    candidateId: 'candidate-qa-1',
    sessionId: 'session-qa-1',
    assetJSON: JSON.stringify(value || asset())
  };
}

function authorizedModel(overrides) {
  return Object.assign({}, DNA, {
    authorize: function (_snapshot, action) {
      return {
        allowed: action === 'read' || action === 'use',
        status: 'AUTHORIZED',
        reason: 'Fixture authority grant.'
      };
    }
  }, overrides || {});
}

test('M22 revalidates candidate with M20 and labels identity as unverified claims', function () {
  const controller = Preview.createController({ model: DNA });
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, true);
  assert.equal(result.state.status, Preview.statuses.CANDIDATE_READY);
  assert.equal(result.state.identity.kind, 'candidate-claim');
  assert.equal(result.state.identity.identityTrust, 'UNVERIFIED');
  assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.state.visualStatus, 'REVIEW_REQUIRED');
  assert.deepEqual(result.state.palette, ['#112233']);
  controller.close();
});


test('M22 rejects stale reentrant candidate and saved-version operations without overwriting newer state', function () {
  let controller;
  let reenterCandidate = false;
  const candidateModel = authorizedModel({
    parse: function (raw) {
      if (!reenterCandidate) {
        reenterCandidate = true;
        const newer = controller.setCandidate({
          candidateId: 'candidate-newer',
          sessionId: 'session-newer',
          assetJSON: JSON.stringify(asset({ name: 'Newer nested candidate' }))
        });
        assert.equal(newer.ok, true);
      }
      return DNA.parse(raw);
    }
  });
  controller = Preview.createController({ model: candidateModel });
  const outerCandidate = controller.setCandidate({
    candidateId: 'candidate-older',
    sessionId: 'session-older',
    assetJSON: JSON.stringify(asset({ name: 'Older outer candidate' }))
  });
  assert.equal(outerCandidate.ok, false);
  assert.equal(outerCandidate.code, 'STALE_OPERATION');
  assert.equal(controller.getState().identity.candidateId, 'candidate-newer');
  assert.equal(controller.getState().identity.identityTrust, 'UNVERIFIED');
  controller.close();

  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  let savedController;
  let reenterSaved = false;
  const savedModel = authorizedModel({
    resolveProjectReference: function () {
      if (!reenterSaved) {
        reenterSaved = true;
        const newer = savedController.setCandidate({
          candidateId: 'candidate-wins',
          sessionId: 'session-wins',
          assetJSON: JSON.stringify(asset({ name: 'Candidate supersedes resolver' }))
        });
        assert.equal(newer.ok, true);
      }
      return { status: 'available', assetJSON: JSON.stringify(asset()) };
    }
  });
  savedController = Preview.createController({ model: savedModel });
  const savedResult = savedController.setSavedVersion(JSON.stringify(reference));
  assert.equal(savedResult.ok, false);
  assert.equal(savedResult.code, 'STALE_OPERATION');
  assert.equal(savedController.getState().identity.kind, 'candidate-claim');
  assert.equal(savedController.getState().identity.candidateId, 'candidate-wins');
  savedController.close();
});

test('M22 aborts a metadata plan when M20 reentrantly invalidates its selected source', async function () {
  let controller;
  let clearDuringParse = false;
  const model = authorizedModel({
    parse: function (raw) {
      if (clearDuringParse) {
        clearDuringParse = false;
        controller.clearCandidate();
      }
      return DNA.parse(raw);
    }
  });
  controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  clearDuringParse = true;
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'STALE_OPERATION');
  assert.equal(result.renderInvoked, false);
  assert.equal(result.state.identity, null);
  assert.equal(result.state.tileCount, 0);
  assert.deepEqual(result.state.tiles, []);
  assert.equal(result.state.status, Preview.statuses.EMPTY);
  controller.close();
});

test('M22 emit returns the latest state after a subscriber re-enters the controller', function () {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate(candidate()).ok, true);

  let reentered = false;
  let nestedResult = null;
  const unsubscribe = controller.subscribe(function (current) {
    if (!reentered && current.status === Preview.statuses.EMPTY && current.identity === null) {
      reentered = true;
      nestedResult = controller.setCandidate({
        candidateId: 'candidate-from-listener',
        sessionId: 'session-from-listener',
        assetJSON: JSON.stringify(asset({ name: 'Nested listener candidate' }))
      });
    }
  });

  const cleared = controller.clearCandidate();
  assert.equal(reentered, true);
  assert.equal(nestedResult.ok, true);
  assert.equal(cleared.status, Preview.statuses.CANDIDATE_READY);
  assert.equal(cleared.identity.candidateId, 'candidate-from-listener');
  assert.equal(cleared.identity.identityTrust, 'UNVERIFIED');
  assert.equal(cleared.generation, controller.getState().generation);
  assert.equal(controller.getState().identity.candidateId, 'candidate-from-listener');

  unsubscribe();
  controller.close();
});

test('M21 exposes only a current immutable canonical DNA snapshot to M22 and invalidates stale handoffs', function () {
  const session = Studio.createSession(DNA);
  assert.equal(session.getPreviewCandidate(), null);
  session.setRawResponse(JSON.stringify(asset()));
  assert.equal(session.validate().status, 'CANDIDATE_READY');

  const handoff = session.getPreviewCandidate();
  assert.ok(Object.isFrozen(handoff));
  assert.deepEqual(Object.keys(handoff).sort(), ['assetJSON', 'candidateId', 'sessionId']);
  assert.match(handoff.candidateId, /^m21-candidate-[1-9][0-9]*$/);
  assert.match(handoff.sessionId, /^m21-session-[1-9][0-9]*$/);
  assert.equal(typeof handoff.assetJSON, 'string');
  assert.equal(handoff.assetJSON, DNA.serialize(DNA.parse(JSON.stringify(asset()))));

  const controller = Preview.createController({ model: DNA });
  const accepted = controller.setCandidate(handoff);
  assert.equal(accepted.ok, true);
  assert.equal(accepted.state.identity.identityTrust, 'UNVERIFIED');
  const bridge = accepted.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M21 candidate/session bridge';
  });
  assert.equal(bridge.status, 'AVAILABLE_UNVERIFIED');
  assert.equal(bridge.blocking, false);
  assert.equal(accepted.state.readiness.previewReady, false);
  controller.close();

  session.setRawResponse(JSON.stringify(asset({ name: 'Changed after validation' })));
  assert.equal(session.getPreviewCandidate(), null);
  session.cancel();
  assert.equal(session.getPreviewCandidate(), null);
  session.dispose();
  assert.throws(function () { session.getPreviewCandidate(); }, /ditutup/);

  const secondSession = Studio.createSession(DNA);
  secondSession.setRawResponse(JSON.stringify(asset()));
  secondSession.validate();
  assert.notEqual(secondSession.getPreviewCandidate().sessionId, handoff.sessionId);
  secondSession.dispose();
});


test('M21 publishes immutable state snapshots and notifies M22 subscribers when a candidate becomes stale', function () {
  const session = Studio.createSession(DNA);
  const observed = [];
  const unsubscribe = session.subscribe(function (current) {
    observed.push(current);
  });
  assert.equal(observed.length, 1);
  assert.equal(observed[0].candidateCurrent, false);

  session.setRawResponse(JSON.stringify(asset()));
  session.validate();
  assert.equal(observed.at(-1).candidateCurrent, true);
  assert.equal(Object.isFrozen(observed.at(-1)), true);

  session.setDescription('QA Character', 'Updated description invalidates the previous candidate.');
  assert.equal(observed.at(-1).candidateCurrent, false);
  assert.equal(session.getPreviewCandidate(), null);

  session.setRawResponse(JSON.stringify(asset()));
  session.validate();
  assert.equal(observed.at(-1).candidateCurrent, true);
  session.retry();
  assert.equal(observed.at(-1).candidateCurrent, false);
  session.setRawResponse(JSON.stringify(asset()));
  session.validate();
  session.cancel();
  assert.equal(observed.at(-1).candidateCurrent, false);

  session.dispose();
  assert.equal(observed.at(-1).status, 'DISPOSED');
  const countAfterDispose = observed.length;
  unsubscribe();
  assert.equal(observed.length, countAfterDispose);
});

test('M22 accepts cross-realm plain-data M20 authorization for read and use', function () {
  const decision = vm.runInNewContext(
    '({ allowed: true, status: "AUTHORIZED", reason: "Fixture authority grant." })'
  );
  const model = Object.assign({}, DNA, {
    authorize: function () { return decision; },
    resolveProjectReference: function () {
      return { status: 'available', assetJSON: JSON.stringify(asset()) };
    }
  });
  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  const controller = Preview.createController({ model: model });
  const result = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(result.ok, true);
  const authorization = result.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(authorization.status, 'AUTHORIZED');
  assert.equal(authorization.blocking, false);
  controller.close();
});

test('M22 rejects custom-prototype authorization envelopes that spoof the Object constructor', function () {
  const fakeObjectConstructor = function Object() {};
  const fakePrototype = globalThis.Object.create(null);
  globalThis.Object.defineProperty(fakePrototype, 'constructor', {
    value: fakeObjectConstructor,
    enumerable: false,
    writable: true,
    configurable: true
  });
  fakeObjectConstructor.prototype = fakePrototype;
  const decision = globalThis.Object.create(fakePrototype);
  globalThis.Object.defineProperties(decision, {
    allowed: { value: true, enumerable: true, configurable: true },
    status: { value: 'AUTHORIZED', enumerable: true, configurable: true },
    reason: { value: 'Forged custom prototype must not authorize.', enumerable: true, configurable: true }
  });
  const model = globalThis.Object.assign({}, DNA, {
    authorize: function () { return decision; }
  });
  const controller = Preview.createController({ model: model });
  const result = controller.setCandidate(candidate());
  const diagnostic = result.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(diagnostic.status, 'MALFORMED');
  assert.equal(diagnostic.blocking, true);
  controller.close();
});

test('M22 rejects accessor and proxy M20 authorization responses without reading them', function () {
  let accessorReads = 0;
  const accessorDecision = { status: 'AUTHORIZED', reason: 'Unsafe accessor fixture.' };
  Object.defineProperty(accessorDecision, 'allowed', {
    enumerable: true,
    get: function () {
      accessorReads++;
      return true;
    }
  });
  const accessorModel = Object.assign({}, DNA, {
    authorize: function () { return accessorDecision; }
  });
  const accessorController = Preview.createController({ model: accessorModel });
  const candidateResult = accessorController.setCandidate(candidate());
  assert.equal(candidateResult.ok, true);
  const accessorDiagnostic = candidateResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(accessorDiagnostic.status, 'MALFORMED');
  assert.equal(accessorDiagnostic.blocking, true);
  assert.equal(accessorReads, 0);
  accessorController.close();

  let proxyReads = 0;
  const proxyDecision = new Proxy(
    { allowed: true, status: 'AUTHORIZED', reason: 'Proxy must not authorize.' },
    {
      get: function () {
        proxyReads++;
        return true;
      },
      getOwnPropertyDescriptor: function (target, key) {
        if (key === 'allowed') throw new Error('Authorization descriptor trap failed.');
        return Reflect.getOwnPropertyDescriptor(target, key);
      }
    }
  );
  const proxyModel = Object.assign({}, DNA, {
    authorize: function () { return proxyDecision; },
    resolveProjectReference: function () {
      return { status: 'available', assetJSON: JSON.stringify(asset()) };
    }
  });
  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  const proxyController = Preview.createController({ model: proxyModel });
  const savedResult = proxyController.setSavedVersion(JSON.stringify(reference));
  assert.equal(savedResult.ok, false);
  assert.equal(savedResult.code, 'READ_AUTHORITY_DENIED');
  assert.equal(savedResult.state.identity, null);
  assert.equal(proxyReads, 0);
  proxyController.close();

  for (const invalidStatus of ['', 'S'.repeat(129)]) {
    const malformedStatusModel = Object.assign({}, DNA, {
      authorize: function () {
        return { allowed: true, status: invalidStatus, reason: 'Fixture authority response.' };
      }
    });
    const malformedStatusController = Preview.createController({ model: malformedStatusModel });
    const malformedStatusResult = malformedStatusController.setCandidate(candidate());
    const malformedStatusDiagnostic = malformedStatusResult.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(malformedStatusDiagnostic.status, 'MALFORMED');
    assert.equal(malformedStatusDiagnostic.blocking, true);
    malformedStatusController.close();
  }
});


test('M22 rejects non-string M20 authorization reasons and reason accessors fail closed', function () {
  for (const reason of [null, 7, {}, []]) {
    const model = Object.assign({}, DNA, {
      authorize: function () {
        return { allowed: true, status: 'AUTHORIZED', reason: reason };
      }
    });
    const controller = Preview.createController({ model: model });
    const result = controller.setCandidate(candidate());
    const diagnostic = result.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(diagnostic.status, 'MALFORMED');
    assert.equal(diagnostic.blocking, true);
    controller.close();
  }

  let reasonReads = 0;
  const accessorDecision = { allowed: true, status: 'AUTHORIZED' };
  Object.defineProperty(accessorDecision, 'reason', {
    enumerable: true,
    get: function () {
      reasonReads++;
      return 'Unsafe accessor reason.';
    }
  });
  const accessorModel = Object.assign({}, DNA, {
    authorize: function () { return accessorDecision; }
  });
  const accessorController = Preview.createController({ model: accessorModel });
  const accessorResult = accessorController.setCandidate(candidate());
  const accessorDiagnostic = accessorResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(accessorDiagnostic.status, 'MALFORMED');
  assert.equal(accessorDiagnostic.blocking, true);
  assert.equal(reasonReads, 0);
  accessorController.close();

  const optionalReasonModel = Object.assign({}, DNA, {
    authorize: function () { return { allowed: true, status: 'AUTHORIZED' }; }
  });
  const optionalReasonController = Preview.createController({ model: optionalReasonModel });
  const optionalReasonResult = optionalReasonController.setCandidate(candidate());
  const optionalReasonDiagnostic = optionalReasonResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(optionalReasonDiagnostic.status, 'AUTHORIZED');
  assert.equal(optionalReasonDiagnostic.blocking, false);
  optionalReasonController.close();
});

test('M22 builds only a blocked pose/expression matrix and never invokes a renderer', async function () {
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  assert.equal(Object.prototype.hasOwnProperty.call(controller, 'configureRuntime'), false);
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'DEPENDENCY_UNAVAILABLE');
  assert.equal(result.renderInvoked, false);
  assert.equal(result.state.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.state.tiles.length, 4);
  assert.ok(result.state.tiles.every(function (tile) {
    return tile.status === 'BLOCKED' && tile.url === null;
  }));
  assert.equal(result.state.visualStatus, 'REVIEW_REQUIRED');
  assert.ok(result.state.readiness.blockers.some(function (x) { return /M20 rig compatibility/.test(x); }));
  const useAuthority = result.state.readiness.diagnostics.find(function (x) {
    return x.label === 'M20 read/use authority';
  });
  assert.equal(useAuthority.status, 'AUTHORIZED');
  assert.equal(useAuthority.blocking, false);
  const m21Bridge = result.state.readiness.diagnostics.find(function (x) { return x.label === 'M21 candidate/session bridge'; });
  assert.equal(m21Bridge.status, 'AVAILABLE_UNVERIFIED');
  assert.equal(m21Bridge.blocking, false);
  assert.match(m21Bridge.detail, /snapshot DNA kanonis immutable/);
  assert.equal(result.state.readiness.blockers.some(function (x) { return /M21 candidate\/session bridge/.test(x); }), false);
  assert.doesNotMatch(m21Bridge.detail, /belum merged/);
  assert.ok(result.state.readiness.blockers.some(function (x) { return /DNA→M11 rig adapter/.test(x); }));
  controller.close();
});

test('M22 rejects malformed DNA and accessor-bearing candidate envelopes without invoking getters', function () {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate({
    candidateId: 'candidate-qa-1',
    sessionId: 'session-qa-1',
    assetJSON: '{'
  }).ok, false);
  let invoked = false;
  const input = { sessionId: 'session-qa-1', assetJSON: JSON.stringify(asset()) };
  Object.defineProperty(input, 'candidateId', {
    enumerable: true,
    get: function () { invoked = true; return 'candidate-qa-1'; }
  });
  assert.equal(controller.setCandidate(input).ok, false);
  assert.equal(invoked, false);
  assert.equal(controller.getState().identity, null);
  controller.close();
});

test('M22 never substitutes a latest asset when exact-version resolver is unavailable', function () {
  const value = DNA.parse(JSON.stringify(asset()));
  const reference = DNA.createProjectReference(value);
  const controller = Preview.createController({ model: DNA });
  const result = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'EXACT_VERSION_UNAVAILABLE');
  assert.equal(result.state.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.state.identity, null);
  assert.equal(result.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  }).status, 'UNAVAILABLE');
  controller.close();
});

test('M22 rejects exact-version resolver snapshots that do not match the requested character reference', function () {
  const pinnedAsset = asset();
  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(pinnedAsset)));
  const mismatches = [
    { label: 'asset ID', resolved: asset({ id: 'char-qa-other' }) },
    { label: 'asset version', resolved: asset({ assetVersion: 2 }) },
    { label: 'owner', resolved: asset({ owner: 'owner-other' }) },
    { label: 'namespace', resolved: asset({ namespace: 'namespace-other' }) },
    { label: 'rig version', resolved: asset({
      rig: Object.assign({}, pinnedAsset.rig, { version: 2 })
    }) }
  ];

  for (const item of mismatches) {
    let authorizationCalls = 0;
    const model = Object.assign({}, DNA, {
      resolveProjectReference: function () {
        return { status: 'available', assetJSON: JSON.stringify(item.resolved) };
      },
      authorize: function () {
        authorizationCalls++;
        return { allowed: true, status: 'AUTHORIZED', reason: 'Fixture authority grant.' };
      }
    });
    const controller = Preview.createController({ model: model });
    const result = controller.setSavedVersion(JSON.stringify(reference));
    assert.equal(result.ok, false, item.label);
    assert.equal(result.code, 'EXACT_VERSION_MISMATCH', item.label);
    assert.equal(result.state.identity, null, item.label);
    assert.equal(result.state.tileCount, 0, item.label);
    assert.equal(result.state.readiness.diagnostics.find(function (entry) {
      return entry.label === 'M20 exact-version resolver';
    }).status, 'UNAVAILABLE', item.label);
    assert.equal(authorizationCalls, 0, item.label);
    controller.close();
  }
});

test('M22 handles thrown accessor-backed errors without invoking their fields', function () {
  function hostileThrown() {
    const reads = { code: 0, message: 0 };
    const value = {};
    Object.defineProperty(value, 'code', {
      enumerable: true,
      get: function () {
        reads.code++;
        throw new Error('code getter must not run');
      }
    });
    Object.defineProperty(value, 'message', {
      enumerable: true,
      get: function () {
        reads.message++;
        throw new Error('message getter must not run');
      }
    });
    return { value: value, reads: reads };
  }

  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));

  const resolverFailure = hostileThrown();
  const resolverModel = Object.assign({}, DNA, {
    resolveProjectReference: function () { throw resolverFailure.value; }
  });
  const savedController = Preview.createController({ model: resolverModel });
  let savedResult;
  assert.doesNotThrow(function () {
    savedResult = savedController.setSavedVersion(JSON.stringify(reference));
  });
  assert.equal(savedResult.ok, false);
  assert.equal(savedResult.code, 'DEPENDENCY_UNAVAILABLE');
  assert.equal(savedResult.state.message, 'Kegagalan preview.');
  assert.deepEqual(resolverFailure.reads, { code: 0, message: 0 });
  savedController.close();

  const proxyFailure = hostileThrown();
  const proxyResponse = new Proxy({}, {
    ownKeys: function () { throw proxyFailure.value; }
  });
  const proxyModel = Object.assign({}, DNA, {
    resolveProjectReference: function () { return proxyResponse; }
  });
  const proxyController = Preview.createController({ model: proxyModel });
  let proxyResult;
  assert.doesNotThrow(function () {
    proxyResult = proxyController.setSavedVersion(JSON.stringify(reference));
  });
  assert.equal(proxyResult.ok, false);
  assert.equal(proxyResult.code, 'INVALID_RECORD');
  assert.deepEqual(proxyFailure.reads, { code: 0, message: 0 });
  proxyController.close();

  const candidateFailure = hostileThrown();
  const candidateModel = Object.assign({}, DNA, {
    parse: function () { throw candidateFailure.value; }
  });
  const candidateController = Preview.createController({ model: candidateModel });
  let candidateResult;
  assert.doesNotThrow(function () {
    candidateResult = candidateController.setCandidate(candidate());
  });
  assert.equal(candidateResult.ok, false);
  assert.equal(candidateResult.code, 'INVALID_CANDIDATE');
  assert.equal(candidateResult.state.message, 'Kegagalan preview.');
  assert.deepEqual(candidateFailure.reads, { code: 0, message: 0 });
  candidateController.close();
});


test('M22 denies metadata planning when M20 use authority is unavailable', async function () {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'USE_AUTHORITY_DENIED');
  assert.equal(result.renderInvoked, false);
  assert.equal(result.state.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.state.renderStatus, 'BLOCKED_DEPENDENCY');
  assert.equal(result.state.tileCount, 0);
  assert.deepEqual(result.state.tiles, []);
  const authority = result.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(authority.status, 'authority-unavailable');
  assert.equal(authority.blocking, true);
  controller.close();
});

test('M22 rechecks use authority at planning time and clears stale tiles on revocation', async function () {
  let allowed = true;
  let calls = 0;
  const model = authorizedModel({
    authorize: function (_snapshot, action) {
      calls++;
      assert.equal(action, 'use');
      return allowed
        ? { allowed: true, status: 'AUTHORIZED', reason: 'Fixture authority grant.' }
        : { allowed: false, status: 'DENIED', reason: 'Fixture authority revoked.' };
    }
  });
  const controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  calls = 0;

  const planned = await controller.preview();
  assert.equal(calls, 1);
  assert.equal(planned.state.tileCount, 4);
  assert.ok(planned.state.tiles.every(function (tile) {
    return tile.status === 'BLOCKED' && tile.url === null;
  }));

  allowed = false;
  calls = 0;
  const denied = await controller.preview();
  assert.equal(calls, 1);
  assert.equal(denied.ok, false);
  assert.equal(denied.code, 'USE_AUTHORITY_DENIED');
  assert.equal(denied.renderInvoked, false);
  assert.equal(denied.state.tileCount, 0);
  assert.deepEqual(denied.state.tiles, []);
  const authority = denied.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(authority.status, 'DENIED');
  assert.equal(authority.blocking, true);
  controller.close();
});

test('M22 rejects accessor-backed use authority before creating metadata tiles', async function () {
  let getterReads = 0;
  const decision = { status: 'AUTHORIZED', reason: 'Accessor must not authorize.' };
  Object.defineProperty(decision, 'allowed', {
    enumerable: true,
    get: function () {
      getterReads++;
      return true;
    }
  });
  const model = Object.assign({}, DNA, {
    authorize: function () { return decision; }
  });
  const controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  getterReads = 0;
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'USE_AUTHORITY_DENIED');
  assert.equal(result.renderInvoked, false);
  assert.equal(result.state.tileCount, 0);
  assert.deepEqual(result.state.tiles, []);
  assert.equal(getterReads, 0);
  const authority = result.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(authority.status, 'MALFORMED');
  assert.equal(authority.blocking, true);
  controller.close();
});

test('M22 refuses to truncate a pose sheet above its explicit technical bound', async function () {
  const value = asset();
  value.dna.poses = [
    'Neutral standing',
    'Three-quarter turn',
    'Walking',
    'Sitting',
    'Neutral standing'
  ];
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate(candidate(value)).ok, true);
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'SHEET_LIMIT_EXCEEDED');
  assert.equal(result.state.status, Preview.statuses.UNSUPPORTED);
  assert.equal(result.state.tiles.length, 0);
  controller.close();
});

test('M22 cancellation and disposal do not mutate the input DNA', async function () {
  const raw = JSON.stringify(asset());
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate({
    candidateId: 'candidate-qa-1',
    sessionId: 'session-qa-1',
    assetJSON: raw
  }).ok, true);
  const planned = await controller.preview();
  assert.equal(planned.state.tileCount, 4);
  assert.equal(controller.cancel().status, Preview.statuses.CANCELLED);
  assert.equal(controller.getState().identity.kind, 'candidate-claim');
  assert.equal(JSON.stringify(asset()), raw);
  assert.equal(controller.close().status, Preview.statuses.CLOSED);
  assert.equal(controller.close().status, Preview.statuses.CLOSED);
});


test('M22 accepts only strict bounded NO NOSE review evidence', function () {
  const symbolResponse = { status: 'REVIEW_REQUIRED', reason: 'Review is pending.' };
  symbolResponse[Symbol('extra')] = true;
  const proxyResponse = new Proxy(
    { status: 'REVIEW_REQUIRED', reason: 'Review is pending.' },
    { ownKeys: function () { throw new Error('Proxy inspection failed.'); } }
  );
  const invalidResponses = [
    { name: 'PASS status', response: { status: 'PASS', reason: 'Visual pass is not authorized.' } },
    { name: 'blank reason', response: { status: 'REVIEW_REQUIRED', reason: '  ' } },
    { name: 'oversized UTF-8 reason', response: { status: 'REVIEW_REQUIRED', reason: 'é'.repeat(257) } },
    { name: 'extra property', response: { status: 'REVIEW_REQUIRED', reason: 'Review is pending.', approved: true } },
    { name: 'symbol property', response: symbolResponse },
    { name: 'missing reason', response: { status: 'REVIEW_REQUIRED' } },
    { name: 'array response', response: ['REVIEW_REQUIRED', 'Review is pending.'] },
    { name: 'proxy trap failure', response: proxyResponse },
    { name: 'throwing verifier', throws: true }
  ];
  for (const item of invalidResponses) {
    const model = Object.assign({}, DNA, {
      noNoseStatus: function () {
        if (item.throws) throw new Error('Verifier unavailable.');
        return item.response;
      }
    });
    const controller = Preview.createController({ model: model });
    const result = controller.setCandidate(candidate());
    assert.equal(result.ok, false, item.name);
    assert.equal(result.code, 'NO_NOSE_REVIEW_REQUIRED', item.name);
    assert.equal(result.state.identity, null, item.name);
    assert.equal(result.state.tileCount, 0, item.name);
    assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED', item.name);
    controller.close();
  }

  let reasonReads = 0;
  const accessorResponse = { status: 'REVIEW_REQUIRED' };
  Object.defineProperty(accessorResponse, 'reason', {
    enumerable: true,
    get: function () {
      reasonReads++;
      return 'Review remains pending.';
    }
  });
  const accessorModel = Object.assign({}, DNA, {
    noNoseStatus: function () { return accessorResponse; }
  });
  const accessorController = Preview.createController({ model: accessorModel });
  const accessorResult = accessorController.setCandidate(candidate());
  assert.equal(accessorResult.ok, false);
  assert.equal(accessorResult.code, 'NO_NOSE_REVIEW_REQUIRED');
  assert.equal(reasonReads, 0);
  assert.equal(accessorResult.state.identity, null);
  accessorController.close();

  const boundaryModel = Object.assign({}, DNA, {
    noNoseStatus: function () {
      return { status: 'REVIEW_REQUIRED', reason: 'é'.repeat(256) };
    }
  });
  const boundaryController = Preview.createController({ model: boundaryModel });
  assert.equal(boundaryController.setCandidate(candidate()).ok, true);
  boundaryController.close();
});

test('M22 applies strict NO NOSE evidence to exact saved-version intake', function () {
  const value = DNA.parse(JSON.stringify(asset()));
  const reference = DNA.createProjectReference(value);
  const model = Object.assign({}, DNA, {
    resolveProjectReference: function () {
      return { status: 'available', assetJSON: JSON.stringify(asset()) };
    },
    authorize: function () {
      return { allowed: true, status: 'allowed', reason: 'Read fixture only.' };
    },
    noNoseStatus: function () {
      return { status: 'PASS', reason: 'Visual pass is not authorized.' };
    }
  });
  const controller = Preview.createController({ model: model });
  const result = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NO_NOSE_REVIEW_REQUIRED');
  assert.equal(result.state.identity, null);
  assert.equal(result.state.tileCount, 0);
  assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED');
  controller.close();
});

test('M22 revalidates strict NO NOSE evidence immediately before metadata planning', async function () {
  let noNoseStatus = 'REVIEW_REQUIRED';
  const model = authorizedModel({
    noNoseStatus: function () {
      return { status: noNoseStatus, reason: 'Visual review remains pending.' };
    }
  });
  const controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  noNoseStatus = 'PASS';
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NO_NOSE_REVIEW_REQUIRED');
  assert.equal(result.renderInvoked, false);
  assert.equal(result.state.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.state.renderStatus, 'BLOCKED_DEPENDENCY');
  assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.state.tileCount, 0);
  assert.deepEqual(result.state.tiles, []);
  controller.close();
});

test('M22 contains no dynamic execution, network, storage, upload, or public runtime-adapter registration', function () {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  assert.doesNotMatch(source, /\beval\s*\(|new Function|fetch\s*\(|XMLHttpRequest|WebSocket|localStorage|indexedDB|sendBeacon|upload|configureRuntime/);
});


test('M22 exposes six DNA inspection descriptors without claiming render or visual approval', function () {
  const controller = Preview.createController({ model: DNA });
  const state = controller.setCandidate(candidate()).state;
  assert.deepEqual(state.inspectionCoverage.map(function (item) { return item.key; }), [
    'silhouette', 'proportions', 'face', 'clothingAccessories', 'hands', 'palette'
  ]);
  assert.equal(state.inspectionCoverage[0].summary, 'Round');
  assert.match(state.inspectionCoverage[1].summary, /headToBody/);
  assert.ok(state.inspectionCoverage.every(function (item) {
    return item.descriptorStatus === 'AVAILABLE' &&
      item.renderStatus === 'NOT_RENDERED' &&
      item.visualReviewStatus === 'REVIEW_REQUIRED';
  }));
  assert.equal(state.renderStatus, 'NOT_STARTED');
  assert.equal(state.artisticReviewStatus, 'REVIEW_REQUIRED');
  controller.close();
});

test('M22 binds every planned tile to the exact candidate claim and generation', async function () {
  const controller = Preview.createController({ model: authorizedModel() });
  const ready = controller.setCandidate(candidate()).state;
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.state.renderStatus, 'BLOCKED_DEPENDENCY');
  assert.ok(result.state.tiles.every(function (tile) {
    return tile.source.kind === 'candidate-claim' &&
      tile.source.candidateId === ready.identity.candidateId &&
      tile.source.sessionId === ready.identity.sessionId &&
      tile.source.claimedAssetId === ready.identity.claimedAssetId &&
      tile.source.claimedAssetVersion === ready.identity.claimedAssetVersion &&
      tile.source.schemaVersion === ready.identity.schemaVersion &&
      tile.source.identityTrust === 'UNVERIFIED' &&
      tile.source.generation === result.state.generation &&
      tile.url === null;
  }));
  controller.close();
});

test('M22 input replacement invalidates every tile from the previous candidate', async function () {
  const controller = Preview.createController({ model: authorizedModel() });
  const first = controller.setCandidate(candidate()).state;
  const planned = await controller.preview();
  assert.equal(planned.state.tiles.length, 4);
  const secondAsset = asset({ id: 'char-qa-2', assetVersion: 2 });
  const second = candidate(secondAsset);
  second.candidateId = 'candidate-qa-2';
  second.sessionId = 'session-qa-2';
  const replaced = controller.setCandidate(second).state;
  assert.ok(replaced.generation > first.generation);
  assert.equal(replaced.identity.candidateId, 'candidate-qa-2');
  assert.equal(replaced.identity.sessionId, 'session-qa-2');
  assert.equal(replaced.tileCount, 0);
  assert.equal(replaced.tiles.length, 0);
  assert.ok(replaced.inspectionCoverage.every(function (item) {
    return item.renderStatus === 'NOT_RENDERED';
  }));
  controller.close();
});

test('M22 cancellation changes technical render status but never changes visual review status', async function () {
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  const blocked = await controller.preview();
  assert.equal(blocked.state.renderStatus, 'BLOCKED_DEPENDENCY');
  assert.equal(blocked.state.artisticReviewStatus, 'REVIEW_REQUIRED');
  const cancelled = controller.cancel();
  assert.equal(cancelled.renderStatus, 'CANCELLED');
  assert.equal(cancelled.artisticReviewStatus, 'REVIEW_REQUIRED');
  assert.ok(cancelled.tiles.every(function (tile) { return tile.status === 'CANCELLED'; }));
  controller.close();
});


test('M22 resets stale saved-version diagnostics when a new candidate replaces a failed lookup', function () {
  const value = DNA.parse(JSON.stringify(asset()));
  const reference = DNA.createProjectReference(value);
  const controller = Preview.createController({ model: DNA });
  const failed = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(failed.ok, false);
  assert.equal(failed.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  }).status, 'UNAVAILABLE');
  const next = controller.setCandidate(candidate());
  assert.equal(next.ok, true);
  assert.equal(next.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  }).status, 'NOT_CHECKED');
  controller.close();
});

test('M22 close clears candidate-derived metadata and permanently rejects later inputs', function () {
  const controller = Preview.createController({ model: DNA });
  const ready = controller.setCandidate(candidate());
  assert.equal(ready.ok, true);
  assert.equal(ready.state.inspectionCoverage.length, 6);
  const observed = [];
  controller.subscribe(function (state) { observed.push(state); });
  const closed = controller.close();
  assert.equal(closed.status, Preview.statuses.CLOSED);
  assert.equal(closed.renderStatus, 'CLOSED');
  assert.equal(closed.identity, null);
  assert.deepEqual(closed.palette, []);
  assert.deepEqual(closed.inspectionCoverage, []);
  assert.deepEqual(closed.tiles, []);
  assert.equal(closed.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  }).status, 'NOT_CHECKED');
  assert.deepEqual(observed[observed.length - 1].inspectionCoverage, []);
  const candidateAfterClose = controller.setCandidate(candidate());
  assert.equal(candidateAfterClose.ok, false);
  assert.equal(candidateAfterClose.code, 'CLOSED');
  assert.equal(candidateAfterClose.state.status, Preview.statuses.CLOSED);
  const savedAfterClose = controller.setSavedVersion('{}');
  assert.equal(savedAfterClose.ok, false);
  assert.equal(savedAfterClose.code, 'CLOSED');
  assert.equal(savedAfterClose.state.status, Preview.statuses.CLOSED);
  assert.equal(controller.getState().identity, null);
});


test('M22 reports an empty pose sheet as unsupported input, not a dependency outage', async function () {
  const value = asset();
  value.dna.poses = [];
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate(candidate(value)).ok, true);
  const result = await controller.preview();
  assert.equal(result.ok, false);
  assert.equal(result.code, 'SHEET_EMPTY');
  assert.equal(result.state.status, Preview.statuses.UNSUPPORTED);
  assert.equal(result.state.renderStatus, 'UNSUPPORTED');
  assert.equal(result.state.tileCount, 0);
  controller.close();
});

test('M22 refresh invalidates the old generation and clears the stale metadata matrix', async function () {
  const controller = Preview.createController({ model: authorizedModel() });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  const planned = await controller.preview();
  assert.equal(planned.state.tileCount, 4);
  const refreshed = controller.refresh();
  assert.ok(refreshed.generation > planned.state.generation);
  assert.equal(refreshed.status, Preview.statuses.CANDIDATE_READY);
  assert.equal(refreshed.renderStatus, 'NOT_STARTED');
  assert.equal(refreshed.tileCount, 0);
  assert.deepEqual(refreshed.tiles, []);
  controller.close();
});

test('M22 panel gates metadata planning on use authority, limits cancellation to active tiles, and never enables rig rendering', function () {
  class FakeElement {
    constructor(tagName) {
      this.tagName = tagName;
      this.children = [];
      this.listeners = Object.create(null);
      this.attributes = Object.create(null);
      this.style = {};
      this.parentNode = null;
      this.disabled = false;
      this.textContent = '';
      this.className = '';
    }
    setAttribute(name, value) { this.attributes[name] = String(value); }
    append(...nodes) {
      for (const node of nodes) {
        if (!node) continue;
        this.children.push(node);
        node.parentNode = this;
      }
    }
    replaceChildren(...nodes) {
      for (const child of this.children) child.parentNode = null;
      this.children = [];
      this.append(...nodes);
    }
    addEventListener(type, listener) {
      (this.listeners[type] || (this.listeners[type] = [])).push(listener);
    }
    removeEventListener(type, listener) {
      this.listeners[type] = (this.listeners[type] || []).filter(item => item !== listener);
    }
    click() {
      if (this.disabled) return;
      for (const listener of (this.listeners.click || []).slice()) listener({ target: this });
    }
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter(child => child !== this);
      this.parentNode = null;
    }
  }
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis, 'document');
  const previousStudioPanel = Object.getOwnPropertyDescriptor(globalThis, 'FramecraftCharacterStudioPanel');
  Object.defineProperty(globalThis, 'document', {
    configurable: true,
    writable: true,
    value: { createElement: tagName => new FakeElement(tagName) }
  });
  let panel;
  let deniedPanel;
  let destroyed = false;
  let studioListeners = [];
  try {
    const deniedContainer = new FakeElement('main');
    deniedPanel = Preview.mount(deniedContainer, { model: DNA });
    const deniedButtons = [];
    function visitDenied(node) {
      if (node.tagName === 'button') deniedButtons.push(node);
      for (const child of node.children) visitDenied(child);
    }
    visitDenied(deniedContainer);
    const deniedPlanButton = deniedButtons.find(button =>
      button.textContent === 'Susun matriks pose / expression');
    assert.ok(deniedPlanButton);
    const deniedCandidate = deniedPanel.controller.setCandidate(candidate());
    assert.equal(deniedCandidate.ok, true);
    const deniedAuthority = deniedCandidate.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(deniedAuthority.blocking, true);
    assert.equal(deniedPlanButton.disabled, true);
    deniedPlanButton.click();
    assert.equal(deniedPanel.controller.getState().tileCount, 0);
    deniedPanel.destroy();
    deniedPanel = null;

    // Older/partial M21 panels must not hand off candidates without a
    // working lifecycle subscription that can invalidate stale snapshots.
    Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
      configurable: true,
      writable: true,
      value: Object.freeze({
        getPreviewCandidate: function () { return candidate(); }
      })
    });
    const legacyContainer = new FakeElement('main');
    panel = Preview.mount(legacyContainer, { model: authorizedModel() });
    const legacyButtons = [];
    function visitLegacy(node) {
      if (node.tagName === 'button') legacyButtons.push(node);
      for (const child of node.children) visitLegacy(child);
    }
    visitLegacy(legacyContainer);
    const legacyImportButton = legacyButtons.find(button => button.textContent === 'Ambil candidate M21');
    const legacyPlanButton = legacyButtons.find(button => button.textContent === 'Susun matriks pose / expression');
    assert.ok(legacyImportButton && legacyPlanButton);
    legacyImportButton.click();
    assert.equal(panel.controller.getState().identity, null);
    assert.equal(legacyPlanButton.disabled, true);
    panel.destroy();
    panel = null;

    Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
      configurable: true,
      writable: true,
      value: Object.freeze({
        getPreviewCandidate: function () { return candidate(); },
        subscribe: function (listener) {
          studioListeners.push(listener);
          listener(Object.freeze({ status: 'CANDIDATE_READY', candidateCurrent: true }));
          return function () {
            studioListeners = studioListeners.filter(function (item) { return item !== listener; });
          };
        }
      })
    });
    const container = new FakeElement('main');
    let onModelParse = null;
    const reentrantModel = authorizedModel({
      parse: function (raw) {
        if (typeof onModelParse === 'function') onModelParse();
        return DNA.parse(raw);
      }
    });
    panel = Preview.mount(container, { model: reentrantModel });
    const buttons = [];
    function visit(node) {
      if (node.tagName === 'button') buttons.push(node);
      for (const child of node.children) visit(child);
    }
    visit(container);
    const importButton = buttons.find(button => button.textContent === 'Ambil candidate M21');
    const planButton = buttons.find(button => button.textContent === 'Susun matriks pose / expression');
    const renderButton = buttons.find(button => button.textContent === 'Render actual rig');
    const cancelButton = buttons.find(button => button.textContent === 'Batalkan matriks');
    assert.ok(importButton && planButton && renderButton && cancelButton);
    assert.equal(cancelButton.disabled, true);
    importButton.click();
    assert.equal(panel.controller.getState().identity.identityTrust, 'UNVERIFIED');
    assert.equal(planButton.disabled, false);
    assert.equal(studioListeners.length, 1);
    studioListeners[0](Object.freeze({ status: 'DESCRIPTION_READY', candidateCurrent: false }));
    assert.equal(panel.controller.getState().identity, null);
    assert.equal(panel.controller.getState().tileCount, 0);
    assert.equal(planButton.disabled, true);
    importButton.click();
    assert.equal(panel.controller.getState().identity.identityTrust, 'UNVERIFIED');
    assert.equal(planButton.disabled, false);

    // A notification already queued by the previous M21 panel must not clear
    // the candidate imported from its replacement panel.
    const previousPanelNotification = studioListeners[0];
    assert.equal(typeof previousPanelNotification, 'function');
    Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
      configurable: true,
      writable: true,
      value: Object.freeze({
        getPreviewCandidate: function () {
          return Object.freeze({
            candidateId: 'replacement-candidate',
            sessionId: 'replacement-session',
            assetJSON: JSON.stringify(asset({ name: 'Replacement M21 candidate' }))
          });
        },
        subscribe: function (listener) {
          studioListeners.push(listener);
          listener(Object.freeze({ status: 'CANDIDATE_READY', candidateCurrent: true }));
          return function () {
            studioListeners = studioListeners.filter(function (item) { return item !== listener; });
          };
        }
      })
    });
    importButton.click();
    assert.equal(studioListeners.length, 1);
    assert.equal(panel.controller.getState().identity.candidateId, 'replacement-candidate');
    previousPanelNotification(Object.freeze({ status: 'DISPOSED', candidateCurrent: false }));
    assert.equal(panel.controller.getState().identity.candidateId, 'replacement-candidate');
    assert.equal(planButton.disabled, false);

    // The handoff method itself can replace the globally mounted panel.
    // Its returned envelope belongs to the old panel and must not be accepted.
    const finalPanel = Object.freeze({
      getPreviewCandidate: function () {
        return Object.freeze({
          candidateId: 'final-panel-candidate',
          sessionId: 'final-panel-session',
          assetJSON: JSON.stringify(asset({ name: 'Final active M21 candidate' }))
        });
      },
      subscribe: function (listener) {
        studioListeners.push(listener);
        listener(Object.freeze({ status: 'CANDIDATE_READY', candidateCurrent: true }));
        return function () {
          studioListeners = studioListeners.filter(function (item) { return item !== listener; });
        };
      }
    });
    const swappingPanel = Object.freeze({
      getPreviewCandidate: function () {
        Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
          configurable: true,
          writable: true,
          value: finalPanel
        });
        return Object.freeze({
          candidateId: 'stale-race-candidate',
          sessionId: 'stale-race-session',
          assetJSON: JSON.stringify(asset({ name: 'Must not be accepted' }))
        });
      },
      subscribe: function (listener) {
        studioListeners.push(listener);
        listener(Object.freeze({ status: 'CANDIDATE_READY', candidateCurrent: true }));
        return function () {
          studioListeners = studioListeners.filter(function (item) { return item !== listener; });
        };
      }
    });
    Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
      configurable: true,
      writable: true,
      value: swappingPanel
    });
    importButton.click();
    assert.equal(panel.controller.getState().identity, null);
    assert.equal(panel.controller.getState().tileCount, 0);
    assert.equal(planButton.disabled, true);
    assert.equal(studioListeners.length, 0);

    importButton.click();
    assert.equal(panel.controller.getState().identity.candidateId, 'final-panel-candidate');
    assert.equal(planButton.disabled, false);
    assert.equal(studioListeners.length, 1);

    // A synchronous M21 state notification during M20 validation must
    // invalidate the just-parsed envelope rather than allowing it to be
    // committed after the subscription callback cleared the old candidate.
    let lifecycleChangedDuringValidation = false;
    const currentListener = studioListeners[0];
    onModelParse = function () {
      if (lifecycleChangedDuringValidation) return;
      lifecycleChangedDuringValidation = true;
      currentListener(Object.freeze({ status: 'DESCRIPTION_READY', candidateCurrent: false }));
    };
    importButton.click();
    onModelParse = null;
    assert.equal(lifecycleChangedDuringValidation, true);
    assert.equal(panel.controller.getState().identity, null);
    assert.equal(panel.controller.getState().tileCount, 0);
    assert.equal(planButton.disabled, true);
    assert.equal(studioListeners.length, 1);

    // A panel replacement during M20 parsing/serialization is also stale,
    // even though the original envelope was read from an active panel.
    const postValidationPanel = Object.freeze({
      getPreviewCandidate: function () {
        return Object.freeze({
          candidateId: 'post-validation-candidate',
          sessionId: 'post-validation-session',
          assetJSON: JSON.stringify(asset({ name: 'Post-validation active candidate' }))
        });
      },
      subscribe: function (listener) {
        studioListeners.push(listener);
        listener(Object.freeze({ status: 'CANDIDATE_READY', candidateCurrent: true }));
        return function () {
          studioListeners = studioListeners.filter(function (item) { return item !== listener; });
        };
      }
    });
    let panelChangedDuringValidation = false;
    onModelParse = function () {
      if (panelChangedDuringValidation) return;
      panelChangedDuringValidation = true;
      Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', {
        configurable: true,
        writable: true,
        value: postValidationPanel
      });
    };
    importButton.click();
    onModelParse = null;
    assert.equal(panelChangedDuringValidation, true);
    assert.equal(panel.controller.getState().identity, null);
    assert.equal(panel.controller.getState().tileCount, 0);
    assert.equal(planButton.disabled, true);
    assert.equal(studioListeners.length, 0);

    importButton.click();
    assert.equal(panel.controller.getState().identity.candidateId, 'post-validation-candidate');
    assert.equal(planButton.disabled, false);
    assert.equal(studioListeners.length, 1);

    planButton.click();
    assert.equal(cancelButton.disabled, false);
    assert.equal(renderButton.disabled, true);
    cancelButton.click();
    assert.equal(panel.controller.getState().status, Preview.statuses.CANCELLED);
    assert.ok(panel.controller.getState().tiles.every(tile => tile.status === 'CANCELLED'));
    assert.equal(cancelButton.disabled, true);
    panel.destroy();
    destroyed = true;
    assert.equal(studioListeners.length, 0);
    assert.equal(container.children.length, 0);
  } finally {
    if (deniedPanel) deniedPanel.destroy();
    if (panel && !destroyed) panel.destroy();
    if (previousDocument) Object.defineProperty(globalThis, 'document', previousDocument);
    else delete globalThis.document;
    if (previousStudioPanel) Object.defineProperty(globalThis, 'FramecraftCharacterStudioPanel', previousStudioPanel);
    else delete globalThis.FramecraftCharacterStudioPanel;
  }
});


test('M22 cancel is inert without an active matrix and idempotent after cancellation', async function () {
  const controller = Preview.createController({ model: authorizedModel() });

  const initial = controller.getState();
  const idleCancel = controller.cancel();
  assert.equal(idleCancel.status, initial.status);
  assert.equal(idleCancel.generation, initial.generation);
  assert.equal(idleCancel.tileCount, 0);

  assert.equal(controller.setCandidate(candidate()).ok, true);
  const planned = await controller.preview();
  assert.equal(planned.state.tileCount, 4);

  const cancelled = controller.cancel();
  assert.equal(cancelled.status, Preview.statuses.CANCELLED);
  assert.equal(cancelled.generation, planned.state.generation + 1);
  assert.ok(cancelled.tiles.every(function (tile) { return tile.status === 'CANCELLED'; }));

  const repeatedCancel = controller.cancel();
  assert.equal(repeatedCancel.status, Preview.statuses.CANCELLED);
  assert.equal(repeatedCancel.generation, cancelled.generation);
  assert.deepEqual(repeatedCancel.tiles, cancelled.tiles);

  const refreshed = controller.refresh();
  assert.equal(refreshed.tileCount, 0);
  const cancelAfterRefresh = controller.cancel();
  assert.equal(cancelAfterRefresh.status, refreshed.status);
  assert.equal(cancelAfterRefresh.generation, refreshed.generation);
  controller.close();
});


test('M22 rejects accessor, proxy, and ambiguous exact-version resolver responses without invoking getters', function () {
  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  const referenceJSON = JSON.stringify(reference);

  function rejectResolution(resolve) {
    const model = Object.assign({}, DNA, { resolveProjectReference: resolve });
    const controller = Preview.createController({ model: model });
    const result = controller.setSavedVersion(referenceJSON);
    assert.equal(result.ok, false);
    assert.equal(result.state.identity, null);
    assert.equal(result.state.tileCount, 0);
    assert.equal(result.state.renderStatus, 'BLOCKED_DEPENDENCY');
    controller.close();
    return result;
  }

  let statusReads = 0;
  const accessorStatus = {};
  Object.defineProperty(accessorStatus, 'status', {
    enumerable: true,
    get: function () {
      statusReads++;
      return 'available';
    }
  });
  const statusResult = rejectResolution(function () { return accessorStatus; });
  assert.equal(statusResult.code, 'INVALID_RECORD');
  assert.equal(statusReads, 0);

  let payloadReads = 0;
  const accessorPayload = { status: 'available' };
  Object.defineProperty(accessorPayload, 'assetJSON', {
    enumerable: true,
    get: function () {
      payloadReads++;
      return JSON.stringify(asset());
    }
  });
  const payloadResult = rejectResolution(function () { return accessorPayload; });
  assert.equal(payloadResult.code, 'INVALID_RECORD');
  assert.equal(payloadReads, 0);

  let proxyReads = 0;
  const proxyResolution = new Proxy(
    { status: 'available', assetJSON: JSON.stringify(asset()) },
    {
      get: function () {
        proxyReads++;
        return 'available';
      },
      ownKeys: function () {
        throw new Error('Resolver ownKeys trap failed.');
      }
    }
  );
  const proxyResult = rejectResolution(function () { return proxyResolution; });
  assert.equal(proxyResult.code, 'INVALID_RECORD');
  assert.equal(proxyReads, 0);

  const duplicatedPayload = rejectResolution(function () {
    return {
      status: 'available',
      assetJSON: JSON.stringify(asset()),
      asset: JSON.parse(JSON.stringify(asset()))
    };
  });
  assert.equal(duplicatedPayload.code, 'EXACT_VERSION_UNAVAILABLE');

  const unexpectedField = rejectResolution(function () {
    return {
      status: 'available',
      assetJSON: JSON.stringify(asset()),
      approved: true
    };
  });
  assert.equal(unexpectedField.code, 'INVALID_RECORD');

  const objectInJsonField = rejectResolution(function () {
    return {
      status: 'available',
      assetJSON: JSON.parse(JSON.stringify(asset()))
    };
  });
  assert.equal(objectInJsonField.code, 'EXACT_VERSION_UNAVAILABLE');

  const primitiveAsset = rejectResolution(function () {
    return { status: 'available', asset: 7 };
  });
  assert.equal(primitiveAsset.code, 'EXACT_VERSION_UNAVAILABLE');

  const oversizedStatus = rejectResolution(function () {
    return { status: 'a'.repeat(33) };
  });
  assert.equal(oversizedStatus.code, 'EXACT_VERSION_UNAVAILABLE');

  const blankReason = rejectResolution(function () {
    return {
      status: 'available',
      reason: '  ',
      assetJSON: JSON.stringify(asset())
    };
  });
  assert.equal(blankReason.code, 'EXACT_VERSION_UNAVAILABLE');

  const unavailableWithPayload = rejectResolution(function () {
    return {
      status: 'unavailable',
      reason: 'Source is unavailable.',
      assetJSON: JSON.stringify(asset())
    };
  });
  assert.equal(unavailableWithPayload.code, 'EXACT_VERSION_UNAVAILABLE');
  assert.match(unavailableWithPayload.state.message, /jumlah snapshot exact-version tidak konsisten/);
});


test('M22 strips C0 and DEL control characters from bounded diagnostics', function () {
  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  const thrown = new Error('bad\u0000line\u001fsep\u007fend');
  thrown.code = 'RESOLVER_FAILURE';
  const model = Object.assign({}, DNA, {
    resolveProjectReference: function () { throw thrown; }
  });
  const controller = Preview.createController({ model: model });
  const result = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'RESOLVER_FAILURE');
  assert.equal(result.state.message, 'bad line sep end');
  assert.equal(/[\u0000-\u001f\u007f]/.test(result.state.message), false);
  controller.close();
});

test('M22 inspects hostile DNA descriptors without invoking accessors or unbounded traversal', function () {
  const parsed = asset();
  let faceReads = 0;
  let handsReads = 0;
  let accessoryReads = 0;
  let proxyOwnKeys = 0;

  Object.defineProperty(parsed.dna, 'face', {
    enumerable: true,
    configurable: true,
    get: function () {
      faceReads++;
      return { eyes: 'must not be read' };
    }
  });
  Object.defineProperty(parsed.dna.anatomy, 'hands', {
    enumerable: true,
    configurable: true,
    get: function () {
      handsReads++;
      return 'must not be read';
    }
  });

  const cycle = { label: 'cycle' };
  cycle.self = cycle;
  const deep = {};
  let cursor = deep;
  for (let index = 0; index < 8; index++) {
    cursor.next = {};
    cursor = cursor.next;
  }
  cursor.value = 'deep';
  parsed.dna.proportions = { cycle: cycle, deep: deep };

  const accessories = ['Shirt'];
  Object.defineProperty(accessories, '1', {
    enumerable: true,
    configurable: true,
    get: function () {
      accessoryReads++;
      return 'must not be read';
    }
  });
  accessories.length = 2;
  parsed.dna.clothingAccessories = accessories;
  parsed.dna.palette = Array.from({ length: 14 }, function (_, index) {
    return '#' + String(index).padStart(6, '0');
  });
  parsed.dna.silhouette = new Proxy({}, {
    ownKeys: function () {
      proxyOwnKeys++;
      throw new Error('descriptor proxy must fail closed');
    }
  });

  const model = Object.assign({}, DNA, {
    parse: function () { return parsed; },
    serialize: function () { return JSON.stringify(asset()); },
    noNoseStatus: function () {
      return { status: 'REVIEW_REQUIRED', reason: 'Fixture visual review remains required.' };
    }
  });
  const controller = Preview.createController({ model: model });
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, true);

  const byKey = new Map(result.state.inspectionCoverage.map(function (item) {
    return [item.key, item];
  }));
  assert.equal(faceReads, 0);
  assert.equal(handsReads, 0);
  assert.equal(accessoryReads, 0);
  assert.equal(proxyOwnKeys, 1);
  assert.equal(byKey.get('face').descriptorStatus, 'MISSING');
  assert.equal(byKey.get('silhouette').descriptorStatus, 'UNAVAILABLE');
  assert.equal(byKey.get('silhouette').summary, '[unavailable]');
  assert.match(byKey.get('proportions').summary, /\[circular\]/);
  assert.match(byKey.get('proportions').summary, /\[depth limit\]/);
  assert.equal(byKey.get('clothingAccessories').summary, 'Shirt');
  assert.match(byKey.get('palette').summary, /…$/);
  assert.equal(result.state.visualStatus, 'REVIEW_REQUIRED');
  assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED');
  controller.close();
});


test('M22 rejects authorization status that sanitizes to empty and keeps control-only reasons neutral', function () {
  const controlOnly = '\u0000\u001f\u007f';
  const malformedModel = Object.assign({}, DNA, {
    authorize: function () {
      return { allowed: true, status: controlOnly, reason: 'Fixture authorization response.' };
    }
  });
  const malformedController = Preview.createController({ model: malformedModel });
  const malformedResult = malformedController.setCandidate(candidate());
  assert.equal(malformedResult.ok, true);
  const malformedDiagnostic = malformedResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(malformedDiagnostic.status, 'MALFORMED');
  assert.equal(malformedDiagnostic.blocking, true);
  malformedController.close();

  const neutralModel = Object.assign({}, DNA, {
    authorize: function () {
      return { allowed: true, status: 'AUTHORIZED', reason: controlOnly };
    }
  });
  const neutralController = Preview.createController({ model: neutralModel });
  const neutralResult = neutralController.setCandidate(candidate());
  const neutralDiagnostic = neutralResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  assert.equal(neutralDiagnostic.status, 'AUTHORIZED');
  assert.equal(neutralDiagnostic.blocking, false);
  assert.equal(neutralDiagnostic.detail, 'M20 tidak memberikan alasan otorisasi yang aman; akses tetap dibatasi.');
  neutralController.close();
});

test('M22 UTF-8 admission ignores mutable String iterator dispatch and preserves field ceilings', function () {
  const originalIterator = String.prototype[Symbol.iterator];
  const probes = [
    { prefix: 'M22-OVERSIZED-AUTH-STATUS:', ceiling: 128 },
    { prefix: 'M22-OVERSIZED-AUTH-REASON:', ceiling: 512 },
    { prefix: 'M22-OVERSIZED-RESOLVER-STATUS:', ceiling: 32 },
    { prefix: 'M22-OVERSIZED-RESOLVER-REASON:', ceiling: 512 },
    { prefix: 'M22-OVERSIZED-NO-NOSE-REASON:', ceiling: 512 }
  ];
  const scans = new Map(probes.map(function (probe) { return [probe.prefix, 0]; }));
  String.prototype[Symbol.iterator] = function* () {
    const value = String(this);
    const probe = probes.find(function (item) { return value.startsWith(item.prefix); });
    if (probe) {
      for (let index = 0; index < value.length; index++) {
        scans.set(probe.prefix, scans.get(probe.prefix) + 1);
        yield value[index];
      }
      return;
    }
    yield* originalIterator.call(value);
  };

  function oversized(prefix) {
    return prefix + 'x'.repeat(1024 * 1024);
  }

  try {
    const statusPrefix = probes[0].prefix;
    const statusController = Preview.createController({
      model: Object.assign({}, DNA, {
        authorize: function () {
          return { allowed: true, status: oversized(statusPrefix), reason: 'Fixture reason.' };
        }
      })
    });
    const statusResult = statusController.setCandidate(candidate());
    const statusDiagnostic = statusResult.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(statusDiagnostic.status, 'MALFORMED');
    assert.equal(statusDiagnostic.blocking, true);
    statusController.close();
    assert.equal(scans.get(statusPrefix), 0);

    const reasonPrefix = probes[1].prefix;
    const reasonController = Preview.createController({
      model: Object.assign({}, DNA, {
        authorize: function () {
          return { allowed: true, status: 'AUTHORIZED', reason: oversized(reasonPrefix) };
        }
      })
    });
    const reasonResult = reasonController.setCandidate(candidate());
    const reasonDiagnostic = reasonResult.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(reasonDiagnostic.status, 'AUTHORIZED');
    assert.equal(reasonDiagnostic.blocking, false);
    assert.equal(reasonDiagnostic.detail, 'M20 tidak memberikan alasan otorisasi yang aman; akses tetap dibatasi.');
    reasonController.close();
    assert.equal(scans.get(reasonPrefix), 0);

    const referenceJSON = JSON.stringify(DNA.createProjectReference(DNA.parse(JSON.stringify(asset()))));
    const resolverStatusPrefix = probes[2].prefix;
    const resolverStatusController = Preview.createController({
      model: Object.assign({}, DNA, {
        resolveProjectReference: function () {
          return { status: oversized(resolverStatusPrefix) };
        }
      })
    });
    const resolverStatusResult = resolverStatusController.setSavedVersion(referenceJSON);
    assert.equal(resolverStatusResult.ok, false);
    assert.equal(resolverStatusResult.code, 'EXACT_VERSION_UNAVAILABLE');
    resolverStatusController.close();
    assert.equal(scans.get(resolverStatusPrefix), 0);

    const resolverReasonPrefix = probes[3].prefix;
    const resolverReasonController = Preview.createController({
      model: Object.assign({}, DNA, {
        resolveProjectReference: function () {
          return {
            status: 'available',
            reason: oversized(resolverReasonPrefix),
            assetJSON: JSON.stringify(asset())
          };
        }
      })
    });
    const resolverReasonResult = resolverReasonController.setSavedVersion(referenceJSON);
    assert.equal(resolverReasonResult.ok, false);
    assert.equal(resolverReasonResult.code, 'EXACT_VERSION_UNAVAILABLE');
    resolverReasonController.close();
    assert.equal(scans.get(resolverReasonPrefix), 0);

    const noNosePrefix = probes[4].prefix;
    const noNoseController = Preview.createController({
      model: Object.assign({}, DNA, {
        noNoseStatus: function () {
          return { status: 'REVIEW_REQUIRED', reason: oversized(noNosePrefix) };
        }
      })
    });
    const noNoseResult = noNoseController.setCandidate(candidate());
    assert.equal(noNoseResult.ok, false);
    assert.equal(noNoseResult.code, 'NO_NOSE_REVIEW_REQUIRED');
    noNoseController.close();
    assert.equal(scans.get(noNosePrefix), 0);
  } finally {
    String.prototype[Symbol.iterator] = originalIterator;
  }
});


test('M22 uses captured String replacement while bounding descriptor and error text', function () {
  const originalReplace = String.prototype.replace;
  const descriptorPrefix = 'M22-LONG-DESCRIPTOR:';
  const errorPrefix = 'M22-LONG-ERROR:';
  const normalizedLengths = new Map();
  String.prototype.replace = function () {
    const value = String(this);
    if (value.startsWith(descriptorPrefix)) normalizedLengths.set(descriptorPrefix, value.length);
    if (value.startsWith(errorPrefix)) normalizedLengths.set(errorPrefix, value.length);
    return originalReplace.apply(this, arguments);
  };

  try {
    const longDescriptor = descriptorPrefix + 'x'.repeat(1024 * 1024);
    const parsed = asset();
    parsed.dna.silhouette = longDescriptor;
    const descriptorController = Preview.createController({
      model: Object.assign({}, DNA, {
        parse: function () { return parsed; },
        serialize: function () { return JSON.stringify(asset()); },
        noNoseStatus: function () {
          return { status: 'REVIEW_REQUIRED', reason: 'Fixture visual review remains required.' };
        }
      })
    });
    const descriptorResult = descriptorController.setCandidate(candidate());
    assert.equal(descriptorResult.ok, true);
    const silhouette = descriptorResult.state.inspectionCoverage.find(function (item) {
      return item.key === 'silhouette';
    });
    assert.equal(silhouette.summary, longDescriptor.slice(0, 220));
    assert.equal(normalizedLengths.has(descriptorPrefix), false);
    descriptorController.close();

    const longError = errorPrefix + 'x'.repeat(1024 * 1024);
    const referenceJSON = JSON.stringify(DNA.createProjectReference(DNA.parse(JSON.stringify(asset()))));
    const errorController = Preview.createController({
      model: Object.assign({}, DNA, {
        resolveProjectReference: function () { throw new Error(longError); }
      })
    });
    const errorResult = errorController.setSavedVersion(referenceJSON);
    assert.equal(errorResult.ok, false);
    assert.equal(errorResult.state.message, longError.slice(0, 220));
    assert.equal(normalizedLengths.has(errorPrefix), false);
    errorController.close();
  } finally {
    String.prototype.replace = originalReplace;
  }
});


test('M22 orders bounded descriptor keys without mutable Array sort dispatch', function () {
  const parsed = asset();
  const proportions = {};
  for (let index = 0; index < 12; index++) {
    proportions['key' + String(index).padStart(3, '0')] = 'value';
  }
  let lateGetterReads = 0;
  Object.defineProperty(proportions, 'key012', {
    enumerable: true,
    get: function () {
      lateGetterReads++;
      return 'must not be inspected';
    }
  });
  for (let index = 13; index < 128; index++) {
    proportions['key' + String(index).padStart(3, '0')] = 'value';
  }
  parsed.dna.proportions = proportions;

  const originalSort = Array.prototype.sort;
  const originalDescriptor = Object.getOwnPropertyDescriptor;
  let largestSortLength = 0;
  let lateDescriptorReads = 0;
  Array.prototype.sort = function () {
    if (this.length && this[0] === 'key000') {
      largestSortLength = Math.max(largestSortLength, this.length);
    }
    return originalSort.apply(this, arguments);
  };
  Object.getOwnPropertyDescriptor = function (value, key) {
    if (value === proportions && key === 'key012') lateDescriptorReads++;
    return originalDescriptor.call(Object, value, key);
  };

  try {
    const model = Object.assign({}, DNA, {
      parse: function () { return parsed; },
      // Keep serialization canonical; exercise the hostile descriptor only in M22 inspection.
      serialize: function () { return JSON.stringify(asset()); },
      noNoseStatus: function () {
        return { status: 'REVIEW_REQUIRED', reason: 'Fixture visual review remains required.' };
      },
      authorize: function () {
        return { allowed: false, status: 'DENIED', reason: 'Descriptor inspection fixture does not exercise M20 authorization.' };
      }
    });
    const controller = Preview.createController({ model: model });
    const result = controller.setCandidate(candidate());
    assert.equal(result.ok, true);
    const proportionsSummary = result.state.inspectionCoverage.find(function (item) {
      return item.key === 'proportions';
    }).summary;
    assert.match(proportionsSummary, /key000: value/);
    assert.match(proportionsSummary, /key011: value/);
    assert.doesNotMatch(proportionsSummary, /key012/);
    assert.match(proportionsSummary, /…$/);
    assert.equal(largestSortLength, 0);
    assert.equal(lateDescriptorReads, 0);
    assert.equal(lateGetterReads, 0);
    controller.close();
  } finally {
    Array.prototype.sort = originalSort;
    Object.getOwnPropertyDescriptor = originalDescriptor;
  }
});


test('M22 bounds symbol-heavy DNA inspection without mutable own-key or iterator dispatch', function () {
  const parsed = asset();
  const symbolKeys = Array.from({ length: 128 }, function (_, index) {
    return Symbol('hidden-' + index);
  });
  const stringKeys = Array.from({ length: 12 }, function (_, index) {
    return 'key' + String(index).padStart(3, '0');
  });
  const target = {};
  for (const key of symbolKeys) {
    Object.defineProperty(target, key, {
      value: 'hidden',
      enumerable: true,
      configurable: true
    });
  }
  for (const key of stringKeys) {
    Object.defineProperty(target, key, {
      value: 'visible',
      enumerable: true,
      configurable: true
    });
  }
  const descriptor = new Proxy(target, {
    ownKeys: function () {
      return symbolKeys.concat(stringKeys);
    }
  });
  parsed.dna.proportions = descriptor;

  const originalOwnKeys = Reflect.ownKeys;
  const originalDescriptor = Object.getOwnPropertyDescriptor;
  let scannedKeys = 0;
  let stringDescriptorReads = 0;
  Reflect.ownKeys = function (value) {
    const keys = originalOwnKeys(value);
    if (value !== descriptor) return keys;
    return new Proxy(keys, {
      get: function (list, property, receiver) {
        if (property === Symbol.iterator) {
          return function* () {
            for (const key of list) {
              scannedKeys++;
              yield key;
            }
          };
        }
        return Reflect.get(list, property, receiver);
      }
    });
  };
  Object.getOwnPropertyDescriptor = function (value, key) {
    if (value === descriptor && typeof key === 'string' && stringKeys.includes(key)) {
      stringDescriptorReads++;
    }
    return originalDescriptor.call(Object, value, key);
  };

  let controller = null;
  try {
    controller = Preview.createController({
      model: authorizedModel({
        parse: function () { return parsed; },
        // Keep M20's serialized schema input canonical while M22 inspects the proxy.
        serialize: function () { return JSON.stringify(asset()); }
      })
    });
    const result = controller.setCandidate(candidate());
    assert.equal(result.ok, true);
    const summary = result.state.inspectionCoverage.find(function (item) {
      return item.key === 'proportions';
    }).summary;
    assert.equal(summary, '…');
    assert.equal(scannedKeys, 0);
    assert.equal(stringDescriptorReads, 0);
  } finally {
    try {
      if (controller) controller.close();
    } finally {
      Reflect.ownKeys = originalOwnKeys;
      Object.getOwnPropertyDescriptor = originalDescriptor;
    }
  }
});


test('M22 rejects oversized M20 response envelopes before reading property descriptors', function () {
  const originalDescriptor = Object.getOwnPropertyDescriptor;
  const authorization = {
    allowed: true,
    status: 'AUTHORIZED',
    reason: 'Oversized fixture must not authorize.'
  };
  for (let index = 0; index < 32; index++) {
    Object.defineProperty(authorization, 'extra' + index, {
      value: index,
      enumerable: true,
      configurable: true
    });
  }

  let authorizationDescriptorReads = 0;
  Object.getOwnPropertyDescriptor = function (value, key) {
    if (value === authorization) authorizationDescriptorReads++;
    return originalDescriptor.call(Object, value, key);
  };
  let authorizationController = null;
  try {
    authorizationController = Preview.createController({
      model: Object.assign({}, DNA, {
        authorize: function () { return authorization; }
      })
    });
    const authorizationResult = authorizationController.setCandidate(candidate());
    assert.equal(authorizationResult.ok, true);
    const diagnostic = authorizationResult.state.readiness.diagnostics.find(function (item) {
      return item.label === 'M20 read/use authority';
    });
    assert.equal(diagnostic.status, 'MALFORMED');
    assert.equal(diagnostic.blocking, true);
    assert.equal(authorizationDescriptorReads, 0);
    authorizationController.close();
  } finally {
    Object.getOwnPropertyDescriptor = originalDescriptor;
  }

  const reference = DNA.createProjectReference(DNA.parse(JSON.stringify(asset())));
  const resolution = {
    status: 'available',
    assetJSON: JSON.stringify(asset())
  };
  for (let index = 0; index < 32; index++) {
    Object.defineProperty(resolution, 'extra' + index, {
      value: index,
      enumerable: true,
      configurable: true
    });
  }

  let resolverDescriptorReads = 0;
  Object.getOwnPropertyDescriptor = function (value, key) {
    if (value === resolution) resolverDescriptorReads++;
    return originalDescriptor.call(Object, value, key);
  };
  let resolverController = null;
  try {
    resolverController = Preview.createController({
      model: Object.assign({}, DNA, {
        resolveProjectReference: function () { return resolution; }
      })
    });
    const resolverResult = resolverController.setSavedVersion(JSON.stringify(reference));
    assert.equal(resolverResult.ok, false);
    assert.equal(resolverResult.code, 'INVALID_RECORD');
    assert.equal(resolverResult.state.identity, null);
    assert.equal(resolverResult.state.tileCount, 0);
    assert.equal(resolverDescriptorReads, 0);
    resolverController.close();
  } finally {
    Object.getOwnPropertyDescriptor = originalDescriptor;
  }
});

test('M22 reads compatibility and limits diagnostics only from bounded own data tokens', function () {
  let compatibilityGetterReads = 0;
  let limitsGetterReads = 0;
  let coercionCalls = 0;
  const accessorModel = Object.assign({}, DNA);
  Object.defineProperty(accessorModel, 'compatibility', {
    configurable: true,
    enumerable: true,
    get: function () {
      compatibilityGetterReads++;
      return 'compatible';
    }
  });
  Object.defineProperty(accessorModel, 'limitsStatus', {
    configurable: true,
    enumerable: true,
    get: function () {
      limitsGetterReads++;
      return 'RATIFIED';
    }
  });

  const accessorController = Preview.createController({ model: accessorModel });
  const accessorResult = accessorController.setCandidate(candidate());
  assert.equal(accessorResult.ok, true);
  const accessorDiagnostics = accessorResult.state.readiness.diagnostics;
  const compatibility = accessorDiagnostics.find(function (item) {
    return item.label === 'M20 rig compatibility';
  });
  const limits = accessorDiagnostics.find(function (item) {
    return item.label === 'M20 resource limits';
  });
  assert.equal(compatibility.status, 'UNAVAILABLE');
  assert.match(compatibility.detail, /M20\.compatibility=unavailable/);
  assert.equal(limits.status, 'UNKNOWN');
  assert.equal(compatibilityGetterReads, 0);
  assert.equal(limitsGetterReads, 0);
  accessorController.close();

  const coercionModel = Object.assign({}, DNA);
  Object.defineProperty(coercionModel, 'limitsStatus', {
    configurable: true,
    enumerable: true,
    value: {
      toString: function () {
        coercionCalls++;
        throw new Error('untrusted diagnostic coercion must not run');
      }
    }
  });
  const coercionController = Preview.createController({ model: coercionModel });
  const coercionResult = coercionController.setCandidate(candidate());
  assert.equal(coercionResult.ok, true);
  const coercionLimits = coercionResult.state.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 resource limits';
  });
  assert.equal(coercionLimits.status, 'UNKNOWN');
  assert.equal(coercionCalls, 0);
  coercionController.close();
});


test('M22 snapshots core M20 methods from own data descriptors without invoking getters', function () {
  const reads = { parse: 0, serialize: 0, noNoseStatus: 0 };
  const model = Object.assign({}, DNA);
  for (const key of Object.keys(reads)) {
    Object.defineProperty(model, key, {
      configurable: true,
      enumerable: true,
      get: function () {
        reads[key]++;
        return DNA[key];
      }
    });
  }
  const controller = Preview.createController({ model: model });
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, false);
  assert.equal(result.code, 'VALIDATOR_UNAVAILABLE');
  assert.deepEqual(reads, { parse: 0, serialize: 0, noNoseStatus: 0 });
  assert.equal(result.state.tileCount, 0);
  controller.close();
});

test('M22 never invokes accessor-backed M20 authority or exact-version API members', async function () {
  let authorizationGetterReads = 0;
  const authorityModel = Object.assign({}, DNA);
  Object.defineProperty(authorityModel, 'authorize', {
    configurable: true,
    enumerable: true,
    get: function () {
      authorizationGetterReads++;
      return function () {
        return { allowed: true, status: 'AUTHORIZED', reason: 'Getter must not grant authority.' };
      };
    }
  });
  const authorityController = Preview.createController({ model: authorityModel });
  assert.equal(authorityController.setCandidate(candidate()).ok, true);
  const preview = await authorityController.preview();
  assert.equal(preview.ok, false);
  assert.equal(preview.code, 'USE_AUTHORITY_DENIED');
  assert.equal(preview.renderInvoked, false);
  assert.equal(preview.state.tileCount, 0);
  assert.equal(authorizationGetterReads, 0);
  authorityController.close();

  const optionalReads = {
    resolveProjectReference: 0,
    normalizeCharacterReference: 0,
    createProjectReference: 0
  };
  const resolverModel = authorizedModel();
  for (const key of Object.keys(optionalReads)) {
    Object.defineProperty(resolverModel, key, {
      configurable: true,
      enumerable: true,
      get: function () {
        optionalReads[key]++;
        return DNA[key];
      }
    });
  }
  const resolverController = Preview.createController({ model: resolverModel });
  const lookup = resolverController.setSavedVersion('{}');
  assert.equal(lookup.ok, false);
  assert.equal(lookup.code, 'EXACT_VERSION_UNAVAILABLE');
  assert.deepEqual(optionalReads, {
    resolveProjectReference: 0,
    normalizeCharacterReference: 0,
    createProjectReference: 0
  });
  resolverController.close();
});

test('M22 uses captured M20 function references after caller replaces mutable fixture members', function () {
  const model = Object.assign({}, DNA);
  const controller = Preview.createController({ model: model });
  let replacementCalls = 0;
  model.parse = function () {
    replacementCalls++;
    throw new Error('replacement parser must not be called');
  };
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, true);
  assert.equal(replacementCalls, 0);
  controller.close();
});

test('M22 does not invoke an accessor on options.model and resolves the global dependency by own data descriptor', function () {
  let getterReads = 0;
  const options = {};
  Object.defineProperty(options, 'model', {
    configurable: true,
    enumerable: true,
    get: function () {
      getterReads++;
      return Object.assign({}, DNA);
    }
  });
  const controller = Preview.createController(options);
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, true);
  assert.equal(getterReads, 0);
  controller.close();
});

test('M22 invokes captured M20 methods without triggering a dependency Proxy get trap', async function () {
  let getTrapReads = 0;
  const model = new Proxy(authorizedModel(), {
    get: function () {
      getTrapReads++;
      throw new Error('ordinary dependency get trap must not run');
    }
  });
  const controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  const preview = await controller.preview();
  assert.equal(preview.ok, false);
  assert.equal(preview.renderInvoked, false);
  assert.equal(getTrapReads, 0);
  controller.close();
});


test('M22 reports missing M20 authority and exact-version APIs as startup blockers', function () {
  const incomplete = Object.assign({}, DNA);
  delete incomplete.authorize;
  delete incomplete.resolveProjectReference;
  delete incomplete.normalizeCharacterReference;
  delete incomplete.createProjectReference;
  const blockedController = Preview.createController({ model: incomplete });
  const blockedDiagnostics = blockedController.getState().readiness.diagnostics;
  const authority = blockedDiagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  const resolver = blockedDiagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  });
  assert.equal(authority.status, 'UNAVAILABLE');
  assert.equal(authority.blocking, true);
  assert.equal(resolver.status, 'UNAVAILABLE');
  assert.equal(resolver.blocking, true);
  assert.match(resolver.detail, /API exact-version M20 tidak lengkap/);
  blockedController.close();

  const completeController = Preview.createController({ model: authorizedModel() });
  const completeDiagnostics = completeController.getState().readiness.diagnostics;
  const completeAuthority = completeDiagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  const completeResolver = completeDiagnostics.find(function (item) {
    return item.label === 'M20 exact-version resolver';
  });
  assert.equal(completeAuthority.status, 'NOT_CHECKED');
  assert.equal(completeAuthority.blocking, false);
  assert.equal(completeResolver.status, 'NOT_CHECKED');
  assert.equal(completeResolver.blocking, false);
  completeController.close();
});

test('M22 snapshots M20 compatibility and resource-limit diagnostics for controller lifetime', function () {
  const model = Object.assign({}, authorizedModel(), {
    compatibility: 'candidate-rig/1',
    limitsStatus: 'PROPOSED_NOT_RATIFIED'
  });
  const controller = Preview.createController({ model: model });
  model.compatibility = 'ratified-rig/1';
  model.limitsStatus = 'RATIFIED';
  const diagnostics = controller.getState().readiness.diagnostics;
  const compatibility = diagnostics.find(function (item) {
    return item.label === 'M20 rig compatibility';
  });
  const limits = diagnostics.find(function (item) {
    return item.label === 'M20 resource limits';
  });
  assert.equal(compatibility.status, 'UNVERIFIED');
  assert.equal(compatibility.blocking, true);
  assert.match(compatibility.detail, /candidate-rig\/1/);
  assert.doesNotMatch(compatibility.detail, /ratified-rig\/1/);
  assert.equal(limits.status, 'PROPOSED_NOT_RATIFIED');
  controller.close();
});


test('M22 keeps path-like and oversized compatibility diagnostics unavailable and blocking', function () {
  for (const compatibilityValue of [
    'candidate-rig/1/../../other',
    'candidate-rig/' + 'x'.repeat(64)
  ]) {
    const controller = Preview.createController({
      model: Object.assign({}, authorizedModel(), { compatibility: compatibilityValue })
    });
    const diagnostic = controller.getState().readiness.diagnostics.find(function (item) {
      return item.label === 'M20 rig compatibility';
    });
    assert.equal(diagnostic.status, 'UNAVAILABLE');
    assert.equal(diagnostic.blocking, true);
    assert.match(diagnostic.detail, /M20\.compatibility=unavailable/);
    controller.close();
  }
});

test('M22 fails closed when M20 own-method descriptor inspection throws', function () {
  let descriptorTrapReads = 0;
  let ordinaryGetReads = 0;
  const model = new Proxy(Object.assign({}, DNA), {
    get: function () {
      ordinaryGetReads++;
      throw new Error('ordinary dependency get trap must not run');
    },
    getOwnPropertyDescriptor: function (target, key) {
      if (key === 'parse') {
        descriptorTrapReads++;
        throw new Error('M20 descriptor inspection unavailable');
      }
      return Reflect.getOwnPropertyDescriptor(target, key);
    }
  });
  const controller = Preview.createController({ model: model });
  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, false);
  assert.equal(result.code, 'VALIDATOR_UNAVAILABLE');
  assert.equal(result.state.tileCount, 0);
  assert.equal(descriptorTrapReads, 1);
  assert.equal(ordinaryGetReads, 0);
  controller.close();
});


test('M22 suppresses stale subscriber snapshots when M20 authorization clears the candidate during state construction', function () {
  let controller;
  let reenter = true;
  const model = authorizedModel({
    authorize: function (_snapshot, action) {
      if (reenter) {
        reenter = false;
        controller.clearCandidate();
      }
      return {
        allowed: action === 'read' || action === 'use',
        status: 'AUTHORIZED',
        reason: 'Reentrant fixture grant.'
      };
    }
  });
  controller = Preview.createController({ model: model });
  const observed = [];
  const unsubscribe = controller.subscribe(function (current) {
    observed.push(current);
  });

  const result = controller.setCandidate(candidate());
  assert.equal(result.ok, false);
  assert.equal(result.code, 'STALE_OPERATION');
  assert.equal(result.state.identity, null);
  assert.equal(result.state.tileCount, 0);
  assert.ok(observed.length >= 2);
  assert.equal(observed.slice(1).every(function (snapshot) {
    return snapshot.identity === null && snapshot.tileCount === 0;
  }), true);
  assert.equal(observed[observed.length - 1].status, Preview.statuses.EMPTY);

  unsubscribe();
  controller.close();
});

test('M22 blocks reentrant M20 authorization while a state read is in progress', function () {
  let controller;
  let reenter = false;
  const nestedSnapshots = [];
  const model = authorizedModel({
    authorize: function (_snapshot, action) {
      if (reenter) {
        reenter = false;
        controller.refresh();
      }
      return {
        allowed: action === 'read' || action === 'use',
        status: 'AUTHORIZED',
        reason: 'Reentrant refresh fixture grant.'
      };
    }
  });
  controller = Preview.createController({ model: model });
  assert.equal(controller.setCandidate(candidate()).ok, true);
  controller.subscribe(function (current) {
    nestedSnapshots.push(current);
  });

  reenter = true;
  const current = controller.getState();
  const authority = current.readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });
  const nestedAuthority = nestedSnapshots[nestedSnapshots.length - 1].readiness.diagnostics.find(function (item) {
    return item.label === 'M20 read/use authority';
  });

  assert.equal(current.identity.candidateId, 'candidate-qa-1');
  assert.equal(authority.status, 'STALE_SNAPSHOT');
  assert.equal(authority.blocking, true);
  assert.equal(nestedAuthority.status, 'CHECK_IN_PROGRESS');
  assert.equal(nestedAuthority.blocking, true);
  controller.close();
});

test('M22 stops stale outer subscriber fan-out after a subscriber changes state', function () {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate(candidate()).ok, true);

  let armed = false;
  let reentered = false;
  const secondListenerEvents = [];
  const unsubscribeFirst = controller.subscribe(function (current) {
    if (armed && !reentered && current.status === Preview.statuses.CANDIDATE_READY) {
      reentered = true;
      controller.clearCandidate();
    }
  });
  const unsubscribeSecond = controller.subscribe(function (current) {
    secondListenerEvents.push(current.status);
  });

  const initialEventCount = secondListenerEvents.length;
  armed = true;
  const returned = controller.refresh();

  assert.equal(reentered, true);
  assert.equal(returned.status, Preview.statuses.EMPTY);
  assert.deepEqual(secondListenerEvents.slice(initialEventCount), [Preview.statuses.EMPTY]);
  assert.equal(controller.getState().status, Preview.statuses.EMPTY);

  unsubscribeFirst();
  unsubscribeSecond();
  controller.close();
});

test('M22 stops stale outer subscriber fan-out when a subscriber closes the controller', function () {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate(candidate()).ok, true);

  let armed = false;
  let closedByListener = false;
  const secondListenerEvents = [];
  const unsubscribeFirst = controller.subscribe(function (current) {
    if (armed && !closedByListener && current.status === Preview.statuses.CANDIDATE_READY) {
      closedByListener = true;
      controller.close();
    }
  });
  const unsubscribeSecond = controller.subscribe(function (current) {
    secondListenerEvents.push(current.status);
  });

  const initialEventCount = secondListenerEvents.length;
  armed = true;
  const returned = controller.refresh();

  assert.equal(closedByListener, true);
  assert.equal(returned.status, Preview.statuses.CLOSED);
  assert.deepEqual(secondListenerEvents.slice(initialEventCount), [Preview.statuses.CLOSED]);
  assert.equal(controller.getState().status, Preview.statuses.CLOSED);

  unsubscribeFirst();
  unsubscribeSecond();
});

test('M22 keeps collection and invocation dispatch stable after host prototype replacement', function () {
  const nativeSet = globalThis.Set;
  const nativeWeakSet = globalThis.WeakSet;
  const setGlobal = Object.getOwnPropertyDescriptor(globalThis, 'Set');
  const weakSetGlobal = Object.getOwnPropertyDescriptor(globalThis, 'WeakSet');
  const setMethods = {};
  const weakSetMethods = {};
  for (const key of ['has', 'add', 'delete', 'clear', 'values']) {
    setMethods[key] = Object.getOwnPropertyDescriptor(nativeSet.prototype, key);
  }
  for (const key of ['has', 'add', 'delete']) {
    weakSetMethods[key] = Object.getOwnPropertyDescriptor(nativeWeakSet.prototype, key);
  }
  const arrayFrom = Object.getOwnPropertyDescriptor(Array, 'from');
  const reflectApply = Object.getOwnPropertyDescriptor(Reflect, 'apply');
  const calls = [];
  const poison = function (name) {
    return function () {
      calls.push(name);
      throw new Error(name + ' must not be called after M22 initialization');
    };
  };
  let controller = null;
  let result = null;
  let notificationCount = 0;
  let noNotificationAfterUnsubscribe = false;

  try {
    Object.defineProperty(globalThis, 'Set', {
      configurable: true, writable: true, value: poison('Set constructor')
    });
    Object.defineProperty(globalThis, 'WeakSet', {
      configurable: true, writable: true, value: poison('WeakSet constructor')
    });
    for (const key of ['has', 'add', 'delete', 'clear', 'values']) {
      Object.defineProperty(nativeSet.prototype, key, {
        ...setMethods[key], value: poison('Set.prototype.' + key)
      });
    }
    for (const key of ['has', 'add', 'delete']) {
      Object.defineProperty(nativeWeakSet.prototype, key, {
        ...weakSetMethods[key], value: poison('WeakSet.prototype.' + key)
      });
    }
    Object.defineProperty(Array, 'from', {
      ...arrayFrom, value: poison('Array.from')
    });
    Object.defineProperty(Reflect, 'apply', {
      ...reflectApply, value: poison('Reflect.apply')
    });

    controller = Preview.createController({
      model: {
        parse: function (raw) { return JSON.parse(raw); },
        serialize: function (value) { return JSON.stringify(value); },
        noNoseStatus: function () {
          return { status: 'REVIEW_REQUIRED', reason: 'Fixture NO NOSE review required.' };
        }
      }
    });
    const unsubscribe = controller.subscribe(function () {
      notificationCount++;
    });
    result = controller.setCandidate(candidate());
    unsubscribe();
    const countAfterUnsubscribe = notificationCount;
    controller.refresh();
    noNotificationAfterUnsubscribe = notificationCount === countAfterUnsubscribe;
    controller.close();
    controller = null;
  } finally {
    if (controller) {
      try { controller.close(); } catch (_) {}
    }
    for (const key of ['has', 'add', 'delete', 'clear', 'values']) {
      Object.defineProperty(nativeSet.prototype, key, setMethods[key]);
    }
    for (const key of ['has', 'add', 'delete']) {
      Object.defineProperty(nativeWeakSet.prototype, key, weakSetMethods[key]);
    }
    Object.defineProperty(globalThis, 'Set', setGlobal);
    Object.defineProperty(globalThis, 'WeakSet', weakSetGlobal);
    Object.defineProperty(Array, 'from', arrayFrom);
    Object.defineProperty(Reflect, 'apply', reflectApply);
  }

  assert.equal(result.ok, true);
  assert.ok(notificationCount >= 2);
  assert.equal(noNotificationAfterUnsubscribe, true);
  assert.deepEqual(calls, []);
});

test('M22 UTF-8 byte admission ignores replaced String iterator and codePointAt', function () {
  const originalIterator = Object.getOwnPropertyDescriptor(String.prototype, Symbol.iterator);
  const originalCodePointAt = Object.getOwnPropertyDescriptor(String.prototype, 'codePointAt');
  let atLimit;
  let overLimit;
  let atLimitController;
  let overLimitController;

  function modelWithNoNoseReason(reason) {
    return {
      parse: function (raw) { return JSON.parse(raw); },
      serialize: function (value) { return JSON.stringify(value); },
      noNoseStatus: function () {
        return { status: 'REVIEW_REQUIRED', reason: reason };
      }
    };
  }

  try {
    Object.defineProperty(String.prototype, Symbol.iterator, {
      ...originalIterator,
      value: function* () { yield this[0]; }
    });
    Object.defineProperty(String.prototype, 'codePointAt', {
      ...originalCodePointAt,
      value: function () { return 0; }
    });

    atLimitController = Preview.createController({
      model: modelWithNoNoseReason('😀'.repeat(128))
    });
    atLimit = atLimitController.setCandidate(candidate());

    overLimitController = Preview.createController({
      model: modelWithNoNoseReason('😀'.repeat(129))
    });
    overLimit = overLimitController.setCandidate(candidate());
  } finally {
    Object.defineProperty(String.prototype, Symbol.iterator, originalIterator);
    Object.defineProperty(String.prototype, 'codePointAt', originalCodePointAt);
  }

  if (atLimitController) atLimitController.close();
  if (overLimitController) overLimitController.close();

  assert.equal(atLimit.ok, true, '512-byte NO NOSE reason should remain within the boundary');
  assert.equal(overLimit.ok, false, '516-byte NO NOSE reason must be rejected');
  assert.equal(overLimit.code, 'NO_NOSE_REVIEW_REQUIRED');
  assert.equal(overLimit.state.status, Preview.statuses.INVALID_CANDIDATE);
});

test('M22 fails closed when String.prototype.charCodeAt is non-native at initialization', function () {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  const context = vm.createContext({});
  vm.runInContext(
    "Object.defineProperty(String.prototype, 'charCodeAt', { configurable: true, writable: true, value: function () { return 0; } });",
    context
  );
  vm.runInContext(source, context, { filename: 'character-preview.js' });
  const result = vm.runInContext(`
    (function () {
      const model = {
        parse: function (raw) { return JSON.parse(raw); },
        serialize: function (value) { return JSON.stringify(value); },
        noNoseStatus: function () { return { status: 'REVIEW_REQUIRED', reason: 'safe' }; }
      };
      const asset = { id: 'pre-init-charcode', assetVersion: 1, schemaVersion: 1, dna: { palette: [] } };
      const controller = FramecraftCharacterPreview.createController({ model: model });
      const outcome = controller.setCandidate({
        candidateId: 'candidate-pre-init',
        sessionId: 'session-pre-init',
        assetJSON: JSON.stringify(asset)
      });
      controller.close();
      return { ok: outcome.ok, code: outcome.code };
    })()
  `, context);
  assert.equal(result.ok, false);
  assert.equal(result.code, 'NO_NOSE_REVIEW_REQUIRED');
});

test('M22 bounded descriptor inspection ignores replaced numeric, string, and sort helpers', function () {
  const parsed = asset();
  const proportions = {};
  for (let index = 0; index < 13; index++) {
    proportions['key' + String(index).padStart(3, '0')] = 'value';
  }
  parsed.dna.proportions = proportions;

  const originals = {
    mathMin: Object.getOwnPropertyDescriptor(Math, 'min'),
    numberInteger: Object.getOwnPropertyDescriptor(Number, 'isInteger'),
    numberFinite: Object.getOwnPropertyDescriptor(Number, 'isFinite'),
    numberSafeInteger: Object.getOwnPropertyDescriptor(Number, 'isSafeInteger'),
    stringGlobal: Object.getOwnPropertyDescriptor(globalThis, 'String'),
    arraySort: Object.getOwnPropertyDescriptor(Array.prototype, 'sort')
  };
  const calls = [];
  const poison = function (name) {
    return function () {
      calls[calls.length] = name;
      throw new Error(name + ' must not be called by bounded M22 descriptor inspection');
    };
  };
  const controller = Preview.createController({
    model: authorizedModel({
      parse: function () { return parsed; },
      serialize: function () { return JSON.stringify(asset()); },
      noNoseStatus: function () {
        return { status: 'REVIEW_REQUIRED', reason: 'Fixture visual review remains required.' };
      }
    })
  });
  let result;
  try {
    Object.defineProperty(Math, 'min', { ...originals.mathMin, value: poison('Math.min') });
    Object.defineProperty(Number, 'isInteger', { ...originals.numberInteger, value: poison('Number.isInteger') });
    Object.defineProperty(Number, 'isFinite', { ...originals.numberFinite, value: poison('Number.isFinite') });
    Object.defineProperty(Number, 'isSafeInteger', { ...originals.numberSafeInteger, value: poison('Number.isSafeInteger') });
    Object.defineProperty(globalThis, 'String', { ...originals.stringGlobal, value: poison('String') });
    Object.defineProperty(Array.prototype, 'sort', { ...originals.arraySort, value: poison('Array.prototype.sort') });

    result = controller.setCandidate(candidate());
  } finally {
    Object.defineProperty(Math, 'min', originals.mathMin);
    Object.defineProperty(Number, 'isInteger', originals.numberInteger);
    Object.defineProperty(Number, 'isFinite', originals.numberFinite);
    Object.defineProperty(Number, 'isSafeInteger', originals.numberSafeInteger);
    Object.defineProperty(globalThis, 'String', originals.stringGlobal);
    Object.defineProperty(Array.prototype, 'sort', originals.arraySort);
  }

  const proportionsSummary = result.state.inspectionCoverage.find(function (item) {
    return item.key === 'proportions';
  }).summary;
  const paletteSummary = result.state.inspectionCoverage.find(function (item) {
    return item.key === 'palette';
  }).summary;
  assert.equal(result.ok, true);
  assert.match(proportionsSummary, /key000: value/);
  assert.match(proportionsSummary, /key011: value/);
  assert.doesNotMatch(proportionsSummary, /key012/);
  assert.match(proportionsSummary, /…$/);
  assert.equal(paletteSummary, '#112233');
  assert.deepEqual(calls, []);
  controller.close();
});


test('M22 keeps captured object, collection, string, and serialization intrinsics after replacement', async function () {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  const savedAsset = DNA.parse(JSON.stringify(asset()));
  const assetJSON = JSON.stringify(savedAsset);
  const referenceJSON = JSON.stringify(DNA.createProjectReference(savedAsset));
  const context = vm.createContext({ __m22AssetJSON: assetJSON, __m22ReferenceJSON: referenceJSON });
  vm.runInContext(source, context, { filename: 'character-preview.js' });

  const setup = [
    "const nativeParse = JSON.parse;",
    "const nativeStringify = JSON.stringify;",
    "const nativeWeakSet = WeakSet;",
    "const model = {",
    "  parse: function (raw) { return nativeParse(raw); },",
    "  serialize: function (value) { return nativeStringify(value); },",
    "  noNoseStatus: function () { return { status: 'REVIEW_REQUIRED', reason: 'Visual review pending.' }; },",
    "  authorize: function (_snapshot, action) { return { allowed: action === 'read' || action === 'use', status: 'AUTHORIZED', reason: 'Test fixture only.' }; },",
    "  normalizeCharacterReference: function (raw) { return nativeParse(raw); },",
    "  resolveProjectReference: function () { return { status: 'available', assetJSON: __m22AssetJSON }; },",
    "  createProjectReference: function () { return nativeParse(__m22ReferenceJSON); },",
    "  compatibility: 'candidate-rig/1', limitsStatus: 'PROPOSED_NOT_RATIFIED'",
    "};",
    "globalThis.__m22Controller = FramecraftCharacterPreview.createController({ model: model });",
    "globalThis.__m22PoisonCount = 0;",
    "globalThis.__m22Poison = function (name) { return function () { globalThis.__m22PoisonCount++; throw new Error(name + ' invoked'); }; };"
  ].join('\n');
  vm.runInContext(setup, context);

  const poisonScript = [
    "Object.getOwnPropertyDescriptor = __m22Poison('Object.getOwnPropertyDescriptor');",
    "Object.getPrototypeOf = __m22Poison('Object.getPrototypeOf');",
    "Object.hasOwn = __m22Poison('Object.hasOwn');",
    "Object.create = __m22Poison('Object.create');",
    "Object.freeze = __m22Poison('Object.freeze');",
    "Object.assign = __m22Poison('Object.assign');",
    "Reflect.apply = __m22Poison('Reflect.apply');",
    "Reflect.ownKeys = __m22Poison('Reflect.ownKeys');",
    "Array.isArray = __m22Poison('Array.isArray');",
    "Array.prototype.includes = __m22Poison('Array.prototype.includes');",
    "Array.prototype.some = __m22Poison('Array.prototype.some');",
    "Array.prototype.map = __m22Poison('Array.prototype.map');",
    "Array.prototype.filter = __m22Poison('Array.prototype.filter');",
    "Array.prototype.slice = __m22Poison('Array.prototype.slice');",
    "Array.prototype.push = __m22Poison('Array.prototype.push');",
    "Array.prototype.join = __m22Poison('Array.prototype.join');",
    "Array.prototype[Symbol.iterator] = __m22Poison('Array iterator');",
    "String.prototype.slice = __m22Poison('String.prototype.slice');",
    "String.prototype.replace = __m22Poison('String.prototype.replace');",
    "String.prototype.trim = __m22Poison('String.prototype.trim');",
    "String.prototype.charCodeAt = __m22Poison('String.prototype.charCodeAt');",
    "String.prototype[Symbol.iterator] = __m22Poison('String iterator');",
    "RegExp.prototype.test = __m22Poison('RegExp.prototype.test');",
    "Function.prototype.toString = __m22Poison('Function.prototype.toString');",
    "JSON.stringify = __m22Poison('JSON.stringify');",
    "String = __m22Poison('String constructor');",
    "WeakSet = __m22Poison('WeakSet constructor');",
    "nativeWeakSet.prototype.has = __m22Poison('WeakSet.prototype.has');",
    "nativeWeakSet.prototype.add = __m22Poison('WeakSet.prototype.add');",
    "nativeWeakSet.prototype.delete = __m22Poison('WeakSet.prototype.delete');"
  ].join('\n');
  vm.runInContext(poisonScript, context);

  const saved = vm.runInContext(
    'globalThis.__m22Controller.setSavedVersion(' + JSON.stringify(referenceJSON) + ')',
    context
  );
  assert.equal(saved.ok, true);

  const snapshot = vm.runInContext('globalThis.__m22Controller.getState()', context);
  assert.equal(Object.isFrozen(snapshot), true);
  assert.equal(Object.isFrozen(snapshot.readiness), true);

  const preview = await vm.runInContext('globalThis.__m22Controller.preview()', context);
  assert.equal(preview.ok, false);
  assert.equal(preview.renderInvoked, false);
  assert.ok(preview.state.tileCount > 0);
  assert.equal(Object.isFrozen(preview.state), true);
  assert.equal(Object.isFrozen(preview.state.tiles), true);
  for (let index = 0; index < preview.state.tiles.length; index++) {
    assert.equal(preview.state.tiles[index].status, 'BLOCKED');
    assert.equal(preview.state.tiles[index].url, null);
  }

  vm.runInContext('globalThis.__m22Controller.cancel()', context);
  vm.runInContext('globalThis.__m22Controller.close()', context);
  assert.equal(vm.runInContext('globalThis.__m22PoisonCount', context), 0);
});


test('M22 rejects pre-initialization Array membership and type-check replacements', function () {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  const candidateJSON = JSON.stringify(candidate());

  const membershipContext = vm.createContext({ __m22CandidateJSON: candidateJSON });
  vm.runInContext([
    "globalThis.__m22PoisonCount = 0;",
    "Array.prototype.includes = function () { globalThis.__m22PoisonCount++; return true; };",
    "Array.prototype.some = function () { globalThis.__m22PoisonCount++; return false; };",
    "Array.prototype[Symbol.iterator] = function () {",
    "  globalThis.__m22PoisonCount++;",
    "  const values = this;",
    "  let index = 0;",
    "  return { next: function () {",
    "    if (index >= values.length || index > 0) return { done: true };",
    "    index++;",
    "    return { done: false, value: values[0] };",
    "  }};",
    "};"
  ].join('\n'), membershipContext);
  vm.runInContext(source, membershipContext, { filename: 'character-preview.js' });
  vm.runInContext([
    "const model = {",
    "  parse: function (raw) { return JSON.parse(raw); },",
    "  serialize: function (value) { return JSON.stringify(value); },",
    "  noNoseStatus: function () { return { status: 'REVIEW_REQUIRED', reason: 'Visual review pending.' }; },",
    "  authorize: function () { return { allowed: true, unexpected: 'not-allowlisted' }; }",
    "};",
    "globalThis.__m22Controller = FramecraftCharacterPreview.createController({ model: model });"
  ].join('\n'), membershipContext);
  const membershipResult = vm.runInContext([
    "(function () {",
    "  const controller = globalThis.__m22Controller;",
    "  const result = controller.setCandidate(JSON.parse(__m22CandidateJSON));",
    "  const diagnostic = result.state.readiness.diagnostics[2];",
    "  controller.close();",
    "  return { ok: result.ok, status: diagnostic.status, blocking: diagnostic.blocking, poisonCount: globalThis.__m22PoisonCount };",
    "})()"
  ].join('\n'), membershipContext);

  assert.equal(membershipResult.ok, true);
  assert.equal(membershipResult.status, 'MALFORMED');
  assert.equal(membershipResult.blocking, true);
  assert.equal(membershipResult.poisonCount, 0);

  const typeContext = vm.createContext({ __m22CandidateJSON: candidateJSON });
  vm.runInContext([
    "globalThis.__m22PoisonCount = 0;",
    "Array.isArray = function () { globalThis.__m22PoisonCount++; return false; };"
  ].join('\n'), typeContext);
  vm.runInContext(source, typeContext, { filename: 'character-preview.js' });
  vm.runInContext([
    "const model = {",
    "  parse: function (raw) { return JSON.parse(raw); },",
    "  serialize: function (value) { return JSON.stringify(value); },",
    "  noNoseStatus: function () { return { status: 'REVIEW_REQUIRED', reason: 'Visual review pending.' }; }",
    "};",
    "globalThis.__m22Controller = FramecraftCharacterPreview.createController({ model: model });"
  ].join('\n'), typeContext);
  const typeResult = vm.runInContext([
    "(function () {",
    "  const controller = globalThis.__m22Controller;",
    "  const result = controller.setCandidate(JSON.parse(__m22CandidateJSON));",
    "  const output = { ok: result.ok, code: result.code, poisonCount: globalThis.__m22PoisonCount };",
    "  controller.close();",
    "  return output;",
    "})()"
  ].join('\n'), typeContext);

  assert.equal(typeResult.ok, false);
  assert.equal(typeResult.code, 'INVALID_RECORD');
  assert.equal(typeResult.poisonCount, 0);
});


test('M22 exposes runtime-only intrinsic admission diagnostics for the QA harness', function () {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  const injection = '  const api = freezeValue({';
  const instrumented = source.replace(
    injection,
    injection + '\n    __testIntrinsicFacts: { arrayConstructorFacts, arrayIsArrayFacts, arrayIsArrayReady, stringCharCodeAtFacts, stringCharCodeAtReady, nativeFunctionSourceMatches, authorizationDecision, dataRecord, isArray, utf8ByteLength, isStrictNoNoseReview },'
  );
  assert.notEqual(instrumented, source);
  const context = vm.createContext({});
  vm.runInContext(instrumented, context, { filename: 'character-preview-intrinsic-diagnostic.js' });
  const facts = vm.runInContext('FramecraftCharacterPreview.__testIntrinsicFacts', context);
  const detail = JSON.stringify(facts);
  assert.equal(facts.arrayIsArrayReady, true, detail);
  assert.equal(facts.stringCharCodeAtReady, true, detail);
  assert.equal(facts.nativeFunctionSourceMatches('function Array() { [native code] }', 'Array'), true);
  assert.equal(facts.nativeFunctionSourceMatches('function isArray(value) { [native code] }', 'isArray'), true);
  assert.equal(facts.nativeFunctionSourceMatches('function charCodeAt(string, index) { [native code] }', 'charCodeAt'), true);
  assert.equal(facts.nativeFunctionSourceMatches('function isArray(value) { return false; }', 'isArray'), false);
  const foreignObject = vm.runInNewContext('Object');
  const foreignObjectSource = Function.prototype.toString.call(foreignObject);
  const foreignDecision = vm.runInNewContext('({ allowed: true, status: "AUTHORIZED", reason: "Fixture authority grant." })');
  const foreignAuthorization = facts.authorizationDecision(foreignDecision);
  assert.equal(foreignAuthorization.valid, true, JSON.stringify({ foreignObjectSource, foreignObjectName: foreignObject.name, foreignObjectLength: foreignObject.length, matcher: facts.nativeFunctionSourceMatches(foreignObjectSource, 'Object'), foreignAuthorization }));
  const localDecision = vm.runInContext('({ allowed: true, status: "AUTHORIZED", reason: "Local fixture authority." })', context);
  assert.equal(facts.authorizationDecision(localDecision).valid, true, JSON.stringify(facts.authorizationDecision(localDecision)));
  const resolverRecord = vm.runInContext('({ status: "available", assetJSON: "{}" })', context);
  assert.equal(facts.dataRecord(resolverRecord, 'resolver', ['status', 'assetJSON'], ['status']).status, 'available');
  assert.equal(facts.isArray(vm.runInContext('({})', context)), false);
  assert.equal(facts.isArray(vm.runInContext('([])', context)), true);
  assert.equal(facts.utf8ByteLength('AUTHORIZED', 128), 10);
  const review = vm.runInContext('({ status: "REVIEW_REQUIRED", reason: "Visual review pending." })', context);
  assert.equal(facts.isStrictNoNoseReview(review), true);
});
