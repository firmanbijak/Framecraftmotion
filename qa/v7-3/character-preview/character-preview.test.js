'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const DNA = require('../../../js/character-model.js');
const Preview = require('../../../js/character-preview.js');

function asset(id, version, extra) {
  return Object.assign({
    format: 'framecraft.character',
    schemaVersion: 1,
    id: id || 'char_alice_1',
    assetVersion: version || 1,
    name: 'Sample Character',
    sourceClass: 'personal',
    owner: 'alice',
    namespace: 'personal:alice',
    license: { id: 'custom-license', version: '1', reference: 'license:custom-v1' },
    dna: {
      silhouette: 'Rounded head, compact torso, tapered limbs',
      proportions: { headToBody: 3.2, torsoToLegs: 0.8, shoulderToHip: 1.1, armToTorso: 0.9 },
      anatomy: {
        hands: 'Hands with clear palm structure',
        fingers: 'Four fingers per hand',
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
      id: 'rig-2d-basic',
      version: 1,
      type: '2d articulated',
      contractVersion: '2d-rig/1',
      parameters: { arm_bend: 0.5, hand_mode: 'four-finger' }
    },
    dependencies: []
  }, extra || {});
}

function candidate(id, session, value) {
  return {
    candidateId: id || 'candidate-1',
    sessionId: session || 'session-1',
    assetJSON: JSON.stringify(value || asset())
  };
}


 // Test-only future contract fixture. This does not change production M20 and is
 // not evidence that the current develop compatibility gate has been ratified.
 function futureCompatibilityModel() {
   const model = Object.create(DNA);
   Object.defineProperty(model, 'compatibility', { value: 'supported', enumerable: true });
   return Object.freeze(model);
 }

function adapter(overrides) {
  return Object.assign({
    source: 'M11',
    runtimeVersion: '1.5',
    rigId: 'rig-2d-basic',
    rigVersion: 1,
    rigType: '2d articulated',
    contractVersion: '2d-rig/1',
    compatibilityStatus: 'SUPPORTED',
    supports: function () { return true; },
    renderTile: async function () {
      return { status: 'UNSUPPORTED', reason: 'Fixture adapter has no actual rig renderer.' };
    }
  }, overrides || {});
}

test('M22 revalidates candidate with M20 and keeps candidate/session identity separate from asset identity', () => {
  const controller = Preview.createController({ model: DNA });
  const result = controller.setCandidate(candidate('candidate-a', 'session-a', asset('char_asset_9', 3)));
  assert.equal(result.ok, true);
  assert.equal(result.state.status, Preview.statuses.CANDIDATE_READY);
  assert.equal(result.state.identity.candidateId, 'candidate-a');
  assert.equal(result.state.identity.sessionId, 'session-a');
  assert.equal(result.state.identity.assetId, 'char_asset_9');
  assert.equal(result.state.identity.assetVersion, 3);
  assert.equal(result.state.noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(result.state.visualStatus, 'REVIEW_REQUIRED');
  assert.deepEqual(result.state.palette, ['#123456', '#ABCDEF']);
  controller.close();
});

test('M22 rejects invalid JSON, invalid M20 DNA, and forged candidate identity before runtime', () => {
  const controller = Preview.createController({ model: DNA });
  assert.equal(controller.setCandidate({ candidateId: 'c1', sessionId: 's1', assetJSON: '{' }).ok, false);
  assert.equal(controller.getState().status, Preview.statuses.INVALID_CANDIDATE);
  assert.equal(controller.setCandidate(candidate('bad id', 'session-a')).ok, false);
  assert.equal(controller.setCandidate(candidate('candidate-a', 'session-a', asset('char_bad', 1, {
    dna: Object.assign({}, asset().dna, { face: Object.assign({}, asset().dna.face, { expressionNotes: 'visible nose' }) })
  }))).ok, false);
  assert.equal(controller.getState().identity, null);
  controller.close();
});

test('M22 rejects candidate accessors without invoking them', () => {
  const controller = Preview.createController({ model: DNA });
  let accessed = false;
  const input = { sessionId: 'session-a', assetJSON: JSON.stringify(asset()) };
  Object.defineProperty(input, 'candidateId', {
    enumerable: true,
    get: function () { accessed = true; return 'candidate-a'; }
  });
  assert.equal(controller.setCandidate(input).ok, false);
  assert.equal(accessed, false);
  controller.close();
});

test('M22 never treats M20 structural NO NOSE status as visual approval', async () => {
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.setCandidate(candidate());
  assert.equal(controller.getState().noNoseStatus, 'REVIEW_REQUIRED');
  assert.equal(controller.getState().visualStatus, 'REVIEW_REQUIRED');
  controller.configureRuntime(adapter());
  await controller.preview();
  assert.equal(controller.getState().visualStatus, 'REVIEW_REQUIRED');
  controller.close();
});

test('saved-version preview fails closed when M20 exact resolver and read authority are unavailable', () => {
  const controller = Preview.createController({ model: DNA });
  const reference = DNA.createProjectReference(JSON.stringify(asset()));
  const result = controller.setSavedVersion(JSON.stringify(reference));
  assert.equal(result.ok, false);
  assert.equal(result.code, 'EXACT_VERSION_UNAVAILABLE');
  assert.equal(result.state.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.state.identity, null);
  controller.close();
});

test('candidate preview does not invent a rig adapter or substitute a generic image', async () => {
  const controller = Preview.createController({ model: DNA });
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.tiles.length, 4);
  assert.ok(result.tiles.every(function (tile) { return tile.status === 'UNSUPPORTED'; }));
  assert.ok(result.tiles.every(function (tile) { return tile.url === null; }));
  assert.match(result.message, /M20\.compatibility|adapter DNA→rig/i);
  controller.close();
});

test('current M20 compatibility deny gate cannot be bypassed by a supplied adapter', async () => {
  const productionModel = Preview.createController({ model: DNA });
  const blocked = productionModel.configureRuntime(adapter());
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'RIG_COMPATIBILITY_UNAVAILABLE');
  productionModel.close();

  const controller = Preview.createController({ model: futureCompatibilityModel() });
  assert.equal(controller.configureRuntime(adapter({ source: 'user-data' })).ok, false);
  assert.equal(controller.configureRuntime(adapter({ compatibilityStatus: 'REVIEW_REQUIRED' })).ok, false);
  assert.equal(controller.configureRuntime(adapter({ contractVersion: '2d-rig/2' })).ok, true);
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  controller.close();
});

test('runtime mismatch is reported as dependency unavailable, never as subjective visual failure', async () => {
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({ rigType: 'other-rig' }));
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.DEPENDENCY_UNAVAILABLE);
  assert.equal(result.visualStatus, 'REVIEW_REQUIRED');
  assert.match(result.message, /rig type\/contract tidak cocok/i);
  controller.close();
});

test('unsupported tiles remain explicit and are not silently replaced', async () => {
  let calls = 0;
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: async function () {
      calls++;
      return { status: 'UNSUPPORTED', reason: 'Pose tidak didukung rig.' };
    }
  }));
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(calls, 4);
  assert.equal(result.status, Preview.statuses.UNSUPPORTED);
  assert.ok(result.tiles.every(function (tile) { return tile.status === 'UNSUPPORTED'; }));
  assert.ok(result.tiles.every(function (tile) { return !tile.url; }));
  controller.close();
});

test('rendered tiles require exact request identity and keep visual review required', async () => {
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: async function (request) {
      return {
        status: 'RENDERED',
        candidateId: request.candidateId,
        sessionId: request.sessionId,
        assetId: request.assetId,
        assetVersion: request.assetVersion,
        schemaVersion: request.schemaVersion,
        rigId: request.rigId,
        rigVersion: request.rigVersion,
        runtimeVersion: request.runtimeVersion,
        pose: request.pose,
        expression: request.expression,
        requestId: request.requestId,
        blob: new Blob(['fixture'], { type: 'image/png' })
      };
    }
  }));
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.RENDERED);
  assert.ok(result.tiles.every(function (tile) { return tile.url && tile.status === 'RENDERED'; }));
  assert.equal(result.visualStatus, 'REVIEW_REQUIRED');
  controller.close();
});

test('M22 rejects a rendered tile whose echoed request generation is wrong', async () => {
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: async function (request) {
      return {
        status: 'RENDERED',
        candidateId: request.candidateId,
        sessionId: request.sessionId,
        assetId: request.assetId,
        assetVersion: request.assetVersion,
        schemaVersion: request.schemaVersion,
        rigId: request.rigId,
        rigVersion: request.rigVersion,
        runtimeVersion: request.runtimeVersion,
        pose: request.pose,
        expression: request.expression,
        requestId: request.requestId + 1,
        blob: new Blob(['fixture'], { type: 'image/png' })
      };
    }
  }));
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.RENDER_FAILED);
  assert.ok(result.tiles.every(function (tile) { return tile.status === 'FAILED' && !tile.url; }));
  controller.close();
});

test('render failures remain per-tile and do not erase other successful metadata', async () => {
  let calls = 0;
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: async function () {
      calls++;
      if (calls === 1) return { status: 'UNSUPPORTED', reason: 'Unsupported pose.' };
      throw new Error('Renderer failure fixture.');
    }
  }));
  controller.setCandidate(candidate());
  const result = await controller.preview();
  assert.equal(result.status, Preview.statuses.RENDER_FAILED);
  assert.equal(result.tiles[0].status, 'UNSUPPORTED');
  assert.equal(result.tiles[1].status, 'FAILED');
  assert.equal(result.tiles.length, 4);
  controller.close();
});

test('changing candidate while a tile is pending makes the old request stale', async () => {
  let started;
  const didStart = new Promise(function (resolve) { started = resolve; });
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: function () {
      started();
      return new Promise(function () {});
    }
  }));
  controller.setCandidate(candidate('candidate-old', 'session-old'));
  const pending = controller.preview();
  await didStart;
  controller.setCandidate(candidate('candidate-new', 'session-new', asset('char_asset_2', 2)));
  const result = await pending;
  assert.equal(result.status, Preview.statuses.STALE);
  assert.equal(controller.getState().identity.candidateId, 'candidate-new');
  assert.equal(controller.getState().status, Preview.statuses.CANDIDATE_READY);
  assert.equal(controller.getState().tiles.length, 0);
  controller.close();
});

test('cancel aborts pending preview without mutating candidate or saved data', async () => {
  let started;
  const didStart = new Promise(function (resolve) { started = resolve; });
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: function () {
      started();
      return new Promise(function () {});
    }
  }));
  controller.setCandidate(candidate());
  const pending = controller.preview();
  await didStart;
  controller.cancel();
  const result = await pending;
  assert.equal(result.status, Preview.statuses.STALE);
  assert.equal(controller.getState().identity.candidateId, 'candidate-1');
  assert.equal(controller.getState().status, Preview.statuses.CANCELLED);
  controller.close();
});

test('M22 refuses to truncate a pose sheet above its explicit technical bound', async () => {
  const value = asset();
  value.dna.poses = ['Neutral standing', 'Three-quarter turn', 'Walking', 'Sitting', 'Neutral standing'];
  let calls = 0;
  const controller = Preview.createController({ model: futureCompatibilityModel() });
  controller.configureRuntime(adapter({
    renderTile: async function () { calls++; return { status: 'UNSUPPORTED' }; }
  }));
  controller.setCandidate(candidate('candidate-many', 'session-many', value));
  const result = await controller.preview();
  assert.equal(calls, 0);
  assert.equal(result.status, Preview.statuses.UNSUPPORTED);
  assert.match(result.message, /Tidak ada tile yang dipotong diam-diam|batas teknis M22/i);
  controller.close();
});

test('M22 source contains no dynamic code execution, network, storage, or upload path', () => {
  const source = fs.readFileSync(path.join(__dirname, '../../../js/character-preview.js'), 'utf8');
  assert.doesNotMatch(source, /\beval\s*\(|\bnew Function\b|\bimport\s*\(/);
  assert.doesNotMatch(source, /\blocalStorage\b|\bsessionStorage\b|\bindexedDB\b|\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/);
  assert.match(source, /REVIEW_REQUIRED/);
  assert.match(source, /M11/);
});
