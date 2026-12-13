'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const MODULES = Object.freeze([
  Object.freeze({ id: 'M20', path: 'js/character-model.js', global: 'FramecraftCharacterDNA' }),
  Object.freeze({ id: 'M21', path: 'js/character-studio.js', global: 'FramecraftCharacterStudio' }),
  Object.freeze({ id: 'M22', path: 'js/character-preview.js', global: 'FramecraftCharacterPreview' }),
  Object.freeze({ id: 'M23', path: 'js/character-library.js', global: 'FramecraftCharacterLibrary' }),
  Object.freeze({ id: 'M24', path: 'js/character-compatibility.js', global: 'FramecraftCharacterCompatibility' }),
  Object.freeze({ id: 'M25', path: 'js/character-portability.js', global: 'FramecraftCharacterPortability' })
]);

const API_CONTRACTS = Object.freeze({
  // M21/M22/M23/M25 signatures are observed candidate exports, not merge/acceptance authority.
  M20: Object.freeze([
    'parse', 'validate', 'serialize', 'authorize',
    'createProjectReference', 'normalizeProjectContract',
    'validateProjectContract', 'resolveProjectReference', 'noNoseStatus'
  ]),
  M21: Object.freeze(['buildPrompt', 'createSession', 'mount']),
  M22: Object.freeze(['createController', 'mount']),
  M23: Object.freeze(['catalog', 'filter', 'select', 'mount']),
  // M24 has no reviewable source/public API contract. Do not infer method names from its brief.
  M24: null,
  M25: Object.freeze([
    'status', 'inspectPackage', 'preflightImport', 'exportPackage',
    'commitImport', 'revise', 'duplicate', 'archive', 'restore'
  ])
});

const JOURNEY = Object.freeze([
  Object.freeze({ id: 'J01', name: 'create', requires: ['M20', 'M21'] }),
  Object.freeze({ id: 'J02', name: 'validate', requires: ['M20', 'M21'] }),
  Object.freeze({ id: 'J03', name: 'actual-rig-preview', requires: ['M20', 'M22'] }),
  Object.freeze({ id: 'J04', name: 'save-last-valid-version', requires: ['M20', 'M21'] }),
  Object.freeze({ id: 'J05', name: 'library-select', requires: ['M20', 'M23'] }),
  Object.freeze({ id: 'J06', name: 'multi-character-project', requires: ['M20', 'M24'] }),
  Object.freeze({ id: 'J07', name: 'compatibility', requires: ['M20', 'M24'] }),
  Object.freeze({ id: 'J08', name: 'exact-version-pin', requires: ['M20', 'M24', 'M25'] }),
  Object.freeze({ id: 'J09', name: 'revise-without-upgrade', requires: ['M20', 'M21', 'M25'] }),
  Object.freeze({ id: 'J10', name: 'portable-import-export', requires: ['M20', 'M25'] }),
  Object.freeze({ id: 'J11', name: 'failure-preservation', requires: ['M20', 'M23', 'M25'] }),
  Object.freeze({ id: 'J12', name: 'archive', requires: ['M23', 'M25'] }),
  Object.freeze({ id: 'J13', name: 'restore', requires: ['M23', 'M25'] }),
  Object.freeze({ id: 'J14', name: 'reopen-persistence', requires: ['M20', 'M25'] })
]);

function parseIdentity(source) {
  const result = new Map();
  for (const line of source.split(/\r?\n/)) {
    const match = line.match(/^(\S+)\s+—\s+v([A-Za-z0-9._-]+)\s*$/);
    if (match) result.set(match[1], match[2]);
  }
  return result;
}

function parseAssemblerOrder(source) {
  // The official Python assembler declares "ORDER = (" (not "const ORDER = (").
  // Anchor the assignment and closing tuple so comments or unrelated tuples are not consumed.
  const match = source.match(/^\s*(?:const\s+)?ORDER\s*=\s*\(([\s\S]*?)^\)/m);
  if (!match) throw new Error('Official assembler ORDER assignment was not found.');
  const entries = Array.from(match[1].matchAll(/\(\s*["']([^"']+)["']\s*,\s*(\d+)\s*\)/g), item => ({
    path: item[1],
    bytes: Number(item[2])
  }));
  if (!entries.length) throw new Error('Official assembler ORDER contains no source fragments.');
  return entries;
}

function countMatches(source, expression) {
  return Array.from(source.matchAll(expression)).length;
}

function inspectSourcePacks(root, entries) {
  const totals = new Map();
  for (const entry of entries) {
    totals.set(entry.path, (totals.get(entry.path) || 0) + entry.bytes);
  }
  const files = [];
  for (const [relative, expectedBytes] of totals) {
    const absolute = path.join(root, relative);
    if (!fs.existsSync(absolute)) {
      files.push({ path: relative, status: 'MISSING', expectedBytes, actualBytes: null });
      continue;
    }
    const actualBytes = fs.statSync(absolute).size;
    files.push({
      path: relative,
      status: actualBytes === expectedBytes ? 'MATCH' : 'BYTE_MISMATCH',
      expectedBytes,
      actualBytes
    });
  }
  return Object.freeze({
    ok: files.length > 0 && files.every(item => item.status === 'MATCH'),
    files: Object.freeze(files)
  });
}

function inspectModuleApis(root) {
  return Object.freeze(MODULES.map(module => {
    const absolute = path.join(root, module.path);
    const required = API_CONTRACTS[module.id];
    const contractStatus = required ? 'OBSERVED_CANDIDATE_SURFACE' : 'UNSPECIFIED';
    if (!fs.existsSync(absolute)) {
      return Object.freeze({
        id: module.id,
        status: 'MISSING_UPSTREAM',
        contractStatus,
        required: Object.freeze(required ? required.slice() : []),
        missing: Object.freeze(required ? required.slice() : [])
      });
    }
    if (!required) {
      return Object.freeze({
        id: module.id,
        status: 'CONTRACT_UNSPECIFIED',
        contractStatus,
        required: Object.freeze([]),
        missing: Object.freeze([])
      });
    }
    const source = fs.readFileSync(absolute, 'utf8');
    const markers = Array.from(source.matchAll(/return Object\\.freeze\\(\\{|const\\s+api\\s*=\\s*Object\\.freeze\\(\\{/g));
    if (!markers.length) {
      return Object.freeze({
        id: module.id,
        status: 'API_EXPORT_NOT_FOUND',
        contractStatus,
        required: Object.freeze(required.slice()),
        missing: Object.freeze(required.slice())
      });
    }
    const exportSource = source.slice(markers[markers.length - 1].index);
    const missing = required.filter(name =>
      !new RegExp('\\\\b' + name + '\\\\s*(?=:|,|\\\\()').test(exportSource)
    );
    return Object.freeze({
      id: module.id,
      status: missing.length ? 'API_INCOMPLETE' : 'API_SURFACE_PRESENT',
      contractStatus,
      required: Object.freeze(required.slice()),
      missing: Object.freeze(missing)
    });
  }));
}

function inspectModules(root, identity, entries, distribution, apiReports) {
  return Object.freeze(MODULES.map(module => {
    const absolute = path.join(root, module.path);
    const present = fs.existsSync(absolute);
    const identityVersion = identity.get(module.path) || null;
    const assemblerEntries = entries.filter(entry => entry.path === module.path).length;
    const symbolPattern = new RegExp('root\\.' + module.global + '\\s*=\\s*api\\b', 'g');
    const distributionSymbols = countMatches(distribution, symbolPattern);
    const sourceExportsExpectedGlobal = present
      ? symbolPattern.test(fs.readFileSync(absolute, 'utf8'))
      : false;
    const apiReport = apiReports.find(item => item.id === module.id) || null;
    const apiReady = !!apiReport && apiReport.status === 'API_SURFACE_PRESENT';
    const complete = present && !!identityVersion && assemblerEntries > 0 &&
      sourceExportsExpectedGlobal && distributionSymbols === 1 && apiReady;
    let status = 'REGISTERED';
    if (!present) status = 'MISSING_UPSTREAM';
    else if (!identityVersion || assemblerEntries === 0 || !sourceExportsExpectedGlobal ||
      distributionSymbols !== 1 || !apiReady) {
      status = 'INTEGRATION_INCOMPLETE';
    }
    return Object.freeze({
      id: module.id,
      path: module.path,
      status: complete ? 'REGISTERED' : status,
      identityVersion,
      assemblerEntries,
      distributionSymbols,
      sourceExportsExpectedGlobal,
      apiStatus: apiReport ? apiReport.status : 'NOT_CHECKED',
      apiMissing: apiReport ? apiReport.missing : []
    });
  }));
}

function inspectM20(root) {
  const file = path.join(root, 'js/character-model.js');
  if (!fs.existsSync(file)) return Object.freeze({ status: 'MISSING' });
  let model;
  try {
    model = require(file);
  } catch (error) {
    return Object.freeze({ status: 'LOAD_ERROR', reason: String(error.message || error).slice(0, 220) });
  }
  const required = [
    'parse', 'validate', 'serialize', 'authorize',
    'createProjectReference', 'normalizeProjectContract',
    'validateProjectContract', 'resolveProjectReference', 'noNoseStatus'
  ];
  const missing = required.filter(name => typeof model[name] !== 'function');
  return Object.freeze({
    status: missing.length ? 'API_INCOMPLETE' : 'AVAILABLE',
    missing,
    compatibility: model.compatibility,
    limitsStatus: model.limitsStatus,
    noNoseStatus: 'REVIEW_REQUIRED'
  });
}

function rebuildDistribution(root) {
  const temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'framecraft-v7-7-'));
  const output = path.join(temporaryDirectory, 'dist.index.html');
  try {
    const assembler = path.join(root, 'tools/assemble-v6-s1.py');
    const python = process.env.PYTHON || 'python3';
    const result = spawnSync(python, [assembler, '--output', output], {
      cwd: root,
      encoding: 'utf8',
      timeout: 30000
    });
    if (result.error) {
      return Object.freeze({ ok: false, reason: String(result.error.message || result.error).slice(0, 220) });
    }
    if (result.status !== 0 || !fs.existsSync(output)) {
      return Object.freeze({
        ok: false,
        reason: String(result.stderr || result.stdout || 'Official assembler failed.').trim().slice(0, 500)
      });
    }
    const committed = fs.readFileSync(path.join(root, 'dist/index.html'));
    const rebuilt = fs.readFileSync(output);
    return Object.freeze({
      ok: committed.equals(rebuilt),
      committedBytes: committed.length,
      rebuiltBytes: rebuilt.length,
      reason: committed.equals(rebuilt) ? 'Exact byte match.' : 'Generated output differs from committed dist/index.html.'
    });
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
}

function buildJourney(modules) {
  const byId = new Map(modules.map(module => [module.id, module]));
  return Object.freeze(JOURNEY.map(step => {
    const missingModules = step.requires.filter(id => !byId.has(id) || byId.get(id).status !== 'REGISTERED');
    return Object.freeze({
      id: step.id,
      name: step.name,
      status: missingModules.length ? 'BLOCKED_MISSING_MODULES' : 'NOT_RUN',
      missingModules: Object.freeze(missingModules),
      acceptance: 'NOT_RUN'
    });
  }));
}

function createReport(root = ROOT) {
  const identity = parseIdentity(fs.readFileSync(path.join(root, 'IDENTITY.txt'), 'utf8'));
  const assembler = fs.readFileSync(path.join(root, 'tools/assemble-v6-s1.py'), 'utf8');
  const entries = parseAssemblerOrder(assembler);
  const distribution = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  const apiReports = inspectModuleApis(root);
  const modules = inspectModules(root, identity, entries, distribution, apiReports);
  const sourcePacks = inspectSourcePacks(root, entries);
  const assemblerParity = rebuildDistribution(root);
  const m20 = inspectM20(root);
  const journey = buildJourney(modules);
  const blockers = [];
  for (const module of modules) {
    if (module.status !== 'REGISTERED') blockers.push(module.id + ': ' + module.status);
  }
  if (!sourcePacks.ok) blockers.push('Assembler source-pack byte coverage is incomplete.');
  if (!assemblerParity.ok) blockers.push('Official assembler output does not match committed dist.');
  if (m20.status !== 'AVAILABLE') blockers.push('M20 public API is unavailable or incomplete.');
  for (const api of apiReports) {
    if (api.contractStatus === 'UNSPECIFIED') {
      blockers.push(api.id + ': public API contract is not verified; no method names are assumed.');
    }
  }
  const ready = blockers.length === 0;
  return Object.freeze({
    scope: 'V7-7 static integration preflight and E2E readiness map',
    status: ready ? 'READY_FOR_E2E_NOT_ACCEPTANCE' : 'BLOCKED',
    acceptanceStatus: 'NOT_RUN',
    modules,
    apiReports,
    m20,
    sourcePacks,
    assemblerParity,
    journey,
    blockers: Object.freeze(blockers),
    safety: Object.freeze({
      noNose: 'REVIEW_REQUIRED',
      paidProvider: 'OFF',
      backendPayment: 'OFF',
      writesPerformed: false,
      upstreamBranchCodeImported: false,
      generatedDistributionHandEdited: false
    })
  });
}

module.exports = Object.freeze({
  ROOT,
  MODULES,
  JOURNEY,
  parseIdentity,
  parseAssemblerOrder,
  inspectSourcePacks,
  inspectModules,
  inspectModuleApis,
  inspectM20,
  API_CONTRACTS,
  rebuildDistribution,
  buildJourney,
  createReport
});

if (require.main === module) {
  process.stdout.write(JSON.stringify(createReport(), null, 2) + '\n');
}
