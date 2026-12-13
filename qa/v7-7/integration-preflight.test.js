'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const preflight = require('./integration-preflight');
const report = preflight.createReport(preflight.ROOT);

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
    assert.equal(module.distributionSymbols, 0);
  }
});
