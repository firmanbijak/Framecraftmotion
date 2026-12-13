'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const preflight = require('./integration-preflight');

test('M20 exposes the canonical DNA and project-reference surface', () => {
  const result = preflight.inspectM20(preflight.ROOT);
  assert.equal(result.status, 'AVAILABLE');
  assert.deepEqual(result.missing, []);
  assert.equal(result.compatibility, 'unavailable');
  assert.equal(result.limitsStatus, 'PROPOSED_NOT_RATIFIED');
  assert.equal(result.noNoseStatus, 'REVIEW_REQUIRED');
});

test('assembler ORDER consumes every source pack byte exactly', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const assembler = fs.readFileSync(path.join(preflight.ROOT, 'tools/assemble-v6-s1.py'), 'utf8');
  const entries = preflight.parseAssemblerOrder(assembler);
  const result = preflight.inspectSourcePacks(preflight.ROOT, entries);
  assert.equal(result.ok, true, JSON.stringify(result.files.filter(file => file.status !== 'MATCH'), null, 2));
});

test('official assembler rebuild is byte-identical to committed distribution', () => {
  const result = preflight.rebuildDistribution(preflight.ROOT);
  assert.equal(result.ok, true, JSON.stringify(result));
  assert.equal(result.committedBytes, result.rebuiltBytes);
});

test('missing upstream modules remain BLOCKED and never become acceptance PASS', () => {
  const report = preflight.createReport(preflight.ROOT);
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
  const report = preflight.createReport(preflight.ROOT);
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
