'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '../..');
const MODULES = Object.freeze([
  Object.freeze({ id: 'M20', path: 'js/character-model.js', global: 'FramecraftCharacterDNA', candidateGlobal: 'FramecraftCharacterDNA', registrationAuthority: 'MERGED_BASELINE' }),
  // V7-2 through V7-6 are not on this merged baseline. Candidate observations are informational only.
  Object.freeze({ id: 'M21', path: 'js/character-studio.js', global: null, candidateGlobal: null, registrationAuthority: 'POST_MERGE_SCANS_REMAP' }),
  Object.freeze({ id: 'M22', path: 'js/character-preview.js', global: null, candidateGlobal: 'FramecraftCharacterPreview', registrationAuthority: 'POST_MERGE_SCANS_REMAP' }),
  Object.freeze({ id: 'M23', path: 'js/character-library.js', global: null, candidateGlobal: 'FramecraftCharacterLibrary', registrationAuthority: 'POST_MERGE_SCANS_REMAP' }),
  Object.freeze({ id: 'M24', path: 'js/character-compatibility.js', global: null, candidateGlobal: null, registrationAuthority: 'POST_MERGE_SCANS_REMAP' }),
  Object.freeze({ id: 'M25', path: 'js/character-portability.js', global: null, candidateGlobal: 'FramecraftCharacterPortability', registrationAuthority: 'POST_MERGE_SCANS_REMAP' })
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
    if (match) {
      if (result.has(match[1])) throw new Error('Duplicate IDENTITY entry: ' + match[1]);
      result.set(match[1], match[2]);
    }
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

function tokenizeJavaScript(source) {
  const tokens = [];
  let index = 0;
  const regexMayStart = previous => !previous || [
    '(', '{', '[', '=', ';', ':', ',', '!', '?', '=>',
    'return', 'case', 'throw', '&&', '||', '??'
  ].includes(previous.value);

  while (index < source.length) {
    const character = source[index];
    if (/\s/.test(character)) {
      index += 1;
      continue;
    }
    if (character === '/' && source[index + 1] === '/') {
      index += 2;
      while (index < source.length && source[index] !== '\n' && source[index] !== '\r') index += 1;
      continue;
    }
    if (character === '/' && source[index + 1] === '*') {
      index += 2;
      while (index < source.length && !(source[index] === '*' && source[index + 1] === '/')) index += 1;
      index = Math.min(source.length, index + 2);
      continue;
    }
    if (character === '/' && regexMayStart(tokens[tokens.length - 1])) {
      index += 1;
      let inCharacterClass = false;
      while (index < source.length) {
        if (source[index] === '\\') {
          index += 2;
          continue;
        }
        if (source[index] === '[') inCharacterClass = true;
        else if (source[index] === ']') inCharacterClass = false;
        else if (source[index] === '/' && !inCharacterClass) {
          index += 1;
          while (/[a-z]/i.test(source[index] || '')) index += 1;
          break;
        } else if (source[index] === '\n' || source[index] === '\r') {
          break;
        }
        index += 1;
      }
      continue;
    }
    if (character === '"' || character === "'") {
      const quote = character;
      index += 1;
      let value = '';
      while (index < source.length && source[index] !== quote) {
        if (source[index] === '\\' && index + 1 < source.length) {
          value += source[index + 1];
          index += 2;
        } else {
          value += source[index];
          index += 1;
        }
      }
      if (source[index] === quote) index += 1;
      tokens.push({ type: 'string', value });
      continue;
    }
    if (character === String.fromCharCode(96)) {
      // Template literals are opaque here; their text is not an API object declaration.
      index += 1;
      while (index < source.length) {
        if (source[index] === '\\') index += 2;
        else if (source[index] === String.fromCharCode(96)) {
          index += 1;
          break;
        } else index += 1;
      }
      continue;
    }
    if (/[A-Za-z_$]/.test(character)) {
      const start = index;
      index += 1;
      while (/[A-Za-z0-9_$]/.test(source[index] || '')) index += 1;
      tokens.push({ type: 'identifier', value: source.slice(start, index) });
      continue;
    }
    if (source.startsWith('...', index)) {
      tokens.push({ type: 'punctuator', value: '...' });
      index += 3;
      continue;
    }
    if (source.startsWith('=>', index) || source.startsWith('&&', index) ||
        source.startsWith('||', index) || source.startsWith('??', index)) {
      tokens.push({ type: 'punctuator', value: source.slice(index, index + 2) });
      index += 2;
      continue;
    }
    tokens.push({ type: 'punctuator', value: character });
    index += 1;
  }
  return tokens;
}

function findFrozenApiObject(tokens) {
  const starts = [];
  const isFreezeObject = index =>
    tokens[index]?.value === 'Object' &&
    tokens[index + 1]?.value === '.' &&
    tokens[index + 2]?.value === 'freeze' &&
    tokens[index + 3]?.value === '(' &&
    tokens[index + 4]?.value === '{';

  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index].value === 'return' && isFreezeObject(index + 1)) {
      starts.push(index + 5);
    } else if (
      ['const', 'let', 'var'].includes(tokens[index].value) &&
      tokens[index + 1]?.value === 'api' &&
      tokens[index + 2]?.value === '=' &&
      isFreezeObject(index + 3)
    ) {
      starts.push(index + 8);
    }
  }
  return starts.length ? starts[starts.length - 1] : -1;
}

function readTopLevelObjectKeys(tokens, openBraceIndex) {
  const keys = new Set();
  let braceDepth = 1;
  let parenDepth = 0;
  let bracketDepth = 0;
  let propertyStart = true;

  for (let index = openBraceIndex + 1; index < tokens.length; index += 1) {
    const token = tokens[index];
    const atTopLevel = braceDepth === 1 && parenDepth === 0 && bracketDepth === 0;

    if (atTopLevel && propertyStart) {
      let keyIndex = index;
      if (
        token.type === 'identifier' &&
        ['get', 'set', 'async'].includes(token.value) &&
        ['identifier', 'string'].includes(tokens[index + 1]?.type)
      ) {
        keyIndex += 1;
      }
      const key = tokens[keyIndex];
      const following = tokens[keyIndex + 1];
      if (
        key && ['identifier', 'string'].includes(key.type) &&
        following && [':', ',', '(', '}'].includes(following.value)
      ) {
        keys.add(key.value);
      }
      propertyStart = false;
    }
    if (atTopLevel && token.value === ',') propertyStart = true;

    if (token.value === '{') braceDepth += 1;
    else if (token.value === '}') {
      braceDepth -= 1;
      if (braceDepth === 0) break;
    } else if (token.value === '(') parenDepth += 1;
    else if (token.value === ')') parenDepth = Math.max(0, parenDepth - 1);
    else if (token.value === '[') bracketDepth += 1;
    else if (token.value === ']') bracketDepth = Math.max(0, bracketDepth - 1);
  }
  return keys;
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
    const tokens = tokenizeJavaScript(source);
    const objectStart = findFrozenApiObject(tokens);
    if (objectStart < 0) {
      return Object.freeze({
        id: module.id,
        status: 'API_EXPORT_NOT_FOUND',
        contractStatus,
        required: Object.freeze(required.slice()),
        missing: Object.freeze(required.slice())
      });
    }
    const exportedKeys = readTopLevelObjectKeys(tokens, objectStart);
    const missing = required.filter(name => !exportedKeys.has(name));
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
    const mappingApproved = module.registrationAuthority === 'MERGED_BASELINE' &&
      typeof module.global === 'string' && module.global.length > 0;
    let distributionSymbols = null;
    let sourceExportsExpectedGlobal = null;
    const apiReport = apiReports.find(item => item.id === module.id) || null;
    const apiReady = !!apiReport && apiReport.status === 'API_SURFACE_PRESENT';
    let status = 'REGISTERED';

    if (!present) status = 'MISSING_UPSTREAM';
    else if (!identityVersion) status = 'IDENTITY_MISSING';
    else if (assemblerEntries === 0) status = 'ASSEMBLER_REGISTRATION_MISSING';
    else if (assemblerEntries !== 1) status = 'DUPLICATE_ASSEMBLER_REGISTRATION';
    else if (!mappingApproved) status = 'SCANS_REMAP_REQUIRED';
    else {
      const symbolPattern = new RegExp(String.raw`root\.${module.global}\s*=\s*api\b`, 'g');
      distributionSymbols = countMatches(distribution, symbolPattern);
      sourceExportsExpectedGlobal = symbolPattern.test(fs.readFileSync(absolute, 'utf8'));
      if (!sourceExportsExpectedGlobal || distributionSymbols !== 1) status = 'INTEGRATION_INCOMPLETE';
      else if (!apiReady) status = apiReport?.status === 'CONTRACT_UNSPECIFIED'
        ? 'API_CONTRACT_UNSPECIFIED'
        : 'API_INCOMPLETE';
    }

    return Object.freeze({
      id: module.id,
      path: module.path,
      status,
      identityVersion,
      assemblerEntries,
      distributionSymbols,
      sourceExportsExpectedGlobal,
      registrationAuthority: module.registrationAuthority,
      candidateGlobal: module.candidateGlobal,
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

function inspectDependencyOrder() {
  return Object.freeze({
    status: 'NOT_MAPPED',
    source: 'Scans post-merge M20–M25 dependency and classic-script order map',
    reason: 'The current develop baseline predates the V7-2 through V7-6 handoffs; candidate branch order is not an accepted integration map.'
  });
}

function createReport(root = ROOT) {
  const identity = parseIdentity(fs.readFileSync(path.join(root, 'IDENTITY.txt'), 'utf8'));
  const assembler = fs.readFileSync(path.join(root, 'tools/assemble-v6-s1.py'), 'utf8');
  const entries = parseAssemblerOrder(assembler);
  const distribution = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  const apiReports = inspectModuleApis(root);
  const dependencyOrder = inspectDependencyOrder();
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
  if (dependencyOrder.status !== 'MAPPED') blockers.push('Scans post-merge dependency/classic-script order map is not available.');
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
    dependencyOrder,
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
  inspectDependencyOrder,
  inspectM20,
  API_CONTRACTS,
  rebuildDistribution,
  buildJourney,
  createReport
});

if (require.main === module) {
  process.stdout.write(JSON.stringify(createReport(), null, 2) + '\n');
}
