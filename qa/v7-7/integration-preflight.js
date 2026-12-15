'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const nativeUtilTypes = require('node:util').types;
const nativeIsProxy = nativeUtilTypes.isProxy;
const nativeGetOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
const nativeGetPrototypeOf = Object.getPrototypeOf;
const nativeReflectOwnKeys = Reflect.ownKeys;
const nativeReflectApply = Reflect.apply;
const nativeObjectCreate = Object.create;
const nativeObjectPrototype = Object.prototype;
const nativeJson = JSON;
const nativeJsonStringify = JSON.stringify;
const nativeBuffer = Buffer;
const nativeBufferByteLength = Buffer.byteLength;
const nativeArrayIsArray = Array.isArray;
const nativeArrayPrototype = Array.prototype;
const nativeNumberIsFinite = Number.isFinite;
const nativeNumberIsSafeInteger = Number.isSafeInteger;
const nativeWeakSet = WeakSet;
const nativeWeakSetHas = WeakSet.prototype.has;
const nativeWeakSetAdd = WeakSet.prototype.add;

const ROOT = path.resolve(__dirname, '../..');
const MODULES = Object.freeze([
  Object.freeze({ id: 'M20', path: 'js/character-model.js', global: 'FramecraftCharacterDNA', candidateGlobal: 'FramecraftCharacterDNA', registrationAuthority: 'MERGED_BASELINE', upstreamState: 'MERGED_BASELINE' }),
  // M21/M22 are merged on develop. Their exact registration/order still awaits Scans remapping.
  Object.freeze({ id: 'M21', path: 'js/character-studio.js', global: null, candidateGlobal: null, registrationAuthority: 'POST_MERGE_SCANS_REMAP', upstreamState: 'MERGED_BASELINE' }),
  Object.freeze({ id: 'M22', path: 'js/character-preview.js', global: null, candidateGlobal: 'FramecraftCharacterPreview', registrationAuthority: 'POST_MERGE_SCANS_REMAP', upstreamState: 'MERGED_BASELINE' }),
  // M23-M25 remain absent from the current develop integration baseline.
  Object.freeze({ id: 'M23', path: 'js/character-library.js', global: null, candidateGlobal: 'FramecraftCharacterLibrary', registrationAuthority: 'POST_MERGE_SCANS_REMAP', upstreamState: 'NOT_MERGED' }),
  Object.freeze({ id: 'M24', path: 'js/character-compatibility.js', global: null, candidateGlobal: null, registrationAuthority: 'POST_MERGE_SCANS_REMAP', upstreamState: 'NOT_MERGED' }),
  Object.freeze({ id: 'M25', path: 'js/character-portability.js', global: null, candidateGlobal: 'FramecraftCharacterPortability', registrationAuthority: 'POST_MERGE_SCANS_REMAP', upstreamState: 'NOT_MERGED' })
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

const API_CONTRACT_STATUS = Object.freeze({
  M20: 'MERGED_BASELINE',
  M21: 'MERGED_BASELINE',
  M22: 'MERGED_BASELINE',
  M23: 'OBSERVED_CANDIDATE_SURFACE',
  M24: 'UNSPECIFIED',
  M25: 'OBSERVED_CANDIDATE_SURFACE'
});

const WORKFLOW_PATH = '.github/workflows/v7-7-integration-preflight.yml';
const WORKFLOW_PATH_FILTERS = Object.freeze([
  'qa/v7-7/**',
  WORKFLOW_PATH,
  'IDENTITY.txt',
  'dist/index.html',
  'src/**',
  'css/**',
  'js/**',
  'v8/dialogue-model.js',
  'tools/assemble-v6-s1.py'
]);
const WORKFLOW_ACTION_PINS = Object.freeze([
  Object.freeze({ name: 'actions/checkout', sha: '11bd71901bbe5b1630ceea73d27597364c9af683' }),
  Object.freeze({ name: 'actions/setup-node', sha: '49933ea5288caeca8642d1e84afbd3f7d6820020' }),
  Object.freeze({ name: 'actions/setup-python', sha: 'a26af69be951a213d495a4c3e4e4022e16d87065' })
]);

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
  let braceDepth = 0;
  const controlParens = [];
  const blockBraces = [];
  const regexMayStart = previous => !previous ||
    (previous.type === 'identifier' && [
      'return', 'case', 'throw', 'else', 'do', 'await', 'yield',
      'in', 'instanceof', 'typeof', 'void', 'delete'
    ].includes(previous.value)) ||
    (previous.type === 'punctuator' && (
      ['(', '{', '[', '=', ';', ':', ',', '!', '?', '=>', '&&', '||', '??'].includes(previous.value) ||
      (previous.value === ')' && previous.regexMayStart === true) ||
      (previous.value === '}' && previous.regexMayStart === true)
    ));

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
      tokens.push({ type: 'string', value, braceDepth });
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
      tokens.push({ type: 'identifier', value: source.slice(start, index), braceDepth });
      continue;
    }
    if (source.startsWith('...', index)) {
      tokens.push({ type: 'punctuator', value: '...', braceDepth });
      index += 3;
      continue;
    }
    if (source.startsWith('=>', index) || source.startsWith('&&', index) ||
        source.startsWith('||', index) || source.startsWith('??', index)) {
      tokens.push({ type: 'punctuator', value: source.slice(index, index + 2), braceDepth });
      index += 2;
      continue;
    }
    const previous = tokens[tokens.length - 1];
    if (character === '}') braceDepth = Math.max(0, braceDepth - 1);
    const punctuator = { type: 'punctuator', value: character, braceDepth };
    if (character === '}') {
      // Only a known control-statement block close can begin a new regex statement.
      punctuator.regexMayStart = blockBraces.pop() === true;
    }
    if (character === '(') {
      controlParens.push(previous?.type === 'identifier' &&
        ['if', 'while', 'for', 'with', 'switch', 'catch'].includes(previous.value));
    } else if (character === ')') {
      // A regular-expression statement may legally follow a control-condition close.
      // Preserve that lexical context so regex contents cannot masquerade as API tokens.
      punctuator.regexMayStart = controlParens.pop() === true;
    }
    tokens.push(punctuator);
    if (character === '{') {
      blockBraces.push(
        (previous?.type === 'punctuator' &&
          previous.value === ')' &&
          previous.regexMayStart === true) ||
        (previous?.type === 'identifier' &&
          ['else', 'try', 'catch', 'finally', 'do'].includes(previous.value))
      );
      braceDepth += 1;
    }
    index += 1;
  }
  return tokens;
}

function findPublicApiBinding(tokens) {
  let commonJsBinding = null;
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const rootBinding = ['root', 'globalThis'].includes(token.value) &&
      tokens[index + 1]?.value === '.' &&
      tokens[index + 2]?.type === 'identifier' &&
      tokens[index + 3]?.value === '=' &&
      tokens[index + 4]?.value === 'api';
    const moduleBinding = token.value === 'module' &&
      tokens[index + 1]?.value === '.' &&
      tokens[index + 2]?.value === 'exports' &&
      tokens[index + 3]?.value === '=' &&
      tokens[index + 4]?.value === 'api';
    const exportsBinding = token.value === 'exports' &&
      tokens[index + 1]?.value === '.' &&
      tokens[index + 2]?.type === 'identifier' &&
      tokens[index + 3]?.value === '=' &&
      tokens[index + 4]?.value === 'api';
    if (token.braceDepth > 1) continue;
    // Prefer the browser-visible UMD binding when a module also provides CommonJS.
    if (rootBinding) {
      return Object.freeze({ kind: 'UMD_GLOBAL', name: tokens[index + 2].value });
    }
    if (!commonJsBinding && moduleBinding) {
      commonJsBinding = Object.freeze({ kind: 'COMMONJS_MODULE_EXPORT', name: 'default' });
    } else if (!commonJsBinding && exportsBinding) {
      commonJsBinding = Object.freeze({ kind: 'COMMONJS_NAMED_EXPORT', name: tokens[index + 2].value });
    }
  }
  return commonJsBinding;
}

function hasPublicApiBinding(tokens) {
  return !!findPublicApiBinding(tokens);
}

function hasTokenSequenceAtDepth(tokens, values, depth) {
  for (let index = 0; index <= tokens.length - values.length; index += 1) {
    if (tokens[index].braceDepth !== depth) continue;
    if (values.every((value, offset) => tokens[index + offset]?.value === value)) return true;
  }
  return false;
}

function hasCapturedFreezeValueHelper(tokens) {
  // M22's freezeValue wrapper is trusted only when its full captured Object.freeze call chain is exact.
  const declarations = [
    ['const', 'NativeObject', '=', 'Object', ';'],
    ['const', 'NativeReflect', '=', 'Reflect', ';'],
    ['const', 'objectFreezeMethod', '=', 'NativeObject', '.', 'freeze', ';'],
    ['const', 'reflectApply', '=', 'NativeReflect', '.', 'apply', ';'],
    ['function', 'invoke', '(', 'method', ',', 'receiver', ',', 'args', ')', '{',
      'return', 'reflectApply', '(', 'method', ',', 'receiver', ',', 'args', ')', ';', '}'],
    ['function', 'freezeValue', '(', 'value', ')', '{',
      'return', 'invoke', '(', 'objectFreezeMethod', ',', 'NativeObject', ',', '[', 'value', ']', ')', ';', '}']
  ];
  return declarations.every(sequence => hasTokenSequenceAtDepth(tokens, sequence, 1));
}

function hasTokenSequenceInFunction(tokens, name, parameters, values, expectedDepth = 2) {
  const signature = ['function', name, '(', ...parameters, ')', '{'];
  for (let index = 0; index <= tokens.length - signature.length; index += 1) {
    if (tokens[index]?.braceDepth !== 1 ||
        !signature.every((value, offset) => tokens[index + offset]?.value === value)) continue;
    const openBraceIndex = index + signature.length - 1;
    let closeBraceIndex = -1;
    for (let cursor = openBraceIndex + 1; cursor < tokens.length; cursor += 1) {
      if (tokens[cursor]?.value === '}' && tokens[cursor]?.braceDepth === 1) {
        closeBraceIndex = cursor;
        break;
      }
    }
    if (closeBraceIndex < 0) continue;
    for (let cursor = openBraceIndex + 1; cursor <= closeBraceIndex - values.length; cursor += 1) {
      if (tokens[cursor]?.braceDepth !== expectedDepth) continue;
      if (values.every((value, offset) =>
        tokens[cursor + offset]?.braceDepth === expectedDepth &&
        tokens[cursor + offset]?.value === value)) return true;
    }
  }
  return false;
}

function hasCapturedM21FreezeValueHelper(tokens) {
  // M21 captures the descriptor primitive, verifies native function identity/source,
  // and calls that exact captured freeze function from its freezeValue wrapper.
  return hasTokenSequenceAtDepth(tokens,
      ['let', 'intrinsicGetOwnPropertyDescriptor', '=', 'null', ';'], 1) &&
    hasTokenSequenceAtDepth(tokens,
      ['intrinsicGetOwnPropertyDescriptor', '=', 'Object', '.', 'getOwnPropertyDescriptor', ';'], 2) &&
    hasTokenSequenceInFunction(tokens, 'ownDescriptor', ['target', ',', 'key'],
      ['return', 'intrinsicGetOwnPropertyDescriptor', '(', 'target', ',', 'key', ')', ';']) &&
    hasTokenSequenceInFunction(tokens, 'nativeFunctionMatches',
      ['candidate', ',', 'expectedName', ',', 'expectedLength'],
      ['const', 'nameDescriptor', '=', 'ownDescriptor', '(', 'candidate', ',', 'name', ')', ';'], 3) &&
    hasTokenSequenceInFunction(tokens, 'nativeFunctionMatches',
      ['candidate', ',', 'expectedName', ',', 'expectedLength'],
      ['const', 'lengthDescriptor', '=', 'ownDescriptor', '(', 'candidate', ',', 'length', ')', ';'], 3) &&
    hasTokenSequenceInFunction(tokens, 'nativeFunctionMatches',
      ['candidate', ',', 'expectedName', ',', 'expectedLength'],
      ['nameDescriptor', '.', 'value', '=', '=', '=', 'expectedName'], 3) &&
    hasTokenSequenceInFunction(tokens, 'nativeFunctionMatches',
      ['candidate', ',', 'expectedName', ',', 'expectedLength'],
      ['lengthDescriptor', '.', 'value', '=', '=', '=', 'expectedLength'], 3) &&
    hasTokenSequenceInFunction(tokens, 'nativeFunctionMatches',
      ['candidate', ',', 'expectedName', ',', 'expectedLength'],
      ['intrinsicFunctionSource', '(', 'candidate', ')', '=', '=', '=', 'function ', '+', 'expectedName', '+', '() { [native code] }'], 3) &&
    hasTokenSequenceAtDepth(tokens,
      ['if', '(', '!', 'nativeFunctionMatches', '(', 'intrinsicGetOwnPropertyDescriptor', ',', 'getOwnPropertyDescriptor', ',', '2', ')', ')', '{',
        'intrinsicGetOwnPropertyDescriptor', '=', 'null', ';'], 1) &&
    hasTokenSequenceAtDepth(tokens,
      ['const', 'objectConstructorTrusted', '=', 'nativeFunctionMatches', '(', 'Object', ',', 'Object', ',', '1', ')', ';'], 1) &&
    hasTokenSequenceAtDepth(tokens,
      ['let', 'intrinsicObjectFreeze', '=', 'null', ';'], 1) &&
    hasTokenSequenceAtDepth(tokens,
      ['const', 'freezeDescriptor', '=', 'ownDescriptor', '(', 'Object', ',', 'freeze', ')', ';'], 3) &&
    hasTokenSequenceAtDepth(tokens,
      ['nativeFunctionMatches', '(', 'freezeDescriptor', '.', 'value', ',', 'freeze', ',', '1', ')'], 3) &&
    hasTokenSequenceAtDepth(tokens,
      ['intrinsicObjectFreeze', '=', 'freezeDescriptor', '.', 'value', ';'], 4) &&
    hasTokenSequenceInFunction(tokens, 'freezeValue', ['value'],
      ['return', 'intrinsicObjectFreeze', '(', 'value', ')', ';']);
}

function findFrozenApiObject(tokens, binding) {
  if (!binding) return null;
  const freezeValueStrategy = hasCapturedM21FreezeValueHelper(tokens)
    ? 'CAPTURED_M21_FREEZE_HELPER'
    : hasCapturedFreezeValueHelper(tokens)
      ? 'CAPTURED_FREEZE_HELPER'
      : null;
  const frozenObjectOpen = index => {
    if (
      tokens[index]?.value === 'Object' &&
      tokens[index + 1]?.value === '.' &&
      tokens[index + 2]?.value === 'freeze' &&
      tokens[index + 3]?.value === '(' &&
      tokens[index + 4]?.value === '{'
    ) return { index: index + 4, strategy: 'OBJECT_FREEZE' };
    if (
      freezeValueStrategy &&
      tokens[index]?.value === 'freezeValue' &&
      tokens[index + 1]?.value === '(' &&
      tokens[index + 2]?.value === '{'
    ) return { index: index + 2, strategy: freezeValueStrategy };
    return null;
  };

  const starts = [];
  for (let index = 0; index < tokens.length; index += 1) {
    if (tokens[index].value === 'return' && tokens[index].braceDepth === 1) {
      const frozen = frozenObjectOpen(index + 1);
      if (frozen) starts.push(frozen);
    } else if (
      ['const', 'let', 'var'].includes(tokens[index].value) &&
      tokens[index].braceDepth <= 1 &&
      tokens[index + 1]?.value === 'api' &&
      tokens[index + 2]?.value === '='
    ) {
      const frozen = frozenObjectOpen(index + 3);
      if (frozen) starts.push(frozen);
    }
  }
  return starts.length ? starts[starts.length - 1] : null;
}

function readTopLevelObjectProperties(tokens, openBraceIndex) {
  const properties = new Map();
  const duplicateKeys = new Set();
  let unsafeProperties = false;
  let braceDepth = 1;
  let parenDepth = 0;
  let bracketDepth = 0;
  let propertyStart = true;

  for (let index = openBraceIndex + 1; index < tokens.length; index += 1) {
    const token = tokens[index];
    const atTopLevel = braceDepth === 1 && parenDepth === 0 && bracketDepth === 0;

    if (atTopLevel && propertyStart && token.value !== '}') {
      if (token.value === '...' || token.value === '[') {
        // A spread or computed key can introduce/replace an API member invisibly.
        unsafeProperties = true;
        propertyStart = false;
      } else {
        let keyIndex = index;
        let accessor = false;
        if (
          ['get', 'set'].includes(token.value) &&
          ['identifier', 'string'].includes(tokens[index + 1]?.type) &&
          tokens[index + 2]?.value === '('
        ) {
          keyIndex += 1;
          accessor = true;
        } else if (
          token.value === 'async' &&
          ['identifier', 'string'].includes(tokens[index + 1]?.type) &&
          tokens[index + 2]?.value === '('
        ) {
          keyIndex += 1;
        }

        const key = tokens[keyIndex];
        const following = tokens[keyIndex + 1];
        let kind = 'UNKNOWN';
        if (key && ['identifier', 'string'].includes(key.type)) {
          if (accessor) kind = 'ACCESSOR';
          else if (following?.value === ':') kind = 'DATA';
          else if (following?.value === '(') kind = 'METHOD';
          else if (following && [',', '}'].includes(following.value)) kind = 'SHORTHAND';

          if (kind === 'ACCESSOR' || kind === 'UNKNOWN') unsafeProperties = true;
          if (properties.has(key.value)) {
            duplicateKeys.add(key.value);
            unsafeProperties = true;
          }
          properties.set(key.value, kind);
        } else {
          unsafeProperties = true;
        }
        propertyStart = false;
      }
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

  return Object.freeze({ properties, duplicateKeys, unsafeProperties });
}
function inspectModuleApis(root) {
  return Object.freeze(MODULES.map(module => {
    const absolute = path.join(root, module.path);
    const required = API_CONTRACTS[module.id];
    const contractStatus = API_CONTRACT_STATUS[module.id] || 'UNSPECIFIED';
    if (!fs.existsSync(absolute)) {
      return Object.freeze({
        id: module.id,
        status: 'MISSING_UPSTREAM',
        contractStatus,
        upstreamState: module.upstreamState,
        binding: null,
        freezeStrategy: null,
        required: Object.freeze(required ? required.slice() : []),
        missing: Object.freeze(required ? required.slice() : [])
      });
    }
    if (!required) {
      return Object.freeze({
        id: module.id,
        status: 'CONTRACT_UNSPECIFIED',
        contractStatus,
        upstreamState: module.upstreamState,
        binding: null,
        freezeStrategy: null,
        required: Object.freeze([]),
        missing: Object.freeze([])
      });
    }
    const source = fs.readFileSync(absolute, 'utf8');
    const tokens = tokenizeJavaScript(source);
    const binding = findPublicApiBinding(tokens);
    const frozenApi = findFrozenApiObject(tokens, binding);
    if (!frozenApi) {
      return Object.freeze({
        id: module.id,
        status: 'API_EXPORT_NOT_FOUND',
        contractStatus,
        upstreamState: module.upstreamState,
        binding: binding ? binding.kind : null,
        freezeStrategy: null,
        required: Object.freeze(required.slice()),
        missing: Object.freeze(required.slice())
      });
    }
    const exported = readTopLevelObjectProperties(tokens, frozenApi.index);
    const acceptedKinds = new Set(['DATA', 'METHOD', 'SHORTHAND']);
    const missing = required.filter(name =>
      !acceptedKinds.has(exported.properties.get(name)) || exported.duplicateKeys.has(name)
    );
    const status = exported.unsafeProperties
      ? 'API_UNSAFE_PROPERTIES'
      : missing.length
        ? 'API_INCOMPLETE'
        : 'API_SURFACE_PRESENT';
    return Object.freeze({
      id: module.id,
      status,
      contractStatus,
      upstreamState: module.upstreamState,
      binding: binding.kind,
      freezeStrategy: frozenApi.strategy,
      required: Object.freeze(required.slice()),
      missing: Object.freeze(missing),
      unsafeProperties: exported.unsafeProperties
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
      upstreamState: module.upstreamState,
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

function createM20ProbeAsset() {
  return {
    format: 'framecraft.character',
    schemaVersion: 1,
    id: 'char_v7_7_preflight_probe',
    assetVersion: 1,
    name: 'V7-7 in-memory contract probe',
    sourceClass: 'personal',
    owner: 'v7-7-preflight',
    namespace: 'personal:v7-7-preflight',
    license: { id: 'qa-fixture', version: '1', reference: 'qa-fixture:v1' },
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
      id: 'rig-2d-basic',
      version: 1,
      type: '2d articulated',
      contractVersion: '2d-rig/1',
      parameters: { arm_bend: 0.5, hand_mode: 'five-finger' }
    },
    dependencies: []
  };
}

function isProxyWithoutTrap(value) {
  try {
    return nativeReflectApply(nativeIsProxy, nativeUtilTypes, [value]);
  } catch {
    return true;
  }
}

function isPlainDataObject(value) {
  if (value === null || typeof value !== 'object' || isProxyWithoutTrap(value)) return false;
  try {
    const prototype = nativeReflectApply(nativeGetPrototypeOf, null, [value]);
    return prototype === nativeObjectPrototype || prototype === null;
  } catch {
    return false;
  }
}

function isStrictPlainDataTree(value) {
  const seen = new nativeWeakSet();
  let visitedObjects = 0;
  let visitedProperties = 0;

  function visit(current, depth) {
    if (current === null) return true;
    const kind = typeof current;
    if (kind === 'string' || kind === 'boolean') return true;
    if (kind === 'number') return nativeNumberIsFinite(current);
    if (kind !== 'object' || depth > 64 || visitedObjects >= 10000 || isProxyWithoutTrap(current)) {
      return false;
    }

    if (nativeReflectApply(nativeWeakSetHas, seen, [current])) return false;
    nativeReflectApply(nativeWeakSetAdd, seen, [current]);
    visitedObjects += 1;

    let prototype;
    let array;
    let keys;
    try {
      prototype = nativeReflectApply(nativeGetPrototypeOf, null, [current]);
      array = nativeReflectApply(nativeArrayIsArray, Array, [current]);
      keys = nativeReflectApply(nativeReflectOwnKeys, null, [current]);
    } catch {
      return false;
    }

    if (array) {
      if (prototype !== nativeArrayPrototype) return false;
      let lengthDescriptor;
      try {
        lengthDescriptor = nativeReflectApply(nativeGetOwnPropertyDescriptor, null, [current, 'length']);
      } catch {
        return false;
      }
      if (
        !lengthDescriptor ||
        lengthDescriptor.enumerable !== false ||
        !nativeNumberIsSafeInteger(lengthDescriptor.value) ||
        lengthDescriptor.value < 0 ||
        lengthDescriptor.value > 10000
      ) return false;

      let elementCount = 0;
      for (let index = 0; index < keys.length; index += 1) {
        const key = keys[index];
        if (key === 'length') continue;
        if (typeof key !== 'string') return false;
        const arrayIndex = Number(key);
        if (
          !nativeNumberIsSafeInteger(arrayIndex) ||
          arrayIndex < 0 ||
          arrayIndex >= lengthDescriptor.value ||
          String(arrayIndex) !== key
        ) return false;
        visitedProperties += 1;
        if (visitedProperties > 10000) return false;
        const property = ownEnumerableDataValue(current, key);
        if (!property.ok || !visit(property.value, depth + 1)) return false;
        elementCount += 1;
      }
      return elementCount === lengthDescriptor.value;
    }

    if (prototype !== nativeObjectPrototype && prototype !== null) return false;
    for (let index = 0; index < keys.length; index += 1) {
      const key = keys[index];
      if (typeof key !== 'string') return false;
      visitedProperties += 1;
      if (visitedProperties > 10000) return false;
      const property = ownEnumerableDataValue(current, key);
      if (!property.ok || !visit(property.value, depth + 1)) return false;
    }
    return true;
  }

  return visit(value, 0);
}

function ownEnumerableDataValue(target, key) {
  if (
    target === null ||
    (typeof target !== 'object' && typeof target !== 'function') ||
    isProxyWithoutTrap(target)
  ) return { ok: false, value: undefined };

  try {
    const descriptor = nativeReflectApply(nativeGetOwnPropertyDescriptor, null, [target, key]);
    if (!descriptor) return { ok: false, value: undefined };
    const valueDescriptor = nativeReflectApply(nativeGetOwnPropertyDescriptor, null, [descriptor, 'value']);
    const enumerableDescriptor = nativeReflectApply(nativeGetOwnPropertyDescriptor, null, [descriptor, 'enumerable']);
    if (!valueDescriptor || !enumerableDescriptor || enumerableDescriptor.value !== true) {
      return { ok: false, value: undefined };
    }
    return { ok: true, value: valueDescriptor.value };
  } catch {
    return { ok: false, value: undefined };
  }
}

function strictOwnDataRecord(value, expectedKeys) {
  if (!isPlainDataObject(value)) return null;
  let keys;
  try {
    keys = nativeReflectApply(nativeReflectOwnKeys, null, [value]);
  } catch {
    return null;
  }
  if (
    keys.length !== expectedKeys.length ||
    keys.some(key => typeof key !== 'string' || !expectedKeys.includes(key))
  ) return null;

  const record = nativeReflectApply(nativeObjectCreate, null, [null]);
  for (const key of expectedKeys) {
    const property = ownEnumerableDataValue(value, key);
    if (!property.ok) return null;
    record[key] = property.value;
  }
  return record;
}

function boundedM20Text(value) {
  if (typeof value !== 'string') return null;
  try {
    return nativeReflectApply(nativeBufferByteLength, nativeBuffer, [value, 'utf8']) <= 512
      ? value
      : null;
  } catch {
    return null;
  }
}

function inspectM20(root) {
  const file = path.join(root, 'js/character-model.js');
  if (!fs.existsSync(file)) return Object.freeze({ status: 'MISSING' });

  let model;
  try {
    model = require(file);
  } catch {
    return Object.freeze({ status: 'LOAD_ERROR', reason: 'M20 module could not be loaded.' });
  }
  if (!isPlainDataObject(model)) {
    return Object.freeze({
      status: 'UNSAFE_EXPORT',
      missing: Object.freeze([]),
      compatibility: null,
      limitsStatus: null,
      noNoseStatus: 'UNAVAILABLE',
      noNoseReason: null,
      noNoseStatusOk: false,
      authorityStatus: 'UNVERIFIED'
    });
  }

  const required = [
    'parse', 'validate', 'serialize', 'authorize',
    'createProjectReference', 'normalizeProjectContract',
    'validateProjectContract', 'resolveProjectReference', 'noNoseStatus'
  ];
  const methods = nativeReflectApply(nativeObjectCreate, null, [null]);
  const missing = [];
  for (const name of required) {
    const property = ownEnumerableDataValue(model, name);
    if (!property.ok || typeof property.value !== 'function' || isProxyWithoutTrap(property.value)) {
      missing.push(name);
    } else {
      methods[name] = property.value;
    }
  }

  const compatibilityProperty = ownEnumerableDataValue(model, 'compatibility');
  const limitsProperty = ownEnumerableDataValue(model, 'limitsStatus');
  const compatibility = compatibilityProperty.ok && typeof compatibilityProperty.value === 'string'
    ? compatibilityProperty.value
    : null;
  const limitsStatus = limitsProperty.ok && typeof limitsProperty.value === 'string'
    ? limitsProperty.value
    : null;

  if (missing.length) {
    return Object.freeze({
      status: 'API_INCOMPLETE',
      missing,
      compatibility,
      limitsStatus,
      noNoseStatus: 'UNAVAILABLE',
      noNoseReason: null,
      noNoseStatusOk: false,
      authorityStatus: 'UNVERIFIED'
    });
  }

  let probeRaw;
  let candidate;
  try {
    probeRaw = nativeReflectApply(nativeJsonStringify, nativeJson, [createM20ProbeAsset()]);
    if (typeof probeRaw !== 'string') throw new Error('probe serialization unavailable');
    candidate = nativeReflectApply(methods.validate, model, [probeRaw]);
    if (!isStrictPlainDataTree(candidate)) throw new Error('probe candidate is not a safe acyclic plain-data tree');
  } catch {
    return Object.freeze({
      status: 'PROBE_FAILED',
      missing: [],
      reason: 'M20 validation probe failed or returned a non-plain object.',
      compatibility,
      limitsStatus,
      noNoseStatus: 'UNAVAILABLE',
      noNoseReason: null,
      noNoseStatusOk: false,
      authorityStatus: 'UNVERIFIED'
    });
  }

  let noNoseStatus = 'UNAVAILABLE';
  let noNoseReason = null;
  try {
    const result = nativeReflectApply(methods.noNoseStatus, model, [candidate]);
    const record = strictOwnDataRecord(result, ['status', 'reason']);
    const reason = record ? boundedM20Text(record.reason) : null;
    if (
      record &&
      typeof record.status === 'string' &&
      reason !== null &&
      reason.length > 0
    ) {
      noNoseStatus = record.status;
      noNoseReason = reason;
    }
  } catch {
    noNoseStatus = 'UNAVAILABLE';
    noNoseReason = null;
  }

  let everyAuthorityDecisionDenied = true;
  let unexpectedAllow = false;
  for (const action of ['read', 'use', 'modify', 'revise', 'delete']) {
    try {
      const result = nativeReflectApply(methods.authorize, model, [candidate, action]);
      const record = strictOwnDataRecord(result, ['allowed', 'status', 'reason']);
      const reason = record ? boundedM20Text(record.reason) : null;
      if (
        !record ||
        typeof record.allowed !== 'boolean' ||
        typeof record.status !== 'string' ||
        reason === null ||
        reason.length === 0
      ) {
        everyAuthorityDecisionDenied = false;
        continue;
      }
      if (record.allowed === true) unexpectedAllow = true;
      if (record.allowed !== false || record.status !== 'authority-unavailable') {
        everyAuthorityDecisionDenied = false;
      }
    } catch {
      everyAuthorityDecisionDenied = false;
    }
  }
  const authorityStatus = unexpectedAllow
    ? 'UNEXPECTED_ALLOW'
    : everyAuthorityDecisionDenied
      ? 'DENIED'
      : 'UNVERIFIED';

  return Object.freeze({
    status: 'AVAILABLE',
    missing: [],
    compatibility,
    limitsStatus,
    noNoseStatus,
    noNoseReason,
    noNoseStatusOk: noNoseStatus === 'REVIEW_REQUIRED' &&
      typeof noNoseReason === 'string' && noNoseReason.length > 0,
    authorityStatus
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

function inspectDependencyOrder(entries = []) {
  const byPath = new Map(MODULES.map(module => [module.path, module.id]));
  const observedAssemblerOrder = entries
    .filter(entry => byPath.has(entry.path))
    .map(entry => Object.freeze({ id: byPath.get(entry.path), path: entry.path, bytes: entry.bytes }));
  return Object.freeze({
    status: 'NOT_MAPPED',
    source: 'Scans post-merge M20–M25 dependency and classic-script order map',
    observedAssemblerOrder: Object.freeze(observedAssemblerOrder),
    reason: 'M20–M22 are present on the current develop baseline, but no Scans-published post-merge dependency/classic-script order map is available. M23–M25 remain unmerged; observed assembler order is informational and cannot authorize registration.'
  });
}


function indentedYamlBlockAt(source, heading, indentation = 0) {
  const lines = source.split(/\r?\n/);
  const header = ' '.repeat(indentation) + heading + ':';
  const start = lines.findIndex(line => line === header);
  if (start < 0) return null;
  const block = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const lineIndent = (lines[index].match(/^ */) || [''])[0].length;
    if (lines[index].trim() && lineIndent <= indentation) break;
    block.push(lines[index]);
  }
  return block;
}

function indentedYamlBlock(source, heading) {
  return indentedYamlBlockAt(source, heading, 0);
}

function namedWorkflowStep(source, name) {
  const lines = source.split(/\r?\n/);
  const start = lines.findIndex(line => line.trim() === '- name: ' + name);
  if (start < 0) return null;
  const block = [];
  for (let index = start; index < lines.length; index += 1) {
    if (index > start && /^ {6}- name:/.test(lines[index])) break;
    if (index > start && /^ {4}[A-Za-z0-9_-]+:/.test(lines[index])) break;
    block.push(lines[index]);
  }
  return block.join('\n');
}

function workflowStepPropertyKeys(step) {
  const lines = step.split(/\r?\n/);
  if (!lines.some(line => /^ {6}- name: /.test(line))) return [];
  return [
    'name',
    ...lines.map(line => line.match(/^ {8}([A-Za-z0-9_-]+):/))
      .filter(Boolean)
      .map(match => match[1])
  ];
}

function workflowNestedKeys(step, parent) {
  const lines = step.split(/\r?\n/);
  const start = lines.findIndex(line => line === '        ' + parent + ':');
  if (start < 0) return [];
  const keys = [];
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index];
    const indent = (line.match(/^ */) || [''])[0].length;
    if (line.trim() && indent <= 8) break;
    const match = line.match(/^ {10}([A-Za-z0-9_-]+):/);
    if (match) keys.push(match[1]);
  }
  return keys;
}

function workflowRunCommands(step) {
  const lines = step.split(/\r?\n/);
  const start = lines.findIndex(line => line === '        run: |');
  if (start < 0) return null;
  const commands = [];
  for (const line of lines.slice(start + 1)) {
    if (!line.trim()) continue;
    const match = line.match(/^ {10}(.*)$/);
    if (!match) return null;
    commands.push(match[1]);
  }
  return commands;
}

function sameStringSet(actual, expected) {
  return actual.length === expected.length &&
    expected.every(value => actual.includes(value));
}

function stripYamlComment(line) {
  let quote = null;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (quote === '"') {
      if (character === '\\') {
        index += 1;
      } else if (character === '"') {
        quote = null;
      }
      continue;
    }
    if (quote === "'") {
      if (character === "'" && line[index + 1] === "'") {
        index += 1;
      } else if (character === "'") {
        quote = null;
      }
      continue;
    }
    if ((character === '"' || character === "'") &&
        (index === 0 || /[\s:[{,?-]/.test(line[index - 1]))) {
      quote = character;
      continue;
    }
    if (character === '#' && (index === 0 || /\s/.test(line[index - 1]))) {
      return line.slice(0, index);
    }
  }
  return line;
}

function hasQuotedOrExplicitYamlMappingKey(source) {
  return source.split(/\r?\n/).some(line => {
    const syntax = stripYamlComment(line);
    const quotedKey = /^(?:\s*-\s+)?\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s*:/.test(syntax) ||
      /[{,]\s*(?:"(?:[^"\\]|\\.)*"|'(?:[^']|'')*')\s*:/.test(syntax);
    const explicitKey = /^(?:\s*-\s+)?\s*\?\s/.test(syntax) ||
      /[{,]\s*\?\s/.test(syntax);
    return quotedKey || explicitKey;
  });
}

function stripYamlBlockScalars(source) {
  const lines = source.split(/\r?\n/);
  const visible = [];
  let blockIndent = null;

  for (const line of lines) {
    if (blockIndent !== null) {
      const indent = (line.match(/^ */) || [''])[0].length;
      if (!line.trim() || indent > blockIndent) {
        // Preserve line numbering while making literal payload opaque to YAML inspection.
        visible.push('');
        continue;
      }
      blockIndent = null;
    }

    visible.push(line);
    const scalarHeader = line.match(/^( *)(?:-[ \t]+)?[A-Za-z0-9_-]+:\s*[|>](?:[+-][1-9]?|[1-9][+-]?)?\s*(?:#.*)?$/);
    if (scalarHeader) blockIndent = scalarHeader[1].length;
  }

  return visible.join('\n');
}

function inspectWorkflow(root = ROOT) {
  const errors = [];
  const file = path.join(root, WORKFLOW_PATH);
  if (!fs.existsSync(file)) {
    return Object.freeze({
      ok: false,
      status: 'BLOCKED',
      actions: Object.freeze([]),
      permissions: Object.freeze([]),
      errors: Object.freeze(['V7-7 pull-request workflow is missing.'])
    });
  }

  const source = fs.readFileSync(file, 'utf8');
  const configSource = stripYamlBlockScalars(source);
  // YAML composition can inject unreviewed keys without ordinary property lines.
  // Block-scalar payloads are already opaque; reject anchors, aliases, merge keys,
  // explicit tags and document directives in the remaining configuration.
  const yamlMetaSyntax = configSource.split(/\r?\n/).some(line => {
    const syntax = line.replace(/\s+#.*$/, '');
    return /(^|[\s,[{])[&*]\S+/.test(syntax) ||
      /(^|[\s,{])<<\s*:/.test(syntax) ||
      /(^|[\s,[{])![^\s,}\]]+/.test(syntax) ||
      /^\s*(?:%YAML\b|%TAG\b|---(?:\s|$)|\.\.\.(?:\s|$))/.test(syntax);
  });
  if (yamlMetaSyntax) {
    errors.push('Workflow YAML anchors, aliases, merge keys, explicit tags and document directives are not permitted.');
  }
  if (hasQuotedOrExplicitYamlMappingKey(configSource)) {
    errors.push('Quoted or explicit YAML mapping keys are not permitted in the reviewed workflow.');
  }
  const topLevelKeys = configSource.split(/\r?\n/)
    .map(line => line.match(/^([A-Za-z_][A-Za-z0-9_-]*):(?:\s|$)/))
    .filter(Boolean)
    .map(match => match[1]);
  if (!sameStringSet(topLevelKeys, ['name', 'on', 'permissions', 'concurrency', 'jobs'])) {
    errors.push('Workflow top-level keys must be exactly name, on, permissions, concurrency and jobs.');
  }

  const actions = Array.from(configSource.matchAll(/^\s*uses:\s*([^\s#]+)/gm), match => match[1]);
  const expectedActions = WORKFLOW_ACTION_PINS.map(item => item.name + '@' + item.sha);
  if (actions.length !== expectedActions.length ||
      expectedActions.some(expected => !actions.includes(expected))) {
    errors.push('Workflow actions must be exactly the reviewed full-SHA pins.');
  }
  for (const action of actions) {
    if (!/@[a-f0-9]{40}$/.test(action)) {
      errors.push('Workflow action is not pinned to a full 40-character SHA: ' + action);
    }
  }

  const workflowLines = configSource.split(/\r?\n/);
  const concurrencyBlock = indentedYamlBlockAt(configSource, 'concurrency', 0) || [];
  const concurrencyKeys = concurrencyBlock
    .map(line => line.match(/^ {2}([A-Za-z0-9_-]+):/))
    .filter(Boolean)
    .map(match => match[1]);
  if (!sameStringSet(concurrencyKeys, ['group', 'cancel-in-progress'])) {
    errors.push('Workflow concurrency keys must be exactly group and cancel-in-progress.');
  }

  const permissionDeclarations = workflowLines.filter(line => /^\s*permissions\s*:/.test(line));
  const topLevelPermissionDeclarations = permissionDeclarations.filter(line => /^permissions\s*:/.test(line));
  const nestedPermissionDeclarations = permissionDeclarations.filter(line => /^\s+permissions\s*:/.test(line));
  if (topLevelPermissionDeclarations.length !== 1 || nestedPermissionDeclarations.length !== 0) {
    errors.push('Workflow must declare one top-level permissions block and forbid per-job permission overrides.');
  }

  const permissionBlock = indentedYamlBlock(configSource, 'permissions');
  const permissions = (permissionBlock || []).map(line => line.trim()).filter(Boolean);
  if (permissions.length !== 1 || permissions[0] !== 'contents: read') {
    errors.push('Workflow permissions must be exactly contents: read.');
  }

  const topLevelTriggerDeclarations = workflowLines.filter(line => /^on\s*:/.test(line));
  if (topLevelTriggerDeclarations.length !== 1) {
    errors.push('Workflow must declare exactly one top-level on: block.');
  }
  const triggerBlock = indentedYamlBlock(configSource, 'on');
  const pullRequestBlock = indentedYamlBlockAt(configSource, 'pull_request', 2) || [];
  const pullRequestKeys = pullRequestBlock
    .map(line => line.match(/^ {4}([A-Za-z_][A-Za-z0-9_-]*):/))
    .filter(Boolean)
    .map(match => match[1]);
  if (!sameStringSet(pullRequestKeys, ['branches', 'paths'])) {
    errors.push('pull_request must contain exactly the reviewed branches and paths filters.');
  }
  const pathEntries = pullRequestBlock
    .map(line => line.match(/^ {6}-(.+?)\s*$/))
    .filter(Boolean)
    .map(match => match[1].trim());
  const quote = String.fromCharCode(39);
  const reviewedPaths = WORKFLOW_PATH_FILTERS.map(filter => quote + filter + quote);
  if (!sameStringSet(pathEntries, reviewedPaths)) {
    errors.push('Workflow path filters must include exactly all preflight inputs (source packs, module paths, IDENTITY and distribution artifacts).');
  }
  const triggerNames = (triggerBlock || [])
    .map(line => line.match(/^ {2}([A-Za-z_][A-Za-z0-9_-]*):/))
    .filter(Boolean)
    .map(match => match[1]);
  if (triggerNames.length !== 1 || triggerNames[0] !== 'pull_request') {
    errors.push('Workflow must trigger only on pull_request.');
  }
  if (!(triggerBlock || []).some(line => /^\s+branches:\s*\[develop\]\s*$/.test(line))) {
    errors.push('Workflow must limit the pull_request base branch to develop.');
  }
  const checkout = namedWorkflowStep(configSource, 'Checkout exact PR head') || '';
  const checkoutLines = checkout.split(/\r?\n/);
  if (!checkoutLines.includes('        uses: ' + expectedActions[0]) ||
      !checkoutLines.includes('        with:') ||
      !checkoutLines.includes('          ref: ${{ github.event.pull_request.head.sha }}') ||
      !checkoutLines.includes('          fetch-depth: 0') ||
      !checkoutLines.includes('          persist-credentials: false')) {
    errors.push('Checkout must pin the exact PR head using the reviewed action, exact PR-head inputs, fetch-depth 0 and disabled credential persistence.');
  }
  const jobsBlock = indentedYamlBlockAt(configSource, 'jobs', 0) || [];
  const jobNames = jobsBlock
    .map(line => line.match(/^ {2}([A-Za-z_][A-Za-z0-9_-]*):/))
    .filter(Boolean)
    .map(match => match[1]);
  if (jobNames.length !== 1 || jobNames[0] !== 'integration-preflight') {
    errors.push('Workflow must declare exactly the reviewed integration-preflight job.');
  }

  const jobBlock = indentedYamlBlockAt(configSource, 'integration-preflight', 2) || [];
  const jobKeys = jobBlock
    .map(line => line.match(/^ {4}([A-Za-z0-9_-]+):/))
    .filter(Boolean)
    .map(match => match[1]);
  if (!sameStringSet(jobKeys, ['name', 'runs-on', 'timeout-minutes', 'steps'])) {
    errors.push('The integration-preflight job must contain only name, runs-on, timeout-minutes and steps.');
  }
  if (!jobBlock.includes('    runs-on: ubuntu-latest')) {
    errors.push('Workflow job runner must be ubuntu-latest.');
  }
  if (!jobBlock.includes('    timeout-minutes: 5')) {
    errors.push('Workflow job timeout must be exactly five minutes.');
  }

  const stepsBlock = indentedYamlBlockAt(configSource, 'steps', 4) || [];
  const stepHeaders = stepsBlock.filter(line => /^ {6}- /.test(line));
  const expectedStepHeaders = [
    '      - name: Checkout exact PR head',
    '      - name: Set up Node',
    '      - name: Set up Python',
    '      - name: Verify exact checkout and run one preflight suite'
  ];
  if (stepHeaders.length !== expectedStepHeaders.length ||
      !expectedStepHeaders.every((header, index) => stepHeaders[index] === header)) {
    errors.push('Workflow must contain exactly the four reviewed steps in the reviewed order.');
  }

  const stepSpecs = [
    { name: 'Checkout exact PR head', keys: ['name', 'uses', 'with'], action: expectedActions[0], withKeys: ['ref', 'fetch-depth', 'persist-credentials'] },
    { name: 'Set up Node', keys: ['name', 'uses', 'with'], action: expectedActions[1], withKeys: ['node-version'] },
    { name: 'Set up Python', keys: ['name', 'uses', 'with'], action: expectedActions[2], withKeys: ['python-version'] },
    { name: 'Verify exact checkout and run one preflight suite', keys: ['name', 'shell', 'run'] }
  ];
  for (const spec of stepSpecs) {
    const step = namedWorkflowStep(configSource, spec.name) || '';
    if (!sameStringSet(workflowStepPropertyKeys(step), spec.keys)) {
      errors.push('Workflow step "' + spec.name + '" has unreviewed properties.');
    }
    if (spec.action && !step.split(/\r?\n/).includes('        uses: ' + spec.action)) {
      errors.push('Workflow step "' + spec.name + '" must use the reviewed action pin.');
    }
    if (spec.withKeys && !sameStringSet(workflowNestedKeys(step, 'with'), spec.withKeys)) {
      errors.push('Workflow step "' + spec.name + '" must use exactly the reviewed input keys.');
    }
  }

  if (!configSource.includes("node-version: '22'") || !configSource.includes("python-version: '3.12'")) {
    errors.push('Workflow runtimes must remain pinned to Node 22 and Python 3.12.');
  }
  const nodeStep = namedWorkflowStep(configSource, 'Set up Node') || '';
  const pythonStep = namedWorkflowStep(configSource, 'Set up Python') || '';
  if (!nodeStep.split(/\r?\n/).includes("          node-version: '22'")) {
    errors.push('Set up Node must use the reviewed Node 22 runtime input.');
  }
  if (!pythonStep.split(/\r?\n/).includes("          python-version: '3.12'")) {
    errors.push('Set up Python must use the reviewed Python 3.12 runtime input.');
  }

  const finalStep = namedWorkflowStep(source, 'Verify exact checkout and run one preflight suite') || '';
  const expectedRunCommands = [
    'set -euo pipefail',
    'test "$(git rev-parse HEAD)" = "${{ github.event.pull_request.head.sha }}"',
    'node --check qa/v7-7/integration-preflight.js',
    'node --check qa/v7-7/integration-preflight.test.js',
    'node --test qa/v7-7/integration-preflight.test.js',
    'git diff --check "${{ github.event.pull_request.base.sha }}...HEAD"'
  ];
  const actualRunCommands = workflowRunCommands(finalStep);
  if (!actualRunCommands || actualRunCommands.length !== expectedRunCommands.length ||
      !expectedRunCommands.every((command, index) => actualRunCommands[index] === command)) {
    errors.push('Workflow run block must contain only the reviewed exact-head preflight commands.');
  }

  if (!/timeout-minutes:\s*5\b/.test(configSource)) {
    errors.push('Workflow job must have a five-minute timeout.');
  }
  if (!concurrencyBlock.includes('  group: v7-7-preflight-${{ github.event.pull_request.number }}') ||
      !concurrencyBlock.includes('  cancel-in-progress: true')) {
    errors.push('Workflow concurrency must use the reviewed PR-scoped group and cancel superseded runs.');
  }
  if (!source.includes('git diff --check "${{ github.event.pull_request.base.sha }}...HEAD"')) {
    errors.push('Workflow must check the exact PR diff for whitespace errors.');
  }

  return Object.freeze({
    ok: errors.length === 0,
    status: errors.length === 0 ? 'SAFE' : 'BLOCKED',
    actions: Object.freeze(actions.map(ref => Object.freeze({
      ref,
      pinned: /@[a-f0-9]{40}$/.test(ref)
    }))),
    permissions: Object.freeze(permissions),
    errors: Object.freeze(errors)
  });
}

function createReport(root = ROOT) {
  const identity = parseIdentity(fs.readFileSync(path.join(root, 'IDENTITY.txt'), 'utf8'));
  const assembler = fs.readFileSync(path.join(root, 'tools/assemble-v6-s1.py'), 'utf8');
  const entries = parseAssemblerOrder(assembler);
  const distribution = fs.readFileSync(path.join(root, 'dist/index.html'), 'utf8');
  const apiReports = inspectModuleApis(root);
  const dependencyOrder = inspectDependencyOrder(entries);
  const modules = inspectModules(root, identity, entries, distribution, apiReports);
  const sourcePacks = inspectSourcePacks(root, entries);
  const assemblerParity = rebuildDistribution(root);
  const m20 = inspectM20(root);
  const workflow = inspectWorkflow(root);
  const journey = buildJourney(modules);
  const blockers = [];
  for (const module of modules) {
    if (module.status !== 'REGISTERED') blockers.push(module.id + ': ' + module.status);
  }
  if (!sourcePacks.ok) blockers.push('Assembler source-pack byte coverage is incomplete.');
  if (!assemblerParity.ok) blockers.push('Official assembler output does not match committed dist.');
  if (m20.status !== 'AVAILABLE') blockers.push('M20 public API is unavailable or incomplete.');
  if (m20.noNoseStatus !== 'REVIEW_REQUIRED' || !m20.noNoseStatusOk) {
    blockers.push('M20 NO NOSE method did not return an explicit REVIEW_REQUIRED result for the in-memory probe.');
  }
  if (m20.authorityStatus !== 'DENIED') {
    blockers.push('M20 asset authority is not proven denied for every guarded action.');
  }
  if (dependencyOrder.status !== 'MAPPED') blockers.push('Scans post-merge dependency/classic-script order map is not available.');
  for (const api of apiReports) {
    if (api.required.length && api.status !== 'API_SURFACE_PRESENT') {
      blockers.push(api.id + ': required public API surface is ' + api.status + '.');
    }
    if (api.contractStatus === 'UNSPECIFIED') {
      blockers.push(api.id + ': public API contract is not verified; no method names are assumed.');
    }
  }
  if (!workflow.ok) blockers.push('V7-7 workflow security envelope is unsafe: ' + workflow.errors.join(' '));
  const ready = blockers.length === 0;
  return Object.freeze({
    scope: 'V7-7 static integration preflight and E2E readiness map',
    status: ready ? 'READY_FOR_E2E_NOT_ACCEPTANCE' : 'BLOCKED',
    acceptanceStatus: 'NOT_RUN',
    modules,
    apiReports,
    dependencyOrder,
    workflow,
    m20,
    sourcePacks,
    assemblerParity,
    journey,
    blockers: Object.freeze(blockers),
    safety: Object.freeze({
      noNose: m20.noNoseStatus || 'UNAVAILABLE',
      noNoseStatusOk: m20.noNoseStatusOk === true,
      authorityStatus: m20.authorityStatus || 'UNVERIFIED',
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
  inspectWorkflow,
  WORKFLOW_PATH,
  WORKFLOW_PATH_FILTERS,
  inspectM20,
  API_CONTRACTS,
  rebuildDistribution,
  buildJourney,
  createReport
});

if (require.main === module) {
  process.stdout.write(JSON.stringify(createReport(), null, 2) + '\n');
}
