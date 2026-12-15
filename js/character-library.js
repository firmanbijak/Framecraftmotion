// M23 v41: detect orphaned Library style nodes after failed rollback across module reloads.
(function (root, factory) {
  // Bootstrap once from the realm's own built-in descriptors. All later calls use
  // these captured functions through the captured native Reflect.apply dispatcher.
  let bootstrapGetOwnPropertyDescriptor = null;
  try {
    bootstrapGetOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
  } catch (_) {
    // A throwing bootstrap accessor disables the Library without escaping.
  }

  function readBootstrapDescriptor(target, name) {
    if (typeof bootstrapGetOwnPropertyDescriptor !== 'function') return null;
    return bootstrapGetOwnPropertyDescriptor(target, name);
  }

  function captureGlobalDataValue(name) {
    try {
      const descriptor = readBootstrapDescriptor(root, name);
      return descriptor ? descriptor.value : null;
    } catch (_) {
      return null;
    }
  }

  function captureOwnDataMethod(owner, name) {
    try {
      if (!owner || (typeof owner !== 'object' && typeof owner !== 'function')) return null;
      const descriptor = readBootstrapDescriptor(owner, name);
      return descriptor && typeof descriptor.value === 'function' ? descriptor.value : null;
    } catch (_) {
      return null;
    }
  }

  function captureOwnDataValue(owner, name) {
    try {
      if (!owner || (typeof owner !== 'object' && typeof owner !== 'function')) return null;
      const descriptor = readBootstrapDescriptor(owner, name);
      return descriptor ? descriptor.value : null;
    } catch (_) {
      return null;
    }
  }

  const nativeObject = captureGlobalDataValue('Object');
  const nativeReflect = captureGlobalDataValue('Reflect');
  const nativeFunction = captureGlobalDataValue('Function');
  const nativeArray = captureGlobalDataValue('Array');
  const nativeString = captureGlobalDataValue('String');
  const nativeNumber = captureGlobalDataValue('Number');
  const nativeJSON = captureGlobalDataValue('JSON');
  const nativeSet = captureGlobalDataValue('Set');
  const nativeWeakSet = captureGlobalDataValue('WeakSet');
  const nativeError = captureGlobalDataValue('Error');
  const nativeStringPrototype = captureOwnDataValue(nativeString, 'prototype');
  const nativeArrayPrototype = captureOwnDataValue(nativeArray, 'prototype');
  const nativeSetPrototype = captureOwnDataValue(nativeSet, 'prototype');
  const nativeWeakSetPrototype = captureOwnDataValue(nativeWeakSet, 'prototype');
  const nativeReflectApply = captureOwnDataMethod(nativeReflect, 'apply');
  const nativeReflectOwnKeys = captureOwnDataMethod(nativeReflect, 'ownKeys');
  const nativeObjectGetOwnPropertyDescriptor = captureOwnDataMethod(nativeObject, 'getOwnPropertyDescriptor');
  const nativeObjectGetPrototypeOf = captureOwnDataMethod(nativeObject, 'getPrototypeOf');
  const nativeObjectHasOwn = captureOwnDataMethod(nativeObject, 'hasOwn');
  const nativeObjectDefineProperty = captureOwnDataMethod(nativeObject, 'defineProperty');
  const nativeObjectFreeze = captureOwnDataMethod(nativeObject, 'freeze');
  const nativeObjectValues = captureOwnDataMethod(nativeObject, 'values');
  const nativeArrayIsArray = captureOwnDataMethod(nativeArray, 'isArray');
  const nativeFunctionPrototype = captureOwnDataValue(nativeFunction, 'prototype');
  const nativeFunctionToString = captureOwnDataMethod(nativeFunctionPrototype, 'toString');
  const nativeStringCharCodeAt = captureOwnDataMethod(nativeStringPrototype, 'charCodeAt');
  const nativeStringTrim = captureOwnDataMethod(nativeStringPrototype, 'trim');
  const nativeStringToLocaleLowerCase = captureOwnDataMethod(nativeStringPrototype, 'toLocaleLowerCase');
  const nativeStringIncludes = captureOwnDataMethod(nativeStringPrototype, 'includes');
  const nativeStringIndexOf = captureOwnDataMethod(nativeStringPrototype, 'indexOf');
  const nativeArrayIncludes = captureOwnDataMethod(nativeArrayPrototype, 'includes');
  const nativeArrayFilter = captureOwnDataMethod(nativeArrayPrototype, 'filter');
  const nativeArrayPush = captureOwnDataMethod(nativeArrayPrototype, 'push');
  const nativeArrayJoin = captureOwnDataMethod(nativeArrayPrototype, 'join');
  const nativeNumberIsSafeInteger = captureOwnDataMethod(nativeNumber, 'isSafeInteger');
  const nativeJSONParse = captureOwnDataMethod(nativeJSON, 'parse');
  const nativeJSONStringify = captureOwnDataMethod(nativeJSON, 'stringify');
  const nativeSetHas = captureOwnDataMethod(nativeSetPrototype, 'has');
  const nativeSetAdd = captureOwnDataMethod(nativeSetPrototype, 'add');
  const nativeWeakSetHas = captureOwnDataMethod(nativeWeakSetPrototype, 'has');
  const nativeWeakSetAdd = captureOwnDataMethod(nativeWeakSetPrototype, 'add');

  function rawFunctionSource(value) {
    if (typeof nativeReflectApply !== 'function' || typeof nativeFunctionToString !== 'function') {
      return null;
    }
    return nativeReflectApply(nativeFunctionToString, value, []);
  }

  function nativeFunctionMatches(value, expectedName, expectedLength) {
    try {
      if (typeof value !== 'function') return false;
      const expectedSource = 'function ' + expectedName + '() { [native code] }';
      if (rawFunctionSource(value) !== expectedSource) return false;
      const nameDescriptor = readBootstrapDescriptor(value, 'name');
      const lengthDescriptor = readBootstrapDescriptor(value, 'length');
      return !!(nameDescriptor && typeof nameDescriptor === 'object' && 'value' in nameDescriptor &&
        nameDescriptor.value === expectedName &&
        lengthDescriptor && typeof lengthDescriptor === 'object' && 'value' in lengthDescriptor &&
        lengthDescriptor.value === expectedLength);
    } catch (_) {
      return false;
    }
  }

  const nativeSnapshotTrusted =
    nativeFunctionMatches(nativeReflectApply, 'apply', 3) &&
    nativeFunctionMatches(nativeFunctionToString, 'toString', 0) &&
    nativeFunctionMatches(bootstrapGetOwnPropertyDescriptor, 'getOwnPropertyDescriptor', 2) &&
    nativeFunctionMatches(nativeObject, 'Object', 1) &&
    nativeFunctionMatches(nativeFunction, 'Function', 1) &&
    nativeFunctionMatches(nativeArray, 'Array', 1) &&
    nativeFunctionMatches(nativeString, 'String', 1) &&
    nativeFunctionMatches(nativeNumber, 'Number', 1) &&
    nativeFunctionMatches(nativeSet, 'Set', 0) &&
    nativeFunctionMatches(nativeWeakSet, 'WeakSet', 0) &&
    nativeFunctionMatches(nativeError, 'Error', 1) &&
    nativeFunctionMatches(nativeReflectOwnKeys, 'ownKeys', 1) &&
    nativeFunctionMatches(nativeObjectGetOwnPropertyDescriptor, 'getOwnPropertyDescriptor', 2) &&
    nativeFunctionMatches(nativeObjectGetPrototypeOf, 'getPrototypeOf', 1) &&
    nativeFunctionMatches(nativeObjectHasOwn, 'hasOwn', 2) &&
    nativeFunctionMatches(nativeObjectDefineProperty, 'defineProperty', 3) &&
    nativeFunctionMatches(nativeObjectFreeze, 'freeze', 1) &&
    nativeFunctionMatches(nativeObjectValues, 'values', 1) &&
    nativeFunctionMatches(nativeArrayIsArray, 'isArray', 1) &&
    nativeFunctionMatches(nativeStringCharCodeAt, 'charCodeAt', 1) &&
    nativeFunctionMatches(nativeStringTrim, 'trim', 0) &&
    nativeFunctionMatches(nativeStringToLocaleLowerCase, 'toLocaleLowerCase', 0) &&
    nativeFunctionMatches(nativeStringIncludes, 'includes', 1) &&
    nativeFunctionMatches(nativeStringIndexOf, 'indexOf', 1) &&
    nativeFunctionMatches(nativeArrayIncludes, 'includes', 1) &&
    nativeFunctionMatches(nativeArrayFilter, 'filter', 1) &&
    nativeFunctionMatches(nativeArrayPush, 'push', 1) &&
    nativeFunctionMatches(nativeArrayJoin, 'join', 1) &&
    nativeFunctionMatches(nativeNumberIsSafeInteger, 'isSafeInteger', 1) &&
    nativeFunctionMatches(nativeJSONParse, 'parse', 2) &&
    nativeFunctionMatches(nativeJSONStringify, 'stringify', 3) &&
    nativeFunctionMatches(nativeSetHas, 'has', 1) &&
    nativeFunctionMatches(nativeSetAdd, 'add', 1) &&
    nativeFunctionMatches(nativeWeakSetHas, 'has', 1) &&
    nativeFunctionMatches(nativeWeakSetAdd, 'add', 1);

  // Never let a pre-load replacement become the trusted snapshot. Missing,
  // wrapped or accessor-backed primitives disable the Library before factory work.
  if (!nativeSnapshotTrusted) return;

  function applyMethod(method, receiver, args) {
    if (typeof nativeReflectApply !== 'function') {
      throw new nativeError('Character Library: native method dispatch is unavailable.');
    }
    return nativeReflectApply(method, receiver, args);
  }

  function getOwnPropertyDescriptor(target, name) {
    if (typeof nativeObjectGetOwnPropertyDescriptor !== 'function') {
      throw new nativeError('Character Library: native descriptor inspection is unavailable.');
    }
    return applyMethod(nativeObjectGetOwnPropertyDescriptor, nativeObject, [target, name]);
  }

  function getPrototypeOf(target) {
    if (typeof nativeObjectGetPrototypeOf !== 'function') {
      throw new nativeError('Character Library: native prototype inspection is unavailable.');
    }
    return applyMethod(nativeObjectGetPrototypeOf, nativeObject, [target]);
  }

  function hasOwn(target, name) {
    if (typeof nativeObjectHasOwn !== 'function') {
      throw new nativeError('Character Library: native own-property inspection is unavailable.');
    }
    return applyMethod(nativeObjectHasOwn, nativeObject, [target, name]);
  }

  function defineProperty(target, name, descriptor) {
    if (typeof nativeObjectDefineProperty !== 'function') {
      throw new nativeError('Character Library: native property definition is unavailable.');
    }
    return applyMethod(nativeObjectDefineProperty, nativeObject, [target, name, descriptor]);
  }

  function freeze(value) {
    if (typeof nativeObjectFreeze !== 'function') {
      throw new nativeError('Character Library: native object freezing is unavailable.');
    }
    return applyMethod(nativeObjectFreeze, nativeObject, [value]);
  }

  function objectValues(value) {
    if (typeof nativeObjectValues !== 'function') {
      throw new nativeError('Character Library: native object value enumeration is unavailable.');
    }
    return applyMethod(nativeObjectValues, nativeObject, [value]);
  }

  function arrayIsArray(value) {
    if (typeof nativeArrayIsArray !== 'function') {
      throw new nativeError('Character Library: native array inspection is unavailable.');
    }
    return applyMethod(nativeArrayIsArray, nativeArray, [value]);
  }

  function reflectOwnKeys(value) {
    if (typeof nativeReflectOwnKeys !== 'function') {
      throw new nativeError('Character Library: native own-key inspection is unavailable.');
    }
    return applyMethod(nativeReflectOwnKeys, nativeReflect, [value]);
  }

  function functionSource(value) {
    if (typeof nativeFunctionToString !== 'function') {
      throw new nativeError('Character Library: native function inspection is unavailable.');
    }
    return applyMethod(nativeFunctionToString, value, []);
  }

  function callCaptured(method, receiver, args, label) {
    if (typeof method !== 'function') throw new nativeError('Character Library: ' + label + ' is unavailable.');
    return applyMethod(method, receiver, args);
  }

  function createSet() {
    if (typeof nativeSet !== 'function') throw new nativeError('Character Library: native Set is unavailable.');
    return new nativeSet();
  }

  function createWeakSet() {
    if (typeof nativeWeakSet !== 'function') throw new nativeError('Character Library: native WeakSet is unavailable.');
    return new nativeWeakSet();
  }

  function stringValue(value) { return callCaptured(nativeString, undefined, [value], 'String conversion'); }
  function stringCharCodeAt(value, index) { return callCaptured(nativeStringCharCodeAt, value, [index], 'String.charCodeAt'); }
  function stringTrim(value) { return callCaptured(nativeStringTrim, value, [], 'String.trim'); }
  function stringToLocaleLowerCase(value, locale) { return callCaptured(nativeStringToLocaleLowerCase, value, [locale], 'String.toLocaleLowerCase'); }
  function stringIncludes(value, search) { return callCaptured(nativeStringIncludes, value, [search], 'String.includes'); }
  function stringIndexOf(value, search) { return callCaptured(nativeStringIndexOf, value, [search], 'String.indexOf'); }
  function arrayIncludes(value, search) { return callCaptured(nativeArrayIncludes, value, [search], 'Array.includes'); }
  function arrayFilter(value, callback) { return callCaptured(nativeArrayFilter, value, [callback], 'Array.filter'); }
  function arrayPush(value, item) { return callCaptured(nativeArrayPush, value, [item], 'Array.push'); }
  function arrayJoin(value, separator) { return callCaptured(nativeArrayJoin, value, [separator], 'Array.join'); }
  function numberIsSafeInteger(value) { return callCaptured(nativeNumberIsSafeInteger, nativeNumber, [value], 'Number.isSafeInteger'); }
  function jsonParse(value) { return callCaptured(nativeJSONParse, nativeJSON, [value], 'JSON.parse'); }
  function jsonStringify(value) { return callCaptured(nativeJSONStringify, nativeJSON, [value], 'JSON.stringify'); }
  function setHas(value, key) { return callCaptured(nativeSetHas, value, [key], 'Set.has'); }
  function setAdd(value, key) { return callCaptured(nativeSetAdd, value, [key], 'Set.add'); }
  function weakSetHas(value, key) { return callCaptured(nativeWeakSetHas, value, [key], 'WeakSet.has'); }
  function weakSetAdd(value, key) { return callCaptured(nativeWeakSetAdd, value, [key], 'WeakSet.add'); }

  function hasPropertyWithoutGetters(target, name) {
    try {
      let current = target;
      for (let depth = 0; current !== null && depth < 32; depth++) {
        if (typeof current !== 'object' && typeof current !== 'function') return null;
        if (getOwnPropertyDescriptor(current, name)) return true;
        current = getPrototypeOf(current);
      }
      return current === null ? false : null;
    } catch (_) {
      // Proxy descriptor/prototype traps leave the host slot indeterminate; do not publish.
      return null;
    }
  }

  let model = null;
  try {
    const descriptor = getOwnPropertyDescriptor(root, 'FramecraftCharacterDNA');
    if (descriptor && hasOwn(descriptor, 'value')) model = descriptor.value;
  } catch (_) {
    // A hostile global descriptor is treated as an unavailable M20 dependency.
  }

  const intrinsics = {
    object: nativeObject,
    error: nativeError,
    applyMethod,
    getOwnPropertyDescriptor,
    getPrototypeOf,
    hasOwn,
    defineProperty,
    freeze,
    objectValues,
    arrayIsArray,
    reflectOwnKeys,
    functionSource,
    createSet,
    createWeakSet,
    stringValue,
    stringCharCodeAt,
    stringTrim,
    stringToLocaleLowerCase,
    stringIncludes,
    stringIndexOf,
    arrayIncludes,
    arrayFilter,
    arrayPush,
    arrayJoin,
    numberIsSafeInteger,
    jsonParse,
    jsonStringify,
    setHas,
    setAdd,
    weakSetHas,
    weakSetAdd
  };
  let api = null;
  try {
    api = factory(model, root, intrinsics);
  } catch (_) {
    // Missing or unsafe native primitives disable the Library without host mutation.
  }
  if (api && typeof module !== 'undefined' && module.exports) module.exports = api;
  if (!api) return;

  try {
    // Publish only when descriptor traversal proves the host slot is absent.
    if (hasPropertyWithoutGetters(root, 'FramecraftCharacterLibrary') === false) {
      defineProperty(root, 'FramecraftCharacterLibrary', {
        value: api,
        enumerable: true,
        writable: true,
        configurable: true
      });
    }
  } catch (_) {
    // An uninspectable host slot is left untouched; CommonJS remains available.
  }
})(globalThis, function (model, root, intrinsics) {
  'use strict';



  // Use only the native primitives snapshotted before the factory ran.
  const {
    object: nativeObject,
    error: NativeError,
    applyMethod,
    getOwnPropertyDescriptor,
    getPrototypeOf,
    hasOwn,
    defineProperty,
    freeze,
    objectValues,
    arrayIsArray,
    reflectOwnKeys,
    functionSource,
    createSet,
    createWeakSet,
    stringValue,
    stringCharCodeAt,
    stringTrim,
    stringToLocaleLowerCase,
    stringIncludes,
    stringIndexOf,
    arrayIncludes,
    arrayFilter,
    arrayPush,
    arrayJoin,
    numberIsSafeInteger,
    jsonParse,
    jsonStringify,
    setHas,
    setAdd,
    weakSetHas,
    weakSetAdd
  } = intrinsics;
  const MAX_RECORDS = 128;
  const MAX_CATALOG_BYTES = 1048576;
  const MAX_DOM_PROTOTYPE_DEPTH = 32;
  const SOURCE_CLASSES = freeze(['official', 'personal', 'owned_marketplace']);
  const SOURCE_LABELS = freeze({
    official: 'Official',
    personal: 'Personal',
    owned_marketplace: 'Owned'
  });
  const issuedItems = createWeakSet();
  const issuedSnapshots = createWeakSet();
  let mounted = false;
  let mountBlocked = false;

  function libraryError(message, code) {
    const error = new NativeError('Character Library: ' + message);
    // Define an own data property so a host Error.prototype setter cannot
    // intercept the fail-closed error code assignment.
    defineProperty(error, 'code', {
      value: code || 'CHARACTER_LIBRARY_INVALID',
      enumerable: true,
      writable: true,
      configurable: true
    });
    return error;
  }

  function utf8ByteLength(value, maxBytes = MAX_CATALOG_BYTES) {
    let bytes = 0;
    for (let i = 0; i < value.length; i++) {
      const code = stringCharCodeAt(value, i);
      if (code <= 0x7f) bytes += 1;
      else if (code <= 0x7ff) bytes += 2;
      else if (code >= 0xd800 && code <= 0xdbff) {
        const next = stringCharCodeAt(value, i + 1);
        if (!(next >= 0xdc00 && next <= 0xdfff)) return Infinity;
        bytes += 4;
        i++;
      } else if (code >= 0xdc00 && code <= 0xdfff) return Infinity;
      else bytes += 3;
      if (bytes > maxBytes) return maxBytes + 1;
    }
    return bytes;
  }

  function isPlainDataObject(value) {
    if (!value || typeof value !== 'object' || arrayIsArray(value)) return false;
    const prototype = getPrototypeOf(value);
    if (prototype === null) return true;
    if (getPrototypeOf(prototype) !== null) return false;

    // M20 may be loaded in another JavaScript realm (for example, the Node
    // test harness). Identify that realm's native Object.prototype without
    // requiring identity with this module's Object.prototype.
    const constructorDescriptor = getOwnPropertyDescriptor(prototype, 'constructor');
    if (!constructorDescriptor || !hasOwn(constructorDescriptor, 'value') ||
        constructorDescriptor.enumerable !== false || constructorDescriptor.writable !== true ||
        constructorDescriptor.configurable !== true || typeof constructorDescriptor.value !== 'function') {
      return false;
    }
    const constructor = constructorDescriptor.value;
    const nameDescriptor = getOwnPropertyDescriptor(constructor, 'name');
    const prototypeDescriptor = getOwnPropertyDescriptor(constructor, 'prototype');
    if (!nameDescriptor || !hasOwn(nameDescriptor, 'value') || nameDescriptor.value !== 'Object' ||
        !prototypeDescriptor || !hasOwn(prototypeDescriptor, 'value') ||
        prototypeDescriptor.value !== prototype || prototypeDescriptor.writable !== false ||
        prototypeDescriptor.enumerable !== false || prototypeDescriptor.configurable !== false) {
      return false;
    }
    return functionSource(constructor) === functionSource(nativeObject);
  }

  function captureM20Contract(candidate) {
    try {
      if (!isPlainDataObject(candidate)) return null;
      const method = name => {
        const descriptor = getOwnPropertyDescriptor(candidate, name);
        if (!descriptor || !hasOwn(descriptor, 'value') ||
            typeof descriptor.value !== 'function') return null;
        return descriptor.value;
      };
      const parse = method('parse');
      const authorize = method('authorize');
      const createProjectReference = method('createProjectReference');
      if (!parse || !authorize || !createProjectReference) return null;
      const noNoseStatus = method('noNoseStatus');
      return freeze({
        parse: raw => applyMethod(parse, candidate, [raw]),
        authorize: (asset, action) => applyMethod(authorize, candidate, [asset, action]),
        createProjectReference: (...args) => applyMethod(createProjectReference, candidate, args),
        noNoseStatus: noNoseStatus ? (...args) => applyMethod(noNoseStatus, candidate, args) : null
      });
    } catch (_) {
      return null;
    }
  }

  const m20 = captureM20Contract(model);

  function noNoseReview(asset) {
    const fallbackReason = 'M20 NO NOSE status is unavailable or not exact REVIEW_REQUIRED; visual/rig review remains required.';
    try {
      if (!m20 || typeof m20.noNoseStatus !== 'function') throw new NativeError('M20 NO NOSE verifier is unavailable.');
      const decision = m20.noNoseStatus(asset);
      if (!isPlainDataObject(decision)) {
        throw new NativeError('M20 NO NOSE response is not a plain data object.');
      }
      const keys = reflectOwnKeys(decision);
      if (keys.length !== 2 || !arrayIncludes(keys, 'status') || !arrayIncludes(keys, 'reason')) {
        throw new NativeError('M20 NO NOSE response has an unexpected shape.');
      }
      const status = getOwnPropertyDescriptor(decision, 'status');
      const reason = getOwnPropertyDescriptor(decision, 'reason');
      if (!status || !reason || !hasOwn(status, 'value') || !hasOwn(reason, 'value') ||
          !status.enumerable || !reason.enumerable) {
        throw new NativeError('M20 NO NOSE response must contain enumerable data properties.');
      }
      if (status.value !== 'REVIEW_REQUIRED' || typeof reason.value !== 'string' ||
          utf8ByteLength(reason.value, 512) > 512 || !stringTrim(reason.value)) {
        throw new NativeError('M20 NO NOSE response is not the exact REVIEW_REQUIRED contract.');
      }
      return freeze({ status: 'REVIEW_REQUIRED', reason: reason.value });
    } catch (_) {
      return freeze({ status: 'REVIEW_REQUIRED', reason: fallbackReason });
    }
  }

  function authorizationAllowed(decision) {
    try {
      if (!isPlainDataObject(decision)) return false;
      const descriptor = getOwnPropertyDescriptor(decision, 'allowed');
      return !!(descriptor && hasOwn(descriptor, 'value') &&
        descriptor.enumerable === true && descriptor.value === true);
    } catch (_) {
      return false;
    }
  }

  function authorizationReason(decision) {
    try {
      if (!isPlainDataObject(decision)) return '';
      const descriptor = getOwnPropertyDescriptor(decision, 'reason');
      if (!descriptor || !hasOwn(descriptor, 'value') ||
          descriptor.enumerable !== true || typeof descriptor.value !== 'string') {
        return '';
      }
      if (utf8ByteLength(descriptor.value, 512) > 512 || !stringTrim(descriptor.value)) return '';
      return descriptor.value;
    } catch (_) {
      return '';
    }
  }

  function ownEnumerableDataValue(object, name) {
    const descriptor = getOwnPropertyDescriptor(object, name);
    if (!descriptor || !hasOwn(descriptor, 'value') || descriptor.enumerable !== true) {
      throw new NativeError('M20 asset metadata must be own enumerable data properties.');
    }
    return descriptor.value;
  }

  function readAssetMetadata(asset) {
    try {
      if (!isPlainDataObject(asset)) return null;
      const metadata = {
        sourceClass: ownEnumerableDataValue(asset, 'sourceClass'),
        namespace: ownEnumerableDataValue(asset, 'namespace'),
        owner: ownEnumerableDataValue(asset, 'owner'),
        id: ownEnumerableDataValue(asset, 'id'),
        name: ownEnumerableDataValue(asset, 'name'),
        assetVersion: ownEnumerableDataValue(asset, 'assetVersion'),
        schemaVersion: ownEnumerableDataValue(asset, 'schemaVersion'),
        license: ownEnumerableDataValue(asset, 'license')
      };
      if (!arrayIncludes(SOURCE_CLASSES, metadata.sourceClass) ||
          !numberIsSafeInteger(metadata.assetVersion) || metadata.assetVersion < 1 ||
          !numberIsSafeInteger(metadata.schemaVersion) || metadata.schemaVersion < 1 ||
          !isPlainDataObject(metadata.license)) return null;

      const metadataFields = ['namespace', 'owner', 'id', 'name'];
      for (let fieldIndex = 0; fieldIndex < metadataFields.length; fieldIndex++) {
        const name = metadataFields[fieldIndex];
        const value = metadata[name];
        if (typeof value !== 'string' || utf8ByteLength(value, 16384) > 16384 || !stringTrim(value)) return null;
      }

      const license = {
        id: ownEnumerableDataValue(metadata.license, 'id'),
        version: ownEnumerableDataValue(metadata.license, 'version'),
        reference: ownEnumerableDataValue(metadata.license, 'reference')
      };
      const licenseValues = objectValues(license);
      for (let licenseIndex = 0; licenseIndex < licenseValues.length; licenseIndex++) {
        const value = licenseValues[licenseIndex];
        if (typeof value !== 'string' || utf8ByteLength(value, 16384) > 16384 || !stringTrim(value)) return null;
      }

      return freeze({
        sourceClass: metadata.sourceClass,
        namespace: metadata.namespace,
        owner: metadata.owner,
        id: metadata.id,
        name: metadata.name,
        assetVersion: metadata.assetVersion,
        schemaVersion: metadata.schemaVersion,
        licenseId: license.id,
        licenseVersion: license.version,
        licenseReference: license.reference
      });
    } catch (_) {
      return null;
    }
  }

  function makeSnapshot(value) {
    const result = freeze({
      sourceAvailable: value.sourceAvailable === true,
      items: freeze(value.items || []),
      invalid: value.invalid || 0,
      restricted: value.restricted || 0,
      withheldByClass: freeze(value.withheldByClass || {
        official: 0, personal: 0, owned_marketplace: 0
      }),
      reason: value.reason || ''
    });
    weakSetAdd(issuedSnapshots, result);
    return result;
  }

  function catalog(rawListJSON) {
    if (!m20 || typeof m20.parse !== 'function' ||
        typeof m20.authorize !== 'function' ||
        typeof m20.createProjectReference !== 'function') {
      return makeSnapshot({
        sourceAvailable: false,
        reason: 'M20 Character DNA is unavailable; no records are displayed.'
      });
    }
    if (rawListJSON === null || rawListJSON === undefined) {
      return makeSnapshot({
        sourceAvailable: false,
        reason: 'No read-only catalog source is connected on this baseline.'
      });
    }
    if (typeof rawListJSON !== 'string' || utf8ByteLength(rawListJSON) > MAX_CATALOG_BYTES) {
      throw libraryError('catalog must be a bounded JSON string.', 'CHARACTER_LIBRARY_INPUT');
    }

    let records;
    try {
      records = jsonParse(rawListJSON);
    } catch (_) {
      return makeSnapshot({
        sourceAvailable: true,
        invalid: 1,
        reason: 'Catalog payload is not valid JSON.'
      });
    }
    if (!arrayIsArray(records) || records.length > MAX_RECORDS) {
      return makeSnapshot({
        sourceAvailable: true,
        invalid: 1,
        reason: 'Catalog must be an array of at most ' + MAX_RECORDS + ' canonical asset strings.'
      });
    }

    const items = [];
    const seen = createSet();
    const withheldByClass = { official: 0, personal: 0, owned_marketplace: 0 };
    let invalid = 0;
    let restricted = 0;

    for (let recordIndex = 0; recordIndex < records.length; recordIndex++) {
      const raw = records[recordIndex];
      if (typeof raw !== 'string') {
        invalid++;
        continue;
      }
      let asset;
      try {
        asset = m20.parse(raw);
      } catch (_) {
        invalid++;
        continue;
      }
      const metadata = readAssetMetadata(asset);
      if (!metadata) {
        invalid++;
        continue;
      }

      let readDecision;
      try {
        readDecision = m20.authorize(asset, 'read');
      } catch (_) {
        readDecision = null;
      }
      if (!authorizationAllowed(readDecision)) {
        restricted++;
        withheldByClass[metadata.sourceClass]++;
        continue;
      }

      const key = jsonStringify([metadata.sourceClass, metadata.namespace, metadata.owner, metadata.id, metadata.assetVersion]);
      if (setHas(seen, key)) {
        invalid++;
        continue;
      }
      setAdd(seen, key);

      let useDecision;
      try {
        useDecision = m20.authorize(asset, 'use');
      } catch (_) {
        useDecision = null;
      }
      const noseReview = noNoseReview(asset);
      const useAllowed = authorizationAllowed(useDecision);
      const useReason = authorizationReason(useDecision);
      const item = freeze({
        key,
        asset,
        id: metadata.id,
        name: metadata.name,
        assetVersion: metadata.assetVersion,
        schemaVersion: metadata.schemaVersion,
        sourceClass: metadata.sourceClass,
        sourceLabel: SOURCE_LABELS[metadata.sourceClass],
        owner: metadata.owner,
        namespace: metadata.namespace,
        licenseId: metadata.licenseId,
        licenseVersion: metadata.licenseVersion,
        licenseReference: metadata.licenseReference,
        selectable: false,
        selectReason: !useAllowed
          ? (useReason || 'M20 did not authorize use.')
          : noseReview.reason,
        noNoseStatus: noseReview.status,
        noNoseReason: noseReview.reason,
        category: 'Not provided by M20',
        tags: freeze([]),
        availabilityStatus: 'Unknown — M20 does not expose record/dependency availability',
        licenseStatus: 'Metadata only — rights are not inferred from license labels',
        permissionStatus: useAllowed ? 'Use authorized by M20' : 'Use not authorized by M20',
        archiveStatus: 'Unknown — archive state is not defined by M20',
        compatibilityStatus: 'Unknown — compatibility registry is unavailable',
        previewStatus: 'Unavailable — M22 preview contract is not integrated on this base'
      });
      weakSetAdd(issuedItems, item);
      arrayPush(items, item);
    }

    let reason = '';
    if (restricted) reason = 'Some catalog records were withheld because M20 did not authorize read access.';
    else if (!items.length && invalid) reason = invalid + ' invalid record(s) were rejected.';
    else if (!items.length) reason = 'No authorized character assets are available.';
    return makeSnapshot({ sourceAvailable: true, items, invalid, restricted, withheldByClass, reason });
  }

  function filter(snapshot, query, sourceClass) {
    if (!weakSetHas(issuedSnapshots, snapshot)) throw libraryError('snapshot was not issued by this library.', 'CHARACTER_LIBRARY_SNAPSHOT');
    if (typeof query !== 'string' || query.length > 160) throw libraryError('search query is invalid.', 'CHARACTER_LIBRARY_QUERY');
    const selectedClass = sourceClass || 'all';
    if (selectedClass !== 'all' && !arrayIncludes(SOURCE_CLASSES, selectedClass)) {
      throw libraryError('source class filter is invalid.', 'CHARACTER_LIBRARY_FILTER');
    }
    const term = stringToLocaleLowerCase(stringTrim(query), 'id');
    return freeze(arrayFilter(snapshot.items, item => {
      if (selectedClass !== 'all' && item.sourceClass !== selectedClass) return false;
      if (!term) return true;
      const haystack = stringToLocaleLowerCase(arrayJoin([
        item.name, item.id, item.sourceClass, item.owner, item.namespace,
        item.licenseId, item.licenseVersion, item.licenseReference,
        stringValue(item.assetVersion), stringValue(item.schemaVersion)
      ], ' '), 'id');
      return stringIncludes(haystack, term);
    }));
  }

  function emptyStateMessage(snapshot, sourceClass, query) {
    if (!weakSetHas(issuedSnapshots, snapshot)) {
      throw libraryError('snapshot was not issued by this library.', 'CHARACTER_LIBRARY_SNAPSHOT');
    }
    if (!arrayIncludes(SOURCE_CLASSES, sourceClass)) {
      throw libraryError('source class is invalid.', 'CHARACTER_LIBRARY_FILTER');
    }
    if (typeof query !== 'string' || query.length > 160) {
      throw libraryError('search query is invalid.', 'CHARACTER_LIBRARY_QUERY');
    }

    const classMessage = sourceClass === 'personal'
      ? 'Koleksi Personal tidak dapat dibaca tanpa principal owner dan namespace tepercaya dari M20.'
      : sourceClass === 'owned_marketplace'
        ? 'Koleksi Owned disembunyikan sampai entitlement dan hak lisensi dapat diverifikasi oleh M20.'
        : 'Katalog Official belum tersedia melalui sumber baca tepercaya; M20 belum mengizinkan pembacaan.';
    if (!snapshot.sourceAvailable) return snapshot.reason || classMessage;
    if (snapshot.withheldByClass[sourceClass] > 0) {
      return 'Aset tidak ditampilkan karena otorisasi baca M20 tidak tersedia.';
    }
    if (stringTrim(query)) return 'Tidak ada aset berizin yang cocok dengan pencarian ini.';
    if (snapshot.invalid > 0 && snapshot.items.length === 0) return 'Data katalog yang tidak valid ditolak; tidak ada perbaikan otomatis.';
    return 'Belum ada aset yang dapat ditampilkan pada kategori ini.';
  }

  function select(item) {
    if (!weakSetHas(issuedItems, item)) throw libraryError('selection must use an authorized library item.', 'CHARACTER_LIBRARY_SELECTION');
    let readDecision;
    try {
      readDecision = m20.authorize(item.asset, 'read');
    } catch (_) {
      readDecision = null;
    }
    if (!authorizationAllowed(readDecision)) {
      throw libraryError('M20 did not authorize read; no project or asset data was changed.', 'CHARACTER_LIBRARY_READ_DENIED');
    }

    let decision;
    try {
      decision = m20.authorize(item.asset, 'use');
    } catch (_) {
      decision = null;
    }
    if (!authorizationAllowed(decision)) {
      throw libraryError('M20 did not authorize use; no project or asset data was changed.', 'CHARACTER_LIBRARY_ACCESS_DENIED');
    }
    const noseReview = noNoseReview(item.asset);
    throw libraryError(
      'NO NOSE remains REVIEW_REQUIRED; ' + noseReview.reason + ' No project or asset data was changed.',
      'CHARACTER_LIBRARY_NO_NOSE_REVIEW'
    );
  }

  function element(doc, tag, className, value) {
    // Use only a descriptor-backed DOM factory; never invoke a host accessor.
    const createElement = safeDataMethod(doc, 'createElement');
    if (!createElement) {
      throw libraryError('host document cannot create elements through a data method.', 'CHARACTER_LIBRARY_DOM');
    }
    const node = applyMethod(createElement, doc, [tag]);
    if (className && !setDomAttribute(node, 'class', className)) {
      throw libraryError('host DOM cannot set a class through a safe data method.', 'CHARACTER_LIBRARY_DOM');
    }
    if (value !== undefined && !setNodeText(doc, node, value)) {
      throw libraryError('host DOM cannot set text through safe DOM operations.', 'CHARACTER_LIBRARY_DOM');
    }
    return node;
  }

  function safeDataMethod(target, name) {
    try {
      let current = target;
      const visited = createWeakSet();
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if ((typeof current !== 'object' && typeof current !== 'function') || weakSetHas(visited, current)) {
          return null;
        }
        weakSetAdd(visited, current);
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          return hasOwn(descriptor, 'value') && typeof descriptor.value === 'function'
            ? descriptor.value
            : null;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      // Throwing Proxy descriptor/prototype traps and revoked proxies are unavailable host methods.
      return null;
    }
    return null;
  }

  // Invoke only own/inherited data methods; never evaluate host accessors.
  function callDataMethod(target, name, args = []) {
    const method = safeDataMethod(target, name);
    if (!method) return false;
    try {
      applyMethod(method, target, args);
      return true;
    } catch (_) {
      return false;
    }
  }

  function appendChildren(target, ...children) {
    return callDataMethod(target, 'append', children);
  }

  function addListener(target, type, listener, options) {
    const args = options === undefined ? [type, listener] : [type, listener, options];
    return callDataMethod(target, 'addEventListener', args);
  }

  // Attribute writes avoid host DOM property setters. Mirror id only on simple
  // adapter nodes that have no reflected id descriptor anywhere in the chain.
  function setDomAttribute(target, name, value) {
    const text = stringValue(value);
    if (!callDataMethod(target, 'setAttribute', [name, text])) return false;
    if (name !== 'id') return true;
    try {
      const own = getOwnPropertyDescriptor(target, 'id');
      if (own) {
        if (hasOwn(own, 'value') && own.writable === true) {
          defineProperty(target, 'id', { ...own, value: text });
        }
        return true;
      }
      let current = getPrototypeOf(target);
      const visited = createWeakSet();
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if (weakSetHas(visited, current)) return false;
        weakSetAdd(visited, current);
        if (getOwnPropertyDescriptor(current, 'id')) return true;
        current = getPrototypeOf(current);
      }
      if (current !== null) return false;
      defineProperty(target, 'id', {
        value: text,
        enumerable: true,
        writable: true,
        configurable: true
      });
      return true;
    } catch (_) {
      return false;
    }
  }

  // Real DOM textContent is an accessor. Replace children with a text node
  // rather than invoking that accessor; plain adapters may use an own data slot.
  function setNodeText(doc, target, value) {
    const text = stringValue(value);
    try {
      const own = getOwnPropertyDescriptor(target, 'textContent');
      if (own) {
        if (!hasOwn(own, 'value') || own.writable !== true) return false;
        defineProperty(target, 'textContent', { ...own, value: text });
        return true;
      }
      const createTextNode = safeDataMethod(doc, 'createTextNode');
      const replaceChildren = safeDataMethod(target, 'replaceChildren');
      if (!createTextNode || !replaceChildren) return false;
      const textNode = applyMethod(createTextNode, doc, [text]);
      applyMethod(replaceChildren, target, [textNode]);
      return true;
    } catch (_) {
      return false;
    }
  }

  // Read own data strings directly. An inherited accessor is accepted only
  // when it is the expected native getter; custom accessors remain uninvoked.
  function safeNativeStringProperty(target, name, maxLength) {
    try {
      let current = target;
      const visited = createWeakSet();
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if ((typeof current !== 'object' && typeof current !== 'function') || weakSetHas(visited, current)) return null;
        weakSetAdd(visited, current);
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          if (hasOwn(descriptor, 'value')) {
            return typeof descriptor.value === 'string' && descriptor.value.length <= maxLength
              ? descriptor.value
              : null;
          }
          if (current === target || typeof descriptor.get !== 'function') return null;
          const getterName = getOwnPropertyDescriptor(descriptor.get, 'name');
          if (!getterName || !hasOwn(getterName, 'value') || getterName.value !== 'get ' + name) return null;
          const getterSource = functionSource(descriptor.get);
          if (typeof getterSource !== 'string' || stringIndexOf(getterSource, '[native code]') === -1) return null;
          const value = applyMethod(descriptor.get, target, []);
          return typeof value === 'string' && value.length <= maxLength ? value : null;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function safeDataValue(target, name) {
    try {
      let current = target;
      const visited = createWeakSet();
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if ((typeof current !== 'object' && typeof current !== 'function') || weakSetHas(visited, current)) {
          return null;
        }
        weakSetAdd(visited, current);
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          return hasOwn(descriptor, 'value') ? descriptor.value : null;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      // Host accessors are not invoked; throwing Proxy descriptor/prototype traps fail closed.
      return null;
    }
    return null;
  }

  // Resolve the host document without invoking custom global accessors. Browsers may
  // expose Window.document as a native getter; accept only that exact native shape.
  function safeNativeObjectProperty(target, name) {
    try {
      let current = target;
      const visited = createWeakSet();
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if ((typeof current !== 'object' && typeof current !== 'function') || weakSetHas(visited, current)) {
          return null;
        }
        weakSetAdd(visited, current);
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          if (hasOwn(descriptor, 'value')) {
            const value = descriptor.value;
            return value && typeof value === 'object' ? value : null;
          }
          if (typeof descriptor.get !== 'function') return null;
          const getterName = getOwnPropertyDescriptor(descriptor.get, 'name');
          if (!getterName || !hasOwn(getterName, 'value') || getterName.value !== 'get ' + name) return null;
          const getterSource = functionSource(descriptor.get);
          if (typeof getterSource !== 'string' ||
              stringIndexOf(getterSource, 'function get ' + name + '(') !== 0 ||
              stringIndexOf(getterSource, '[native code]') === -1) return null;
          const value = applyMethod(descriptor.get, target, []);
          return value && typeof value === 'object' ? value : null;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      // Accessor execution, descriptor traps, and prototype cycles fail closed.
      return null;
    }
    return null;
  }

  function mountInternal(documentOverride) {
    let doc;
    try {
      doc = arguments.length ? documentOverride : safeNativeObjectProperty(root, 'document');
    } catch (_) {
      return false;
    }
    if (!doc || mounted || mountBlocked) return false;

    let navSummary;
    let querySelector;
    try {
      // Resolve host lookup methods through descriptors; never invoke an accessor.
      querySelector = safeDataMethod(doc, 'querySelector');
      if (!querySelector) return false;
      navSummary = applyMethod(querySelector, doc, ['.nav-summary']);
    } catch (_) {
      return false;
    }
    if (!navSummary) return false;

    try {
      // Resolve only data methods; an accessor or missing lookup cannot safely establish
      // whether a prior module instance or failed rollback left any Library node.
      const getElementById = safeDataMethod(doc, 'getElementById');
      if (!getElementById) return false;
      if (applyMethod(getElementById, doc, ['fcCharacterLibraryStyle']) ||
          applyMethod(getElementById, doc, ['fcCharacterLibraryOpen']) ||
          applyMethod(getElementById, doc, ['fcCharacterLibraryDialog'])) return false;
    } catch (_) {
      // Existing mount state cannot be inspected safely; do not create duplicate controls.
      return false;
    }

    // Preflight all external insertion points before creating or attaching any UI.
    // Accessor-backed append methods are never invoked; an unsafe host container
    // leaves the document, navigation summary, and Library mount untouched.
    let headNode;
    let bodyNode;
    let appendHead;
    let appendBody;
    let appendNavSummary;
    let removeHead;
    let removeBody;
    let removeNavSummary;
    try {
      // Document.head/body are native accessors in browsers. Accept data properties
      // when supplied, otherwise resolve the native containers through vetted querySelector.
      headNode = safeDataValue(doc, 'head');
      if (!headNode) headNode = applyMethod(querySelector, doc, ['head']);
      bodyNode = safeDataValue(doc, 'body');
      if (!bodyNode) bodyNode = applyMethod(querySelector, doc, ['body']);
      appendHead = safeDataMethod(headNode, 'append');
      appendBody = safeDataMethod(bodyNode, 'append');
      appendNavSummary = safeDataMethod(navSummary, 'append');
      // Capture safe inverse operations where the host exposes them. Real DOM containers
      // provide removeChild, allowing failed multi-container commits to be rolled back.
      removeHead = safeDataMethod(headNode, 'removeChild');
      removeBody = safeDataMethod(bodyNode, 'removeChild');
      removeNavSummary = safeDataMethod(navSummary, 'removeChild');
      if (!appendHead || !appendBody || !appendNavSummary ||
          !removeHead || !removeBody || !removeNavSummary) return false;
    } catch (_) {
      return false;
    }

    let style;
    try {
      // Preflight the factory before the first host DOM mutation.
      style = element(doc, 'style');
      if (!setDomAttribute(style, 'id', 'fcCharacterLibraryStyle')) return false;
    } catch (_) {
      return false;
    }
    if (!setNodeText(doc, style,
      '.fc-library-dialog{width:min(920px,calc(100% - 24px));max-width:920px;max-height:88vh;padding:0;border:1px solid #3a4050;border-radius:16px;background:#171b24;color:#edf0f7;box-shadow:0 24px 80px #000a}' +
      '.fc-library-dialog::backdrop{background:#05070bcc;backdrop-filter:blur(3px)}' +
      '.fc-library-shell{display:grid;gap:14px;padding:20px;max-height:88vh;overflow:auto}' +
      '.fc-library-head,.fc-library-tabs{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}' +
      '.fc-library-intro,.fc-library-note{color:#a3acc0;font-size:12px}' +
      '.fc-library-tabs button[aria-pressed=true]{background:#b7f36e;color:#14200b;border-color:#b7f36e;font-weight:750}' +
      '.fc-library-search{display:grid;gap:5px}' +
      '.fc-library-list{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:10px}' +
      '.fc-library-card{display:grid;gap:8px;padding:13px;border:1px solid #343b4b;border-radius:12px;background:#1d222d;min-width:0}' +
      '.fc-library-card h3{font-size:14px;overflow-wrap:anywhere}' +
      '.fc-library-meta{display:grid;gap:3px;color:#a3acc0;font-size:12px;overflow-wrap:anywhere}' +
      '.fc-library-state{padding:14px;border:1px dashed #485064;border-radius:10px;color:#c3cad8;font-size:13px}' +
      '.fc-library-dialog button{min-height:36px}' +
      '@media(max-width:600px){.fc-library-shell{padding:14px}.fc-library-head{align-items:flex-start}}'
    )) return false;
    const opener = element(doc, 'button', 'small full', 'Character Library');
    if (!setDomAttribute(opener, 'type', 'button')) return false;
    if (!setDomAttribute(opener, 'id', 'fcCharacterLibraryOpen')) return false;
    if (!setDomAttribute(opener, 'aria-haspopup', 'dialog')) return false;
    if (!setDomAttribute(opener, 'aria-controls', 'fcCharacterLibraryDialog')) return false;
    const dialog = element(doc, 'dialog', 'fc-library-dialog');
    if (!setDomAttribute(dialog, 'id', 'fcCharacterLibraryDialog')) return false;
    if (!setDomAttribute(dialog, 'aria-labelledby', 'fcLibraryTitle')) return false;
    const shell = element(doc, 'div', 'fc-library-shell');
    const head = element(doc, 'div', 'fc-library-head');
    const titleWrap = element(doc, 'div');
    const title = element(doc, 'h2', '', 'Character Library');
    if (!setDomAttribute(title, 'id', 'fcLibraryTitle')) return false;
    if (!appendChildren(
      titleWrap,
      title,
      element(doc, 'p', 'fc-library-intro', 'Katalog read-only. Akses aset tetap mengikuti otorisasi M20; tidak ada perubahan proyek.')
    )) return false;
    const close = element(doc, 'button', 'small', 'Tutup');
    if (!setDomAttribute(close, 'type', 'button')) return false;
    let fallbackDialogMode = false;
    function closeDialog() {
      const closeMethod = safeDataMethod(dialog, 'close');
      if (closeMethod) {
        try {
          applyMethod(closeMethod, dialog, []);
          return;
        } catch (_) {
          // Native close failure falls back to the non-modal close path.
        }
      }
      fallbackDialogMode = true;
      const removeAttribute = safeDataMethod(dialog, 'removeAttribute');
      if (removeAttribute) {
        try {
          applyMethod(removeAttribute, dialog, ['open']);
        } catch (_) {
          // An unsafe fallback DOM method leaves the dialog closed only when possible.
        }
      }
      try {
        const focusOpener = safeDataMethod(opener, 'focus');
        if (focusOpener) applyMethod(focusOpener, opener, []);
      } catch (_) {
        // Focus restoration is best-effort for an untrusted host DOM.
      }
    }
    if (!addListener(close, 'click', closeDialog)) return false;
    if (!addListener(dialog, 'keydown', event => {
      if (fallbackDialogMode && safeNativeStringProperty(event, 'key', 16) === 'Escape') {
        callDataMethod(event, 'preventDefault', []);
        closeDialog();
      }
    })) return false;
    if (!appendChildren(head, titleWrap, close)) return false;

    const tabs = element(doc, 'div', 'fc-library-tabs');
    if (!setDomAttribute(tabs, 'role', 'group')) return false;
    if (!setDomAttribute(tabs, 'aria-label', 'Filter kelas karakter')) return false;
    const list = element(doc, 'div', 'fc-library-list');
    if (!setDomAttribute(list, 'id', 'fcLibraryList')) return false;
    if (!setDomAttribute(list, 'aria-live', 'polite')) return false;
    const status = element(doc, 'p', 'fc-library-note');
    const setStatus = value => setNodeText(doc, status, value);
    if (!setDomAttribute(status, 'role', 'status')) return false;
    if (!setDomAttribute(status, 'aria-live', 'polite')) return false;
    const searchWrap = element(doc, 'label', 'fc-library-search');
    if (!appendChildren(searchWrap, element(doc, 'span', '', 'Cari aset yang sudah diizinkan'))) return false;
    const search = element(doc, 'input');
    if (!setDomAttribute(search, 'type', 'search')) return false;
    if (!setDomAttribute(search, 'maxlength', '160')) return false;
    if (!setDomAttribute(search, 'placeholder', 'Nama, ID, owner, namespace, atau lisensi')) return false;
    if (!setDomAttribute(search, 'aria-label', 'Cari karakter')) return false;
    if (!appendChildren(searchWrap, search)) return false;
    const metadataNote = element(doc, 'p', 'fc-library-note',
      'Kategori/tag, status arsip, dependency, dan kompatibilitas tidak tersedia pada kontrak ini. License hanya metadata, bukan bukti hak. Preview M22 belum tersedia. NO NOSE tetap REVIEW_REQUIRED; seleksi dinonaktifkan dan verifikasi visual/rig belum tersedia pada kontrak ini.');
    if (!appendChildren(shell, head, tabs, searchWrap, metadataNote, status, list)) return false;
    if (!appendChildren(dialog, shell)) return false;
    if (!addListener(dialog, 'close', () => {
      try {
        const focusOpener = safeDataMethod(opener, 'focus');
        if (focusOpener) applyMethod(focusOpener, opener, []);
      } catch (_) {
        // Native close must not be disrupted by a hostile focus method.
      }
    })) return false;

    const snapshot = catalog(null);
    let activeClass = 'official';
    let searchQuery = '';
    const tabButtons = [];

    function showEmpty() {
      if (!callDataMethod(list, 'replaceChildren', [])) {
        setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
        return;
      }
      const box = element(doc, 'div', 'fc-library-state');
      const message = emptyStateMessage(snapshot, activeClass, searchQuery);
      if (!setNodeText(doc, box, message)) return;
      setStatus(message);
      if (!appendChildren(list, box)) {
        setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
      }
    }

    function render() {
      for (let tabIndex = 0; tabIndex < tabButtons.length; tabIndex++) {
        const tab = tabButtons[tabIndex];
        if (!setDomAttribute(tab.button, 'aria-pressed', stringValue(tab.sourceClass === activeClass))) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
      }
      if (searchQuery === null) {
        if (!callDataMethod(list, 'replaceChildren', [])) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
        setStatus('Pencarian tidak tersedia karena nilai input tidak valid.');
        return;
      }
      const items = filter(snapshot, searchQuery, activeClass);
      if (!callDataMethod(list, 'replaceChildren', [])) {
        setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
        return;
      }
      setStatus(items.length + ' aset dengan izin baca ditampilkan. NO NOSE: REVIEW_REQUIRED; seleksi tetap dinonaktifkan.');
      if (!items.length) {
        showEmpty();
        return;
      }
      for (let itemIndex = 0; itemIndex < items.length; itemIndex++) {
        const item = items[itemIndex];
        const card = element(doc, 'article', 'fc-library-card');
        if (!appendChildren(card, element(doc, 'h3', '', item.name))) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
        const meta = element(doc, 'div', 'fc-library-meta');
        const rows = [
          'Source: ' + item.sourceLabel,
          'Asset: ' + item.id + ' · v' + item.assetVersion,
          'Owner: ' + item.owner,
          'Namespace: ' + item.namespace,
          'License metadata: ' + item.licenseId + ' · ' + item.licenseVersion,
          'License rights: ' + item.licenseStatus,
          'Access: ' + item.permissionStatus,
          'NO NOSE: ' + item.noNoseStatus,
          'NO NOSE review: ' + item.noNoseReason,
          'Category/tags: Not provided by M20',
          'Availability: ' + item.availabilityStatus,
          'Archive: ' + item.archiveStatus,
          'Compatibility: ' + item.compatibilityStatus,
          'Preview: ' + item.previewStatus
        ];
        for (let rowIndex = 0; rowIndex < rows.length; rowIndex++) {
          const row = rows[rowIndex];
          if (!appendChildren(meta, element(doc, 'p', '', row))) {
            setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
            return;
          }
        }
        if (!appendChildren(card, meta)) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
        const choose = element(doc, 'button', item.selectable ? 'primary' : 'small', 'Pilih');
        if (!setDomAttribute(choose, 'type', 'button')) return false;
        if (!item.selectable) {
          if (!setDomAttribute(choose, 'disabled', '') ||
              !setDomAttribute(choose, 'title', item.selectReason || 'M20 belum mengizinkan penggunaan aset ini.')) {
            setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
            return;
          }
        }
        if (!addListener(choose, 'click', () => {
          try {
            const reference = select(item);
            if (!callDataMethod(root, 'dispatchEvent', [new CustomEvent('framecraft:character-library-selection', { detail: reference })])) {
              throw libraryError('Host selection event dispatch is unavailable.', 'CHARACTER_LIBRARY_DOM');
            }
            setStatus('Referensi karakter disiapkan. Proyek dan DNA tidak diubah.');
          } catch (error) {
            setStatus(error.message);
          }
        })) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
        if (!appendChildren(card, choose)) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
        if (!appendChildren(list, card)) {
          setStatus('Character Library tidak dapat memperbarui tampilan karena metode DOM host tidak aman.');
          return;
        }
      }
    }

    for (let classIndex = 0; classIndex < SOURCE_CLASSES.length; classIndex++) {
      const sourceClass = SOURCE_CLASSES[classIndex];
      const button = element(doc, 'button', 'small', SOURCE_LABELS[sourceClass]);
      if (!setDomAttribute(button, 'type', 'button')) return false;
      if (!setDomAttribute(button, 'aria-pressed', stringValue(sourceClass === activeClass))) return false;
      const onTabClick = () => {
        activeClass = sourceClass;
        render();
      };
      if (!addListener(button, 'click', onTabClick)) return false;
      if (!appendChildren(tabs, button)) return false;
      arrayPush(tabButtons, { button, sourceClass });
    }
    const onSearchInput = () => {
      searchQuery = safeNativeStringProperty(search, 'value', 160);
      render();
    };
    if (!addListener(search, 'input', onSearchInput)) return false;
    if (!addListener(opener, 'click', () => {
      render();
      const showModal = safeDataMethod(dialog, 'showModal');
      if (showModal) {
        try {
          applyMethod(showModal, dialog, []);
          fallbackDialogMode = false;
          return;
        } catch (_) {
          // Native modal failure uses the accessible non-modal fallback.
        }
      }
      fallbackDialogMode = true;
      try {
        const setAttribute = safeDataMethod(dialog, 'setAttribute');
        if (setAttribute) applyMethod(setAttribute, dialog, ['open', '']);
      } catch (_) {
        // A host DOM that cannot expose a safe open-state method remains inert.
      }
      try {
        const focusClose = safeDataMethod(close, 'focus');
        if (focusClose) applyMethod(focusClose, close, []);
      } catch (_) {
        // Focus is best-effort in the non-modal fallback.
      }
    })) return false;

    // Commit only after every node and listener has been prepared off-document.
    // If a host append mutates and then throws, roll back attempted insertions in reverse order.
    const insertions = [
      { parent: headNode, child: style, append: appendHead, remove: removeHead },
      { parent: navSummary, child: opener, append: appendNavSummary, remove: removeNavSummary },
      { parent: bodyNode, child: dialog, append: appendBody, remove: removeBody }
    ];
    let attempted = 0;
    try {
      for (let insertionIndex = 0; insertionIndex < insertions.length; insertionIndex++) {
        const insertion = insertions[insertionIndex];
        // Include the current target: a host append can mutate before throwing.
        attempted = insertionIndex + 1;
        applyMethod(insertion.append, insertion.parent, [insertion.child]);
      }
    } catch (_) {
      let rollbackFailed = false;
      for (let rollbackIndex = attempted - 1; rollbackIndex >= 0; rollbackIndex--) {
        const insertion = insertions[rollbackIndex];
        try {
          if (!insertion.remove) throw new nativeError('Character Library: rollback is unavailable.');
          applyMethod(insertion.remove, insertion.parent, [insertion.child]);
        } catch (_) {
          // Continue attempting every inverse operation, but never permit a retry
          // after any rollback failure because the host DOM may now be partially mutated.
          rollbackFailed = true;
        }
      }
      if (rollbackFailed) mountBlocked = true;
      return false;
    }
    mounted = true;
    return true;
  }

  function mount(documentOverride) {
    try {
      return applyMethod(mountInternal, undefined, arguments);
    } catch (_) {
      // Any late host DOM factory/listener failure remains a contained, failed mount.
      return false;
    }
  }

  const api = freeze({
    version: 24,
    status: 'READ_ONLY_FAIL_CLOSED',
    sourceClasses: SOURCE_CLASSES,
    catalog,
    filter,
    emptyStateMessage,
    select,
    mount
  });

  // A hostile or partially initialized host DOM must not prevent the read-only API
  // from being published for non-DOM callers and diagnostics. Register the readiness
  // retry first, then attempt an immediate mount; this avoids reading readyState.
  try {
    const doc = safeNativeObjectProperty(root, 'document');
    if (doc) {
      const addEventListener = safeDataMethod(doc, 'addEventListener');
      if (addEventListener) {
        try {
          applyMethod(addEventListener, doc, ['DOMContentLoaded', () => mount(doc), { once: true }]);
        } catch (_) {
          // An unavailable readiness listener does not prevent an immediate safe attempt.
        }
      }
      mount(doc);
    }
  } catch (_) {
    // DOM bootstrap failures are fail-closed and do not abort API publication.
  }
  return api;
});
