'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const preflight = require('./integration-preflight');
const report = preflight.createReport(preflight.ROOT);

test('M20 exposes the canonical DNA and project-reference surface', () => {
  const result = report.m20;
  assert.equal(result.status, 'AVAILABLE');
  assert.deepEqual(result.missing, []);
  assert.equal(result.compatibility, 'unavailable');
  assert.equal(result.limitsStatus, 'PROPOSED_NOT_RATIFIED');
  assert.equal(result.noNoseStatus, 'REVIEW_REQUIRED');
});

test('assembler ORDER consumes every source pack byte exactly', () => {
  const result = report.sourcePacks;
  assert.equal(result.ok, true, JSON.stringify(result.files.filter(file => file.status !== 'MATCH'), null, 2));
});

test('official assembler rebuild is byte-identical to committed distribution', () => {
  const result = report.assemblerParity;
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.committedBytes, result.rebuiltBytes);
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

test('registered module requires file, IDENTITY, assembler entry, and one dist global', () => {
  const m20 = report.modules.find(module => module.id === 'M20');
  assert.equal(m20.status, 'REGISTERED');
  assert.ok(m20.identityVersion);
  assert.ok(m20.assemblerEntries > 0);
  assert.equal(m20.distributionSymbols, 1);
  for (const module of report.modules.filter(item => item.status === 'MISSING_UPSTREAM')) {
    assert.equal(module.identityVersion, null);
    assert.equal(module.assemblerEntries, 0);
    assert.equal(module.distributionSymbols, 0);
  }
});
