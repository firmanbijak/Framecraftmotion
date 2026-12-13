'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '../../..');
const model = require(path.join(root, 'js/character-model.js'));
const librarySource = fs.readFileSync(path.join(root, 'js/character-library.js'), 'utf8');
const source = fs.readFileSync(path.join(root, 'js/character-compatibility.js'), 'utf8');

function load() {
  const context = { FramecraftCharacterDNA: model };
  vm.runInNewContext(librarySource, context, { filename: 'character-library.js' });
  vm.runInNewContext(source, context, { filename: 'character-compatibility.js' });
  return { api: context.FramecraftCharacterCompatibility, context };
}

function validAsset(overrides = {}) {
  return {
    format: 'framecraft.character',
    schemaVersion: 1,
    id: 'char_official_1',
    assetVersion: 1,
    name: 'Official Character',
    sourceClass: 'official',
    owner: 'framecraft',
    namespace: 'official',
    license: { id: 'framecraft-standard', version: '1', reference: 'founder-standard-v1' },
    dna: {
      silhouette: 'Round',
      proportions: { headToBody: 1, torsoToLegs: 1, shoulderToHip: 1, armToTorso: 1 },
      anatomy: { hands: 'Open hands', fingers: 'Five fingers per hand', wrists: 'Rounded wrists' },
      face: { eyes: 'Round eyes', eyebrows: 'Soft curved brows', mouth: 'Curved mouth', expressionNotes: '' },
      clothingAccessories: ['Blue jacket'],
      palette: ['#112233'],
      personality: 'Friendly',
      actingStyle: 'Calm',
      poses: ['Neutral standing'],
      expressions: ['Calm', 'Happy'],
      references: []
    },
    rig: { id: 'rig_2d', version: 1, type: '2d articulated', contractVersion: '2d-rig/1', parameters: {} },
    dependencies: [],
    ...overrides
  };
}

function reference() {
  return model.createProjectReference(JSON.stringify(validAsset()));
}

test('M24 reports UNKNOWN rather than inferring compatibility from labels', () => {
  const { api } = load();
  const ref = reference();
  const result = api.assess(JSON.stringify(ref), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.deepEqual(
    { id: result.identity.id, assetVersion: result.identity.assetVersion, sourceClass: result.identity.sourceClass },
    { id: 'char_official_1', assetVersion: 1, sourceClass: 'official' }
  );
  assert.equal(result.style, 'livingtoon-classic@2');
  assert.equal(result.engine, 'HTML5 Canvas 2D');
  assert.equal(result.evidence.m20Compatibility, 'unavailable');
  assert.equal(result.evidence.referenceResolution, 'unavailable');
  assert.equal(result.evidence.librarySelection, 'blocked');
  assert.equal(result.evidence.noNoseStatus, 'REVIEW_REQUIRED');
  assert.match(result.reasons.join(' '), /compatibility registry is unavailable/i);
  assert.match(result.reasons.join(' '), /engine-capability registry/i);
});

test('M24 keeps legacy projects without Character DNA valid and not checked', () => {
  const { api } = load();
  const result = api.assessProject(JSON.stringify({
    version: 4,
    name: 'Legacy project',
    scenes: [{ id: 'scene-1', name: 'Scene 1' }]
  }), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'not_checked');
  assert.equal(result.characterCount, 0);
  assert.equal(result.items.length, 0);
});

test('M24 assesses existing exact pins without changing or upgrading them', () => {
  const { api } = load();
  const ref = reference();
  const project = {
    version: 4,
    characterRefs: [ref],
    characterStylePairs: [],
    scenes: [{ id: 'scene-1', name: 'Scene 1' }]
  };
  const result = api.assessProject(JSON.stringify(project), 'livingtoon-classic@2', 'HTML5 Canvas 2D');

  assert.equal(result.status, 'unknown');
  assert.equal(result.characterCount, 1);
  assert.equal(result.items[0].identity.id, ref.id);
  assert.equal(result.items[0].identity.assetVersion, ref.assetVersion);
  assert.equal(project.characterRefs[0].assetVersion, 1);
  assert.equal(project.scenes[0].id, 'scene-1');
});

test('invalid or untrusted reference input never produces a compatibility PASS', () => {
  const { api } = load();
  const result = api.assess('{"format":"framecraft.character-ref","schemaVersion":1,"id":"x"}', 'livingtoon-classic@2', 'HTML5 Canvas 2D');
  assert.equal(result.status, 'unknown');
  assert.equal(result.identity, null);
  assert.equal(result.evidence.noNoseStatus, 'REVIEW_REQUIRED');
});

test('M23 catalog and selection remain blocked without an authorized source', () => {
  const { api } = load();
  const availability = api.selectionAvailability();
  const selected = api.selectFromLibrary();

  assert.equal(availability.status, 'blocked');
  assert.equal(availability.available, false);
  assert.equal(selected.status, 'blocked');
  assert.equal(selected.changed, false);
  assert.match(selected.reason, /does not accept caller-supplied references/i);
});

test('scene assignment and batch snapshots are blocked instead of inventing parallel schemas', () => {
  const { api } = load();
  const scene = api.assignToScene();
  const batch = api.snapshotBatch();

  assert.equal(scene.status, 'blocked');
  assert.equal(scene.changed, false);
  assert.equal(batch.status, 'blocked');
  assert.equal(batch.changed, false);
  assert.match(scene.reason, /no canonical scene-level/i);
  assert.match(batch.reason, /does not expose a canonical per-scene character-reference snapshot/i);
});

test('adaptation requires action-specific consent and remains unavailable without a contract', () => {
  const { api } = load();
  const missing = api.requestAdaptation('adapt-arm-v1', null);
  const consented = api.requestAdaptation('adapt-arm-v1', { action: 'adapt-arm-v1', approved: true });

  assert.equal(missing.status, 'consent_required');
  assert.equal(missing.changed, false);
  assert.equal(consented.status, 'blocked');
  assert.equal(consented.changed, false);
  assert.equal(consented.code, 'M24_ADAPTATION_UNAVAILABLE');
});

test('M24 state keeps NO NOSE REVIEW_REQUIRED and all unavailable boundaries explicit', () => {
  const { api } = load();
  const state = api.getState();

  assert.equal(state.status, 'READ_ONLY_FAIL_CLOSED');
  assert.equal(state.compatibility, 'unknown');
  assert.equal(state.selection.status, 'blocked');
  assert.equal(state.sceneAssignment, 'blocked');
  assert.equal(state.batchSnapshot, 'blocked');
  assert.equal(state.adaptation, 'blocked');
  assert.equal(state.noNoseStatus, 'REVIEW_REQUIRED');
});

test('M24 UI uses text nodes and does not execute metadata or access storage/network', () => {
  assert.match(source, /textContent/);
  assert.doesNotMatch(source, /innerHTML|outerHTML|document\.write|\b(?:fetch|XMLHttpRequest|WebSocket|localStorage|sessionStorage|indexedDB|eval)\b|new\s+Function/);
});

test('M24 status panel mounts without injecting markup', () => {
  const { api, context } = load();
  const host = {
    children: [],
    append(node) { this.children.push(node); }
  };
  const doc = {
    querySelector(selector) { return selector === '.nav-summary' ? host : null; },
    getElementById() { return null; },
    createElement(tag) {
      return {
        tag,
        id: '',
        className: '',
        textContent: '',
        attributes: {},
        children: [],
        setAttribute(name, value) { this.attributes[name] = value; },
        append(...nodes) { this.children.push(...nodes); }
      };
    }
  };
  context.document = doc;
  assert.equal(api.mount(), true);
  assert.equal(host.children.length, 1);
  assert.equal(host.children[0].children[1].textContent, 'UNKNOWN / NOT CHECKED');
});
