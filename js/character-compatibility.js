(function (root, factory) {
  function readOwnGlobalData(key) {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(root, key);
      return descriptor && Object.getOwnPropertyDescriptor(descriptor, 'value') ? descriptor.value : undefined;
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
      if (Object.getOwnPropertyDescriptor(descriptor, 'value')) {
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
    Object.getOwnPropertyDescriptor(objectGlobalDescriptor, 'value') &&
    typeof objectGlobalDescriptor.value === 'function'
    ? objectGlobalDescriptor.value
    : null;
  const objectKeysDescriptor = objectConstructor &&
    Object.getOwnPropertyDescriptor(objectConstructor, 'keys');
  const capturedObjectKeys = objectKeysDescriptor &&
    Object.getOwnPropertyDescriptor(objectKeysDescriptor, 'value') &&
    typeof objectKeysDescriptor.value === 'function'
    ? objectKeysDescriptor.value
    : null;
  const reflectOwnKeysDescriptor = reflectObject &&
    Object.getOwnPropertyDescriptor(reflectObject, 'ownKeys');
  const capturedReflectOwnKeys = reflectOwnKeysDescriptor &&
    Object.getOwnPropertyDescriptor(reflectOwnKeysDescriptor, 'value') &&
    typeof reflectOwnKeysDescriptor.value === 'function'
    ? reflectOwnKeysDescriptor.value
    : null;

  // Pin the reflection and validation intrinsics used on untrusted records.
  // Host replacement after M24 initialization must not rewrite own-data checks,
  // prototype checks, type guards, canonical serialization, or snapshot freezing.
  function readOwnDataValue(owner, key) {
    try {
      const descriptor = Object.getOwnPropertyDescriptor(owner, key);
      return descriptor && Object.getOwnPropertyDescriptor(descriptor, 'value') ? descriptor.value : undefined;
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
    Object.getOwnPropertyDescriptor(objectPrototypeDescriptor, 'value')
    ? objectPrototypeDescriptor.value
    : null;
  const arrayConstructor = readOwnDataValue(root, 'Array');
  const numberConstructor = readOwnDataValue(root, 'Number');
  const jsonObject = readOwnDataValue(root, 'JSON');
  const functionConstructor = readOwnDataValue(root, 'Function');
  const functionPrototypeDescriptor = functionConstructor &&
    Object.getOwnPropertyDescriptor(functionConstructor, 'prototype');
  const functionPrototype = functionPrototypeDescriptor &&
    Object.getOwnPropertyDescriptor(functionPrototypeDescriptor, 'value')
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

  const arrayPrototype = readOwnDataValue(arrayConstructor, 'prototype');
  const stringConstructor = captureOwnDataFunction(root, 'String');
  const stringPrototype = readOwnDataValue(stringConstructor, 'prototype');
  const regexpConstructor = captureOwnDataFunction(root, 'RegExp');
  const regexpPrototype = readOwnDataValue(regexpConstructor, 'prototype');
  const mapConstructor = captureOwnDataFunction(root, 'Map');
  const mapPrototype = readOwnDataValue(mapConstructor, 'prototype');
  const setConstructor = captureOwnDataFunction(root, 'Set');
  const setPrototype = readOwnDataValue(setConstructor, 'prototype');
  const weakSetConstructor = captureOwnDataFunction(root, 'WeakSet');
  const weakSetPrototype = readOwnDataValue(weakSetConstructor, 'prototype');

  const capturedStringSlice = captureOwnDataFunction(stringPrototype, 'slice');
  const capturedStringTrim = captureOwnDataFunction(stringPrototype, 'trim');
  const capturedStringTrimEnd = captureOwnDataFunction(stringPrototype, 'trimEnd');
  const capturedStringCharCodeAt = captureOwnDataFunction(stringPrototype, 'charCodeAt');
  const capturedRegExpExec = captureOwnDataFunction(regexpPrototype, 'exec');
  const capturedMapHas = captureOwnDataFunction(mapPrototype, 'has');
  const capturedMapGet = captureOwnDataFunction(mapPrototype, 'get');
  const capturedMapSet = captureOwnDataFunction(mapPrototype, 'set');
  const capturedSetHas = captureOwnDataFunction(setPrototype, 'has');
  const capturedSetAdd = captureOwnDataFunction(setPrototype, 'add');
  const capturedWeakSetHas = captureOwnDataFunction(weakSetPrototype, 'has');
  const capturedWeakSetAdd = captureOwnDataFunction(weakSetPrototype, 'add');

  // Bootstrap source inspection through Function.prototype.call, not the
  // candidate Reflect.apply being authenticated. Runtime dispatch still uses
  // only the independently admitted native Reflect.apply reference.
  function bootstrapFunctionToString(value) {
    if (!capturedFunctionToString) throw new Error('Native Function.prototype.toString is unavailable.');
    return capturedFunctionToString.call(value);
  }

  function nativeFunctionSourceMatches(value, expectedName) {
    if (typeof value !== 'function') return false;
    try {
      return bootstrapFunctionToString(value) ===
        'function ' + expectedName + '() { [native code] }';
    } catch (_) {
      return false;
    }
  }

  // Check source before calling the descriptor candidate. A pre-load JavaScript
  // replacement for getOwnPropertyDescriptor is rejected before it is invoked.
  const nativeGetOwnPropertyDescriptor = (() => {
    if (!nativeFunctionSourceMatches(capturedGetOwnPropertyDescriptor, 'getOwnPropertyDescriptor')) {
      return null;
    }
    try {
      const name = capturedGetOwnPropertyDescriptor(capturedGetOwnPropertyDescriptor, 'name');
      const length = capturedGetOwnPropertyDescriptor(capturedGetOwnPropertyDescriptor, 'length');
      return name && name.value === 'getOwnPropertyDescriptor' &&
        length && length.value === 2 ? capturedGetOwnPropertyDescriptor : null;
    } catch (_) {
      return null;
    }
  })();

  function isNativeFunction(value, expectedName, expectedLength) {
    if (!nativeGetOwnPropertyDescriptor ||
        !nativeFunctionSourceMatches(value, expectedName)) return false;
    try {
      const name = nativeGetOwnPropertyDescriptor(value, 'name');
      const length = nativeGetOwnPropertyDescriptor(value, 'length');
      return name && name.value === expectedName &&
        length && length.value === expectedLength;
    } catch (_) {
      return false;
    }
  }

  const nativeReflectApply = isNativeFunction(capturedReflectApply, 'apply', 3)
    ? capturedReflectApply : null;
  const nativeFunctionToString = isNativeFunction(capturedFunctionToString, 'toString', 0)
    ? capturedFunctionToString : null;

  const nativeObjectConstructor = isNativeFunction(objectConstructor, 'Object', 1)
    ? objectConstructor : null;
  const nativeObjectPrototype = nativeObjectConstructor ? objectPrototype : null;
  const nativeObjectGetOwnPropertyDescriptor = nativeObjectConstructor ? nativeGetOwnPropertyDescriptor : null;
  const nativeObjectHasOwn = nativeObjectConstructor && isNativeFunction(capturedHasOwn, 'hasOwn', 2)
    ? capturedHasOwn : null;
  const nativeObjectGetPrototypeOf = nativeObjectConstructor && isNativeFunction(capturedGetPrototypeOf, 'getPrototypeOf', 1)
    ? capturedGetPrototypeOf : null;
  const nativeObjectGetOwnPropertyNames = nativeObjectConstructor && isNativeFunction(capturedGetOwnPropertyNames, 'getOwnPropertyNames', 1)
    ? capturedGetOwnPropertyNames : null;
  const nativeObjectGetOwnPropertySymbols = nativeObjectConstructor && isNativeFunction(capturedGetOwnPropertySymbols, 'getOwnPropertySymbols', 1)
    ? capturedGetOwnPropertySymbols : null;
  const nativeObjectDefineProperty = nativeObjectConstructor && isNativeFunction(capturedDefineProperty, 'defineProperty', 3)
    ? capturedDefineProperty : null;
  const nativeObjectCreate = nativeObjectConstructor && isNativeFunction(capturedCreate, 'create', 2)
    ? capturedCreate : null;
  const nativeObjectFreeze = nativeObjectConstructor && isNativeFunction(capturedFreeze, 'freeze', 1)
    ? capturedFreeze : null;

  const nativeArrayConstructor = isNativeFunction(arrayConstructor, 'Array', 1)
    ? arrayConstructor : null;
  const nativeArrayIsArray = nativeArrayConstructor && isNativeFunction(capturedArrayIsArray, 'isArray', 1)
    ? capturedArrayIsArray : null;
  const nativeNumberConstructor = isNativeFunction(numberConstructor, 'Number', 1)
    ? numberConstructor : null;
  const nativeNumberIsFinite = nativeNumberConstructor && isNativeFunction(capturedNumberIsFinite, 'isFinite', 1)
    ? capturedNumberIsFinite : null;
  const nativeNumberIsInteger = nativeNumberConstructor && isNativeFunction(capturedNumberIsInteger, 'isInteger', 1)
    ? capturedNumberIsInteger : null;
  const nativeNumberIsSafeInteger = nativeNumberConstructor && isNativeFunction(capturedNumberIsSafeInteger, 'isSafeInteger', 1)
    ? capturedNumberIsSafeInteger : null;
  const nativeJSONStringify = isNativeFunction(capturedJSONStringify, 'stringify', 3)
    ? capturedJSONStringify : null;

  const nativeStringConstructor = isNativeFunction(stringConstructor, 'String', 1)
    ? stringConstructor : null;
  const nativeStringSlice = nativeStringConstructor && isNativeFunction(capturedStringSlice, 'slice', 2)
    ? capturedStringSlice : null;
  const nativeStringTrim = nativeStringConstructor && isNativeFunction(capturedStringTrim, 'trim', 0)
    ? capturedStringTrim : null;
  const nativeStringTrimEnd = nativeStringConstructor && isNativeFunction(capturedStringTrimEnd, 'trimEnd', 0)
    ? capturedStringTrimEnd : null;
  const nativeStringCharCodeAt = nativeStringConstructor && isNativeFunction(capturedStringCharCodeAt, 'charCodeAt', 1)
    ? capturedStringCharCodeAt : null;

  const nativeRegExpConstructor = isNativeFunction(regexpConstructor, 'RegExp', 2)
    ? regexpConstructor : null;
  const nativeRegExpExec = nativeRegExpConstructor && isNativeFunction(capturedRegExpExec, 'exec', 1)
    ? capturedRegExpExec : null;

  const nativeMapConstructor = isNativeFunction(mapConstructor, 'Map', 0) ? mapConstructor : null;
  const nativeSetConstructor = isNativeFunction(setConstructor, 'Set', 0) ? setConstructor : null;
  const nativeWeakSetConstructor = isNativeFunction(weakSetConstructor, 'WeakSet', 0) ? weakSetConstructor : null;
  const nativeMapHas = isNativeFunction(capturedMapHas, 'has', 1) ? capturedMapHas : null;
  const nativeMapGet = isNativeFunction(capturedMapGet, 'get', 1) ? capturedMapGet : null;
  const nativeMapSet = isNativeFunction(capturedMapSet, 'set', 2) ? capturedMapSet : null;
  const nativeSetHas = isNativeFunction(capturedSetHas, 'has', 1) ? capturedSetHas : null;
  const nativeSetAdd = isNativeFunction(capturedSetAdd, 'add', 1) ? capturedSetAdd : null;
  const nativeWeakSetHas = isNativeFunction(capturedWeakSetHas, 'has', 1) ? capturedWeakSetHas : null;
  const nativeWeakSetAdd = isNativeFunction(capturedWeakSetAdd, 'add', 1) ? capturedWeakSetAdd : null;
  const nativeObjectKeys = nativeObjectConstructor && isNativeFunction(capturedObjectKeys, 'keys', 1)
    ? capturedObjectKeys : null;
  const nativeReflectOwnKeys = isNativeFunction(capturedReflectOwnKeys, 'ownKeys', 1)
    ? capturedReflectOwnKeys : null;

  function getOwnPropertyDescriptor(value, key) {
    if (!nativeObjectGetOwnPropertyDescriptor) throw new Error('Native Object.getOwnPropertyDescriptor is unavailable.');
    return nativeObjectGetOwnPropertyDescriptor(value, key);
  }

  function hasOwn(value, key) {
    if (!nativeObjectHasOwn) throw new Error('Native Object.hasOwn is unavailable.');
    return nativeObjectHasOwn(value, key);
  }

  function getPrototypeOf(value) {
    if (!nativeObjectGetPrototypeOf) throw new Error('Native Object.getPrototypeOf is unavailable.');
    return nativeObjectGetPrototypeOf(value);
  }

  function getOwnPropertyNames(value) {
    if (!nativeObjectGetOwnPropertyNames) throw new Error('Native Object.getOwnPropertyNames is unavailable.');
    return nativeObjectGetOwnPropertyNames(value);
  }

  function getOwnPropertySymbols(value) {
    if (!nativeObjectGetOwnPropertySymbols) throw new Error('Native Object.getOwnPropertySymbols is unavailable.');
    return nativeObjectGetOwnPropertySymbols(value);
  }

  function defineProperty(value, key, descriptor) {
    if (!nativeObjectDefineProperty) throw new Error('Native Object.defineProperty is unavailable.');
    return nativeObjectDefineProperty(value, key, descriptor);
  }

  function createObject(prototype) {
    if (!nativeObjectCreate) throw new Error('Native Object.create is unavailable.');
    return nativeObjectCreate(prototype);
  }

  function freezeObject(value) {
    if (!nativeObjectFreeze) throw new Error('Native Object.freeze is unavailable.');
    return nativeObjectFreeze(value);
  }

  function isArray(value) {
    if (!nativeArrayIsArray) throw new Error('Native Array.isArray is unavailable.');
    return nativeArrayIsArray(value);
  }

  function isFiniteNumber(value) {
    if (!nativeNumberIsFinite) throw new Error('Native Number.isFinite is unavailable.');
    return nativeNumberIsFinite(value);
  }

  function isInteger(value) {
    if (!nativeNumberIsInteger) throw new Error('Native Number.isInteger is unavailable.');
    return nativeNumberIsInteger(value);
  }

  function isSafeInteger(value) {
    if (!nativeNumberIsSafeInteger) throw new Error('Native Number.isSafeInteger is unavailable.');
    return nativeNumberIsSafeInteger(value);
  }

  function encodeJSONPrimitive(value) {
    const encoded = nativeJSONStringify(value);
    if (typeof encoded !== 'string') {
      throw new Error('A canonical JSON primitive could not be encoded.');
    }
    return encoded;
  }

  // Serialize only the bounded descriptor snapshots built by M24. Native
  // JSON.stringify performs an inherited "toJSON" lookup on arrays, which
  // would execute host-added accessors/functions even after the input has
  // been copied into fresh arrays. This traversal reads own data descriptors
  // only and uses native JSON.stringify solely for primitive token escaping.
  function serializeJSONSnapshot(value, state, depth) {
    if (depth > 8 || ++state.nodes > 2048) {
      throw new Error('The canonical JSON snapshot exceeds M24 serialization bounds.');
    }
    if (value === null) return 'null';
    if (typeof value === 'string') return encodeJSONPrimitive(value);
    if (typeof value === 'boolean') return value ? 'true' : 'false';
    if (typeof value === 'number') {
      if (!isFiniteNumber(value)) throw new Error('A non-finite JSON number was rejected.');
      return encodeJSONPrimitive(value);
    }
    if (!value || typeof value !== 'object') {
      throw new Error('A non-JSON value was rejected during canonical serialization.');
    }

    if (isArray(value)) {
      const lengthDescriptor = getOwnPropertyDescriptor(value, 'length');
      if (!lengthDescriptor || !hasOwn(lengthDescriptor, 'value') ||
          !isInteger(lengthDescriptor.value) || lengthDescriptor.value < 0 ||
          lengthDescriptor.value > 2048) {
        throw new Error('A non-canonical JSON array length was rejected.');
      }
      const length = lengthDescriptor.value;
      const keys = reflectOwnKeys(value);
      if (keys.length !== length + 1 || arraySome(keys, key => typeof key !== 'string')) {
        throw new Error('A sparse or extended JSON array was rejected.');
      }
      let result = '[';
      for (let index = 0; index < length; index++) {
        const descriptor = getOwnPropertyDescriptor(value, stringFrom(index));
        if (!descriptor || descriptor.enumerable !== true || !hasOwn(descriptor, 'value')) {
          throw new Error('A non-data JSON array entry was rejected.');
        }
        if (index) result += ',';
        result += serializeJSONSnapshot(descriptor.value, state, depth + 1);
      }
      return result + ']';
    }

    if (getPrototypeOf(value) !== null) {
      throw new Error('A non-snapshot JSON object prototype was rejected.');
    }
    const keys = reflectOwnKeys(value);
    if (keys.length > 128 || arraySome(keys, key => typeof key !== 'string')) {
      throw new Error('A non-canonical JSON object key set was rejected.');
    }
    let result = '{';
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index];
      const descriptor = getOwnPropertyDescriptor(value, key);
      if (!descriptor || descriptor.enumerable !== true || !hasOwn(descriptor, 'value')) {
        throw new Error('A non-data JSON object property was rejected.');
      }
      const encodedKey = encodeJSONPrimitive(key);
      if (index) result += ',';
      result += encodedKey + ':' + serializeJSONSnapshot(descriptor.value, state, depth + 1);
    }
    return result + '}';
  }

  function stringifyJSON(value) {
    if (!nativeJSONStringify) throw new Error('Native JSON.stringify is unavailable.');
    return serializeJSONSnapshot(value, { nodes: 0 }, 0);
  }

  function functionToString(value) {
    if (!nativeFunctionToString) throw new Error('Native Function.prototype.toString is unavailable.');
    return applyCaptured(nativeFunctionToString, value, []);
  }

  function invokeCaptured(method, receiver, args, label) {
    if (!method) throw new Error('Native ' + label + ' is unavailable.');
    return applyCaptured(method, receiver, args);
  }

  function arrayIncludes(value, item) {
    for (let index = 0; index < value.length; index++) {
      const candidate = value[index];
      if (candidate === item || (candidate !== candidate && item !== item)) return true;
    }
    return false;
  }

  function arrayMap(value, callback) {
    const result = [];
    for (let index = 0; index < value.length; index++) {
      const key = stringFrom(index);
      if (hasOwn(value, key)) arrayPush(result, callback(value[index], index, value));
    }
    return result;
  }

  function arrayFilter(value, callback) {
    const result = [];
    for (let index = 0; index < value.length; index++) {
      const key = stringFrom(index);
      if (hasOwn(value, key) && callback(value[index], index, value)) {
        arrayPush(result, value[index]);
      }
    }
    return result;
  }

  function arraySlice(value, start, end) {
    const length = value.length;
    let from = typeof start === 'number' ? start : 0;
    let to = typeof end === 'number' ? end : length;
    if (from < 0) from = length + from;
    if (to < 0) to = length + to;
    if (from < 0) from = 0;
    if (to < 0) to = 0;
    if (from > length) from = length;
    if (to > length) to = length;
    const result = [];
    for (let index = from; index < to; index++) {
      const key = stringFrom(index);
      if (hasOwn(value, key)) arrayPush(result, value[index]);
    }
    return result;
  }

  function arrayJoin(value, separator) {
    const joiner = separator === undefined ? ',' :
      (typeof separator === 'string' ? separator : stringFrom(separator));
    let result = '';
    for (let index = 0; index < value.length; index++) {
      if (index) result += joiner;
      const item = value[index];
      if (item === null || item === undefined) continue;
      if (typeof item === 'string' || typeof item === 'number' || typeof item === 'boolean') result += item;
    }
    return result;
  }

  function arraySome(value, callback) {
    for (let index = 0; index < value.length; index++) {
      if (callback(value[index], index, value)) return true;
    }
    return false;
  }

  function arrayEvery(value, callback) {
    for (let index = 0; index < value.length; index++) {
      if (!callback(value[index], index, value)) return false;
    }
    return true;
  }

  function arraySort(value) {
    // Property-name arrays are bounded and dense; insertion sort avoids mutable sort hooks.
    for (let index = 1; index < value.length; index++) {
      const current = value[index];
      let cursor = index - 1;
      while (cursor >= 0 && value[cursor] > current) {
        value[cursor + 1] = value[cursor];
        cursor--;
      }
      value[cursor + 1] = current;
    }
    return value;
  }

  const MAX_PLAIN_OBJECT_PROTOTYPE_KEYS = 64;

  // Cross-realm built-ins are distinct function objects, so compare their
  // native source/name/arity through the already trusted bootstrap dispatcher.
  function nativePrototypeFunctionMatches(value, expected, expectedFunctionName) {
    if (typeof value !== 'function' || typeof expected !== 'function' ||
        typeof expectedFunctionName !== 'string' || !expectedFunctionName) return false;
    try {
      const expectedName = getOwnPropertyDescriptor(expected, 'name');
      const expectedLength = getOwnPropertyDescriptor(expected, 'length');
      if (!expectedName || !hasOwn(expectedName, 'value') ||
          !expectedLength || !hasOwn(expectedLength, 'value')) return false;
      const length = expectedLength.value;
      if (expectedName.value !== expectedFunctionName ||
          typeof length !== 'number' || length < 0 || length > 64 || length % 1 !== 0) return false;
      const actualName = getOwnPropertyDescriptor(value, 'name');
      const actualLength = getOwnPropertyDescriptor(value, 'length');
      if (!actualName || !hasOwn(actualName, 'value') ||
          !actualLength || !hasOwn(actualLength, 'value') ||
          actualName.value !== expectedFunctionName || actualLength.value !== length) return false;
      const expectedSource = functionToString(expected);
      const actualSource = functionToString(value);
      const nativePrefix = 'function ' + expectedFunctionName + '(';
      const nativeSuffix = ' { [native code] }';
      return actualSource === expectedSource &&
        stringSlice(expectedSource, 0, nativePrefix.length) === nativePrefix &&
        stringSlice(expectedSource, -nativeSuffix.length) === nativeSuffix;
    } catch (_) {
      return false;
    }
  }

  function nativePrototypeDescriptorMatches(actual, expected, propertyName) {
    if (!actual || !expected ||
        actual.enumerable !== expected.enumerable ||
        actual.configurable !== expected.configurable) return false;

    const actualData = hasOwn(actual, 'value');
    const expectedData = hasOwn(expected, 'value');
    if (actualData !== expectedData) return false;
    if (expectedData) {
      if (actual.writable !== expected.writable) return false;
      if (typeof expected.value === 'function') {
        const expectedFunctionName = propertyName === 'constructor' ? 'Object' : propertyName;
        return nativePrototypeFunctionMatches(actual.value, expected.value, expectedFunctionName);
      }
      return actual.value === expected.value;
    }

    if (expected.get === undefined) {
      if (actual.get !== undefined) return false;
    } else if (!nativePrototypeFunctionMatches(actual.get, expected.get, 'get ' + propertyName)) {
      return false;
    }
    if (expected.set === undefined) {
      if (actual.set !== undefined) return false;
    } else if (!nativePrototypeFunctionMatches(actual.set, expected.set, 'set ' + propertyName)) {
      return false;
    }
    return true;
  }

  // Name-only matching admits polluted built-ins with the same key set.
  // Require each local/foreign own descriptor to retain the native shape.
  function hasOnlyIgnoredToJSONAccessor(prototype) {
    try {
      const descriptor = getOwnPropertyDescriptor(prototype, 'toJSON');
      return !descriptor || (
        !hasOwn(descriptor, 'value') &&
        descriptor.enumerable === false &&
        descriptor.configurable === true &&
        typeof descriptor.get === 'function' &&
        descriptor.set === undefined
      );
    } catch (_) {
      return false;
    }
  }

  // The bounded serializer never performs inherited toJSON lookup. Permit only
  // a configurable, non-enumerable getter-only toJSON accessor on Object.prototype;
  // every other native prototype key and descriptor remains strictly checked.
  function matchesNativeObjectPrototype(prototype) {
    if (prototype === null) return true;
    if (!nativeObjectPrototype || !prototype || typeof prototype !== 'object') return false;
    if (getPrototypeOf(prototype) !== null ||
        getOwnPropertySymbols(prototype).length !== 0 ||
        !hasOnlyIgnoredToJSONAccessor(nativeObjectPrototype) ||
        !hasOnlyIgnoredToJSONAccessor(prototype)) return false;

    const expectedNames = arrayFilter(
      getOwnPropertyNames(nativeObjectPrototype),
      name => name !== 'toJSON'
    );
    if (expectedNames.length > MAX_PLAIN_OBJECT_PROTOTYPE_KEYS) return false;
    const actualNames = arrayFilter(
      getOwnPropertyNames(prototype),
      name => name !== 'toJSON'
    );
    if (actualNames.length > MAX_PLAIN_OBJECT_PROTOTYPE_KEYS ||
        actualNames.length !== expectedNames.length) return false;

    const sortedActualNames = arraySort(actualNames);
    const sortedExpectedNames = arraySort(expectedNames);
    if (!arrayEvery(sortedActualNames, (name, index) => name === sortedExpectedNames[index])) {
      return false;
    }

    for (let index = 0; index < sortedExpectedNames.length; index++) {
      const name = sortedExpectedNames[index];
      const expected = getOwnPropertyDescriptor(nativeObjectPrototype, name);
      const actual = getOwnPropertyDescriptor(prototype, name);
      if (!nativePrototypeDescriptorMatches(actual, expected, name)) return false;
    }

    const constructor = getOwnPropertyDescriptor(prototype, 'constructor');
    return !!(constructor && !constructor.enumerable && hasOwn(constructor, 'value') &&
      isNativeObjectConstructor(constructor.value, prototype));
  }

  function arrayPush(value, item) {
    const index = value.length;
    defineProperty(value, stringFrom(index), {
      configurable: true,
      enumerable: true,
      writable: true,
      value: item
    });
    return index + 1;
  }

  function stringSlice(value, start, end) {
    if (!nativeReflectApply || !nativeStringSlice) return '';
    return invokeCaptured(nativeStringSlice, value, [start, end], 'String.prototype.slice');
  }

  function stringTrim(value) {
    if (!nativeReflectApply || !nativeStringTrim) return '';
    return invokeCaptured(nativeStringTrim, value, [], 'String.prototype.trim');
  }

  function stringTrimEnd(value) {
    if (!nativeReflectApply || !nativeStringTrimEnd) return '';
    return invokeCaptured(nativeStringTrimEnd, value, [], 'String.prototype.trimEnd');
  }

  function stringCharCodeAt(value, index) {
    if (!nativeReflectApply || !nativeStringCharCodeAt) return -1;
    return invokeCaptured(nativeStringCharCodeAt, value, [index], 'String.prototype.charCodeAt');
  }

  function stringFrom(value) {
    if (!nativeStringConstructor) throw new Error('Native String is unavailable.');
    return nativeStringConstructor(value);
  }

  function regexpTest(expression, value) {
    if (!nativeReflectApply || !nativeRegExpExec) {
      throw new Error('Native RegExp dispatch is unavailable or untrusted.');
    }
    return invokeCaptured(nativeRegExpExec, expression, [value], 'RegExp.prototype.exec') !== null;
  }

  function createMap() {
    if (!nativeMapConstructor || !nativeMapHas || !nativeMapGet || !nativeMapSet) {
      throw new Error('Native Map constructor/methods are unavailable.');
    }
    return new nativeMapConstructor();
  }

  function createSet() {
    if (!nativeSetConstructor || !nativeSetHas || !nativeSetAdd) {
      throw new Error('Native Set constructor/methods are unavailable.');
    }
    return new nativeSetConstructor();
  }

  function createWeakSet() {
    if (!nativeWeakSetConstructor || !nativeWeakSetHas || !nativeWeakSetAdd) {
      throw new Error('Native WeakSet constructor/methods are unavailable.');
    }
    return new nativeWeakSetConstructor();
  }

  function mapHas(value, key) {
    return invokeCaptured(nativeMapHas, value, [key], 'Map.prototype.has');
  }

  function mapGet(value, key) {
    return invokeCaptured(nativeMapGet, value, [key], 'Map.prototype.get');
  }

  function mapSet(value, key, item) {
    return invokeCaptured(nativeMapSet, value, [key, item], 'Map.prototype.set');
  }

  function setHas(value, item) {
    return invokeCaptured(nativeSetHas, value, [item], 'Set.prototype.has');
  }

  function setAdd(value, item) {
    return invokeCaptured(nativeSetAdd, value, [item], 'Set.prototype.add');
  }

  function weakSetHas(value, item) {
    return invokeCaptured(nativeWeakSetHas, value, [item], 'WeakSet.prototype.has');
  }

  function weakSetAdd(value, item) {
    return invokeCaptured(nativeWeakSetAdd, value, [item], 'WeakSet.prototype.add');
  }

  function applyCaptured(target, receiver, args) {
    if (!nativeReflectApply) throw new Error('Native Reflect.apply is unavailable.');
    return nativeReflectApply(target, receiver, args);
  }

  function objectKeys(value) {
    if (nativeObjectKeys) {
      return nativeReflectApply
        ? applyCaptured(nativeObjectKeys, objectConstructor, [value])
        : nativeObjectKeys(value);
    }
    if (!nativeReflectOwnKeys) throw new Error('Native Object.keys and Reflect.ownKeys are unavailable.');
    const keys = nativeReflectApply
      ? applyCaptured(nativeReflectOwnKeys, reflectObject, [value])
      : nativeReflectOwnKeys(value);
    const result = [];
    for (let index = 0; index < keys.length; index++) {
      const key = keys[index];
      if (typeof key !== 'string') continue;
      const descriptor = getOwnPropertyDescriptor(value, key);
      if (descriptor && descriptor.enumerable) arrayPush(result, key);
    }
    return result;
  }

  function reflectOwnKeys(value) {
    if (!nativeReflectOwnKeys) throw new Error('Native Reflect.ownKeys is unavailable or untrusted.');
    return nativeReflectApply
      ? applyCaptured(nativeReflectOwnKeys, reflectObject, [value])
      : nativeReflectOwnKeys(value);
  }

  const MAX_DOM_PROTOTYPE_DEPTH = 32;
  let mounted = false;
  let panelDocument = null;
  let panelStatus = null;
  let panelDetail = null;
  let panelTestAdapter = false;

  // Host DOM integration is observational only. Resolve methods as data
  // descriptors and never execute custom accessors on Window/Document/Element.
  function nativeHostMethodLength(name) {
    switch (name) {
      case 'querySelector':
      case 'getElementById':
      case 'createElement':
      case 'createTextNode':
      case 'append':
        return 1;
      case 'addEventListener':
      case 'setAttribute':
        return 2;
      case 'replaceChildren':
        return 0;
      default:
        return -1;
    }
  }

  function nativeHostMethodMatches(value, name) {
    const expectedLength = nativeHostMethodLength(name);
    if (expectedLength < 0 || typeof value !== 'function') return false;
    try {
      const nameDescriptor = getOwnPropertyDescriptor(value, 'name');
      const lengthDescriptor = getOwnPropertyDescriptor(value, 'length');
      if (!nameDescriptor || !hasOwn(nameDescriptor, 'value') ||
          nameDescriptor.value !== name ||
          !lengthDescriptor || !hasOwn(lengthDescriptor, 'value') ||
          lengthDescriptor.value !== expectedLength) return false;
      return functionToString(value) === 'function ' + name + '() { [native code] }';
    } catch (_) {
      return false;
    }
  }

  function safeDataMethod(target, name, allowTestAdapter = false) {
    try {
      let current = target;
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if (typeof current !== 'object' && typeof current !== 'function') return null;
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          if (!hasOwn(descriptor, 'value') || typeof descriptor.value !== 'function') return null;
          if (!allowTestAdapter && !nativeHostMethodMatches(descriptor.value, name)) return null;
          return descriptor.value;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      return null;
    }
    return null;
  }


  function isIsolatedModuleAdapter() {
    try {
      const moduleDescriptor = getOwnPropertyDescriptor(root, 'module');
      if (!moduleDescriptor || !hasOwn(moduleDescriptor, 'value')) return false;
      const moduleValue = moduleDescriptor.value;
      if (!moduleValue || (typeof moduleValue !== 'object' && typeof moduleValue !== 'function')) {
        return false;
      }
      const exportsDescriptor = getOwnPropertyDescriptor(moduleValue, 'exports');
      return !!(exportsDescriptor && hasOwn(exportsDescriptor, 'value') && exportsDescriptor.value === api);
    } catch (_) {
      return false;
    }
  }

  // Window.document may be an inherited native Web IDL getter. Accept only
  // that native accessor shape; own/custom accessors are never evaluated.
  function safeNativeObjectProperty(target, name) {
    try {
      let current = target;
      for (let depth = 0; current !== null && depth < MAX_DOM_PROTOTYPE_DEPTH; depth++) {
        if (typeof current !== 'object' && typeof current !== 'function') return null;
        const descriptor = getOwnPropertyDescriptor(current, name);
        if (descriptor) {
          if (hasOwn(descriptor, 'value')) {
            const value = descriptor.value;
            return value && typeof value === 'object' ? value : null;
          }
          if (current === target || typeof descriptor.get !== 'function') return null;
          const getterName = getOwnPropertyDescriptor(descriptor.get, 'name');
          const getterLength = getOwnPropertyDescriptor(descriptor.get, 'length');
          if (!getterName || !hasOwn(getterName, 'value') ||
              getterName.value !== 'get ' + name ||
              !getterLength || !hasOwn(getterLength, 'value') ||
              getterLength.value !== 0) return null;
          const getterSource = functionToString(descriptor.get);
          const prefix = 'function get ' + name + '(';
          const suffix = ' { [native code] }';
          if (stringSlice(getterSource, 0, prefix.length) !== prefix ||
              stringSlice(getterSource, -suffix.length) !== suffix) return null;
          const value = applyCaptured(descriptor.get, target, []);
          return value && typeof value === 'object' ? value : null;
        }
        current = getPrototypeOf(current);
      }
    } catch (_) {
      return null;
    }
    return null;
  }

  function setDomAttribute(target, name, value, allowTestAdapter) {
    try {
      const method = safeDataMethod(target, 'setAttribute', allowTestAdapter);
      if (!method) return false;
      applyCaptured(method, target, [name, stringFrom(value)]);
      return true;
    } catch (_) {
      return false;
    }
  }

  function appendChildren(target, allowTestAdapter, ...children) {
    try {
      const method = safeDataMethod(target, 'append', allowTestAdapter);
      if (!method) return false;
      applyCaptured(method, target, children);
      return true;
    } catch (_) {
      return false;
    }
  }

  function setNodeText(doc, target, value, allowTestAdapter) {
    try {
      const text = stringFrom(value);
      const own = getOwnPropertyDescriptor(target, 'textContent');
      if (own) {
        if (!hasOwn(own, 'value') || own.writable !== true) return false;
        defineProperty(target, 'textContent', {
          configurable: own.configurable,
          enumerable: own.enumerable,
          writable: true,
          value: text
        });
        return true;
      }
      const createTextNode = safeDataMethod(doc, 'createTextNode', allowTestAdapter);
      const replaceChildren = safeDataMethod(target, 'replaceChildren', allowTestAdapter);
      if (!createTextNode || !replaceChildren) return false;
      const textNode = applyCaptured(createTextNode, doc, [text]);
      applyCaptured(replaceChildren, target, [textNode]);
      return true;
    } catch (_) {
      return false;
    }
  }

  function setPanelText(statusText, detailText) {
    if (!panelDocument || !panelStatus || !panelDetail) return false;
    return setNodeText(panelDocument, panelStatus, statusText, panelTestAdapter) &&
      setNodeText(panelDocument, panelDetail, detailText, panelTestAdapter);
  }

  function createFreezeTracker() {
    if (!nativeReflectApply) return { weak: null, list: [] };
    try {
      return { weak: createWeakSet(), list: null };
    } catch (_) {
      // If WeakSet was replaced before M24 initialization, do not invoke it.
      // The bounded M24 output graph can still be frozen with local identity tracking.
      return { weak: null, list: [] };
    }
  }

  function freeze(value, seen = createFreezeTracker()) {
    if (!value || typeof value !== 'object') return value;
    if (seen.weak) {
      if (weakSetHas(seen.weak, value)) return value;
      weakSetAdd(seen.weak, value);
    } else {
      for (let index = 0; index < seen.list.length; index++) {
        if (seen.list[index] === value) return value;
      }
      arrayPush(seen.list, value);
    }
    const keys = objectKeys(value);
    for (let index = 0; index < keys.length; index++) {
      freeze(value[keys[index]], seen);
    }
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
    return arrayIncludes(['resolved', 'missing', 'restricted', 'unavailable'], status)
      ? status
      : 'unavailable';
  }

  const UNSAFE_DISPLAY_CHARACTERS =
    /[\p{Cf}\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028\u2029\u202a-\u202e\u2060-\u206f\ufeff]/u;

  function boundedDiagnosticText(value, limit = 512) {
    if (!nativeReflectApply || !nativeRegExpExec || typeof value !== 'string' || !value) return null;
    let result = stringSlice(value, 0, limit);
    if (regexpTest(UNSAFE_DISPLAY_CHARACTERS, result) || boundedUtf8Bytes(result, 2048) < 0) return null;
    let truncated = result.length < value.length;
    if (regexpTest(/[\uD800-\uDBFF]$/, result)) {
      result = stringSlice(result, 0, -1);
      truncated = true;
    }
    return result + (truncated ? '…' : '');
  }

  function m23DiagnosticCatalogDispatchIsSafe() {
    if (!nativeWeakSetAdd || !nativeObjectFreeze) return false;
    try {
      const globalObject = getOwnPropertyDescriptor(root, 'Object');
      const objectFreeze = getOwnPropertyDescriptor(objectConstructor, 'freeze');
      const weakSetAdd = getOwnPropertyDescriptor(weakSetPrototype, 'add');
      return !!(globalObject && hasOwn(globalObject, 'value') &&
        globalObject.value === objectConstructor &&
        objectFreeze && hasOwn(objectFreeze, 'value') &&
        objectFreeze.value === nativeObjectFreeze &&
        weakSetAdd && hasOwn(weakSetAdd, 'value') &&
        weakSetAdd.value === nativeWeakSetAdd);
    } catch (_) {
      return false;
    }
  }

  function selectionAvailability() {
    let snapshot = null;
    try {
      const catalog = ownEnumerableDataValue(library, 'catalog');
      // M23 catalog(null) dynamically calls Object.freeze and WeakSet.add.
      // Recheck both live descriptors before crossing into that diagnostic-only
      // dependency; captured M24 references alone do not protect M23's lookups.
      if (typeof catalog === 'function' && m23DiagnosticCatalogDispatchIsSafe()) {
        snapshot = applyCaptured(catalog, library, [null]);
      }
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
        !arrayIncludes(['official', 'personal', 'owned_marketplace'], snapshot.sourceClass) ||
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
      // M17 declares STYLE_PROFILES as a top-level lexical binding inside the
      // Framecraft private scope. A same-named globalThis/window property is not
      // that catalog and must never be accepted as a substitute.
      if (own) return undefined;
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
    if (!nativeReflectApply || !nativeRegExpExec || typeof value !== 'string' || value.length > 96 ||
        regexpTest(UNSAFE_DISPLAY_CHARACTERS, value) || regexpTest(/[<>]/, value) ||
        boundedUtf8Bytes(value, 384) < 0) return null;
    const label = stringTrim(value);
    if (!label || regexpTest(/(?:https?:|javascript:|data:|file:|blob:)/i, label)) return null;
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
      arrayPush(reasons, 'A canonical versioned M17 style reference was not supplied or did not validate.');
    } else {
      arrayPush(reasons, 'M17 style profiles do not publish a ratified character-rig compatibility mapping for M24.');
    }
    if (!engine) arrayPush(reasons, 'A bounded engine/runtime target was not supplied.');
    arrayPush(reasons, 'M20 compatibility registry is unavailable; rig/dependency compatibility cannot be inferred.');
    if (referenceResolution === 'missing') {
      arrayPush(reasons, 'M20 exact-version project-reference resolution reports the pinned asset missing; the original pin remains unchanged.');
    } else if (referenceResolution === 'restricted') {
      arrayPush(reasons, 'M20 exact-version project-reference resolution is restricted; the original pin remains unchanged.');
    } else if (referenceResolution !== 'resolved') {
      arrayPush(reasons, 'M20 exact-version project-reference resolution is unavailable; the pinned asset cannot be verified as present.');
    }
    arrayPush(reasons, selection.reason);
    arrayPush(reasons, 'M11 exposes runtime source code, not a trusted engine-capability registry for this assessment.');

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
    const pinnedVersions = createMap();
    const characterRefs = contract.characterRefs;
    for (let referenceIndex = 0; referenceIndex < characterRefs.length; referenceIndex++) {
      const reference = characterRefs[referenceIndex];
      if (!reference || typeof reference !== 'object' || isArray(reference) ||
          objectKeys(reference).length !== 9 ||
          reference.format !== 'framecraft.character-ref' || reference.schemaVersion !== 1 ||
          typeof reference.id !== 'string' || !reference.id ||
          !isSafeInteger(reference.assetVersion) || reference.assetVersion < 1 ||
          mapHas(pinnedVersions, reference.id)) {
        return false;
      }
      try {
        canonicalReferenceSnapshot(reference, 'project character reference');
      } catch (_) {
        return false;
      }
      mapSet(pinnedVersions, reference.id, reference.assetVersion);
    }

    const pairKeys = createSet();
    const characterStylePairs = contract.characterStylePairs;
    for (let pairIndex = 0; pairIndex < characterStylePairs.length; pairIndex++) {
      const pair = characterStylePairs[pairIndex];
      if (!pair || typeof pair !== 'object' || isArray(pair) ||
          objectKeys(pair).length !== 5 ||
          pair.format !== 'framecraft.character-style-pair' || pair.schemaVersion !== 1 ||
          typeof pair.characterId !== 'string' || !pair.characterId ||
          !isSafeInteger(pair.assetVersion) || pair.assetVersion < 1 ||
          mapGet(pinnedVersions, pair.characterId) !== pair.assetVersion ||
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
      if (setHas(pairKeys, key)) return false;
      setAdd(pairKeys, key);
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

    const items = [];
    const characterRefs = contract.characterRefs;
    const characterStylePairs = contract.characterStylePairs;
    for (let referenceIndex = 0; referenceIndex < characterRefs.length; referenceIndex++) {
      const reference = characterRefs[referenceIndex];
      const pinnedPairs = arrayFilter(characterStylePairs, pair =>
        pair.characterId === reference.id && pair.assetVersion === reference.assetVersion
      );
      const pinnedStyleIds = [];
      for (let pairIndex = 0; pairIndex < pinnedPairs.length; pairIndex++) {
        const pinnedStyleId = pinnedPairs[pairIndex].styleRef.id;
        if (!arrayIncludes(pinnedStyleIds, pinnedStyleId)) arrayPush(pinnedStyleIds, pinnedStyleId);
      }
      let activeStyleId = null;
      try {
        if (styleId) activeStyleId = normalizeStyle(styleId).id;
      } catch (_) {
        activeStyleId = null;
      }
      const stylesToAssess = arraySlice(pinnedStyleIds, 0, pinnedStyleIds.length);
      if (activeStyleId && !arrayIncludes(stylesToAssess, activeStyleId)) {
        arrayPush(stylesToAssess, activeStyleId);
      }
      const primary = assess(stringifyJSON(reference), styleId, engineId);
      const styleAssessments = arrayMap(stylesToAssess, id => {
        const result = assess(stringifyJSON(reference), id, engineId);
        return {
          ...result,
          pinned: arrayIncludes(pinnedStyleIds, id),
          active: activeStyleId === id
        };
      });
      arrayPush(items, freeze({ ...primary, styleAssessments }));
    }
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
    for (let index = 0; index < value.length; index++) {
      const first = stringCharCodeAt(value, index);
      if (typeof first !== 'number' || first < 0 || first > 0xffff || first % 1 !== 0) return -1;
      let point = first;
      if (first >= 0xd800 && first <= 0xdbff) {
        if (index + 1 >= value.length) return -1;
        const second = stringCharCodeAt(value, index + 1);
        if (typeof second !== 'number' || second < 0xdc00 || second > 0xdfff || second % 1 !== 0) return -1;
        point = 0x10000 + ((first - 0xd800) << 10) + (second - 0xdc00);
        index++;
      } else if (first >= 0xdc00 && first <= 0xdfff) {
        return -1;
      }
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
        if (keys.length !== length + 1 || arraySome(keys, key => typeof key !== 'string')) {
          return { ok: false };
        }
        const copy = [];
        for (let index = 0; index < length; index++) {
          const descriptor = getOwnPropertyDescriptor(value, stringFrom(index));
          if (!descriptor || descriptor.enumerable !== true ||
              !hasOwn(descriptor, 'value')) return { ok: false };
          const nested = snapshotJSONValue(descriptor.value, state, depth + 1);
          if (!nested.ok) return nested;
          arrayPush(copy, nested.value);
        }
        return { ok: true, value: copy };
      }

      if (!matchesNativeObjectPrototype(getPrototypeOf(value))) return { ok: false };

      const keys = reflectOwnKeys(value);
      if (keys.length > 128 || arraySome(keys, key => typeof key !== 'string')) {
        return { ok: false };
      }
      const copy = createObject(null);
      for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
        const key = keys[keyIndex];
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
    for (let index = 0; index < parts.length; index++) {
      const value = parts[index];
      if (typeof value !== 'string' || !value.length || prefix.length >= prefixLimit) continue;
      if (prefix) {
        prefix += ' ';
        if (prefix.length >= prefixLimit) break;
      }
      let segment = stringSlice(value, 0, prefixLimit - prefix.length);
      if (segment.length) {
      const lastCodeUnit = stringCharCodeAt(segment, segment.length - 1);
      if (lastCodeUnit >= 0xd800 && lastCodeUnit <= 0xdbff) segment = stringSlice(segment, 0, -1);
    }
      prefix += segment;
      if (segment.length < value.length || prefix.length >= prefixLimit) break;
    }
    prefix = stringTrimEnd(prefix);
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
          const activeScene = ownData(scenes.value, stringFrom(index));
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
    if (!panelDocument || !panelStatus || !panelDetail) return assessment;
    try {
      const selection = selectionAvailability();
      if (assessment.status === 'not_checked') {
        setPanelText(
          'NOT CHECKED · 0 pinned characters',
          panelDetailText([assessment.reason, selection.reason])
        );
      } else if (assessment.items && assessment.items.length) {
        const count = assessment.items.length;
        const statusText = 'UNKNOWN / NOT CHECKED · ' + count +
          ' pinned character' + (count === 1 ? '' : 's');
        const pins = arrayJoin(arrayMap(arraySlice(assessment.items, 0, 3), item => {
          const identity = item.identity;
          if (!identity) return 'M20 reference rejected';
          const scopeParts = [];
          if (typeof identity.owner === 'string' && identity.owner) arrayPush(scopeParts, identity.owner);
          if (typeof identity.namespace === 'string' && identity.namespace) arrayPush(scopeParts, identity.namespace);
          const scope = arrayJoin(scopeParts, '/');
          const resolution = item.evidence &&
            arrayIncludes(['resolved', 'missing', 'restricted', 'unavailable'], item.evidence.referenceResolution)
            ? item.evidence.referenceResolution
            : 'unavailable';
          return identity.id + '@' + identity.assetVersion + ' (' +
            identity.sourceClass + (scope ? '; ' + scope : '') +
            '; exact-version: ' + resolution + ')';
        }), ', ');
        const more = count > 3 ? '; +' + (count - 3) + ' more' : '';
        const first = assessment.items[0];
        const styleSummaries = arrayMap(arraySlice(assessment.items, 0, 3), item => {
          const identity = item.identity;
          const character = identity
            ? identity.id + '@' + identity.assetVersion
            : 'M20 reference rejected';
          const entries = isArray(item.styleAssessments) ? item.styleAssessments : [];
          const styles = arrayMap(arraySlice(entries, 0, 3), style =>
            style.style + (style.pinned ? ' [pinned]' : '') +
            (style.active ? ' [active]' : '')
          );
          const moreStyles = entries.length > 3 ? ', +' + (entries.length - 3) + ' more' : '';
          return character + ': ' +
            (styles.length ? arrayJoin(styles, ', ') + moreStyles : 'no pinned/active style');
        });
        const styleMore = count > 3 ? '; +' + (count - 3) + ' more characters' : '';
        const reasons = [];
        for (let itemIndex = 0; itemIndex < assessment.items.length; itemIndex++) {
          const itemReasons = assessment.items[itemIndex].reasons;
          if (!isArray(itemReasons)) continue;
          for (let reasonIndex = 0; reasonIndex < itemReasons.length; reasonIndex++) {
            const reason = itemReasons[reasonIndex];
            if (typeof reason === 'string' && !arrayIncludes(reasons, reason)) arrayPush(reasons, reason);
          }
        }
        setPanelText(
          statusText,
          panelDetailText([
            'Pinned: ' + pins + more + '.',
            'Styles by character: ' + arrayJoin(styleSummaries, '; ') + styleMore + '.',
            'Active scene engine: ' + (first.engine || 'not supplied') + '.',
            arrayJoin(arraySlice(reasons, 0, 2), ' '),
            selection.reason
          ])
        );
      } else {
        setPanelText(
          'UNKNOWN / NOT CHECKED · project pin contract unavailable',
          panelDetailText([assessment.reason, selection.reason])
        );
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
        if (!descriptor || !hasOwn(descriptor, 'value') || !descriptor.configurable) return false;
        defineProperty(root, name, { value });
        return true;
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
    const names = ['scheduleSave', 'replace', 'selectScene'];
    for (let index = 0; index < names.length; index++) {
      try { wrapProjectHook(names[index]); } catch (_) {}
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
      const source = functionToString(value);
      const name = getOwnPropertyDescriptor(value, 'name');
      const constructorPrototype = getOwnPropertyDescriptor(value, 'prototype');
      return regexpTest(/^function Object\b[^{}]*\{\s*\[native code\]\s*\}$/, source) &&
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
      if (!matchesNativeObjectPrototype(getPrototypeOf(consent))) return false;
      const keys = reflectOwnKeys(consent);
      if (keys.length !== 2 || arraySome(keys, key => typeof key !== 'string')) return false;
      const action = getOwnPropertyDescriptor(consent, 'action');
      const approved = getOwnPropertyDescriptor(consent, 'approved');
      return action && action.enumerable && hasOwn(action, 'value') && action.value === actionId &&
        approved && approved.enumerable && hasOwn(approved, 'value') && approved.value === true;
    } catch (_) {
      return false;
    }
  }

  function requestAdaptation(actionId, consent) {
    let validActionId = false;
    try {
      validActionId = typeof actionId === 'string' &&
        regexpTest(/^[a-z0-9][a-z0-9._-]{0,63}$/i, actionId);
    } catch (_) {
      return blocked('M24_ADAPTATION_INVALID', 'A bounded action ID cannot be validated because native dispatch is unavailable.');
    }
    if (!validActionId) {
      return blocked('M24_ADAPTATION_INVALID', 'A specific bounded action ID is required.');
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
      version: 49,
      status: 'READ_ONLY_FAIL_CLOSED',
      compatibility: 'unknown',
      selection: selectionAvailability(),
      sceneAssignment: 'blocked',
      batchSnapshot: 'blocked',
      adaptation: 'blocked',
      noNoseStatus: 'REVIEW_REQUIRED'
    });
  }

  function mount(documentOverride) {
    try {
      // Explicit document overrides are accepted only by this exact isolated CommonJS
      // module instance. A production caller cannot opt out of native DOM method checks.
      const hasDocumentOverride = arguments.length > 0;
      const allowTestAdapter = hasDocumentOverride && isIsolatedModuleAdapter();
      if (hasDocumentOverride && !allowTestAdapter) return false;
      const doc = hasDocumentOverride
        ? documentOverride
        : safeNativeObjectProperty(root, 'document');
      if (!doc || mounted) return false;

      const querySelector = safeDataMethod(doc, 'querySelector', allowTestAdapter);
      const getElementById = safeDataMethod(doc, 'getElementById', allowTestAdapter);
      const createElement = safeDataMethod(doc, 'createElement', allowTestAdapter);
      if (!querySelector || !getElementById || !createElement) return false;

      const host = applyCaptured(querySelector, doc, ['.nav-summary']);
      if (!host || applyCaptured(getElementById, doc, ['fcCharacterCompatibilityStatus'])) return false;

      const panel = applyCaptured(createElement, doc, ['section']);
      const title = applyCaptured(createElement, doc, ['h3']);
      const status = applyCaptured(createElement, doc, ['p']);
      const detail = applyCaptured(createElement, doc, ['p']);
      if (!panel || !title || !status || !detail) return false;

      if (!setDomAttribute(panel, 'id', 'fcCharacterCompatibilityStatus', allowTestAdapter) ||
          !setDomAttribute(panel, 'class', 'subcard', allowTestAdapter) ||
          !setDomAttribute(panel, 'aria-label', 'Character compatibility status', allowTestAdapter) ||
          !setDomAttribute(panel, 'role', 'status', allowTestAdapter) ||
          !setDomAttribute(status, 'class', 'note', allowTestAdapter) ||
          !setDomAttribute(detail, 'class', 'note', allowTestAdapter)) return false;

      if (!setNodeText(doc, title, 'Character compatibility', allowTestAdapter) ||
          !setNodeText(doc, status, 'UNKNOWN / NOT CHECKED', allowTestAdapter) ||
          !setNodeText(doc, detail,
            'Read-only M02 project-pin assessment. Compatibility remains UNKNOWN until trusted M20/M17/M11 metadata is available.',
            allowTestAdapter)) {
        return false;
      }
      if (!appendChildren(panel, allowTestAdapter, title, status, detail) ||
          !appendChildren(host, allowTestAdapter, panel)) return false;

      panelDocument = doc;
      panelStatus = status;
      panelDetail = detail;
      panelTestAdapter = allowTestAdapter;
      mounted = true;
      wrapProjectHooks();
      refreshProjectPanel();
      return true;
    } catch (_) {
      // A hostile or partially initialized host DOM only disables this read-only panel.
      return false;
    }
  }

  const api = freezeObject({
    version: 49,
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

  const initialDocument = safeNativeObjectProperty(root, 'document');
  if (initialDocument) {
    const addEventListener = safeDataMethod(initialDocument, 'addEventListener');
    if (addEventListener) {
      try {
        applyCaptured(addEventListener, initialDocument, [
          'DOMContentLoaded',
          () => mount(),
          { once: true }
        ]);
      } catch (_) {
        // Immediate mounting remains available if readiness registration is blocked.
      }
    }
    mount();
  }
  return api;
});
