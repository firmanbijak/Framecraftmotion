(function (root, factory) {
  function readOwnGlobalData(key) {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(root, key);
      return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
    } catch (_) {
      return undefined;
    }
  }

  function publishOwnGlobalData(key, value) {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(root, key);
      if (!descriptor) {
        Object.defineProperty(root, key, {
          configurable: true,
          enumerable: true,
          writable: true,
          value
        });
        return true;
      }
      if (Object.hasOwn(descriptor, 'value')) {
        if (!descriptor.writable && !descriptor.configurable) return false;
        Object.defineProperty(root, key, { value });
        return true;
      }
      if (!descriptor.configurable) return false;
      Object.defineProperty(root, key, {
        configurable: true,
        enumerable: descriptor.enumerable,
        writable: true,
        value
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  const api = factory(
    readOwnGlobalData('FramecraftCharacterDNA'),
    readOwnGlobalData('FramecraftCharacterLibrary'),
    root
  );
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  publishOwnGlobalData('FramecraftCharacterCompatibility', api);
})(globalThis, function (model, library, root) {
  'use strict';

  // Snapshot the native dispatcher before host code can replace the global Reflect.apply slot.
  const reflectGlobalDescriptor = Object.getOwnPropertyDescriptor(root, 'Reflect');
  const reflectObject = reflectGlobalDescriptor && reflectGlobalDescriptor.value &&
    typeof reflectGlobalDescriptor.value === 'object'
    ? reflectGlobalDescriptor.value
    : null;
  const reflectApplyDescriptor = reflectObject && Object.getOwnPropertyDescriptor(reflectObject, 'apply');
  const capturedReflectApply = reflectApplyDescriptor &&
    typeof reflectApplyDescriptor.value === 'function'
    ? reflectApplyDescriptor.value
    : null;

  // Pin native key enumeration so later host mutation cannot hide non-canonical fields.
  const objectGlobalDescriptor = Object.getOwnPropertyDescriptor(root, 'Object');
  const objectConstructor = objectGlobalDescriptor &&
    Object.hasOwn(objectGlobalDescriptor, 'value') &&
    typeof objectGlobalDescriptor.value === 'function'
    ? objectGlobalDescriptor.value
    : null;
  const objectKeysDescriptor = objectConstructor &&
    Object.getOwnPropertyDescriptor(objectConstructor, 'keys');
  const capturedObjectKeys = objectKeysDescriptor &&
    Object.hasOwn(objectKeysDescriptor, 'value') &&
    typeof objectKeysDescriptor.value === 'function'
    ? objectKeysDescriptor.value
    : null;
  const reflectOwnKeysDescriptor = reflectObject &&
    Object.getOwnPropertyDescriptor(reflectObject, 'ownKeys');
  const capturedReflectOwnKeys = reflectOwnKeysDescriptor &&
    Object.hasOwn(reflectOwnKeysDescriptor, 'value') &&
    typeof reflectOwnKeysDescriptor.value === 'function'
    ? reflectOwnKeysDescriptor.value
    : null;

  // Pin the reflection and validation intrinsics used on untrusted records.
  // Host replacement after M24 initialization must not rewrite own-data checks,
  // prototype checks, type guards, canonical serialization, or snapshot freezing.
  function readOwnDataValue(owner, key) {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(owner, key);
      return descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined;
    } catch (_) {
      return undefined;
    }
  }

  function captureOwnDataFunction(owner, key) {
    const value = readOwnDataValue(owner, key);
    return typeof value === 'function' ? value : null;
  }

  const objectPrototypeDescriptor = objectConstructor &&
    Object.getOwnPropertyDescriptor(objectConstructor, 'prototype');
  const objectPrototype = objectPrototypeDescriptor &&
    Object.hasOwn(objectPrototypeDescriptor, 'value')
    ? objectPrototypeDescriptor.value
    : null;
  const arrayConstructor = readOwnDataValue(root, 'Array');
  const numberConstructor = readOwnDataValue(root, 'Number');
  const jsonObject = readOwnDataValue(root, 'JSON');
  const functionConstructor = readOwnDataValue(root, 'Function');
  const functionPrototypeDescriptor = functionConstructor &&
    Object.getOwnPropertyDescriptor(functionConstructor, 'prototype');
  const functionPrototype = functionPrototypeDescriptor &&
    Object.hasOwn(functionPrototypeDescriptor, 'value')
    ? functionPrototypeDescriptor.value
    : null;

  const capturedGetOwnPropertyDescriptor = captureOwnDataFunction(objectConstructor, 'getOwnPropertyDescriptor');
  const capturedHasOwn = captureOwnDataFunction(objectConstructor, 'hasOwn');
  const capturedGetPrototypeOf = captureOwnDataFunction(objectConstructor, 'getPrototypeOf');
  const capturedGetOwnPropertyNames = captureOwnDataFunction(objectConstructor, 'getOwnPropertyNames');
  const capturedGetOwnPropertySymbols = captureOwnDataFunction(objectConstructor, 'getOwnPropertySymbols');
  const capturedDefineProperty = captureOwnDataFunction(objectConstructor, 'defineProperty');
  const capturedCreate = captureOwnDataFunction(objectConstructor, 'create');
  const capturedFreeze = captureOwnDataFunction(objectConstructor, 'freeze');
  const capturedArrayIsArray = captureOwnDataFunction(arrayConstructor, 'isArray');
  const capturedNumberIsFinite = captureOwnDataFunction(numberConstructor, 'isFinite');
  const capturedNumberIsInteger = captureOwnDataFunction(numberConstructor, 'isInteger');
  const capturedNumberIsSafeInteger = captureOwnDataFunction(numberConstructor, 'isSafeInteger');
  const capturedJSONStringify = captureOwnDataFunction(jsonObject, 'stringify');
  const capturedFunctionToString = captureOwnDataFunction(functionPrototype, 'toString');

  function getOwnPropertyDescriptor(value, key) {
    if (!capturedGetOwnPropertyDescriptor) throw new Error('Native Object.getOwnPropertyDescriptor is unavailable.');
    return capturedGetOwnPropertyDescriptor(value, key);
  }

  function hasOwn(value, key) {
    if (!capturedHasOwn) throw new Error('Native Object.hasOwn is unavailable.');
    return capturedHasOwn(value, key);
  }

  function getPrototypeOf(value) {
    if (!capturedGetPrototypeOf) throw new Error('Native Object.getPrototypeOf is unavailable.');
    return capturedGetPrototypeOf(value);
  }

  function getOwnPropertyNames(value) {
    if (!capturedGetOwnPropertyNames) throw new Error('Native Object.getOwnPropertyNames is unavailable.');
    return capturedGetOwnPropertyNames(value);
  }

  function getOwnPropertySymbols(value) {
    if (!capturedGetOwnPropertySymbols) throw new Error('Native Object.getOwnPropertySymbols is unavailable.');
    return capturedGetOwnPropertySymbols(value);
  }

  function defineProperty(value, key, descriptor) {
    if (!capturedDefineProperty) throw new Error('Native Object.defineProperty is unavailable.');
    return capturedDefineProperty(value, key, descriptor);
  }

  function createObject(prototype) {
    if (!capturedCreate) throw new Error('Native Object.create is unavailable.');
    return capturedCreate(prototype);
  }

  function freezeObject(value) {
    if (!capturedFreeze) throw new Error('Native Object.freeze is unavailable.');
    return capturedFreeze(value);
  }

  function isArray(value) {
    if (!capturedArrayIsArray) throw new Error('Native Array.isArray is unavailable.');
    return capturedArrayIsArray(value);
  }

  function isFiniteNumber(value) {
    if (!capturedNumberIsFinite) throw new Error('Native Number.isFinite is unavailable.');
    return capturedNumberIsFinite(value);
  }

  function isInteger(value) {
    if (!capturedNumberIsInteger) throw new Error('Native Number.isInteger is unavailable.');
    return capturedNumberIsInteger(value);
  }

  function isSafeInteger(value) {
    if (!capturedNumberIsSafeInteger) throw new Error('Native Number.isSafeInteger is unavailable.');
    return capturedNumberIsSafeInteger(value);
  }

  function stringifyJSON(value) {
    if (!capturedJSONStringify) throw new Error('Native JSON.stringify is unavailable.');
    return capturedJSONStringify(value);
  }

  function functionToString(value) {
    if (!capturedFunctionToString) throw new Error('Native Function.prototype.toString is unavailable.');
    return applyCaptured(capturedFunctionToString, value, []);
  }

  function applyCaptured(target, receiver, args) {
    if (!capturedReflectApply) throw new Error('Native Reflect.apply is unavailable.');
    return capturedReflectApply(target, receiver, args);
  }

  function objectKeys(value) {
    if (!capturedObjectKeys) throw new Error('Native Object.keys is unavailable.');
    return capturedObjectKeys(value);
  }

  function reflectOwnKeys(value) {
    if (!capturedReflectOwnKeys) throw new Error('Native Reflect.ownKeys is unavailable.');
    return capturedReflectOwnKeys(value);
  }

  let mounted = false;
  let panelStatus = null;
  let panelDetail = null;

  function freeze(value, seen = new WeakSet()) {
    if (!value || typeof value !== 'object' || seen.has(value)) return value;
    seen.add(value);
    for (const key of objectKeys(value)) freeze(value[key], seen);
    return freezeObject(value);
  }

  function blocked(code, reason) {
    return freeze({ status: 'blocked', code, reason, changed: false });
  }

  function ownEnumerableDataValue(value, key) {
    if (!value || typeof value !== 'object') return undefined;
    try {
      // Array.isArray can throw for a revoked Proxy; keep it inside this fail-closed boundary.
      if (isArray(value)) return undefined;
      const descriptor = getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !hasOwn(descriptor, 'value')) {
        return undefined;
      }
      return descriptor.value;
    } catch (_) {
      return undefined;
    }
  }

  function safeResolutionStatus(value) {
    const status = ownEnumerableDataValue(value, 'status');
    return ['resolved', 'missing', 'restricted', 'unavailable'].includes(status)
      ? status
      : 'unavailable';
  }

  const UNSAFE_DISPLAY_CHARACTERS =
    /[\p{Cf}\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\ufeff]/u;

  function boundedDiagnosticText(value, limit = 512) {
    if (typeof value !== 'string' || !value) return null;
    let result = value.slice(0, limit);
    if (UNSAFE_DISPLAY_CHARACTERS.test(result) || boundedUtf8Bytes(result, 2048) < 0) return null;
    let truncated = result.length < value.length;
    if (/[\uD800-\uDBFF]$/.test(result)) {
      result = result.slice(0, -1);
      truncated = true;
    }
    return result + (truncated ? '…' : '');
  }

  function selectionAvailability() {
    let snapshot = null;
    try {
      const catalog = ownEnumerableDataValue(library, 'catalog');
      if (typeof catalog === 'function') snapshot = applyCaptured(catalog, library, [null]);
    } catch (_) {
      snapshot = null;
    }
    let detail = 'M23 has no trusted catalog/selection source exposed to M24 on this candidate.';
    const reason = boundedDiagnosticText(ownEnumerableDataValue(snapshot, 'reason'));
    if (reason) detail = reason;
    return freeze({
      status: 'blocked',
      available: false,
      reason: 'Character selection remains blocked: ' + detail
    });
  }

  function snapshotCanonicalRecord(value, label) {
    const snapshot = snapshotJSONValue(value, { nodes: 0, stringBytes: 0 });
    if (!snapshot.ok || !snapshot.value || typeof snapshot.value !== 'object' ||
        isArray(snapshot.value)) {
      throw new Error('M20 ' + label + ' returned an uninspectable canonical record.');
    }
    return snapshot.value;
  }

  function canonicalReferenceSnapshot(value, label) {
    const snapshot = snapshotCanonicalRecord(value, label);
    if (objectKeys(snapshot).length !== 9 ||
        snapshot.format !== 'framecraft.character-ref' ||
        snapshot.schemaVersion !== 1 ||
        typeof snapshot.id !== 'string' || !snapshot.id ||
        !isSafeInteger(snapshot.assetVersion) || snapshot.assetVersion < 1 ||
        !['official', 'personal', 'owned_marketplace'].includes(snapshot.sourceClass) ||
        typeof snapshot.owner !== 'string' || !snapshot.owner ||
        typeof snapshot.namespace !== 'string' || !snapshot.namespace ||
        !snapshot.rig || typeof snapshot.rig !== 'object' || isArray(snapshot.rig) ||
        !isArray(snapshot.dependencies)) {
      throw new Error('M20 ' + label + ' returned an incomplete or non-canonical character-reference envelope.');
    }
    try {
      const canonical = snapshotCanonicalRecord(
        normalizeReference(stringifyJSON(snapshot)),
        label
      );
      if (stringifyJSON(canonical) !== stringifyJSON(snapshot)) {
        throw new Error('M20 ' + label + ' did not round-trip canonically.');
      }
    } catch (_) {
      throw new Error('M20 ' + label + ' failed canonical reference revalidation.');
    }
    return snapshot;
  }

  function readM17StyleProfiles() {
    try {
      const own = getOwnPropertyDescriptor(root, 'STYLE_PROFILES');
      if (own) return hasOwn(own, 'value') ? own.value : undefined;
      let prototype = getPrototypeOf(root);
      let depth = 0;
      while (prototype && depth++ < 32) {
        if (getOwnPropertyDescriptor(prototype, 'STYLE_PROFILES')) return undefined;
        prototype = getPrototypeOf(prototype);
      }
      if (prototype) return undefined;
    } catch (_) {
      return undefined;
    }

    // M17 declares STYLE_PROFILES as a classic-script lexical binding in production.
    // Resolve that binding only after proving no global object accessor can intercept it.
    try {
      return typeof STYLE_PROFILES === 'undefined' ? undefined : STYLE_PROFILES;
    } catch (_) {
      return undefined;
    }
  }

  function hasM17StyleProfile(styleId) {
    try {
      const profiles = readM17StyleProfiles();
      if (!profiles || typeof profiles !== 'object' || isArray(profiles)) return false;
      const profile = ownEnumerableDataValue(profiles, styleId);
      return !!profile && typeof profile === 'object' && !isArray(profile);
    } catch (_) {
      return false;
    }
  }

  function canonicalStyleSnapshot(value, label) {
    const snapshot = snapshotCanonicalRecord(value, label);
    if (objectKeys(snapshot).length !== 3 ||
        snapshot.format !== 'framecraft.style-ref' ||
        snapshot.schemaVersion !== 1 ||
        typeof snapshot.id !== 'string' || !snapshot.id) {
      throw new Error('M20 ' + label + ' returned an incomplete or non-canonical StyleRef envelope.');
    }
    try {
      const normalize = ownEnumerableDataValue(model, 'normalizeStyleReference');
      if (typeof normalize !== 'function') throw new Error('M20 StyleRef validator is unavailable.');
      const canonical = snapshotCanonicalRecord(
        applyCaptured(normalize, model, [snapshot.id]),
        label
      );
      if (stringifyJSON(canonical) !== stringifyJSON(snapshot)) {
        throw new Error('M20 StyleRef did not round-trip canonically.');
      }
    } catch (_) {
      throw new Error('M20 ' + label + ' failed canonical StyleRef revalidation.');
    }
    if (!hasM17StyleProfile(snapshot.id)) {
      throw new Error('M17 ' + label + ' is not present in the versioned Style Studio catalog.');
    }
    return snapshot;
  }

  function normalizeReference(raw) {
    const normalize = ownEnumerableDataValue(model, 'normalizeCharacterReference');
    if (typeof normalize !== 'function') {
      throw new Error('M20 Character DNA reference validator is unavailable.');
    }
    if (typeof raw !== 'string' || raw.length > 65536 ||
        boundedUtf8Bytes(raw, 131072) < 0) {
      throw new Error('A bounded canonical M20 character-reference JSON string is required.');
    }
    return applyCaptured(normalize, model, [raw]);
  }

  function normalizeStyle(styleId) {
    const normalize = ownEnumerableDataValue(model, 'normalizeStyleReference');
    if (typeof normalize !== 'function') {
      throw new Error('M20 Style reference validator is unavailable.');
    }
    if (typeof styleId !== 'string' || styleId.length > 64 ||
        boundedUtf8Bytes(styleId, 64) < 0) {
      throw new Error('A canonical versioned Style ID is required.');
    }
    const normalized = applyCaptured(normalize, model, [styleId]);
    return canonicalStyleSnapshot(normalized, 'style reference');
  }

  function m20Compatibility() {
    const value = ownEnumerableDataValue(model, 'compatibility');
    return value === 'unavailable' ? value : 'unavailable';
  }

  function engineLabel(value) {
    if (typeof value !== 'string' || value.length > 96 ||
        UNSAFE_DISPLAY_CHARACTERS.test(value) || /[<>]/.test(value) ||
        boundedUtf8Bytes(value, 384) < 0) return null;
    const label = value.trim();
    if (!label || /(?:https?:|javascript:|data:|file:|blob:)/i.test(label)) return null;
    return label;
  }

  function assess(referenceJSON, styleId, engineId) {
    let reference;
    let referenceSnapshot;
    try {
      reference = normalizeReference(referenceJSON);
      referenceSnapshot = canonicalReferenceSnapshot(reference, 'character reference');
    } catch (_) {
      return freeze({
        status: 'unknown',
        identity: null,
        style: null,
        engine: null,
        reasons: ['The character reference was rejected by the canonical M20 validator; no compatibility conclusion is possible.'],
        evidence: {
          m20Compatibility: m20Compatibility(),
          referenceResolution: 'not-attempted',
          librarySelection: 'blocked',
          noNoseStatus: 'REVIEW_REQUIRED'
        }
      });
    }

    let style = null;
    try {
      if (styleId) style = normalizeStyle(styleId);
    } catch (_) {
      style = null;
    }
    const engine = engineLabel(engineId);
    let resolution = null;
    try {
      const resolveProjectReference = ownEnumerableDataValue(model, 'resolveProjectReference');
      if (typeof resolveProjectReference === 'function') {
        resolution = applyCaptured(resolveProjectReference, model, [reference]);
      }
    } catch (_) {
      resolution = null;
    }

    const referenceResolution = safeResolutionStatus(resolution);
    const selection = selectionAvailability();
    const reasons = [];
    if (!style) {
      reasons.push('A canonical versioned M17 style reference was not supplied or did not validate.');
    } else {
      reasons.push('M17 style profiles do not publish a ratified character-rig compatibility mapping for M24.');
    }
    if (!engine) reasons.push('A bounded engine/runtime target was not supplied.');
    reasons.push('M20 compatibility registry is unavailable; rig/dependency compatibility cannot be inferred.');
    if (referenceResolution === 'missing') {
      reasons.push('M20 exact-version project-reference resolution reports the pinned asset missing; the original pin remains unchanged.');
    } else if (referenceResolution === 'restricted') {
      reasons.push('M20 exact-version project-reference resolution is restricted; the original pin remains unchanged.');
    } else if (referenceResolution !== 'resolved') {
      reasons.push('M20 exact-version project-reference resolution is unavailable; the pinned asset cannot be verified as present.');
    }
    reasons.push(selection.reason);
    reasons.push('M11 exposes runtime source code, not a trusted engine-capability registry for this assessment.');

    return freeze({
      status: 'unknown',
      identity: {
        format: referenceSnapshot.format,
        schemaVersion: referenceSnapshot.schemaVersion,
        id: referenceSnapshot.id,
        assetVersion: referenceSnapshot.assetVersion,
        sourceClass: referenceSnapshot.sourceClass,
        owner: referenceSnapshot.owner,
        namespace: referenceSnapshot.namespace,
        rig: referenceSnapshot.rig,
        dependencies: referenceSnapshot.dependencies
      },
      style: style ? style.id : null,
      engine,
      reasons,
      evidence: {
        m20Compatibility: m20Compatibility(),
        referenceResolution,
        librarySelection: 'blocked',
        noNoseStatus: 'REVIEW_REQUIRED'
      }
    });
  }

  function canonicalProjectEntriesAreValid(contract) {
    const pinnedVersions = new Map();
    for (const reference of contract.characterRefs) {
      if (!reference || typeof reference !== 'object' || isArray(reference) ||
          objectKeys(reference).length !== 9 ||
          reference.format !== 'framecraft.character-ref' || reference.schemaVersion !== 1 ||
          typeof reference.id !== 'string' || !reference.id ||
          !isSafeInteger(reference.assetVersion) || reference.assetVersion < 1 ||
          pinnedVersions.has(reference.id)) {
        return false;
      }
      try {
        canonicalReferenceSnapshot(reference, 'project character reference');
      } catch (_) {
        return false;
      }
      pinnedVersions.set(reference.id, reference.assetVersion);
    }

    const pairKeys = new Set();
    for (const pair of contract.characterStylePairs) {
      if (!pair || typeof pair !== 'object' || isArray(pair) ||
          objectKeys(pair).length !== 5 ||
          pair.format !== 'framecraft.character-style-pair' || pair.schemaVersion !== 1 ||
          typeof pair.characterId !== 'string' || !pair.characterId ||
          !isSafeInteger(pair.assetVersion) || pair.assetVersion < 1 ||
          pinnedVersions.get(pair.characterId) !== pair.assetVersion ||
          !pair.styleRef || typeof pair.styleRef !== 'object' || isArray(pair.styleRef) ||
          objectKeys(pair.styleRef).length !== 3 ||
          pair.styleRef.format !== 'framecraft.style-ref' || pair.styleRef.schemaVersion !== 1 ||
          typeof pair.styleRef.id !== 'string' || !pair.styleRef.id) {
        return false;
      }
      try {
        const canonicalStyle = canonicalStyleSnapshot(pair.styleRef, 'project StyleRef');
        if (stringifyJSON(canonicalStyle) !== stringifyJSON(pair.styleRef)) return false;
      } catch (_) {
        return false;
      }
      const key = stringifyJSON([pair.characterId, pair.assetVersion, pair.styleRef.id]);
      if (pairKeys.has(key)) return false;
      pairKeys.add(key);
    }
    return true;
  }

  function assessProject(projectJSON, styleId, engineId) {
    const normalizeProjectContract = ownEnumerableDataValue(model, 'normalizeProjectContract');
    if (typeof normalizeProjectContract !== 'function') {
      return freeze({
        status: 'unknown',
        characterCount: 0,
        items: [],
        reason: 'M20 project-character contract is unavailable; no project data was changed.'
      });
    }

    let contract;
    try {
      if (typeof projectJSON !== 'string' || projectJSON.length > 262144 ||
          boundedUtf8Bytes(projectJSON, 262144) < 0) {
        throw new Error('A bounded UTF-8 project JSON string is required.');
      }
      contract = applyCaptured(normalizeProjectContract, model, [projectJSON]);
    } catch (_) {
      return freeze({
        status: 'unknown',
        characterCount: 0,
        items: [],
        reason: 'The project character contract was rejected by M20; no compatibility result or mutation was produced.'
      });
    }

    if (contract === null) {
      return freeze({
        status: 'not_checked',
        characterCount: 0,
        items: [],
        reason: 'This project has no Character DNA references. Legacy/no-character projects remain valid and unchanged.'
      });
    }

    try {
      contract = snapshotCanonicalRecord(contract, 'project character contract');
      const contractKeys = objectKeys(contract);
      if (contractKeys.length !== 2 ||
          !hasOwn(contract, 'characterRefs') ||
          !hasOwn(contract, 'characterStylePairs') ||
          !isArray(contract.characterRefs) ||
          !isArray(contract.characterStylePairs)) {
        throw new Error('M20 project-character contract arrays are unavailable.');
      }
      if (!canonicalProjectEntriesAreValid(contract)) {
        throw new Error('M20 project-character normalizer returned malformed reference/style-pair entries.');
      }
    } catch (_) {
      return freeze({
        status: 'unknown',
        characterCount: 0,
        items: [],
        reason: 'M20 project-character normalizer returned an uninspectable or malformed contract; no compatibility result or mutation was produced.'
      });
    }

    const items = contract.characterRefs.map(reference => {
      const pinnedPairs = contract.characterStylePairs.filter(pair =>
        pair.characterId === reference.id && pair.assetVersion === reference.assetVersion
      );
      const pinnedStyleIds = [...new Set(pinnedPairs.map(pair => pair.styleRef.id))];
      let activeStyleId = null;
      try {
        if (styleId) activeStyleId = normalizeStyle(styleId).id;
      } catch (_) {
        activeStyleId = null;
      }
      const stylesToAssess = [...new Set([
        ...pinnedStyleIds,
        ...(activeStyleId ? [activeStyleId] : [])
      ])];
      const primary = assess(stringifyJSON(reference), styleId, engineId);
      const styleAssessments = stylesToAssess.map(id => {
        const result = assess(stringifyJSON(reference), id, engineId);
        return {
          ...result,
          pinned: pinnedStyleIds.includes(id),
          active: activeStyleId === id
        };
      });
      return freeze({ ...primary, styleAssessments });
    });
    return freeze({
      status: items.length ? 'unknown' : 'not_checked',
      characterCount: items.length,
      items,
      reason: items.length
        ? 'Pinned references were structurally validated by M20, but compatibility remains UNKNOWN / NOT CHECKED.'
        : 'No character references are pinned in this project.'
    });
  }


  function ownData(record, key) {
    if (!record || (typeof record !== 'object' && typeof record !== 'function')) {
      return { present: false, valid: true, value: undefined };
    }
    try {
      const descriptor = getOwnPropertyDescriptor(record, key);
      if (!descriptor) return { present: false, valid: true, value: undefined };
      if (!hasOwn(descriptor, 'value')) {
        return { present: true, valid: false, value: undefined };
      }
      return { present: true, valid: true, value: descriptor.value };
    } catch (_) {
      return { present: false, valid: false, value: undefined };
    }
  }

  function boundedUtf8Bytes(value, limit) {
    if (typeof value !== 'string') return -1;
    let bytes = 0;
    for (const character of value) {
      const point = character.codePointAt(0);
      if (point >= 0xd800 && point <= 0xdfff) return -1;
      bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
      if (bytes > limit) return -1;
    }
    return bytes;
  }

  function snapshotJSONValue(value, state, depth = 0) {
    if (depth > 8 || ++state.nodes > 2048) return { ok: false };
    if (value === null || typeof value === 'boolean') return { ok: true, value };
    if (typeof value === 'string') {
      const bytes = boundedUtf8Bytes(value, 16384);
      if (bytes < 0 || state.stringBytes + bytes > 131072) return { ok: false };
      state.stringBytes += bytes;
      return { ok: true, value };
    }
    if (typeof value === 'number') {
      return isFiniteNumber(value) ? { ok: true, value } : { ok: false };
    }
    if (!value || typeof value !== 'object') return { ok: false };

    try {
      if (isArray(value)) {
        const lengthDescriptor = getOwnPropertyDescriptor(value, 'length');
        if (!lengthDescriptor || !hasOwn(lengthDescriptor, 'value') ||
            !isInteger(lengthDescriptor.value) || lengthDescriptor.value < 0 ||
            lengthDescriptor.value > 128) return { ok: false };
        const length = lengthDescriptor.value;
        const keys = reflectOwnKeys(value);
        if (keys.length !== length + 1 || keys.some(key => typeof key !== 'string')) {
          return { ok: false };
        }
        const copy = [];
        for (let index = 0; index < length; index++) {
          const descriptor = getOwnPropertyDescriptor(value, String(index));
          if (!descriptor || descriptor.enumerable !== true ||
              !hasOwn(descriptor, 'value')) return { ok: false };
          const nested = snapshotJSONValue(descriptor.value, state, depth + 1);
          if (!nested.ok) return nested;
          copy.push(nested.value);
        }
        return { ok: true, value: copy };
      }

      const prototype = getPrototypeOf(value);
      let plain = prototype === objectPrototype || prototype === null;
      if (!plain && prototype && typeof prototype === 'object') {
        const parent = getPrototypeOf(prototype);
        const actualNames = getOwnPropertyNames(prototype).sort();
        const expectedNames = getOwnPropertyNames(objectPrototype).sort();
        const constructor = getOwnPropertyDescriptor(prototype, 'constructor');
        plain = parent === null &&
          getOwnPropertySymbols(prototype).length === 0 &&
          actualNames.length === expectedNames.length &&
          actualNames.every((name, index) => name === expectedNames[index]) &&
          constructor && !constructor.enumerable && hasOwn(constructor, 'value') &&
          isNativeObjectConstructor(constructor.value, prototype);
      }
      if (!plain) return { ok: false };

      const keys = reflectOwnKeys(value);
      if (keys.length > 128 || keys.some(key => typeof key !== 'string')) {
        return { ok: false };
      }
      const copy = createObject(null);
      for (const key of keys) {
        if (key === '__proto__' || key === 'prototype' || key === 'constructor') {
          return { ok: false };
        }
        const keyBytes = boundedUtf8Bytes(key, 16384);
        if (keyBytes < 0 || state.stringBytes + keyBytes > 131072) return { ok: false };
        state.stringBytes += keyBytes;
        const descriptor = getOwnPropertyDescriptor(value, key);
        if (!descriptor || descriptor.enumerable !== true ||
            !hasOwn(descriptor, 'value')) return { ok: false };
        const nested = snapshotJSONValue(descriptor.value, state, depth + 1);
        if (!nested.ok) return nested;
        copy[key] = nested.value;
      }
      return { ok: true, value: copy };
    } catch (_) {
      return { ok: false };
    }
  }

  function unavailableProjectAssessment(reason) {
    return freeze({ status: 'unknown', characterCount: 0, items: [], reason });
  }

  const PANEL_DETAIL_LIMIT = 1200;
  const PANEL_SAFETY_NOTICE = 'No project, scene, batch, or asset data is changed. NO NOSE: REVIEW_REQUIRED.';

  function panelDetailText(parts) {
    const prefixLimit = PANEL_DETAIL_LIMIT - PANEL_SAFETY_NOTICE.length - 1;
    let prefix = '';
    for (const value of parts) {
      if (typeof value !== 'string' || !value.length || prefix.length >= prefixLimit) continue;
      if (prefix) {
        prefix += ' ';
        if (prefix.length >= prefixLimit) break;
      }
      let segment = value.slice(0, prefixLimit - prefix.length);
      if (/[\uD800-\uDBFF]$/.test(segment)) segment = segment.slice(0, -1);
      prefix += segment;
      if (segment.length < value.length || prefix.length >= prefixLimit) break;
    }
    prefix = prefix.trimEnd();
    return (prefix ? prefix + ' ' : '') + PANEL_SAFETY_NOTICE;
  }

  function readGlobalBinding(key) {
    try {
      const own = getOwnPropertyDescriptor(root, key);
      if (own && !hasOwn(own, 'value')) {
        return { valid: false, value: undefined };
      }
      let prototype = getPrototypeOf(root);
      let depth = 0;
      while (prototype && depth++ < 32) {
        if (getOwnPropertyDescriptor(prototype, key)) {
          return { valid: false, value: undefined };
        }
        prototype = getPrototypeOf(prototype);
      }
      if (prototype) return { valid: false, value: undefined };
    } catch (_) {
      return { valid: false, value: undefined };
    }

    try {
      if (key === 'project') {
        return {
          valid: true,
          value: typeof project === 'undefined' ? undefined : project
        };
      }
      if (key === 'selected') {
        return {
          valid: true,
          value: typeof selected === 'undefined' ? undefined : selected
        };
      }
    } catch (_) {}
    return { valid: false, value: undefined };
  }

  function assessCurrentProject() {
    try {
      const projectBinding = readGlobalBinding('project');
      const currentProject = projectBinding.valid ? projectBinding.value : undefined;
      if (!currentProject || typeof currentProject !== 'object' || isArray(currentProject)) {
        return unavailableProjectAssessment(
          'M02 current project state is unavailable or not safely inspectable; no compatibility conclusion is possible.'
        );
      }
      const refs = ownData(currentProject, 'characterRefs');
      const pairs = ownData(currentProject, 'characterStylePairs');
      if (!refs.valid || !pairs.valid ||
          (refs.present && refs.value === undefined) ||
          (pairs.present && pairs.value === undefined)) {
        return unavailableProjectAssessment(
          'M02 project character fields are not inspectable own data properties; no compatibility conclusion is possible.'
        );
      }

      const contract = createObject(null);
      if (refs.present) contract.characterRefs = refs.value;
      if (pairs.present) contract.characterStylePairs = pairs.value;

      const creative = ownData(currentProject, 'creative');
      const styleProfile = creative.valid
        ? ownData(creative.value, 'styleProfile')
        : { present: false, valid: false, value: undefined };
      const styleId = styleProfile.valid && styleProfile.present ? styleProfile.value : null;

      const scenes = ownData(currentProject, 'scenes');
      let engineId = null;
      if (scenes.valid && isArray(scenes.value)) {
        const selectedBinding = readGlobalBinding('selected');
        const index = selectedBinding.valid &&
          isSafeInteger(selectedBinding.value) && selectedBinding.value >= 0
          ? selectedBinding.value
          : -1;
        if (index >= 0) {
          const activeScene = ownData(scenes.value, String(index));
          if (activeScene.valid && activeScene.present) {
            const engine = ownData(activeScene.value, 'engine');
            if (engine.valid && engine.present) engineId = engine.value;
          }
        }
      }
      const snapshot = snapshotJSONValue(contract, { nodes: 0, stringBytes: 0 });
      if (!snapshot.ok) {
        return unavailableProjectAssessment(
          'M02 project character fields contain accessors, unsupported values, or exceed the bounded M20 inspection limits; no compatibility conclusion is possible.'
        );
      }
      const projectJSON = stringifyJSON(snapshot.value);
      if (typeof projectJSON !== 'string' || projectJSON.length > 262144 ||
          boundedUtf8Bytes(projectJSON, 262144) < 0) {
        return unavailableProjectAssessment(
          'M02 project character fields exceed the bounded M20 JSON input limits; no compatibility conclusion is possible.'
        );
      }
      return assessProject(projectJSON, styleId, engineId);
    } catch (_) {
      return unavailableProjectAssessment(
        'M24 could not safely inspect the current M02 project contract; no compatibility conclusion is possible.'
      );
    }
  }

  function refreshProjectPanel() {
    const assessment = assessCurrentProject();
    if (!panelStatus || !panelDetail) return assessment;
    try {
      const selection = selectionAvailability();
      if (assessment.status === 'not_checked') {
        panelStatus.textContent = 'NOT CHECKED · 0 pinned characters';
        panelDetail.textContent = panelDetailText([
          assessment.reason,
          selection.reason
        ]);
      } else if (assessment.items && assessment.items.length) {
        const count = assessment.items.length;
        panelStatus.textContent = 'UNKNOWN / NOT CHECKED · ' + count +
          ' pinned character' + (count === 1 ? '' : 's');
        const pins = assessment.items.slice(0, 3).map(item => {
          const identity = item.identity;
          if (!identity) return 'M20 reference rejected';
          const scope = [identity.owner, identity.namespace]
            .filter(value => typeof value === 'string' && value)
            .join('/');
          const resolution = item.evidence &&
            ['resolved', 'missing', 'restricted', 'unavailable'].includes(item.evidence.referenceResolution)
            ? item.evidence.referenceResolution
            : 'unavailable';
          return identity.id + '@' + identity.assetVersion + ' (' +
            identity.sourceClass + (scope ? '; ' + scope : '') +
            '; exact-version: ' + resolution + ')';
        }).join(', ');
        const more = count > 3 ? '; +' + (count - 3) + ' more' : '';
        const first = assessment.items[0];
        const styleSummaries = assessment.items.slice(0, 3).map(item => {
          const identity = item.identity;
          const character = identity
            ? identity.id + '@' + identity.assetVersion
            : 'M20 reference rejected';
          const entries = isArray(item.styleAssessments) ? item.styleAssessments : [];
          const styles = entries.slice(0, 3).map(style =>
            style.style + (style.pinned ? ' [pinned]' : '') +
            (style.active ? ' [active]' : '')
          );
          const moreStyles = entries.length > 3 ? ', +' + (entries.length - 3) + ' more' : '';
          return character + ': ' +
            (styles.length ? styles.join(', ') + moreStyles : 'no pinned/active style');
        });
        const styleMore = count > 3 ? '; +' + (count - 3) + ' more characters' : '';
        const reasons = [...new Set(assessment.items.flatMap(item =>
          isArray(item.reasons) ? item.reasons : []
        ))].slice(0, 2);
        panelDetail.textContent = panelDetailText([
          'Pinned: ' + pins + more + '.',
          'Styles by character: ' + styleSummaries.join('; ') + styleMore + '.',
          'Active scene engine: ' + (first.engine || 'not supplied') + '.',
          reasons.join(' '),
          selection.reason
        ]);
      } else {
        panelStatus.textContent = 'UNKNOWN / NOT CHECKED · project pin contract unavailable';
        panelDetail.textContent = panelDetailText([
          assessment.reason,
          selection.reason
        ]);
      }
    } catch (_) {
      // Status rendering is observational and must never interrupt project actions.
    }
    return assessment;
  }

  function projectHookBindingIsSafe(name) {
    try {
      const own = getOwnPropertyDescriptor(root, name);
      if (own && !hasOwn(own, 'value')) return false;
      let prototype = getPrototypeOf(root);
      let depth = 0;
      while (prototype && depth++ < 32) {
        if (getOwnPropertyDescriptor(prototype, name)) return false;
        prototype = getPrototypeOf(prototype);
      }
      return !prototype;
    } catch (_) {
      return false;
    }
  }

  function readProjectHook(name) {
    if (!projectHookBindingIsSafe(name)) return undefined;
    try {
      switch (name) {
        case 'scheduleSave':
          return typeof scheduleSave === 'function' ? scheduleSave : undefined;
        case 'replace':
          return typeof replace === 'function' ? replace : undefined;
        case 'selectScene':
          return typeof selectScene === 'function' ? selectScene : undefined;
        default:
          return undefined;
      }
    } catch (_) {
      return undefined;
    }
  }

  function publishProjectHook(name, value) {
    if (!projectHookBindingIsSafe(name)) return false;
    try {
      switch (name) {
        case 'scheduleSave':
          scheduleSave = value;
          return true;
        case 'replace':
          replace = value;
          return true;
        case 'selectScene':
          selectScene = value;
          return true;
        default:
          return false;
      }
    } catch (_) {
      // A configurable own data property can still be safely replaced without
      // invoking an accessor; never fall back to an unguarded assignment.
      try {
        const descriptor = getOwnPropertyDescriptor(root, name);
        return !!(descriptor && hasOwn(descriptor, 'value') &&
          descriptor.configurable && publishOwnGlobalData(name, value));
      } catch (_) {
        return false;
      }
    }
  }

  function wrapProjectHook(name) {
    const previous = readProjectHook(name);
    if (typeof previous !== 'function') return;
    const wrapped = function (...args) {
      try { return applyCaptured(previous, this, args); }
      finally { refreshProjectPanel(); }
    };
    publishProjectHook(name, wrapped);
  }

  function wrapProjectHooks() {
    for (const name of ['scheduleSave', 'replace', 'selectScene']) {
      try { wrapProjectHook(name); } catch (_) {}
    }
  }

  function selectFromLibrary() {
    return blocked(
      'M24_SELECTION_BLOCKED',
      selectionAvailability().reason + ' M24 does not accept caller-supplied references as proof that M23 issued an authorized selection.'
    );
  }

  function assignToScene() {
    return blocked(
      'M24_SCENE_CONTRACT_UNAVAILABLE',
      'The current M20/M02 contract contains project-level characterRefs and characterStylePairs only; no canonical scene-level character assignment field is available. No scene mutation was made.'
    );
  }

  function snapshotBatch() {
    return blocked(
      'M24_BATCH_CONTRACT_UNAVAILABLE',
      'The current M10 batch boundary does not expose a canonical per-scene character-reference snapshot. No parallel snapshot format was created and no batch state was changed.'
    );
  }

  function isNativeObjectConstructor(value, prototype) {
    if (typeof value !== 'function') return false;
    try {
      const source = applyCaptured(functionToString, value, []);
      const name = getOwnPropertyDescriptor(value, 'name');
      const constructorPrototype = getOwnPropertyDescriptor(value, 'prototype');
      return /^function Object\b[^{}]*\{\s*\[native code\]\s*\}$/.test(source) &&
        name && hasOwn(name, 'value') && name.value === 'Object' &&
        constructorPrototype && hasOwn(constructorPrototype, 'value') &&
        constructorPrototype.value === prototype &&
        constructorPrototype.writable === false &&
        constructorPrototype.enumerable === false &&
        constructorPrototype.configurable === false;
    } catch (_) {
      return false;
    }
  }

  function hasSpecificConsent(actionId, consent) {
    if (!consent || typeof consent !== 'object') return false;
    try {
      if (isArray(consent)) return false;
      const prototype = getPrototypeOf(consent);
      let plainPrototype = prototype === objectPrototype || prototype === null;
      if (!plainPrototype && prototype && typeof prototype === 'object') {
        const parent = getPrototypeOf(prototype);
        const actualNames = getOwnPropertyNames(prototype).sort();
        const expectedNames = getOwnPropertyNames(objectPrototype).sort();
        const constructor = getOwnPropertyDescriptor(prototype, 'constructor');
        plainPrototype = parent === null &&
          getOwnPropertySymbols(prototype).length === 0 &&
          actualNames.length === expectedNames.length &&
          actualNames.every((name, index) => name === expectedNames[index]) &&
          constructor && !constructor.enumerable && hasOwn(constructor, 'value') &&
          isNativeObjectConstructor(constructor.value, prototype);
      }
      if (!plainPrototype) return false;
      const keys = reflectOwnKeys(consent);
      if (keys.length !== 2 || keys.some(key => typeof key !== 'string')) return false;
      const action = getOwnPropertyDescriptor(consent, 'action');
      const approved = getOwnPropertyDescriptor(consent, 'approved');
      return action && action.enumerable && hasOwn(action, 'value') && action.value === actionId &&
        approved && approved.enumerable && hasOwn(approved, 'value') && approved.value === true;
    } catch (_) {
      return false;
    }
  }

  function requestAdaptation(actionId, consent) {
    if (typeof actionId !== 'string' || !/^[a-z0-9][a-z0-9._-]{0,63}$/i.test(actionId)) {
      return blocked('M24_ADAPTATION_INVALID', 'A specific bounded adaptation action ID is required.');
    }
    if (!hasSpecificConsent(actionId, consent)) {
      return freeze({
        status: 'consent_required',
        code: 'M24_ADAPTATION_CONSENT_REQUIRED',
        reason: 'No adaptation is performed without explicit consent for this exact action.',
        changed: false
      });
    }
    return blocked(
      'M24_ADAPTATION_UNAVAILABLE',
      'No approved M20/M23 adaptation, derived-asset, schema, or storage contract exists. Explicit consent cannot authorize an unavailable operation; source identity and project data remain unchanged.'
    );
  }

  function getState() {
    return freeze({
      version: 29,
      status: 'READ_ONLY_FAIL_CLOSED',
      compatibility: 'unknown',
      selection: selectionAvailability(),
      sceneAssignment: 'blocked',
      batchSnapshot: 'blocked',
      adaptation: 'blocked',
      noNoseStatus: 'REVIEW_REQUIRED'
    });
  }

  function mount() {
    const doc = root.document;
    if (!doc || mounted) return false;
    const host = doc.querySelector('.nav-summary');
    if (!host || doc.getElementById('fcCharacterCompatibilityStatus')) return false;

    const panel = doc.createElement('section');
    panel.id = 'fcCharacterCompatibilityStatus';
    panel.className = 'subcard';
    panel.setAttribute('aria-label', 'Character compatibility status');
    panel.setAttribute('role', 'status');

    const title = doc.createElement('h3');
    title.textContent = 'Character compatibility';
    const status = doc.createElement('p');
    status.className = 'note';
    status.textContent = 'UNKNOWN / NOT CHECKED';
    const detail = doc.createElement('p');
    detail.className = 'note';
    detail.textContent = 'Read-only M02 project-pin assessment. Compatibility remains UNKNOWN until trusted M20/M17/M11 metadata is available.';
    panel.append(title, status, detail);
    host.append(panel);
    panelStatus = status;
    panelDetail = detail;
    mounted = true;
    wrapProjectHooks();
    refreshProjectPanel();
    return true;
  }

  const api = freezeObject({
    version: 29,
    status: 'READ_ONLY_FAIL_CLOSED',
    assess,
    assessProject,
    assessCurrentProject,
    refreshProjectAssessment: refreshProjectPanel,
    selectionAvailability,
    selectFromLibrary,
    assignToScene,
    snapshotBatch,
    requestAdaptation,
    getState,
    mount
  });

  if (root.document) {
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', mount, { once: true });
    } else {
      mount();
    }
  }
  return api;
});
