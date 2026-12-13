(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FramecraftCharacterPreview = api;
})(globalThis, function (root) {
  'use strict';

  const VERSION = '1.43.0';
  const NativeObject = Object;
  const NativeArray = Array;
  const NativeString = String;
  const NativeRegExp = RegExp;
  const NativeFunction = Function;
  const NativeError = Error;
  const NativeJSON = JSON;
  // Pin JSON serialization before external code can replace JSON.stringify.
  const jsonStringifyMethod = NativeJSON.stringify;
  const NativeReflect = Reflect;
  const objectPrototype = NativeObject.prototype;
  const functionToString = NativeFunction.prototype.toString;
  const reflectApply = NativeReflect.apply;
  const objectCreateMethod = NativeObject.create;
  const objectFreezeMethod = NativeObject.freeze;
  const objectAssignMethod = NativeObject.assign;
  const objectGetOwnPropertyDescriptorMethod = NativeObject.getOwnPropertyDescriptor;
  const objectGetPrototypeOfMethod = NativeObject.getPrototypeOf;
  const objectHasOwnMethod = NativeObject.hasOwn;
  const reflectOwnKeysMethod = NativeReflect.ownKeys;
  const arrayIsArrayDescriptor = (function () {
    try {
      return invoke(objectGetOwnPropertyDescriptorMethod, NativeObject, [NativeArray, 'isArray']);
    } catch (_) {
      return null;
    }
  })();
  const arrayIsArrayMethod = arrayIsArrayDescriptor &&
    typeof arrayIsArrayDescriptor.value === 'function'
    ? arrayIsArrayDescriptor.value : null;
  const arrayMapMethod = NativeArray.prototype.map;
  const arrayFilterMethod = NativeArray.prototype.filter;
  const arraySliceMethod = NativeArray.prototype.slice;
  const arrayPushMethod = NativeArray.prototype.push;
  const arrayJoinMethod = NativeArray.prototype.join;
  const stringSliceMethod = NativeString.prototype.slice;
  const stringReplaceMethod = NativeString.prototype.replace;
  const stringTrimMethod = NativeString.prototype.trim;
  const regexpTestMethod = NativeRegExp.prototype.test;

  function invoke(method, receiver, args) {
    return reflectApply(method, receiver, args);
  }
  function stringify(value) {
    if (typeof jsonStringifyMethod !== 'function') {
      throw error('SERIALIZATION_UNAVAILABLE', 'Native JSON serialization is unavailable.');
    }
    return invoke(jsonStringifyMethod, NativeJSON, [value]);
  }
  function nativeFunctionSourceMatches(source, expectedName) {
    if (typeof source !== 'string' || source.length > 160) return false;
    let index = 0;
    const keyword = 'function';
    for (let keywordIndex = 0; keywordIndex < keyword.length; keywordIndex++) {
      if (source[index] !== keyword[keywordIndex]) return false;
      index++;
    }
    if (source[index] !== ' ' && source[index] !== '\t' &&
        source[index] !== '\r' && source[index] !== '\n') return false;
    while (source[index] === ' ' || source[index] === '\t' ||
           source[index] === '\r' || source[index] === '\n') index++;
    for (let nameIndex = 0; nameIndex < expectedName.length; nameIndex++) {
      if (source[index] !== expectedName[nameIndex]) return false;
      index++;
    }
    if (source[index] !== '(') return false;
    index++;
    let parameterLength = 0;
    while (index < source.length && source[index] !== ')') {
      const character = source[index];
      const identifierCharacter =
        (character >= 'a' && character <= 'z') ||
        (character >= 'A' && character <= 'Z') ||
        (character >= '0' && character <= '9') ||
        character === '_' || character === '$' || character === '.' ||
        character === ',' || character === ' ' || character === '\t' ||
        character === '\r' || character === '\n';
      if (!identifierCharacter) return false;
      index++;
      if (++parameterLength > 64) return false;
    }
    if (source[index] !== ')') return false;
    index++;
    while (source[index] === ' ' || source[index] === '\t' ||
           source[index] === '\r' || source[index] === '\n') index++;
    if (source[index++] !== '{') return false;
    while (source[index] === ' ' || source[index] === '\t' ||
           source[index] === '\r' || source[index] === '\n') index++;
    const marker = '[native code]';
    for (let markerIndex = 0; markerIndex < marker.length; markerIndex++) {
      if (source[index] !== marker[markerIndex]) return false;
      index++;
    }
    while (source[index] === ' ' || source[index] === '\t' ||
           source[index] === '\r' || source[index] === '\n') index++;
    if (source[index++] !== '}') return false;
    while (source[index] === ' ' || source[index] === '\t' ||
           source[index] === '\r' || source[index] === '\n') index++;
    return index === source.length;
  }
  const arrayConstructorFacts = (function () {
    if (typeof NativeArray !== 'function') return null;
    try {
      return {
        source: invoke(functionToString, NativeArray, []),
        name: NativeArray.name,
        length: NativeArray.length
      };
    } catch (_) {
      return null;
    }
  })();
  const arrayIsArrayFacts = (function () {
    if (typeof arrayIsArrayMethod !== 'function') return null;
    try {
      return {
        source: invoke(functionToString, arrayIsArrayMethod, []),
        name: arrayIsArrayMethod.name,
        length: arrayIsArrayMethod.length
      };
    } catch (_) {
      return null;
    }
  })();
  const arrayIsArrayReady = !!arrayConstructorFacts && !!arrayIsArrayFacts &&
    nativeFunctionSourceMatches(arrayConstructorFacts.source, 'Array') &&
    arrayConstructorFacts.name === 'Array' && arrayConstructorFacts.length === 1 &&
    nativeFunctionSourceMatches(arrayIsArrayFacts.source, 'isArray') &&
    arrayIsArrayFacts.name === 'isArray' && arrayIsArrayFacts.length === 1;
  const stringCharCodeAtDescriptor = (function () {
    try {
      return invoke(objectGetOwnPropertyDescriptorMethod, NativeObject, [NativeString.prototype, 'charCodeAt']);
    } catch (_) {
      return null;
    }
  })();
  const stringCharCodeAt = stringCharCodeAtDescriptor &&
    typeof stringCharCodeAtDescriptor.value === 'function'
    ? stringCharCodeAtDescriptor.value : null;
  const stringCharCodeAtFacts = (function () {
    if (typeof stringCharCodeAt !== 'function') return null;
    try {
      return {
        source: invoke(functionToString, stringCharCodeAt, []),
        name: stringCharCodeAt.name,
        length: stringCharCodeAt.length
      };
    } catch (_) {
      return null;
    }
  })();
  const stringCharCodeAtReady = !!stringCharCodeAtFacts &&
    nativeFunctionSourceMatches(stringCharCodeAtFacts.source, 'charCodeAt') &&
    stringCharCodeAtFacts.name === 'charCodeAt' &&
    stringCharCodeAtFacts.length === 1;
  // Snapshot collection and invocation primitives before external callbacks can run.
  const NativeWeakSet = WeakSet;
  const weakSetHas = NativeWeakSet.prototype.has;
  const weakSetAdd = NativeWeakSet.prototype.add;
  const weakSetDelete = NativeWeakSet.prototype.delete;

  function ownDescriptor(target, key) {
    return invoke(objectGetOwnPropertyDescriptorMethod, NativeObject, [target, key]);
  }
  function ownKeys(target) {
    return invoke(reflectOwnKeysMethod, NativeReflect, [target]);
  }
  function getPrototype(target) {
    return invoke(objectGetPrototypeOfMethod, NativeObject, [target]);
  }
  function hasOwn(target, key) {
    return invoke(objectHasOwnMethod, NativeObject, [target, key]);
  }
  function createObject(prototype) {
    return invoke(objectCreateMethod, NativeObject, [prototype]);
  }
  function freezeValue(value) {
    return invoke(objectFreezeMethod, NativeObject, [value]);
  }
  // Preserve the complete Object.assign argument list. Several state transitions
  // intentionally merge multiple sources (for example, tile cancellation).
  function assign(target) {
    return invoke(objectAssignMethod, NativeObject, arguments);
  }
  function isArray(value) {
    // If the pre-load Array constructor/type guard is not native, reject all
    // record/array inputs rather than trusting a substituted type predicate.
    if (!arrayIsArrayReady) return true;
    return invoke(arrayIsArrayMethod, NativeArray, [value]);
  }
  function arrayIncludes(value, item) {
    if (!value || typeof value.length !== 'number' || value.length < 0) return false;
    for (let index = 0; index < value.length; index++) {
      const current = value[index];
      if (current === item || (current !== current && item !== item)) return true;
    }
    return false;
  }
  function arraySome(value, callback) {
    if (!value || typeof value.length !== 'number' || value.length < 0 ||
        typeof callback !== 'function') return false;
    for (let index = 0; index < value.length; index++) {
      if (hasOwn(value, index) && callback(value[index], index, value)) return true;
    }
    return false;
  }
  function arrayMap(value, callback) {
    return invoke(arrayMapMethod, value, [callback]);
  }
  function arrayFilter(value, callback) {
    return invoke(arrayFilterMethod, value, [callback]);
  }
  function arraySlice(value) {
    return invoke(arraySliceMethod, value, []);
  }
  function arrayPush(value, item) {
    return invoke(arrayPushMethod, value, [item]);
  }
  function arrayJoin(value, separator) {
    return invoke(arrayJoinMethod, value, [separator]);
  }
  function stringSlice(value, start, finish) {
    return invoke(stringSliceMethod, value, [start, finish]);
  }
  function stringReplace(value, pattern, replacement) {
    return invoke(stringReplaceMethod, value, [pattern, replacement]);
  }
  function stringTrim(value) {
    return invoke(stringTrimMethod, value, []);
  }
  function regexTest(pattern, value) {
    return invoke(regexpTestMethod, pattern, [value]);
  }
  const MAX_POSES = 4;
  const MAX_EXPRESSIONS = 6;
  const MAX_TILES = 24;
  const MAX_AUTHORIZATION_KEYS = 3;
  const MAX_DESCRIPTOR_DEPTH = 4;
  const MAX_DESCRIPTOR_ITEMS = 12;
  const MAX_DESCRIPTOR_KEY_SCAN = 64;
  const MAX_DESCRIPTOR_NODES = 64;
  const ARRAY_INDEX_KEYS = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
  const STATUS = freezeValue({
    EMPTY: 'EMPTY',
    CANDIDATE_READY: 'CANDIDATE_READY',
    DEPENDENCY_UNAVAILABLE: 'DEPENDENCY_UNAVAILABLE',
    INVALID_CANDIDATE: 'INVALID_CANDIDATE',
    UNSUPPORTED: 'UNSUPPORTED',
    CANCELLED: 'CANCELLED',
    CLOSED: 'CLOSED'
  });

  function error(code, message) {
    const value = new NativeError(message);
    value.code = code;
    return value;
  }

  function readOwnDataField(value, key) {
    if (!value || (typeof value !== 'object' && typeof value !== 'function')) return null;
    try {
      const descriptor = ownDescriptor(value, key);
      return descriptor && hasOwn(descriptor, 'value') ? descriptor.value : null;
    } catch (_) {
      return null;
    }
  }

  function errorCode(value) {
    const code = readOwnDataField(value, 'code');
    return typeof code === 'string' && regexTest(/^[A-Z][A-Z0-9_]{0,63}$/, code) ? code : '';
  }

  function dataRecord(value, label, allowedKeys, requiredKeys) {
    try {
      if (!value || typeof value !== 'object' || isArray(value)) {
        throw error('INVALID_RECORD', label + ' harus berupa plain data object.');
      }
      const prototype = getPrototype(value);
      if (prototype !== objectPrototype && prototype !== null) {
        throw error('INVALID_RECORD', label + ' harus memiliki plain prototype.');
      }
      const output = createObject(null);
      const keys = ownKeys(value);
      if (keys.length > allowedKeys.length) {
        throw error('INVALID_RECORD', label + ' memiliki terlalu banyak key.');
      }
      for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
        const key = keys[keyIndex];
        if (typeof key !== 'string') {
          throw error('INVALID_RECORD', label + ' memiliki key yang tidak dikenal.');
        }
        let allowedKey = false;
        for (let index = 0; index < allowedKeys.length; index++) {
          if (allowedKeys[index] === key) {
            allowedKey = true;
            break;
          }
        }
        if (!allowedKey) {
          throw error('INVALID_RECORD', label + ' memiliki key yang tidak dikenal.');
        }
        const descriptor = ownDescriptor(value, key);
        if (!descriptor || !descriptor.enumerable || !hasOwn(descriptor, 'value')) {
          throw error('INVALID_RECORD', label + ' tidak boleh berisi getter/setter.');
        }
        output[key] = descriptor.value;
      }
      const required = requiredKeys || [];
      for (let requiredIndex = 0; requiredIndex < required.length; requiredIndex++) {
        const key = required[requiredIndex];
        if (!hasOwn(output, key)) throw error('INVALID_RECORD', label + ' kehilangan field ' + key + '.');
      }
      return output;
    } catch (cause) {
      if (errorCode(cause)) throw cause;
      throw error('INVALID_RECORD', label + ' tidak dapat dibaca sebagai plain data.');
    }
  }

  function token(value, label) {
    if (typeof value !== 'string' || value.length < 1 || value.length > 128 ||
        !regexTest(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, value)) {
      throw error('INVALID_IDENTITY', label + ' harus berupa identifier opaque 1–128 karakter.');
    }
    return value;
  }

  function safeMessage(value) {
    const candidate = typeof value === 'string' ? value : readOwnDataField(value, 'message');
    const message = typeof candidate === 'string' && candidate.length
      ? candidate
      : 'Kegagalan preview.';
    return stringReplace(stringSlice(message, 0, 220), /[\u0000-\u001f\u007f]/g, ' ');
  }


  function utf8ByteLength(value, maxBytes) {
    const limit = typeof maxBytes === 'number' && maxBytes >= 0 &&
      maxBytes <= 9007199254740991 && maxBytes % 1 === 0 ? maxBytes : Infinity;
    if (!stringCharCodeAtReady) return limit + 1;
    let bytes = 0;
    for (let index = 0; index < value.length; index++) {
      const first = reflectApply(stringCharCodeAt, value, [index]);
      if (first >= 0xd800 && first <= 0xdbff && index + 1 < value.length) {
        const second = reflectApply(stringCharCodeAt, value, [index + 1]);
        if (second >= 0xdc00 && second <= 0xdfff) {
          bytes += 4;
          index++;
        } else {
          bytes += 3;
        }
      } else {
        bytes += first <= 0x7f ? 1 : first <= 0x7ff ? 2 : 3;
      }
      if (bytes > limit) return limit + 1;
    }
    return bytes;
  }


  function authorizationDecision(value) {
    const rejected = {
      valid: false,
      allowed: false,
      status: 'MALFORMED',
      reason: 'M20 authorization response tidak valid; akses ditahan.'
    };
    try {
      if (!value || typeof value !== 'object' || isArray(value)) return rejected;
      const prototype = getPrototype(value);
      let plain = prototype === null || prototype === objectPrototype;
      if (!plain && prototype && getPrototype(prototype) === null) {
        const constructor = ownDescriptor(prototype, 'constructor');
        if (constructor && hasOwn(constructor, 'value') &&
            typeof constructor.value === 'function') {
          const constructorName = ownDescriptor(constructor.value, 'name');
          const constructorPrototype = ownDescriptor(constructor.value, 'prototype');
          let constructorSource = '';
          try {
            constructorSource = reflectApply(functionToString, constructor.value, []);
          } catch (_) {}
          // Accept genuine cross-realm Object prototypes, not spoofed custom prototypes.
          plain = !!constructorName && hasOwn(constructorName, 'value') &&
            constructorName.value === 'Object' &&
            !!constructorPrototype && hasOwn(constructorPrototype, 'value') &&
            constructorPrototype.value === prototype &&
            typeof constructorSource === 'string' &&
            nativeFunctionSourceMatches(constructorSource, 'Object');
        }
      }
      if (!plain) return rejected;
      const keys = ownKeys(value);
      if (keys.length > MAX_AUTHORIZATION_KEYS || !arrayIncludes(keys, 'allowed') ||
          arraySome(keys, function (key) {
            return typeof key !== 'string' || !arrayIncludes(['allowed', 'status', 'reason'], key);
          })) return rejected;
      const record = createObject(null);
      for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
        const key = keys[keyIndex];
        const descriptor = ownDescriptor(value, key);
        if (!descriptor || !descriptor.enumerable || !hasOwn(descriptor, 'value')) {
          return rejected;
        }
        record[key] = descriptor.value;
      }
      if (typeof record.allowed !== 'boolean') return rejected;
      let status = record.allowed ? 'ALLOWED' : 'DENIED';
      if (hasOwn(record, 'status')) {
        if (typeof record.status !== 'string') return rejected;
        const statusBytes = utf8ByteLength(record.status, 128);
        if (statusBytes < 1 || statusBytes > 128 || !stringTrim(record.status)) return rejected;
        const normalizedStatus = stringSlice(stringTrim(safeMessage(record.status)), 0, 64);
        if (!normalizedStatus) return rejected;
        status = normalizedStatus;
      }
      let reason = 'M20 tidak memberikan alasan otorisasi yang aman; akses tetap dibatasi.';
      if (hasOwn(record, 'reason')) {
        if (typeof record.reason !== 'string') return rejected;
        const reasonBytes = utf8ByteLength(record.reason, 512);
        if (reasonBytes > 0 && reasonBytes <= 512 && stringTrim(record.reason)) {
          const normalizedReason = stringTrim(safeMessage(record.reason));
          if (normalizedReason) reason = normalizedReason;
        }
      }
      return { valid: true, allowed: record.allowed, status: status, reason: reason };
    } catch (_) {
      return rejected;
    }
  }

  function isStrictNoNoseReview(value) {
    try {
      if (!value || typeof value !== 'object' || isArray(value)) return false;
      const prototype = getPrototype(value);
      if (prototype !== objectPrototype && prototype !== null) return false;
      const keys = ownKeys(value);
      if (keys.length !== 2 || !arrayIncludes(keys, 'status') || !arrayIncludes(keys, 'reason')) return false;
      const status = ownDescriptor(value, 'status');
      const reason = ownDescriptor(value, 'reason');
      if (!status || !status.enumerable || !hasOwn(status, 'value') ||
          !reason || !reason.enumerable || !hasOwn(reason, 'value')) return false;
      if (status.value !== 'REVIEW_REQUIRED' || typeof reason.value !== 'string') return false;
      const reasonBytes = utf8ByteLength(reason.value, 512);
      return reasonBytes > 0 && reasonBytes <= 512 && stringTrim(reason.value).length > 0;
    } catch (_) {
      return false;
    }
  }

  function runtimeFacts() {
    let m11Source = false;
    let m12SceneSurface = false;
    try {
      m11Source = typeof FC_CHARACTER_SOURCE === 'string' && FC_CHARACTER_SOURCE.length > 0;
    } catch (_) {}
    try {
      m12SceneSurface = typeof srcdoc === 'function';
    } catch (_) {}
    return { m11Source: m11Source, m12SceneSurface: m12SceneSurface };
  }


  function descriptorText(value, depth, seen, budget) {
    const level = typeof depth === 'number' && depth > 0 && depth % 1 === 0 ? depth : 0;
    const visited = seen || new NativeWeakSet();
    const limits = budget || { remaining: MAX_DESCRIPTOR_NODES };
    if (typeof value === 'string') {
      return stringTrim(stringReplace(stringSlice(value, 0, 220), /[\u0000-\u001f\u007f]/g, ' ')) || '—';
    }
    if (typeof value === 'number' && value === value && value !== Infinity && value !== -Infinity) return '' + value;
    if (!value || typeof value !== 'object') return '—';
    if (level >= MAX_DESCRIPTOR_DEPTH) return '[depth limit]';
    try {
      if (reflectApply(weakSetHas, visited, [value])) return '[circular]';
      if (limits.remaining <= 0) return '[item limit]';
      limits.remaining--;
      reflectApply(weakSetAdd, visited, [value]);
      try {
        if (isArray(value)) {
          const length = readOwnDataField(value, 'length');
          if (typeof length !== 'number' || length < 0 || length > 4294967295 || length % 1 !== 0) {
            return '[unavailable]';
          }
          const parts = [];
          const count = length < MAX_DESCRIPTOR_ITEMS ? length : MAX_DESCRIPTOR_ITEMS;
          for (let index = 0; index < count; index++) {
            const descriptor = ownDescriptor(value, ARRAY_INDEX_KEYS[index]);
            if (!descriptor || !descriptor.enumerable || !hasOwn(descriptor, 'value')) continue;
            const part = descriptorText(descriptor.value, level + 1, visited, limits);
            if (part !== '—') parts[parts.length] = part;
          }
          if (length > count) parts[parts.length] = '…';
          let summary = '';
          for (let index = 0; index < parts.length; index++) {
            if (summary) summary += ', ';
            summary += parts[index];
            if (summary.length > 220) return stringSlice(summary, 0, 220);
          }
          return summary || '—';
        }
        const prototype = getPrototype(value);
        if (prototype !== objectPrototype && prototype !== null) return '—';
        const keys = [];
        let hasMoreKeys = false;
        let scannedKeys = 0;
        const allKeys = ownKeys(value);
        for (let keyIndex = 0; keyIndex < allKeys.length; keyIndex++) {
          const key = allKeys[keyIndex];
          scannedKeys++;
          if (typeof key === 'string') {
            if (keys.length >= MAX_DESCRIPTOR_ITEMS) {
              hasMoreKeys = true;
              break;
            }
            keys[keys.length] = key;
          }
          if (scannedKeys >= MAX_DESCRIPTOR_KEY_SCAN) {
            hasMoreKeys = true;
            break;
          }
        }
        // Sort the bounded key list without dispatching through mutable Array.prototype.sort.
        for (let index = 1; index < keys.length; index++) {
          const current = keys[index];
          let position = index;
          while (position > 0 && keys[position - 1] > current) {
            keys[position] = keys[position - 1];
            position--;
          }
          keys[position] = current;
        }
        const parts = [];
        for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
        const key = keys[keyIndex];
          const descriptor = ownDescriptor(value, key);
          if (!descriptor || !descriptor.enumerable || !hasOwn(descriptor, 'value')) continue;
          const part = descriptorText(descriptor.value, level + 1, visited, limits);
          if (part !== '—') {
            const safeKey = stringReplace(stringSlice(key, 0, 64), /[\u0000-\u001f\u007f]/g, ' ');
            parts[parts.length] = safeKey + ': ' + part;
          }
        }
        if (hasMoreKeys) parts[parts.length] = '…';
        let summary = '';
        for (let index = 0; index < parts.length; index++) {
          if (summary) summary += '; ';
          summary += parts[index];
          if (summary.length > 220) return stringSlice(summary, 0, 220);
        }
        return summary || '—';
      } finally {
        reflectApply(weakSetDelete, visited, [value]);
      }
    } catch (_) {
      return '[unavailable]';
    }
  }

  function buildInspection(asset) {
    const dnaValue = readOwnDataField(asset, 'dna');
    const dna = dnaValue && typeof dnaValue === 'object' ? dnaValue : null;
    const anatomyValue = readOwnDataField(dna, 'anatomy');
    const anatomy = anatomyValue && typeof anatomyValue === 'object' ? anatomyValue : null;
    const fields = [
      { key: 'silhouette', label: 'Siluet', value: readOwnDataField(dna, 'silhouette') },
      { key: 'proportions', label: 'Proporsi', value: readOwnDataField(dna, 'proportions') },
      { key: 'face', label: 'Wajah', value: readOwnDataField(dna, 'face') },
      { key: 'clothingAccessories', label: 'Pakaian & aksesori', value: readOwnDataField(dna, 'clothingAccessories') },
      { key: 'hands', label: 'Tangan, jari & pergelangan', value: {
        hands: readOwnDataField(anatomy, 'hands'),
        fingers: readOwnDataField(anatomy, 'fingers'),
        wrists: readOwnDataField(anatomy, 'wrists')
      } },
      { key: 'palette', label: 'Palet warna', value: readOwnDataField(dna, 'palette') }
    ];
    return arrayMap(fields, function (field) {
      const summary = descriptorText(field.value);
      return freezeValue({
        key: field.key,
        label: field.label,
        descriptorStatus: summary === '—' ? 'MISSING' :
          summary === '[unavailable]' ? 'UNAVAILABLE' : 'AVAILABLE',
        summary: summary,
        renderStatus: 'NOT_RENDERED',
        visualReviewStatus: 'REVIEW_REQUIRED'
      });
    });
  }

  function createController(options) {
    const optionModel = readOwnDataField(options, 'model');
    const model = optionModel || readOwnDataField(root, 'FramecraftCharacterDNA');
    function captureModelMethod(name) {
      const value = readOwnDataField(model, name);
      return typeof value === 'function' ? value : null;
    }
    // Snapshot M20's callable surface once; dependency accessors are never invoked.
    const modelMethods = freezeValue({
      parse: captureModelMethod('parse'),
      serialize: captureModelMethod('serialize'),
      noNoseStatus: captureModelMethod('noNoseStatus'),
      authorize: captureModelMethod('authorize'),
      resolveProjectReference: captureModelMethod('resolveProjectReference'),
      normalizeCharacterReference: captureModelMethod('normalizeCharacterReference'),
      createProjectReference: captureModelMethod('createProjectReference')
    });
    // Snapshot optional diagnostics with the callable contract; never re-read mutable getters.
    const modelDiagnostics = freezeValue({
      compatibility: readOwnDataField(model, 'compatibility'),
      limitsStatus: readOwnDataField(model, 'limitsStatus')
    });
    const exactVersionApiReady = !!(model &&
      typeof modelMethods.parse === 'function' &&
      typeof modelMethods.serialize === 'function' &&
      typeof modelMethods.noNoseStatus === 'function' &&
      typeof modelMethods.authorize === 'function' &&
      typeof modelMethods.resolveProjectReference === 'function' &&
      typeof modelMethods.normalizeCharacterReference === 'function' &&
      typeof modelMethods.createProjectReference === 'function');
    let candidate = null;
    let savedVersion = null;
    let savedResolverStatus = 'NOT_CHECKED';
    let status = STATUS.EMPTY;
    let message = 'Menunggu candidate M21 atau versi tersimpan yang dipilih.';
    let tiles = [];
    let inspectionCoverage = [];
    let generation = 0;
    let closed = false;
    const listeners = [];
    function listenerIndex(listener) {
      for (let index = 0; index < listeners.length; index++) {
        if (listeners[index] === listener) return index;
      }
      return -1;
    }
    function addListener(listener) {
      if (listenerIndex(listener) < 0) listeners[listeners.length] = listener;
    }
    function removeListener(listener) {
      const index = listenerIndex(listener);
      if (index < 0) return;
      for (let cursor = index; cursor < listeners.length - 1; cursor++) {
        listeners[cursor] = listeners[cursor + 1];
      }
      listeners.length = listeners.length - 1;
    }
    let authorizationCheckInProgress = false;

    function requireOpen() {
      if (closed) throw error('CLOSED', 'Controller preview sudah ditutup.');
    }

    function requireModel() {
      if (!model || typeof modelMethods.parse !== 'function' ||
          typeof modelMethods.serialize !== 'function' ||
          typeof modelMethods.noNoseStatus !== 'function') {
        throw error('VALIDATOR_UNAVAILABLE', 'M20 Character DNA validator tidak tersedia.');
      }
    }


    function requireNoNoseReview(snapshot) {
      let result;
      try {
        result = reflectApply(modelMethods.noNoseStatus, model, [snapshot]);
      } catch (_) {
        throw error('NO_NOSE_REVIEW_REQUIRED', 'M20 NO NOSE verifier tidak tersedia; status tetap REVIEW_REQUIRED.');
      }
      if (!isStrictNoNoseReview(result)) {
        throw error('NO_NOSE_REVIEW_REQUIRED', 'Bukti NO NOSE harus berupa status REVIEW_REQUIRED dengan alasan valid; preview ditolak.');
      }
      return result;
    }

    function readAuthorization(snapshot, action) {
      if (!model || typeof modelMethods.authorize !== 'function') {
        return {
          valid: false,
          allowed: false,
          status: 'UNAVAILABLE',
          reason: 'M20 authority API tidak tersedia; akses ditahan.'
        };
      }
      try {
        return authorizationDecision(reflectApply(modelMethods.authorize, model, [snapshot, action]));
      } catch (_) {
        return {
          valid: false,
          allowed: false,
          status: 'UNAVAILABLE',
          reason: 'M20 authorization gagal; akses ditahan.'
        };
      }
    }

    function authorization() {
      const selected = candidate || savedVersion;
      if (!selected) {
        if (!model || typeof modelMethods.authorize !== 'function') {
          return {
            status: 'UNAVAILABLE',
            allowed: false,
            reason: 'M20 authority API tidak tersedia; akses ditahan.'
          };
        }
        return { status: 'NOT_CHECKED', allowed: false, reason: 'Belum ada input DNA.' };
      }
      if (authorizationCheckInProgress) {
        return {
          status: 'CHECK_IN_PROGRESS',
          allowed: false,
          reason: 'M20 authority check sedang berlangsung; snapshot reentrant ditahan.'
        };
      }
      authorizationCheckInProgress = true;
      try {
        const result = readAuthorization(selected.snapshot, 'use');
        return {
          status: result.status,
          allowed: result.valid && result.allowed,
          reason: result.reason
        };
      } finally {
        authorizationCheckInProgress = false;
      }
    }

    function readiness(authorizationOverride) {
      const validatorAvailable = !!(model &&
        typeof modelMethods.parse === 'function' &&
        typeof modelMethods.serialize === 'function' &&
        typeof modelMethods.noNoseStatus === 'function');
      const compatibilityValue = modelDiagnostics.compatibility;
      const compatibility = typeof compatibilityValue === 'string' &&
        utf8ByteLength(compatibilityValue, 64) <= 64 &&
        regexTest(/^[A-Za-z0-9][A-Za-z0-9_.:-]*(?:\/[A-Za-z0-9][A-Za-z0-9_.:-]*)?$/, compatibilityValue)
        ? compatibilityValue : 'unavailable';
      const limitsStatusValue = modelDiagnostics.limitsStatus;
      const limitsStatus = typeof limitsStatusValue === 'string' &&
        regexTest(/^[A-Z][A-Z0-9_]{0,63}$/, limitsStatusValue)
        ? limitsStatusValue : 'UNKNOWN';
      const exactVersionStatus = savedResolverStatus === 'NOT_CHECKED' && !exactVersionApiReady
        ? 'UNAVAILABLE' : savedResolverStatus;
      const exactVersionDetail = !exactVersionApiReady
        ? 'API exact-version M20 tidak lengkap (validator, authority, dan canonical resolver/reference); tidak ada fallback ke latest.'
        : exactVersionStatus === 'UNAVAILABLE'
          ? 'Resolver mengembalikan unavailable; tidak ada fallback ke latest.'
          : exactVersionStatus === 'AUTHORITY_DENIED'
            ? 'M20 menolak read authority untuk versi tersimpan; tidak ada fallback ke latest.'
            : 'Versi tersimpan hanya boleh dipreview setelah resolver exact-version mengembalikan snapshot dan authority.';
      const facts = runtimeFacts();
      const auth = authorizationOverride || authorization();
      const diagnostics = [
        {
          label: 'M20 strict validator',
          status: validatorAvailable ? 'AVAILABLE' : 'MISSING',
          detail: validatorAvailable ? 'M20 parse/serialize/noNoseStatus tersedia.' : 'M20 validator tidak lengkap.',
          blocking: !validatorAvailable
        },
        {
          label: 'M20 rig compatibility',
          status: compatibility === 'unavailable' ? 'UNAVAILABLE' : 'UNVERIFIED',
          detail: 'M20.compatibility=' + compatibility + '; registry kompatibilitas rig belum disahkan.',
          blocking: true
        },
        {
          label: 'M20 read/use authority',
          status: auth.status,
          detail: auth.reason,
          blocking: auth.status === 'UNAVAILABLE' || (!!(candidate || savedVersion) && !auth.allowed)
        },
        {
          label: 'M20 exact-version resolver',
          status: exactVersionStatus,
          detail: exactVersionDetail,
          blocking: exactVersionStatus === 'UNAVAILABLE' || exactVersionStatus === 'AUTHORITY_DENIED'
        },
        {
          label: 'M21 candidate/session bridge',
          status: candidate ? 'AVAILABLE_UNVERIFIED' : 'UNAVAILABLE',
          detail: candidate
            ? 'M21 menyerahkan snapshot DNA kanonis immutable hanya di memori sesi; M22 memvalidasi ulang dengan M20. Candidate/session ID tetap klaim, bukan bukti ownership atau authority.'
            : 'M21 belum menyerahkan candidate current melalui handoff immutable; tidak ada fallback ke summary atau storage.',
          blocking: !candidate
        },
        {
          label: 'M11 actual rig source',
          status: facts.m11Source ? 'BUNDLED' : 'MISSING',
          detail: facts.m11Source
            ? 'FC_CHARACTER_SOURCE tersedia sebagai source tepercaya; belum ada adapter DNA→rig yang disahkan.'
            : 'FC_CHARACTER_SOURCE tidak tersedia pada build ini.',
          blocking: !facts.m11Source
        },
        {
          label: 'M12 preview surface',
          status: facts.m12SceneSurface ? 'SCENE_ONLY' : 'MISSING',
          detail: facts.m12SceneSurface
            ? 'Helper srcdoc M12 adalah surface scene HTML, bukan lifecycle/API khusus character rig.'
            : 'Helper sandbox M12 tidak tersedia.',
          blocking: true
        },
        {
          label: 'DNA→M11 rig adapter',
          status: 'UNAVAILABLE',
          detail: 'Tidak ada mapping kanonis descriptor/rasio DNA ke parameter FCCharacter; metadata rig M20 belum membuktikan compatibility.',
          blocking: true
        },
        {
          label: 'NO NOSE visual',
          status: 'REVIEW_REQUIRED',
          detail: 'M20 noNoseStatus hanya memberi REVIEW_REQUIRED; tidak ada klaim visual PASS.',
          blocking: true
        },
        {
          label: 'M20 resource limits',
          status: limitsStatus,
          detail: 'Batas M20 berstatus ' + limitsStatus + '; bukan kuota produk yang disahkan.',
          blocking: false
        }
      ];
      const blockers = arrayMap(arrayFilter(diagnostics, function (item) { return item.blocking; }),
        function (item) { return item.label + ': ' + item.detail; });
      return { previewReady: false, diagnostics: diagnostics, blockers: blockers };
    }

    function state(authorizationOverride) {
      const stateGeneration = generation;
      const identity = candidate ? {
        kind: 'candidate-claim',
        candidateId: candidate.candidateId,
        sessionId: candidate.sessionId,
        claimedAssetId: candidate.assetId,
        claimedAssetVersion: candidate.assetVersion,
        schemaVersion: candidate.schemaVersion,
        identityTrust: 'UNVERIFIED'
      } : savedVersion ? {
        kind: 'stored',
        assetId: savedVersion.assetId,
        assetVersion: savedVersion.assetVersion,
        schemaVersion: savedVersion.schemaVersion,
        identityTrust: 'M20_EXACT_VERSION'
      } : null;
      const palette = candidate ? arraySlice(candidate.palette) :
        savedVersion ? arraySlice(savedVersion.palette) : [];
      const check = readiness(authorizationOverride);
      if (generation !== stateGeneration) {
        return state({
          status: 'STALE_SNAPSHOT',
          allowed: false,
          reason: 'M20 authority callback mengubah state M22 saat snapshot dibangun; status ditahan secara fail-closed.'
        });
      }
      const diagnostics = arrayMap(check.diagnostics, function (item) {
        return freezeValue(assign({}, item));
      });
      const frozenInspection = arrayMap(inspectionCoverage, function (item) {
        return freezeValue(assign({}, item));
      });
      const frozenTiles = arrayMap(tiles, function (tile) {
        const copy = assign({}, tile);
        if (tile.source && typeof tile.source === 'object') {
          copy.source = freezeValue(assign({}, tile.source));
        }
        return freezeValue(copy);
      });
      let renderStatus = 'NOT_STARTED';
      if (status === STATUS.CANCELLED) renderStatus = 'CANCELLED';
      else if (status === STATUS.CLOSED) renderStatus = 'CLOSED';
      else if (status === STATUS.INVALID_CANDIDATE) renderStatus = 'BLOCKED_INPUT';
      else if (status === STATUS.UNSUPPORTED) renderStatus = 'UNSUPPORTED';
      else if (status === STATUS.DEPENDENCY_UNAVAILABLE || arraySome(tiles, function (tile) {
        return tile.status === 'BLOCKED';
      })) renderStatus = 'BLOCKED_DEPENDENCY';
      return freezeValue({
        version: VERSION,
        status: status,
        renderStatus: renderStatus,
        artisticReviewStatus: 'REVIEW_REQUIRED',
        message: message,
        identity: identity ? freezeValue(identity) : null,
        palette: freezeValue(palette),
        inspectionCoverage: freezeValue(frozenInspection),
        visualStatus: 'REVIEW_REQUIRED',
        noNoseStatus: 'REVIEW_REQUIRED',
        readiness: freezeValue({
          previewReady: check.previewReady,
          diagnostics: freezeValue(diagnostics),
          blockers: freezeValue(arraySlice(check.blockers))
        }),
        tileCount: frozenTiles.length,
        tiles: freezeValue(frozenTiles),
        generation: generation
      });
    }

    function emit(authorizationOverride) {
      const emissionGeneration = generation;
      const current = state(authorizationOverride);
      // State construction itself may invoke M20 authority. If that callback
      // re-enters M22, the nested operation already emitted the current state;
      // never publish the stale outer snapshot afterward.
      if (generation !== emissionGeneration) return current;
      const snapshot = [];
      for (let index = 0; index < listeners.length; index++) {
        snapshot[index] = listeners[index];
      }
      for (let index = 0; index < snapshot.length; index++) {
        const listener = snapshot[index];
        try { listener(current); } catch (_) {}
        // A nested operation emits its newer snapshot synchronously. Stop this
        // outer fan-out immediately so later listeners cannot receive an older
        // snapshot after they have already observed the newer state.
        if (generation !== emissionGeneration) {
          return state({
            status: 'STALE_SNAPSHOT',
            allowed: false,
            reason: 'State M22 berubah selama notifikasi subscriber; authority ditahan sampai pemeriksaan berikutnya.'
          });
        }
      }
      return current;
    }

    function invalidate() {
      generation++;
      candidate = null;
      savedVersion = null;
      savedResolverStatus = 'NOT_CHECKED';
      tiles = [];
      inspectionCoverage = [];
    }

    function operationIsCurrent(expectedGeneration) {
      return !closed && generation === expectedGeneration;
    }

    function assertOperationCurrent(expectedGeneration) {
      if (!operationIsCurrent(expectedGeneration)) {
        throw error('STALE_OPERATION', 'Operasi M22 ditolak karena state sesi berubah selama validasi.');
      }
    }

    function staleOperationResult() {
      return { ok: false, code: 'STALE_OPERATION', renderInvoked: false, state: state() };
    }

    function setCandidate(input) {
      let operationGeneration = null;
      try {
        requireOpen();
        invalidate();
        operationGeneration = generation;
        requireModel();
        const record = dataRecord(input, 'M21 candidate envelope',
          ['candidateId', 'sessionId', 'assetJSON'],
          ['candidateId', 'sessionId', 'assetJSON']);
        const candidateId = token(record.candidateId, 'candidateId');
        const sessionId = token(record.sessionId, 'sessionId');
        if (typeof record.assetJSON !== 'string') {
          throw error('INVALID_CANDIDATE', 'Snapshot DNA harus berupa JSON mentah hasil M20; objek eksternal tidak diterima.');
        }
        const normalized = reflectApply(modelMethods.parse, model, [record.assetJSON]);
        assertOperationCurrent(operationGeneration);
        const snapshot = reflectApply(modelMethods.serialize, model, [normalized]);
        assertOperationCurrent(operationGeneration);
        const rechecked = reflectApply(modelMethods.parse, model, [snapshot]);
        assertOperationCurrent(operationGeneration);
        requireNoNoseReview(snapshot);
        assertOperationCurrent(operationGeneration);
        const nextCandidate = freezeValue({
          candidateId: candidateId,
          sessionId: sessionId,
          snapshot: snapshot,
          assetId: rechecked.id,
          assetVersion: rechecked.assetVersion,
          schemaVersion: rechecked.schemaVersion,
          palette: freezeValue(arraySlice(rechecked.dna.palette))
        });
        const nextInspection = buildInspection(rechecked);
        assertOperationCurrent(operationGeneration);
        candidate = nextCandidate;
        inspectionCoverage = nextInspection;
        status = STATUS.CANDIDATE_READY;
        message = 'M20 strict parse berhasil. Candidate/session identity tetap klaim; M21 handoff telah diterima tetapi bukan bukti ownership/authority dan preview tetap fail-closed.';
        const current = emit();
        if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
        return { ok: true, state: current };
      } catch (cause) {
        const code = errorCode(cause);
        if (closed || code === 'CLOSED') {
          return { ok: false, code: 'CLOSED', state: state() };
        }
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        candidate = null;
        savedVersion = null;
        tiles = [];
        inspectionCoverage = [];
        status = STATUS.INVALID_CANDIDATE;
        message = safeMessage(cause);
        const current = emit();
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        return { ok: false, code: code || 'INVALID_CANDIDATE', state: current };
      }
    }
    function clearCandidate() {
      if (closed) return state();
      invalidate();
      status = STATUS.EMPTY;
      message = 'Tidak ada candidate M21 current. Tidak ada snapshot lama yang dipertahankan atau dipulihkan.';
      return emit();
    }

    function setSavedVersion(referenceJSON) {
      let operationGeneration = null;
      try {
        requireOpen();
        invalidate();
        operationGeneration = generation;
        requireModel();
        if (typeof referenceJSON !== 'string' ||
            typeof modelMethods.resolveProjectReference !== 'function' ||
            typeof modelMethods.authorize !== 'function' ||
            typeof modelMethods.normalizeCharacterReference !== 'function' ||
            typeof modelMethods.createProjectReference !== 'function') {
          throw error('EXACT_VERSION_UNAVAILABLE', 'M20 exact-version resolver, authority, atau canonical reference API tidak tersedia.');
        }
        const requestedReference = reflectApply(modelMethods.normalizeCharacterReference, model, [referenceJSON]);
        assertOperationCurrent(operationGeneration);
        const rawResolution = reflectApply(modelMethods.resolveProjectReference, model, [referenceJSON]);
        assertOperationCurrent(operationGeneration);
        const resolution = dataRecord(
          rawResolution,
          'M20 exact-version resolver response',
          ['status', 'reason', 'assetJSON', 'assetJson', 'asset'],
          ['status']
        );
        assertOperationCurrent(operationGeneration);
        const resolverStatusBytes = typeof resolution.status === 'string'
          ? utf8ByteLength(resolution.status, 32) : 0;
        if (typeof resolution.status !== 'string' ||
            resolverStatusBytes < 1 ||
            resolverStatusBytes > 32 ||
            !stringTrim(resolution.status)) {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Status M20 exact-version resolver harus berupa teks bounded 1–32 byte.');
        }
        const resolverReasonBytes = typeof resolution.reason === 'string'
          ? utf8ByteLength(resolution.reason, 512) : 0;
        if (hasOwn(resolution, 'reason') &&
            (typeof resolution.reason !== 'string' ||
             resolverReasonBytes < 1 ||
             resolverReasonBytes > 512 ||
             !stringTrim(resolution.reason))) {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Alasan resolver M20 harus berupa teks non-kosong hingga 512 byte UTF-8.');
        }
        const payloadKeys = arrayFilter(['assetJSON', 'assetJson', 'asset'], function (key) {
          return hasOwn(resolution, key);
        });
        const resolved = arrayIncludes(['available', 'resolved'], resolution.status);
        if ((resolved && payloadKeys.length !== 1) || (!resolved && payloadKeys.length !== 0)) {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Status resolver M20 dan jumlah snapshot exact-version tidak konsisten.');
        }
        if (!resolved) {
          savedResolverStatus = 'UNAVAILABLE';
          status = STATUS.DEPENDENCY_UNAVAILABLE;
          message = 'M20 exact-version resolver mengembalikan unavailable. Tidak ada fallback ke versi latest.';
          const current = emit();
          if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
          return { ok: false, code: 'EXACT_VERSION_UNAVAILABLE', state: current };
        }
        const payloadKey = payloadKeys[0];
        const value = resolution[payloadKey];
        if (value === null || value === undefined || value === '') {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Resolver tidak mengembalikan snapshot DNA exact-version.');
        }
        if ((payloadKey === 'assetJSON' || payloadKey === 'assetJson') && typeof value !== 'string') {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Field assetJSON resolver M20 harus berupa string JSON.');
        }
        if (payloadKey === 'asset' && typeof value !== 'string' &&
            (!value || typeof value !== 'object' || isArray(value))) {
          throw error('EXACT_VERSION_UNAVAILABLE', 'Field asset resolver M20 harus berupa object DNA atau string JSON.');
        }
        const raw = typeof value === 'string' ? value : reflectApply(modelMethods.serialize, model, [value]);
        assertOperationCurrent(operationGeneration);
        const asset = reflectApply(modelMethods.parse, model, [raw]);
        assertOperationCurrent(operationGeneration);
        const resolvedReference = reflectApply(modelMethods.createProjectReference, model, [asset]);
        assertOperationCurrent(operationGeneration);
        if (stringify(resolvedReference) !== stringify(requestedReference)) {
          throw error('EXACT_VERSION_MISMATCH',
            'Snapshot M20 tidak cocok dengan exact character reference yang diminta (ID/versi/owner/namespace/rig/dependency). Tidak ada fallback ke versi latest.');
        }
        const authorizationResult = readAuthorization(raw, 'read');
        assertOperationCurrent(operationGeneration);
        if (!authorizationResult.valid || !authorizationResult.allowed) {
          savedResolverStatus = 'AUTHORITY_DENIED';
          status = STATUS.DEPENDENCY_UNAVAILABLE;
          message = authorizationResult.valid
            ? 'M20 menolak read authority untuk versi tersimpan. Preview diblokir.'
            : 'M20 authorization response tidak valid/tersedia; read versi tersimpan diblokir secara fail-closed.';
          const current = emit();
          if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
          return { ok: false, code: 'READ_AUTHORITY_DENIED', state: current };
        }
        requireNoNoseReview(raw);
        assertOperationCurrent(operationGeneration);
        const serialized = reflectApply(modelMethods.serialize, model, [asset]);
        assertOperationCurrent(operationGeneration);
        const nextSavedVersion = freezeValue({
          snapshot: serialized,
          assetId: asset.id,
          assetVersion: asset.assetVersion,
          schemaVersion: asset.schemaVersion,
          palette: freezeValue(arraySlice(asset.dna.palette))
        });
        const nextInspection = buildInspection(asset);
        assertOperationCurrent(operationGeneration);
        savedVersion = nextSavedVersion;
        inspectionCoverage = nextInspection;
        savedResolverStatus = 'AVAILABLE';
        status = STATUS.CANDIDATE_READY;
        message = 'Exact saved version resolved; M20 use authority, compatibility, dan adapter rig tetap wajib.';
        const current = emit();
        if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
        return { ok: true, state: current };
      } catch (cause) {
        const code = errorCode(cause);
        if (closed || code === 'CLOSED') {
          return { ok: false, code: 'CLOSED', state: state() };
        }
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        savedResolverStatus = 'UNAVAILABLE';
        status = STATUS.DEPENDENCY_UNAVAILABLE;
        message = safeMessage(cause);
        const current = emit();
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        return { ok: false, code: code || 'DEPENDENCY_UNAVAILABLE', state: current };
      }
    }
    function makePlan(asset, sourceIdentity) {
      const poses = asset.dna.poses;
      const expressions = asset.dna.expressions;
      if (!poses.length || !expressions.length) {
        throw error('SHEET_EMPTY', 'Pose dan expression DNA wajib tersedia.');
      }
      if (poses.length > MAX_POSES || expressions.length > MAX_EXPRESSIONS ||
          poses.length * expressions.length > MAX_TILES) {
        throw error('SHEET_LIMIT_EXCEEDED',
          'Pose/expression melebihi batas teknis M22 (' + MAX_POSES + ' pose × ' +
          MAX_EXPRESSIONS + ' ekspresi). Tidak ada tile yang dipotong diam-diam.');
      }
      const plan = [];
      for (let poseIndex = 0; poseIndex < poses.length; poseIndex++) {
        const pose = poses[poseIndex];
        for (let expressionIndex = 0; expressionIndex < expressions.length; expressionIndex++) {
          const expression = expressions[expressionIndex];
          arrayPush(plan, {
            key: '' + (plan.length + 1),
            pose: pose,
            expression: expression,
            status: 'BLOCKED',
            reason: '',
            url: null,
            source: freezeValue(assign({}, sourceIdentity))
          });
        }
      }
      return plan;
    }

    async function preview() {
      let authorizationForState = null;
      let operationGeneration = null;
      try {
        requireOpen();
        generation++;
        operationGeneration = generation;
        requireModel();
        if (!candidate && !savedVersion) {
          status = STATUS.INVALID_CANDIDATE;
          message = 'Tidak ada kandidat M21 atau versi tersimpan yang dipilih.';
          tiles = [];
          const current = emit();
          if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
          return { ok: false, code: 'INPUT_UNAVAILABLE', renderInvoked: false, state: current };
        }
        const selected = candidate || savedVersion;
        const snapshot = selected.snapshot;
        const asset = reflectApply(modelMethods.parse, model, [snapshot]);
        assertOperationCurrent(operationGeneration);
        requireNoNoseReview(snapshot);
        assertOperationCurrent(operationGeneration);
        authorizationForState = readAuthorization(snapshot, 'use');
        assertOperationCurrent(operationGeneration);
        if (!authorizationForState.valid || !authorizationForState.allowed) {
          tiles = [];
          status = STATUS.DEPENDENCY_UNAVAILABLE;
          message = authorizationForState.valid
            ? 'M20 menolak use authority; matriks metadata tidak dibuat.'
            : 'M20 use authorization tidak valid/tersedia; matriks metadata tidak dibuat.';
          const current = emit(authorizationForState);
          if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
          return {
            ok: false,
            code: 'USE_AUTHORITY_DENIED',
            renderInvoked: false,
            state: current
          };
        }
        const sourceIdentity = candidate ? {
          kind: 'candidate-claim',
          candidateId: candidate.candidateId,
          sessionId: candidate.sessionId,
          claimedAssetId: asset.id,
          claimedAssetVersion: asset.assetVersion,
          schemaVersion: asset.schemaVersion,
          identityTrust: 'UNVERIFIED',
          generation: operationGeneration
        } : {
          kind: 'stored',
          assetId: asset.id,
          assetVersion: asset.assetVersion,
          schemaVersion: asset.schemaVersion,
          identityTrust: 'M20_EXACT_VERSION',
          generation: operationGeneration
        };
        const plan = makePlan(asset, sourceIdentity);
        assertOperationCurrent(operationGeneration);
        const check = readiness(authorizationForState);
        assertOperationCurrent(operationGeneration);
        const reason = arrayJoin(check.blockers, ' | ') ||
          'Tidak ada adapter DNA→M11 rig tepercaya yang tersedia.';
        const nextTiles = arrayMap(plan, function (tile) {
          return assign({}, tile, { status: 'BLOCKED', reason: reason, url: null });
        });
        assertOperationCurrent(operationGeneration);
        tiles = nextTiles;
        status = STATUS.DEPENDENCY_UNAVAILABLE;
        message = 'Matriks pose/expression hanya disiapkan sebagai metadata. Tidak ada render dijalankan. ' + reason;
        const current = emit(authorizationForState);
        if (!operationIsCurrent(operationGeneration)) return staleOperationResult();
        return {
          ok: false,
          code: 'DEPENDENCY_UNAVAILABLE',
          renderInvoked: false,
          state: current
        };
      } catch (cause) {
        const code = errorCode(cause);
        if (closed || code === 'CLOSED') {
          return { ok: false, code: 'CLOSED', renderInvoked: false, state: state() };
        }
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        tiles = [];
        status = arrayIncludes(['SHEET_LIMIT_EXCEEDED', 'SHEET_EMPTY'], code) ? STATUS.UNSUPPORTED :
          STATUS.DEPENDENCY_UNAVAILABLE;
        message = safeMessage(cause);
        const current = emit(authorizationForState);
        if (operationGeneration !== null && !operationIsCurrent(operationGeneration)) {
          return staleOperationResult();
        }
        return {
          ok: false,
          code: code || 'DEPENDENCY_UNAVAILABLE',
          renderInvoked: false,
          state: current
        };
      }
    }
    function refresh() {
      if (closed) return state();
      generation++;
      tiles = [];
      status = candidate || savedVersion ? STATUS.CANDIDATE_READY : STATUS.EMPTY;
      message = candidate || savedVersion
        ? 'Status dependensi diperbarui dan matriks lama dibersihkan. Preview tetap diblokir sampai seluruh kontrak tepercaya tersedia.'
        : 'Menunggu candidate M21 atau versi tersimpan; matriks lama dibersihkan dan tidak ada render dijalankan.';
      return emit();
    }

    function cancel() {
      if (closed) return state();
      const activeMatrix = arraySome(tiles, function (tile) {
        return tile.status !== 'CANCELLED';
      });
      if (!activeMatrix) return state();
      generation++;
      tiles = arrayMap(tiles, function (tile) {
        return assign({}, tile, { status: 'CANCELLED', reason: 'Preview dibatalkan.', url: null });
      });
      status = STATUS.CANCELLED;
      message = 'Matriks pose/expression dibatalkan. Candidate, versi tersimpan, proyek, dan storage tidak diubah; tidak ada rig yang dirender.';
      return emit();
    }

    function subscribe(listener) {
      if (closed) throw error('CLOSED', 'Controller preview sudah ditutup.');
      if (typeof listener !== 'function') throw error('INVALID_LISTENER', 'Listener harus berupa fungsi.');
      addListener(listener);
      try { listener(state()); } catch (_) {}
      return function () { removeListener(listener); };
    }

    function close() {
      if (closed) return state();
      generation++;
      candidate = null;
      savedVersion = null;
      tiles = [];
      inspectionCoverage = [];
      savedResolverStatus = 'NOT_CHECKED';
      closed = true;
      status = STATUS.CLOSED;
      message = 'Preview ditutup; state sesi sementara dibersihkan.';
      const current = emit();
      listeners.length = 0;
      return current;
    }

    return freezeValue({
      version: VERSION,
      setCandidate: setCandidate,
      clearCandidate: clearCandidate,
      setSavedVersion: setSavedVersion,
      preview: preview,
      refresh: refresh,
      cancel: cancel,
      subscribe: subscribe,
      getState: function () { return state(); },
      close: close
    });
  }

  function mount(container, options) {
    if (!container || !root.document) throw error('DOM_UNAVAILABLE', 'Kontainer DOM preview tidak tersedia.');
    const doc = root.document;
    const controller = createController(options);
    const section = doc.createElement('section');
    section.className = 'character-preview-m22';
    section.setAttribute('aria-label', 'Character preview V7-3');
    section.style.cssText = 'margin:16px 0;padding:16px;border:1px solid #3b4050;border-radius:12px;background:#171a22;color:#f3f4f6;min-width:0';
    const style = doc.createElement('style');
    style.textContent = '.character-preview-m22 .m22-head{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}.character-preview-m22 .m22-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px}.character-preview-m22 .m22-tile{min-width:0;padding:10px;border:1px solid #3b4050;border-radius:9px;background:#202430;overflow-wrap:anywhere}.character-preview-m22 .m22-meta{font-size:12px;color:#c4c8d4;overflow-wrap:anywhere}.character-preview-m22 .m22-diagnostics{display:grid;gap:7px;margin:12px 0;padding-left:20px}.character-preview-m22 .m22-coverage{display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:8px;margin:12px 0;padding:0;list-style:none}.character-preview-m22 .m22-coverage li{min-width:0;padding:9px;border:1px solid #3b4050;border-radius:8px;background:#202430;overflow-wrap:anywhere}.character-preview-m22 .m22-coverage strong{display:block;margin-bottom:4px}.character-preview-m22 .m22-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}.character-preview-m22 button{min-height:40px;padding:8px 12px}.character-preview-m22 button:disabled{opacity:.55}.character-preview-m22 :focus-visible{outline:2px solid #d4cbff;outline-offset:3px}@media(max-width:600px){.character-preview-m22{padding:12px!important}}';
    const head = doc.createElement('div');
    head.className = 'm22-head';
    const title = doc.createElement('h3');
    title.textContent = 'Character preview — V7-3 / M22';
    const badge = doc.createElement('span');
    badge.textContent = 'READ-ONLY';
    badge.style.cssText = 'font-size:11px;letter-spacing:.06em;padding:4px 8px;border:1px solid #72788b;border-radius:20px';
    head.append(title, badge);

    const statusNode = doc.createElement('p');
    statusNode.setAttribute('role', 'status');
    statusNode.setAttribute('aria-live', 'polite');
    statusNode.style.cssText = 'margin:10px 0;color:#f5d58a';
    const identity = doc.createElement('p');
    identity.className = 'm22-meta';
    identity.textContent = 'Identitas: menunggu candidate M21 atau versi tersimpan.';
    const note = doc.createElement('p');
    note.className = 'm22-meta';
    note.textContent = 'NO NOSE: REVIEW_REQUIRED. Matriks teknis bukan visual PASS, persetujuan artistik, atau hak simpan.';
    const diagnostics = doc.createElement('ul');
    diagnostics.className = 'm22-diagnostics';
    const coverageHeading = doc.createElement('h4');
    coverageHeading.textContent = 'Cakupan inspeksi DNA — metadata saja, belum dirender';
    const coverage = doc.createElement('ul');
    coverage.className = 'm22-coverage';
    coverage.setAttribute('aria-label', 'Cakupan deskriptor DNA dan status render');
    const actions = doc.createElement('div');
    actions.className = 'm22-actions';
    const refreshButton = doc.createElement('button');
    refreshButton.type = 'button';
    refreshButton.textContent = 'Periksa prasyarat';
    const importButton = doc.createElement('button');
    importButton.type = 'button';
    importButton.textContent = 'Ambil candidate M21';
    const planButton = doc.createElement('button');
    planButton.type = 'button';
    planButton.textContent = 'Susun matriks pose / expression';
    planButton.disabled = true;
    const renderButton = doc.createElement('button');
    renderButton.type = 'button';
    renderButton.textContent = 'Render actual rig';
    renderButton.disabled = true;
    const cancelButton = doc.createElement('button');
    cancelButton.type = 'button';
    cancelButton.textContent = 'Batalkan matriks';
    cancelButton.disabled = true;
    actions.append(refreshButton, importButton, planButton, renderButton, cancelButton);
    const grid = doc.createElement('div');
    grid.className = 'm22-grid';
    const limitation = doc.createElement('p');
    limitation.className = 'm22-meta';
    limitation.textContent = 'Tidak ada gambar stok, promo, mockup, atau placeholder yang ditampilkan sebagai karakter. Tidak ada render dijalankan selama prasyarat belum terpenuhi.';
    section.append(style, head, statusNode, identity, note, diagnostics, coverageHeading, coverage, actions, grid, limitation);
    container.append(section);

    function renderState(current) {
      statusNode.textContent = current.status + ' · render ' + current.renderStatus +
        ' · review visual ' + current.artisticReviewStatus + ' — ' + current.message;
      identity.textContent = current.identity
        ? 'Sumber: ' + current.identity.kind +
          ' · Candidate claim: ' + (current.identity.candidateId || '—') +
          ' · Session claim: ' + (current.identity.sessionId || '—') +
          ' · Asset ID claim: ' + (current.identity.claimedAssetId || current.identity.assetId) +
          ' · DNA version claim: ' + (current.identity.claimedAssetVersion || current.identity.assetVersion) +
          ' · Identity trust: ' + (current.identity.identityTrust || 'M20 exact-version')
        : 'Identitas: menunggu candidate M21 atau versi tersimpan.';
      diagnostics.replaceChildren();
      for (let diagnosticIndex = 0; diagnosticIndex < current.readiness.diagnostics.length; diagnosticIndex++) {
        const item = current.readiness.diagnostics[diagnosticIndex];
        const line = doc.createElement('li');
        const label = doc.createElement('strong');
        label.textContent = item.label + ' — ' + item.status + ': ';
        const detail = doc.createElement('span');
        detail.textContent = item.detail;
        line.append(label, detail);
        diagnostics.append(line);
      }
      coverage.replaceChildren();
      for (let coverageIndex = 0; coverageIndex < current.inspectionCoverage.length; coverageIndex++) {
        const item = current.inspectionCoverage[coverageIndex];
        const line = doc.createElement('li');
        const label = doc.createElement('strong');
        label.textContent = item.label + ' — descriptor ' + item.descriptorStatus;
        const detail = doc.createElement('span');
        detail.textContent = item.summary + ' · render ' + item.renderStatus +
          ' · review ' + item.visualReviewStatus;
        line.append(label, detail);
        coverage.append(line);
      }
      planButton.disabled = !current.identity || arraySome(current.readiness.diagnostics, function (item) {
        return item.label === 'M20 read/use authority' && item.blocking;
      });
      renderButton.disabled = true;
      cancelButton.disabled = current.tileCount === 0 ||
        current.status === STATUS.CANCELLED || current.status === STATUS.CLOSED;
      grid.replaceChildren();
      for (let tileIndex = 0; tileIndex < current.tiles.length; tileIndex++) {
        const tile = current.tiles[tileIndex];
        const card = doc.createElement('article');
        card.className = 'm22-tile';
        const heading = doc.createElement('h4');
        heading.textContent = tile.pose + ' · ' + tile.expression;
        const result = doc.createElement('p');
        result.className = 'm22-meta';
        const source = tile.source;
        const sourceLabel = source && source.kind === 'candidate-claim'
          ? 'Candidate ' + source.candidateId + ' / session ' + source.sessionId +
            ' · claimed DNA v' + source.claimedAssetVersion
          : source && source.kind === 'stored'
            ? 'Saved asset ' + source.assetId + ' · DNA v' + source.assetVersion
            : 'Input source unavailable';
        result.textContent = tile.status + (tile.reason ? ' — ' + tile.reason : '') +
          ' · ' + sourceLabel;
        card.append(heading, result);
        grid.append(card);
      }
    }

    const unsubscribe = controller.subscribe(renderState);
    let observedStudioPanel = null;
    let unsubscribeStudio = null;
    let studioNotificationVersion = 0;
    function observeM21Panel(studioPanel) {
      if (studioPanel === observedStudioPanel) return typeof unsubscribeStudio === 'function';
      if (typeof unsubscribeStudio === 'function') {
        try { unsubscribeStudio(); } catch (_) {}
      }
      unsubscribeStudio = null;
      observedStudioPanel = studioPanel || null;
      if (!studioPanel) {
        controller.clearCandidate();
        statusNode.textContent = 'M21 panel tidak tersedia; candidate dibersihkan.';
        return false;
      }
      const subscribe = readOwnDataField(studioPanel, 'subscribe');
      if (typeof subscribe !== 'function') {
        controller.clearCandidate();
        statusNode.textContent = 'M21 tidak menyediakan subscription lifecycle; import ditahan dan candidate dibersihkan.';
        return false;
      }
      try {
        const onSessionChange = function () {
          // Ignore notifications from a panel that has already been replaced.
          if (observedStudioPanel !== studioPanel) return;
          studioNotificationVersion++;
          controller.clearCandidate();
          statusNode.textContent = 'State M21 berubah; snapshot M22 sebelumnya dibersihkan. Ambil ulang candidate terbaru jika masih valid.';
        };
        const stop = reflectApply(subscribe, studioPanel, [onSessionChange]);
        if (typeof stop !== 'function') {
          controller.clearCandidate();
          statusNode.textContent = 'M21 subscription tidak mengembalikan unsubscribe; import ditahan secara fail-closed.';
          return false;
        }
        unsubscribeStudio = stop;
        return true;
      } catch (_) {
        controller.clearCandidate();
        statusNode.textContent = 'Langganan status M21 gagal; snapshot M22 dibersihkan secara fail-closed.';
        return false;
      }
    }
    function handoffStillCurrent(studioPanel, notificationVersion) {
      const panelStillActive = readOwnDataField(root, 'FramecraftCharacterStudioPanel') === studioPanel;
      const lifecycleStillCurrent = studioNotificationVersion === notificationVersion;
      if (panelStillActive && lifecycleStillCurrent) return true;
      if (!panelStillActive) {
        if (typeof unsubscribeStudio === 'function') {
          try { unsubscribeStudio(); } catch (_) {}
        }
        unsubscribeStudio = null;
        observedStudioPanel = null;
      }
      controller.clearCandidate();
      statusNode.textContent = !panelStillActive
        ? 'M21 panel berubah selama handoff/validasi; candidate ditolak. Ulangi import dari panel aktif.'
        : 'State M21 berubah selama handoff/validasi; candidate ditolak. Ambil ulang candidate terbaru.';
      return false;
    }
    function syncM21Candidate() {
      const studioPanel = readOwnDataField(root, 'FramecraftCharacterStudioPanel');
      if (!observeM21Panel(studioPanel)) return false;
      const notificationVersion = studioNotificationVersion;
      const getPreviewCandidate = readOwnDataField(studioPanel, 'getPreviewCandidate');
      if (typeof getPreviewCandidate !== 'function') {
        controller.clearCandidate();
        statusNode.textContent = 'M21 handoff tidak tersedia. Tidak ada candidate lama yang digunakan.';
        return false;
      }
      let envelope;
      try {
        envelope = reflectApply(getPreviewCandidate, studioPanel, []);
      } catch (_) {
        controller.clearCandidate();
        statusNode.textContent = 'M21 candidate tidak dapat dibaca; snapshot lama dibersihkan.';
        return false;
      }
      // Validate both the panel identity and lifecycle revision after reading
      // the envelope, and again after M20 parsing/serialization completes.
      if (!handoffStillCurrent(studioPanel, notificationVersion)) return false;
      if (!envelope) {
        controller.clearCandidate();
        statusNode.textContent = 'M21 belum memiliki candidate current. Validasi candidate terbaru terlebih dahulu.';
        return false;
      }
      const accepted = controller.setCandidate(envelope);
      if (!handoffStillCurrent(studioPanel, notificationVersion)) return false;
      return accepted.ok;
    }
    const onImport = function () { syncM21Candidate(); };
    const onRefresh = function () {
      syncM21Candidate();
      controller.refresh();
    };
    const onPlan = function () {
      if (syncM21Candidate()) controller.preview();
    };
    const onRender = function () { controller.preview(); };
    const onCancel = function () { controller.cancel(); };
    refreshButton.addEventListener('click', onRefresh);
    importButton.addEventListener('click', onImport);
    planButton.addEventListener('click', onPlan);
    renderButton.addEventListener('click', onRender);
    cancelButton.addEventListener('click', onCancel);
    let panel;
    panel = freezeValue({
      controller: controller,
      destroy: function () {
        unsubscribe();
        if (typeof unsubscribeStudio === 'function') {
          try { unsubscribeStudio(); } catch (_) {}
        }
        unsubscribeStudio = null;
        observedStudioPanel = null;
        refreshButton.removeEventListener('click', onRefresh);
        importButton.removeEventListener('click', onImport);
        planButton.removeEventListener('click', onPlan);
        renderButton.removeEventListener('click', onRender);
        cancelButton.removeEventListener('click', onCancel);
        controller.close();
        section.remove();
        if (root.FramecraftCharacterPreviewPanel === panel) root.FramecraftCharacterPreviewPanel = null;
      }
    });
    return panel;
  }

  const api = freezeValue({
    version: VERSION,
    statuses: STATUS,
    limits: freezeValue({
      maxPoses: MAX_POSES,
      maxExpressions: MAX_EXPRESSIONS,
      maxTiles: MAX_TILES
    }),
    createController: createController,
    mount: mount
  });

  if (root.document) {
    const install = function () {
      const host = root.document.querySelector('.page-preview');
      if (!host || root.FramecraftCharacterPreviewPanel) return;
      try { root.FramecraftCharacterPreviewPanel = mount(host); } catch (_) {}
    };
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', install, { once: true });
    } else {
      install();
    }
  }

  return api;
});
