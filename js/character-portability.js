(function (root, factory) {
  // M25 v55: keep pre-factory M20 resolution within wrapper-local captured intrinsics.
  const wrapperObject = Object;
  const wrapperGetOwnPropertyDescriptor = wrapperObject.getOwnPropertyDescriptor;
  const wrapperHasOwn = wrapperObject.hasOwn;
  const wrapperDefineProperty = wrapperObject.defineProperty;
  // Resolve the optional M20 global only from an own data descriptor. A host getter
  // is not a trusted dependency provider and must not execute during module loading.
  let dna = null;
  try {
    const descriptor = wrapperGetOwnPropertyDescriptor(root, 'FramecraftCharacterDNA');
    if (descriptor && wrapperHasOwn(descriptor, 'value')) dna = descriptor.value;
  } catch (_) {
    // Treat a hostile global descriptor trap as an unavailable M20 contract.
  }
  const api = factory(root, dna);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  // Publish without invoking a pre-existing host setter. A non-configurable,
  // non-writable or accessor slot is left untouched; CommonJS export still works.
  try {
    const existing = wrapperGetOwnPropertyDescriptor(root, 'FramecraftCharacterPortability');
    if (!existing || existing.configurable) {
      wrapperDefineProperty(root, 'FramecraftCharacterPortability', {
        configurable: true,
        enumerable: existing ? existing.enumerable : true,
        writable: true,
        value: api
      });
    } else if (wrapperHasOwn(existing, 'value') && existing.writable) {
      wrapperDefineProperty(root, 'FramecraftCharacterPortability', { value: api });
    }
  } catch (_) {
    // Optional browser-global publication must never invoke host accessors or escape.
  }
})(globalThis, function (root, dna) {
  'use strict';
  // M25 v53: pin object reflection/type checks and remove mutable array dispatch.
  const OBJECT_OBJECT = Object;
  const OBJECT_GET_OWN_PROPERTY_DESCRIPTOR = OBJECT_OBJECT.getOwnPropertyDescriptor;
  const OBJECT_GET_PROTOTYPE_OF = OBJECT_OBJECT.getPrototypeOf;
  const OBJECT_HAS_OWN = OBJECT_OBJECT.hasOwn;
  const OBJECT_FREEZE = OBJECT_OBJECT.freeze;
  // M25 v59: define rejection codes as own data properties, never through prototype setters.
  const OBJECT_DEFINE_PROPERTY = ownDataValue(OBJECT_OBJECT, 'defineProperty');
  const OBJECT_PROTOTYPE = OBJECT_OBJECT.prototype;
  const ARRAY_OBJECT = Array;
  const ARRAY_IS_ARRAY = ARRAY_OBJECT.isArray;
  const NUMBER_OBJECT = Number;
  const NUMBER_IS_SAFE_INTEGER = NUMBER_OBJECT.isSafeInteger;
  const ARRAY_BUFFER_OBJECT = ArrayBuffer;
  const ARRAY_BUFFER_IS_VIEW = ARRAY_BUFFER_OBJECT.isView;
  const SYMBOL_OBJECT = Symbol;
  const SYMBOL_TO_STRING_TAG = SYMBOL_OBJECT.toStringTag;
  const STRING_OBJECT = String;
  const STRING_PROTOTYPE = ownDataValue(STRING_OBJECT, 'prototype');
  const STRING_CHAR_CODE_AT = ownDataValue(STRING_PROTOTYPE, 'charCodeAt');
  const REGEXP_OBJECT = RegExp;
  const REGEXP_PROTOTYPE = ownDataValue(REGEXP_OBJECT, 'prototype');
  const REGEXP_TEST = ownDataValue(REGEXP_PROTOTYPE, 'test');
  const PACKAGE_FORMAT = 'framecraft.character-package';
  const PACKAGE_VERSION = 1;
  // Unicode format and default-ignorable properties cover invisible diagnostic controls.
  // Variation selectors, including supplementary selectors, are preserved for visible text.
  const UNICODE_FORMAT_CONTROL = /\p{Cf}/u;
  const UNICODE_DEFAULT_IGNORABLE = /\p{Default_Ignorable_Code_Point}/u;
  const UNICODE_VARIATION_SELECTOR = /\p{Variation_Selector}/u;
  const UNICODE_MARK = /\p{M}/u;
  // M25 v52: resolve Web Crypto through platform brand checks; reject host accessors and fake digest methods.
  // Defensive parser ceiling only. M20 labels its numeric limits PROPOSED_NOT_RATIFIED.
  // Snapshot M20 members as own data; accessor getters are never invoked.
  // Proxy descriptor traps may run, but ownDataValue contains failures as unavailable.
  const M20_FORMAT = ownDataValue(dna, 'format');
  const M20_PARSE = ownDataValue(dna, 'parse');
  const M20_SERIALIZE = ownDataValue(dna, 'serialize');
  const M20_AUTHORIZE = ownDataValue(dna, 'authorize');
  const M20_NO_NOSE_STATUS = ownDataValue(dna, 'noNoseStatus');
  const M20_LIMITS = ownDataValue(dna, 'limits');
  const M20_LIMITS_STATUS = ownDataValue(dna, 'limitsStatus');
  const M20_RAW_BYTES = ownDataValue(M20_LIMITS, 'rawBytes');
  // Snapshot canonical JSON primitives as own data properties; later host mutation cannot replace them.
  const JSON_OBJECT = ownDataValue(root, 'JSON');
  const JSON_PARSE = ownDataValue(JSON_OBJECT, 'parse');
  const JSON_STRINGIFY = ownDataValue(JSON_OBJECT, 'stringify');
  // Pin exact-key enumeration so a later Object.keys replacement cannot hide package fields.
  const OBJECT_KEYS = ownDataValue(OBJECT_OBJECT, 'keys');
  // Pin invocation and digest decoding as well as the provider; mutable globals must not
  // be able to substitute a forged digest result after module initialization.
  const REFLECT_OBJECT = ownDataValue(root, 'Reflect');
  const REFLECT_APPLY = ownDataValue(REFLECT_OBJECT, 'apply');
  const REFLECT_OWN_KEYS = ownDataValue(REFLECT_OBJECT, 'ownKeys');
  const UINT8_ARRAY = ownDataValue(root, 'Uint8Array');
  const UINT8_ARRAY_PROTOTYPE = ownDataValue(UINT8_ARRAY, 'prototype');
  // M25 v61: resolve the decoder from the captured typed-array prototype, not the
  // mutable global constructor binding. A forged global alias may point at the native
  // prototype, but its constructor is never invoked for digest decoding.
  // M25 v62: obtain Function.prototype.toString from the decoder constructor's own
  // realm. The module root may be a different realm than a host-provided Uint8Array.
  // M25 v63: Uint8Array inherits through the abstract %TypedArray% constructor, so
  // walk two prototype links to reach that constructor's actual Function.prototype.
  const UINT8_ARRAY_PROTOTYPE_CONSTRUCTOR = ownDataValue(UINT8_ARRAY_PROTOTYPE, 'constructor');
  const UINT8_ARRAY_DECODER_FUNCTION_PROTOTYPE = (() => {
    try {
      const typedArrayConstructorParent = getPrototypeOf(UINT8_ARRAY_PROTOTYPE_CONSTRUCTOR);
      return getPrototypeOf(typedArrayConstructorParent);
    } catch (_) { return null; }
  })();
  const FUNCTION_TO_STRING = ownDataValue(UINT8_ARRAY_DECODER_FUNCTION_PROTOTYPE, 'toString');
  const UINT8_ARRAY_DECODER = ownDataValue(UINT8_ARRAY_PROTOTYPE_CONSTRUCTOR, 'prototype') === UINT8_ARRAY_PROTOTYPE &&
    nativeFunction(FUNCTION_TO_STRING, 'toString', 0) &&
    nativeFunction(UINT8_ARRAY_PROTOTYPE_CONSTRUCTOR, 'Uint8Array', 3)
    ? UINT8_ARRAY_PROTOTYPE_CONSTRUCTOR : null;
  // M25 v57: pin TextEncoder.encode and typed-array brand getters at module initialization.
  const TEXT_ENCODER = ownDataValue(root, 'TextEncoder');
  const TEXT_ENCODER_PROTOTYPE = ownDataValue(TEXT_ENCODER, 'prototype');
  const TEXT_ENCODER_ENCODE = ownDataValue(TEXT_ENCODER_PROTOTYPE, 'encode');
  // M25 v58: capture Error construction and remove mutable Math from the defensive byte ceiling.
  const ERROR_CONSTRUCTOR = ownDataValue(root, 'Error');
  // M25 v66: capture typed-array backing-store and offset getters to reject shared buffers.
  // Capture the intrinsic typed-array brand and byte-length getters at initialization.
  const TYPED_ARRAY_INTRINSICS = (() => {
    try {
      const prototype = getPrototypeOf(UINT8_ARRAY_PROTOTYPE);
      const tag = ownDescriptor(prototype, SYMBOL_TO_STRING_TAG);
      const byteLength = ownDescriptor(prototype, 'byteLength');
      const buffer = ownDescriptor(prototype, 'buffer');
      const byteOffset = ownDescriptor(prototype, 'byteOffset');
      return freezeObject({
        tagGetter: tag && typeof tag.get === 'function' ? tag.get : null,
        byteLengthGetter: byteLength && typeof byteLength.get === 'function' ? byteLength.get : null,
        bufferGetter: buffer && typeof buffer.get === 'function' ? buffer.get : null,
        byteOffsetGetter: byteOffset && typeof byteOffset.get === 'function' ? byteOffset.get : null
      });
    } catch (_) {
      return freezeObject({ tagGetter: null, byteLengthGetter: null, bufferGetter: null, byteOffsetGetter: null });
    }
  })();
  const ARRAY_BUFFER_BYTE_LENGTH_GETTER = (() => {
    try {
      const prototype = ownDataValue(ARRAY_BUFFER_OBJECT, 'prototype');
      const descriptor = ownDescriptor(prototype, 'byteLength');
      return descriptor && typeof descriptor.get === 'function' ? descriptor.get : null;
    } catch (_) {
      return null;
    }
  })();
  // Pin the platform digest provider once. Later replacement of global crypto or
  // mutation of its digest property cannot silently replace the integrity trust root.
  // Capture the platform brand-check entry points rather than trusting a mutable
  // crypto.subtle or subtle.digest property supplied by the host.
  const CRYPTO_CONSTRUCTOR = ownDataValue(root, 'Crypto');
  const CRYPTO_PROTOTYPE = ownDataValue(CRYPTO_CONSTRUCTOR, 'prototype');
  const CRYPTO_SUBTLE_GETTER = (() => {
    try {
      const descriptor = ownDescriptor(CRYPTO_PROTOTYPE, 'subtle');
      return descriptor && typeof descriptor.get === 'function' ? descriptor.get : null;
    } catch (_) {
      return null;
    }
  })();
  const SUBTLE_CRYPTO_CONSTRUCTOR = ownDataValue(root, 'SubtleCrypto');
  const SUBTLE_CRYPTO_PROTOTYPE = ownDataValue(SUBTLE_CRYPTO_CONSTRUCTOR, 'prototype');
  const SUBTLE_DIGEST_METHOD = ownDataValue(SUBTLE_CRYPTO_PROTOTYPE, 'digest');
  // M25 v78: never use a pre-initialization replacement as the own-property primitive.
  const OBJECT_DEFINE_PROPERTY_TRUSTED = nativeFunction(OBJECT_DEFINE_PROPERTY, 'defineProperty', 3);
  // M25 v68: retain the exact provider instances/prototypes and revalidate their descriptors before every digest.
  // M25 v76: initialize pinned Node signatures before provider admission to avoid temporal-dead-zone failure.
  // Pin the exact Node 20 Web Crypto platform source shipped by the QA runtime.
  // Substring/shape checks are insufficient: poisoned methods can append attacker code
  // while retaining every expected fragment. Any runtime source drift fails closed.
  const NODE_CRYPTO_CONSTRUCTOR_SOURCE = "class Crypto {\n  constructor() {\n    throw new ERR_ILLEGAL_CONSTRUCTOR();\n  }\n\n  get subtle() {\n    if (this !== crypto) throw new ERR_INVALID_THIS('Crypto');\n    return subtle;\n  }\n}";
  const NODE_SUBTLE_CONSTRUCTOR_SOURCE = "class SubtleCrypto {\n  constructor() {\n    throw new ERR_ILLEGAL_CONSTRUCTOR();\n  }\n}";
  const NODE_CRYPTO_GETTER_SOURCE = "get subtle() {\n    if (this !== crypto) throw new ERR_INVALID_THIS('Crypto');\n    return subtle;\n  }";
  const NODE_SUBTLE_DIGEST_SOURCE = "async function digest(algorithm, data) {\n  if (this !== subtle) throw new ERR_INVALID_THIS('SubtleCrypto');\n\n  webidl ??= require('internal/crypto/webidl');\n  const prefix = \"Failed to execute 'digest' on 'SubtleCrypto'\";\n  webidl.requiredArguments(arguments.length, 2, { prefix });\n  algorithm = webidl.converters.AlgorithmIdentifier(algorithm, {\n    prefix,\n    context: '1st argument',\n  });\n  data = webidl.converters.BufferSource(data, {\n    prefix,\n    context: '2nd argument',\n  });\n\n  algorithm = normalizeAlgorithm(algorithm, 'digest');\n\n  return ReflectApply(asyncDigest, this, [algorithm, data]);\n}";
  const WEB_CRYPTO_PROVIDER = (() => {
    const unavailable = () => freezeObject({
      cryptoObject: null, cryptoPrototype: null, subtle: null, subtlePrototype: null,
      subtleGetter: null, digestMethod: null
    });
    try {
      // M25 v70: verify browser native code or pinned Node platform implementation signatures.
      // M25 v69: native source/name/arity checks prevent pre-initialization prototype
      // poisoning and lookalike constructors borrowing the genuine platform prototypes.
      const trustedCryptoConstructor =
        nativeFunction(CRYPTO_CONSTRUCTOR, 'Crypto', 0) ||
        nodeCryptoConstructor(CRYPTO_CONSTRUCTOR, 'Crypto', CRYPTO_PROTOTYPE);
      const trustedSubtleConstructor =
        nativeFunction(SUBTLE_CRYPTO_CONSTRUCTOR, 'SubtleCrypto', 0) ||
        nodeCryptoConstructor(SUBTLE_CRYPTO_CONSTRUCTOR, 'SubtleCrypto', SUBTLE_CRYPTO_PROTOTYPE);
      const trustedSubtleGetter = nativeFunction(CRYPTO_SUBTLE_GETTER, 'get subtle', 0) ||
        nodeCryptoGetter(CRYPTO_SUBTLE_GETTER);
      const trustedDigestMethod = nativeFunction(SUBTLE_DIGEST_METHOD, 'digest', 2) ||
        nodeSubtleDigest(SUBTLE_DIGEST_METHOD);
      if (!trustedCryptoConstructor || !trustedSubtleConstructor ||
          !trustedSubtleGetter || !trustedDigestMethod) return unavailable();
      const cryptoObject = globalCryptoObject();
      // A substituted global Crypto constructor must not nominate an arbitrary getter.
      // The actual platform crypto instance must inherit from the captured prototype.
      if (!cryptoObject || !CRYPTO_PROTOTYPE ||
          getPrototypeOf(cryptoObject) !== CRYPTO_PROTOTYPE) return unavailable();
      const subtleDescriptor = ownDescriptor(CRYPTO_PROTOTYPE, 'subtle');
      const digestDescriptor = ownDescriptor(SUBTLE_CRYPTO_PROTOTYPE, 'digest');
      if (!subtleDescriptor || subtleDescriptor.get !== CRYPTO_SUBTLE_GETTER ||
          !digestDescriptor || !hasOwn(digestDescriptor, 'value') ||
          digestDescriptor.value !== SUBTLE_DIGEST_METHOD) return unavailable();
      const subtle = REFLECT_APPLY(CRYPTO_SUBTLE_GETTER, cryptoObject, []);
      // A substituted SubtleCrypto constructor must not nominate an attacker-controlled
      // digest method for the genuine platform subtle object.
      if (!subtle || !SUBTLE_CRYPTO_PROTOTYPE ||
          getPrototypeOf(subtle) !== SUBTLE_CRYPTO_PROTOTYPE) return unavailable();
      return freezeObject({
        cryptoObject, cryptoPrototype: CRYPTO_PROTOTYPE, subtle,
        subtlePrototype: SUBTLE_CRYPTO_PROTOTYPE, subtleGetter: CRYPTO_SUBTLE_GETTER,
        digestMethod: SUBTLE_DIGEST_METHOD
      });
    } catch (_) {
      return unavailable();
    }
  })();

  const M20_AVAILABLE = M20_FORMAT === 'framecraft.character' &&
    typeof M20_PARSE === 'function' && typeof M20_SERIALIZE === 'function' &&
    typeof M20_AUTHORIZE === 'function' && typeof M20_NO_NOSE_STATUS === 'function';
  // M25 v75: align the reported integration baseline with merged M21/M22 modules; preserve deny-only authority.
  // M25 v74: pin exact Node Web Crypto constructor/getter/digest source; reject substring lookalikes.
  // M25 v73: require native function source names to match own intrinsic names; reject Proxy wrappers.
  // M25 v72: recognize native built-in getter function-name grammar across browser engines.
  // M25 v71: recognize the standard accessor source grammar used by browser-native Web Crypto getters.
  // M25 v70: accept verified Node platform implementations without weakening browser native checks.
  // M25 v69: require trusted Web Crypto constructors, getter and digest method at capture.
  // M25 v68: revalidate pinned Web Crypto provider prototypes/descriptors at use time.
  // M25 v67: require the actual Crypto and SubtleCrypto instance prototype chain.
  // M25 v65: advertise inspection only when every required integrity primitive
  // was captured successfully. M20 presence alone cannot make SHA-256 inspection work.
  const INTEGRITY_PRIMITIVES_AVAILABLE =
    OBJECT_DEFINE_PROPERTY_TRUSTED &&
    typeof JSON_PARSE === 'function' && typeof JSON_STRINGIFY === 'function' &&
    typeof OBJECT_KEYS === 'function' && typeof OBJECT_GET_OWN_PROPERTY_DESCRIPTOR === 'function' &&
    typeof OBJECT_GET_PROTOTYPE_OF === 'function' && typeof OBJECT_HAS_OWN === 'function' &&
    typeof OBJECT_FREEZE === 'function' && typeof ARRAY_IS_ARRAY === 'function' &&
    typeof NUMBER_IS_SAFE_INTEGER === 'function' && typeof ARRAY_BUFFER_IS_VIEW === 'function' &&
    typeof STRING_CHAR_CODE_AT === 'function' && typeof REGEXP_TEST === 'function' &&
    typeof REFLECT_APPLY === 'function' && typeof REFLECT_OWN_KEYS === 'function' &&
    typeof TEXT_ENCODER === 'function' && typeof TEXT_ENCODER_ENCODE === 'function' &&
    typeof TYPED_ARRAY_INTRINSICS.tagGetter === 'function' &&
    typeof TYPED_ARRAY_INTRINSICS.byteLengthGetter === 'function' &&
    typeof TYPED_ARRAY_INTRINSICS.bufferGetter === 'function' &&
    typeof TYPED_ARRAY_INTRINSICS.byteOffsetGetter === 'function' &&
    typeof UINT8_ARRAY_DECODER === 'function' &&
    typeof ARRAY_BUFFER_BYTE_LENGTH_GETTER === 'function' &&
    !!WEB_CRYPTO_PROVIDER.cryptoObject && !!WEB_CRYPTO_PROVIDER.cryptoPrototype &&
    !!WEB_CRYPTO_PROVIDER.subtle && !!WEB_CRYPTO_PROVIDER.subtlePrototype &&
    typeof WEB_CRYPTO_PROVIDER.subtleGetter === 'function' &&
    typeof WEB_CRYPTO_PROVIDER.digestMethod === 'function';
  const INSPECTION_AVAILABLE = M20_AVAILABLE && INTEGRITY_PRIMITIVES_AVAILABLE;
  // M20 numeric limits are PROPOSED_NOT_RATIFIED. They may tighten this local
  // defensive ceiling, but can never increase it until product policy is ratified.
  const DEFENSIVE_MAX_PACKAGE_BYTES = 262144;
  const PACKAGE_MAX_BYTES = M20_AVAILABLE && isSafeInteger(M20_RAW_BYTES) && M20_RAW_BYTES > 0
    ? (M20_RAW_BYTES < DEFENSIVE_MAX_PACKAGE_BYTES ? M20_RAW_BYTES : DEFENSIVE_MAX_PACKAGE_BYTES)
    : DEFENSIVE_MAX_PACKAGE_BYTES;
  // M25 v75: M21/M22 are in the current develop baseline, but remain non-authoritative.
  const BASELINE = freezeObject({
    M20: M20_AVAILABLE ? 'present' : 'unavailable',
    M21: 'present-draft-only-candidate-handoff',
    M22: 'present-read-only-preview',
    M23: 'not-in-develop', M24: 'not-in-develop',
    M02: 'present-not-mutated', M03: 'present-character-transaction-unavailable',
    M09: 'present-not-used-for-binary-transfer', M10: 'present-not-mutated'
  });
  function fail(code, message) {
    if (typeof ERROR_CONSTRUCTOR !== 'function' || !OBJECT_DEFINE_PROPERTY_TRUSTED) {
      throw { message, code };
    }
    const error = new ERROR_CONSTRUCTOR(message);
    OBJECT_DEFINE_PROPERTY(error, 'code', {
      configurable: true, enumerable: true, writable: true, value: code
    });
    throw error;
  }
  // M25 v77: define internal array slots as own data properties so inherited numeric
  // Array.prototype setters cannot intercept blocker or prototype-walk construction.
  function defineArrayElement(array, index, value) {
    if (!OBJECT_DEFINE_PROPERTY_TRUSTED) {
      fail('OBJECT_INTRINSICS_UNAVAILABLE', 'Native own-property definition is unavailable.');
    }
    try {
      OBJECT_DEFINE_PROPERTY(array, index, {
        configurable: true, enumerable: true, writable: true, value
      });
    } catch (_) {
      fail('OBJECT_INTRINSICS_UNAVAILABLE', 'Native own-property definition is unavailable.');
    }
  }
  function stringCodeUnitAt(value, index) {
    if (typeof STRING_CHAR_CODE_AT !== 'function' || typeof REFLECT_APPLY !== 'function') {
      fail('STRING_INTRINSICS_UNAVAILABLE', 'Native string code-unit access is unavailable.');
    }
    return REFLECT_APPLY(STRING_CHAR_CODE_AT, value, [index]);
  }
  function codePointAt(value, index) {
    const first = stringCodeUnitAt(value, index);
    if (first >= 0xd800 && first <= 0xdbff && index + 1 < value.length) {
      const second = stringCodeUnitAt(value, index + 1);
      if (second >= 0xdc00 && second <= 0xdfff) {
        return { point: 0x10000 + ((first - 0xd800) << 10) + (second - 0xdc00), width: 2 };
      }
    }
    return { point: first, width: 1 };
  }
  function regexTest(expression, value) {
    if (typeof REGEXP_TEST !== 'function' || typeof REFLECT_APPLY !== 'function') {
      fail('REGEXP_UNAVAILABLE', 'Native regular-expression validation is unavailable.');
    }
    return REFLECT_APPLY(REGEXP_TEST, expression, [value]);
  }
  // M25 v64: reject Proxy-wrapped native constructors whose descriptors mimic the intrinsic.
  // Function.prototype.toString reports an anonymous native wrapper for a Proxy, even when
  // name, length and the non-configurable prototype descriptor are forwarded from its target.
  function functionSource(value, expectedName, expectedLength) {
    if (typeof value !== 'function' || typeof FUNCTION_TO_STRING !== 'function' ||
        typeof REFLECT_APPLY !== 'function' || ownDataValue(value, 'name') !== expectedName ||
        ownDataValue(value, 'length') !== expectedLength) return null;
    try {
      const source = REFLECT_APPLY(FUNCTION_TO_STRING, value, []);
      return typeof source === 'string' ? source : null;
    } catch (_) {
      return null;
    }
  }
  function startsWithText(value, prefix) {
    if (typeof value !== 'string' || typeof prefix !== 'string' || value.length < prefix.length) return false;
    for (let index = 0; index < prefix.length; index += 1) {
      if (value[index] !== prefix[index]) return false;
    }
    return true;
  }
  function containsText(value, fragment) {
    if (typeof value !== 'string' || typeof fragment !== 'string' ||
        fragment.length === 0 || value.length < fragment.length) return false;
    for (let start = 0; start <= value.length - fragment.length; start += 1) {
      let matched = true;
      for (let offset = 0; offset < fragment.length; offset += 1) {
        if (value[start + offset] !== fragment[offset]) { matched = false; break; }
      }
      if (matched) return true;
    }
    return false;
  }
  function nativeFunction(value, expectedName, expectedLength) {
    const source = functionSource(value, expectedName, expectedLength);
    if (!source) return false;
    // Accessor Function#toString uses the accessor grammar, not "function get ...".
    if (expectedName === 'get subtle') {
      // Native built-in accessors stringify as "function get name() { [native code] }".
      // Also accept engines exposing accessor-method grammar directly; exact name/arity
      // and the captured intrinsic Function#toString still reject userland/Proxy lookalikes.
      return regexTest(/^(?:function get subtle|get subtle)\(\)\s*\{\s*\[native code\]\s*\}$/, source);
    }
    // A Proxy around a native function forwards own name/length/prototype descriptors,
    // but Function#toString returns an anonymous native wrapper. Require the source's
    // declared name to match the pinned own name so descriptor forwarding cannot pass.
    const nativePrefix = 'function ' + expectedName + '(';
    return startsWithText(source, nativePrefix) &&
      regexTest(/^function\b[\s\S]*\{\s*\[native code\]\s*\}$/, source);
  }
  // Node exposes its genuine Web Crypto classes and methods as platform-owned JavaScript
  // implementations, whereas browsers commonly expose native-code source strings. Accept
  // only the pinned Node implementation signatures, and only when constructor prototypes
  // are the exact prototypes inherited by the captured platform instances.
  function nodeCryptoConstructor(value, expectedName, expectedPrototype) {
    const source = functionSource(value, expectedName, 0);
    const expectedSource = expectedName === 'Crypto'
      ? NODE_CRYPTO_CONSTRUCTOR_SOURCE
      : expectedName === 'SubtleCrypto' ? NODE_SUBTLE_CONSTRUCTOR_SOURCE : null;
    return !!source && source === expectedSource &&
      ownDataValue(value, 'prototype') === expectedPrototype;
  }
  function nodeCryptoGetter(value) {
    const source = functionSource(value, 'get subtle', 0);
    return !!source && source === NODE_CRYPTO_GETTER_SOURCE;
  }
  function nodeSubtleDigest(value) {
    const source = functionSource(value, 'digest', 2);
    return !!source && source === NODE_SUBTLE_DIGEST_SOURCE;
  }
  function ownDescriptor(value, key) {
    if (typeof OBJECT_GET_OWN_PROPERTY_DESCRIPTOR !== 'function') return null;
    return OBJECT_GET_OWN_PROPERTY_DESCRIPTOR(value, key);
  }
  function getPrototypeOf(value) {
    if (typeof OBJECT_GET_PROTOTYPE_OF !== 'function') {
      fail('OBJECT_INTRINSICS_UNAVAILABLE', 'Native object prototype inspection is unavailable.');
    }
    return OBJECT_GET_PROTOTYPE_OF(value);
  }
  function hasOwn(value, key) {
    if (typeof OBJECT_HAS_OWN !== 'function') return false;
    try { return OBJECT_HAS_OWN(value, key); }
    catch (_) { return false; }
  }
  function isArray(value) {
    return typeof ARRAY_IS_ARRAY === 'function' && ARRAY_IS_ARRAY(value);
  }
  function isSafeInteger(value) {
    return typeof NUMBER_IS_SAFE_INTEGER === 'function' && NUMBER_IS_SAFE_INTEGER(value);
  }
  function isArrayBufferView(value) {
    return typeof ARRAY_BUFFER_IS_VIEW === 'function' && ARRAY_BUFFER_IS_VIEW(value);
  }
  function freezeObject(value) {
    if (typeof OBJECT_FREEZE !== 'function') {
      fail('OBJECT_INTRINSICS_UNAVAILABLE', 'Native object freezing is unavailable.');
    }
    return OBJECT_FREEZE(value);
  }
  function requireM20() {
    if (!M20_AVAILABLE) {
      fail('M20_UNAVAILABLE', 'Canonical M20 Character DNA contract is unavailable or malformed.');
    }
  }
  function utf8ByteLength(value, maxBytes) {
    let total = 0;
    for (let index = 0; index < value.length;) {
      const current = codePointAt(value, index);
      const point = current.point;
      index += current.width;
      // TextEncoder replaces unpaired surrogates with U+FFFD (three bytes); supplementary code points use four.
      total += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
      // Stop as soon as a defensive byte ceiling is crossed; do not scan an unbounded attacker-controlled tail.
      if (isSafeInteger(maxBytes) && total > maxBytes) return total;
    }
    return total;
  }
  function utf8(value) {
    try {
      const expectedByteLength = utf8ByteLength(value);
      const Encoder = TEXT_ENCODER;
      if (typeof Encoder !== 'function' || typeof TEXT_ENCODER_ENCODE !== 'function' ||
          typeof TYPED_ARRAY_INTRINSICS.tagGetter !== 'function' ||
          typeof TYPED_ARRAY_INTRINSICS.byteLengthGetter !== 'function' ||
          typeof TYPED_ARRAY_INTRINSICS.bufferGetter !== 'function' ||
          typeof TYPED_ARRAY_INTRINSICS.byteOffsetGetter !== 'function' ||
          typeof ARRAY_BUFFER_BYTE_LENGTH_GETTER !== 'function') {
        fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 byte counting is unavailable.');
      }
      const encoder = new Encoder();
      const bytes = REFLECT_APPLY(TEXT_ENCODER_ENCODE, encoder, [value]);
      if (!isArrayBufferView(bytes) ||
          REFLECT_APPLY(TYPED_ARRAY_INTRINSICS.tagGetter, bytes, []) !== 'Uint8Array' ||
          REFLECT_APPLY(TYPED_ARRAY_INTRINSICS.byteLengthGetter, bytes, []) !== expectedByteLength) {
        fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned an invalid byte buffer.');
      }
      // Read the view's internal backing store, never shadowable instance properties.
      // ArrayBuffer's branded getter rejects SharedArrayBuffer-backed views so another
      // agent cannot mutate validated UTF-8 bytes before Web Crypto consumes them.
      const backingBuffer = REFLECT_APPLY(TYPED_ARRAY_INTRINSICS.bufferGetter, bytes, []);
      const byteOffset = REFLECT_APPLY(TYPED_ARRAY_INTRINSICS.byteOffsetGetter, bytes, []);
      const backingByteLength = REFLECT_APPLY(ARRAY_BUFFER_BYTE_LENGTH_GETTER, backingBuffer, []);
      if (!isSafeInteger(byteOffset) || byteOffset < 0 ||
          !isSafeInteger(backingByteLength) || byteOffset + expectedByteLength > backingByteLength) {
        fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned an unsupported backing buffer.');
      }
      // Shape and length are insufficient: a replaced host encoder could return same-length
      // forged bytes and make a matching attacker-chosen digest appear verified. Compare every
      // emitted byte with the deterministic UTF-8 representation before parsing or hashing.
      let offset = 0;
      for (let index = 0; index < value.length;) {
        let point = codePointAt(value, index).point;
        index += codePointAt(value, index).width;
        // TextEncoder replaces unpaired UTF-16 surrogates with U+FFFD.
        if (point >= 0xd800 && point <= 0xdfff) point = 0xfffd;
        if (point <= 0x7f) {
          if (bytes[offset++] !== point) fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned incorrect byte content.');
        } else if (point <= 0x7ff) {
          if (bytes[offset++] !== (0xc0 | (point >> 6)) ||
              bytes[offset++] !== (0x80 | (point & 0x3f))) {
            fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned incorrect byte content.');
          }
        } else if (point <= 0xffff) {
          if (bytes[offset++] !== (0xe0 | (point >> 12)) ||
              bytes[offset++] !== (0x80 | ((point >> 6) & 0x3f)) ||
              bytes[offset++] !== (0x80 | (point & 0x3f))) {
            fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned incorrect byte content.');
          }
        } else if (bytes[offset++] !== (0xf0 | (point >> 18)) ||
            bytes[offset++] !== (0x80 | ((point >> 12) & 0x3f)) ||
            bytes[offset++] !== (0x80 | ((point >> 6) & 0x3f)) ||
            bytes[offset++] !== (0x80 | (point & 0x3f))) {
          fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned incorrect byte content.');
        }
      }
      if (offset !== expectedByteLength) {
        fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder returned an inconsistent byte length.');
      }
      return bytes;
    } catch (_) {
      fail('UTF8_ENCODER_UNAVAILABLE', 'UTF-8 encoder construction or encoding failed.');
    }
  }
  function isInvisibleDiagnosticControl(point, character) {
    // Normalize every Unicode format control, including newly assigned Cf code points.
    // The explicit ranges below retain coverage for non-Cf invisible fillers and historic controls.
    // Keep variation selectors intact so visible emoji/text presentation is not needlessly altered.
    if (regexTest(UNICODE_VARIATION_SELECTOR, character)) return false;
    return regexTest(UNICODE_DEFAULT_IGNORABLE, character) || regexTest(UNICODE_FORMAT_CONTROL, character) ||
      point === 0x00ad || point === 0x034f || point === 0x061c ||
      point === 0x115f || point === 0x1160 ||
      (point >= 0x17b4 && point <= 0x17b5) ||
      (point >= 0x180b && point <= 0x180f) ||
      (point >= 0x200b && point <= 0x200f) ||
      (point >= 0x202a && point <= 0x202e) ||
      (point >= 0x2060 && point <= 0x206f) || point === 0xfeff ||
      (point >= 0xfff9 && point <= 0xfffb) || point === 0x3164 ||
      (point >= 0x1bca0 && point <= 0x1bca3) ||
      (point >= 0x1d173 && point <= 0x1d17a) || point === 0xffa0 ||
      (point >= 0xe0000 && point <= 0xe0fff);
  }
  function boundedText(value, maxBytes = 512) {
    if (typeof value !== 'string') return '';
    const limit = isSafeInteger(maxBytes) && maxBytes >= 0 ? maxBytes : 512;
    let output = '';
    let bytes = 0;
    let scannedBytes = 0;
    let pendingSpace = false;
    for (let index = 0; index < value.length;) {
      const current = codePointAt(value, index);
      const point = current.point;
      const character = current.width === 2 ? value[index] + value[index + 1] : value[index];
      index += current.width;
      const size = point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
      // Bound input scanning as well as retained output, including whitespace-only attacker text.
      if (scannedBytes + size > limit) break;
      scannedBytes += size;
      // C1 controls are not all ECMAScript whitespace; normalize the complete range explicitly.
      if (point <= 0x1f || (point >= 0x7f && point <= 0x9f) || isInvisibleDiagnosticControl(point, character) || regexTest(/\s/u, character)) {
        if (output.length) pendingSpace = true;
        continue;
      }
      const separatorBytes = pendingSpace ? 1 : 0;
      if (bytes + separatorBytes + size > limit) break;
      if (pendingSpace) {
        output += ' ';
        bytes += 1;
        pendingSpace = false;
      }
      output += character;
      bytes += size;
    }
    return output;
  }
  function hasVisibleDiagnosticContent(value, maxBytes = 512) {
    // Combining marks and variation selectors are preserved on readable text, but cannot
    // satisfy the visible-reason requirement without a non-mark base character.
    const normalized = boundedText(value, maxBytes);
    for (let index = 0; index < normalized.length;) {
      const current = codePointAt(normalized, index);
      const character = current.width === 2 ? normalized[index] + normalized[index + 1] : normalized[index];
      index += current.width;
      if (!regexTest(UNICODE_VARIATION_SELECTOR, character) && !regexTest(UNICODE_MARK, character)) return true;
    }
    return false;
  }
  function ownDataValue(value, key) {
    if (value === null || (typeof value !== 'object' && typeof value !== 'function')) return null;
    try {
      const descriptor = ownDescriptor(value, key);
      return descriptor && hasOwn(descriptor, 'value') ? descriptor.value : null;
    } catch (_) {
      return null;
    }
  }
  function parseJson(value) {
    if (typeof JSON_PARSE !== 'function') fail('JSON_UNAVAILABLE', 'The canonical JSON parser is unavailable; package inspection is blocked.');
    return REFLECT_APPLY(JSON_PARSE, JSON_OBJECT, [value]);
  }
  function stringifyJson(value) {
    if (typeof JSON_STRINGIFY !== 'function') fail('JSON_UNAVAILABLE', 'The canonical JSON serializer is unavailable; package inspection is blocked.');
    const result = REFLECT_APPLY(JSON_STRINGIFY, JSON_OBJECT, [value]);
    if (typeof result !== 'string') fail('JSON_UNAVAILABLE', 'The canonical JSON serializer returned an invalid result; package inspection is blocked.');
    return result;
  }
  function globalCryptoObject() {
    // Browser and Node globals may expose crypto as an inherited platform accessor.
    // Reject an own accessor without invoking it; only the inherited global entry point
    // is called. Its result is subsequently checked by the captured Crypto prototype getter.
    try {
      const globalDescriptor = ownDescriptor(root, 'crypto');
      if (globalDescriptor) {
        return hasOwn(globalDescriptor, 'value') ? globalDescriptor.value : null;
      }
      let prototype = getPrototypeOf(root);
      const visited = [root];
      for (let depth = 0; prototype && depth < 8; depth += 1) {
        let seen = false;
        for (let index = 0; index < visited.length; index += 1) {
          if (visited[index] === prototype) { seen = true; break; }
        }
        if (seen) return null;
        defineArrayElement(visited, visited.length, prototype);
        const descriptor = ownDescriptor(prototype, 'crypto');
        if (descriptor) {
          if (hasOwn(descriptor, 'value')) return descriptor.value;
          if (typeof descriptor.get === 'function') return REFLECT_APPLY(descriptor.get, root, []);
          return null;
        }
        prototype = getPrototypeOf(prototype);
      }
    } catch (_) {
      // Uninspectable global descriptors or prototype chains make integrity unavailable.
    }
    return null;
  }
  function webCryptoProviderIntact() {
    const provider = WEB_CRYPTO_PROVIDER;
    if (!provider.cryptoObject || !provider.cryptoPrototype || !provider.subtle ||
        !provider.subtlePrototype || typeof provider.subtleGetter !== 'function' ||
        typeof provider.digestMethod !== 'function') return false;
    try {
      if (getPrototypeOf(provider.cryptoObject) !== provider.cryptoPrototype ||
          getPrototypeOf(provider.subtle) !== provider.subtlePrototype) return false;
      const cryptoDescriptor = ownDescriptor(provider.cryptoPrototype, 'subtle');
      const digestDescriptor = ownDescriptor(provider.subtlePrototype, 'digest');
      return !!cryptoDescriptor && cryptoDescriptor.get === provider.subtleGetter &&
        !!digestDescriptor && hasOwn(digestDescriptor, 'value') &&
        digestDescriptor.value === provider.digestMethod;
    } catch (_) {
      return false;
    }
  }
  function isPlainObject(value) {
    if (value === null || typeof value !== 'object' || isArray(value)) return false;
    const prototype = getPrototypeOf(value);
    return prototype === OBJECT_PROTOTYPE || prototype === null;
  }
  function exactKeys(value, expected, code, label) {
    if (!isPlainObject(value)) fail(code, label + ' must be a plain JSON object.');
    if (typeof OBJECT_KEYS !== 'function') fail(code, label + ' key enumeration is unavailable.');
    const keys = OBJECT_KEYS(value);
    if (keys.length !== expected.length) {
      fail(code, label + ' has missing, extra, duplicated, or non-canonical fields.');
    }
    for (let index = 0; index < expected.length; index += 1) {
      if (keys[index] !== expected[index]) {
        fail(code, label + ' has missing, extra, duplicated, or non-canonical fields.');
      }
    }
  }
  function packagePayload(assetJson, dependencies) {
    return stringifyJson({ format: PACKAGE_FORMAT, packageVersion: PACKAGE_VERSION, assetJson, dependencies });
  }
  function canonicalAssetData(canonicalAsset) {
    if (typeof canonicalAsset !== 'string') {
      fail('PACKAGE_ASSET_INVALID', 'M20 returned invalid canonical asset JSON.');
    }
    if (utf8ByteLength(canonicalAsset, PACKAGE_MAX_BYTES) > PACKAGE_MAX_BYTES) {
      fail('PACKAGE_TOO_LARGE', 'Canonical M20 asset exceeds the current defensive package byte ceiling.');
    }
    let value;
    try { value = parseJson(canonicalAsset); }
    catch (_) { fail('PACKAGE_ASSET_INVALID', 'M20 returned invalid canonical asset JSON.'); }
    if (!isPlainObject(value) || stringifyJson(value) !== canonicalAsset || !isArray(value.dependencies)) {
      fail('PACKAGE_ASSET_INVALID', 'M20 returned malformed canonical asset JSON.');
    }
    return value;
  }
  function noNoseReviewStatus(asset) {
    let result;
    try { result = REFLECT_APPLY(M20_NO_NOSE_STATUS, dna, [asset]); }
    catch (_) { fail('M20_NO_NOSE_UNAVAILABLE', 'Canonical M20 NO NOSE review result is unavailable.'); }
    try {
      if (!isPlainObject(result)) fail('M20_NO_NOSE_INVALID', 'M20 NO NOSE result must be a plain object.');
      const keys = REFLECT_OWN_KEYS(result);
      if (keys.length !== 2) {
        fail('M20_NO_NOSE_INVALID', 'M20 NO NOSE result must contain exactly status and reason.');
      }
      const status = ownDescriptor(result, 'status');
      const reason = ownDescriptor(result, 'reason');
      if (!status || !hasOwn(status, 'value') || !reason || !hasOwn(reason, 'value')) {
        fail('M20_NO_NOSE_INVALID', 'M20 NO NOSE result fields must be data properties.');
      }
      // Bound the scan, then require visible content after diagnostic controls are normalized.
      if (status.value !== 'REVIEW_REQUIRED' || typeof reason.value !== 'string' ||
          utf8ByteLength(reason.value, 512) > 512 || !hasVisibleDiagnosticContent(reason.value, 512)) {
        fail('M20_NO_NOSE_INVALID', 'M20 NO NOSE result must remain REVIEW_REQUIRED with a reason of at most 512 UTF-8 bytes.');
      }
    } catch (error) {
      if (ownDataValue(error, 'code') === 'M20_NO_NOSE_INVALID') throw error;
      fail('M20_NO_NOSE_INVALID', 'M20 NO NOSE result is malformed or unavailable.');
    }
    return 'REVIEW_REQUIRED';
  }
  function authorizationDecision(asset, action) {
    const unavailable = freezeObject({
      allowed: false,
      decision: 'UNAVAILABLE',
      reason: 'M20 authorization report is unavailable or malformed.'
    });
    let result;
    try { result = REFLECT_APPLY(M20_AUTHORIZE, dna, [asset, action]); }
    catch (_) { return unavailable; }
    try {
      if (!isPlainObject(result)) return unavailable;
      const keys = REFLECT_OWN_KEYS(result);
      if (keys.length !== 3) {
        return unavailable;
      }
      const allowed = ownDescriptor(result, 'allowed');
      const status = ownDescriptor(result, 'status');
      const reason = ownDescriptor(result, 'reason');
      if (!allowed || !hasOwn(allowed, 'value') ||
          !status || !hasOwn(status, 'value') ||
          !reason || !hasOwn(reason, 'value')) return unavailable;
      // Current M20 denies every action until trusted owner/catalog/entitlement authority exists.
      // A future allow or status change requires explicit contract integration; never infer it here.
      if (allowed.value !== false || status.value !== 'authority-unavailable' ||
          typeof reason.value !== 'string' || utf8ByteLength(reason.value, 512) > 512 ||
          !hasVisibleDiagnosticContent(reason.value, 512)) return unavailable;
      const safeReason = boundedText(reason.value, 512);
      if (!safeReason) return unavailable;
      return freezeObject({ allowed: false, decision: 'DENIED', reason: safeReason });
    } catch (_) {
      return unavailable;
    }
  }
  function assetSummary(asset, canonicalData) {
    if (!isPlainObject(canonicalData) || typeof canonicalData.id !== 'string' ||
        !isSafeInteger(canonicalData.assetVersion) || !isSafeInteger(canonicalData.schemaVersion) ||
        typeof canonicalData.sourceClass !== 'string' || typeof canonicalData.name !== 'string' ||
        !isArray(canonicalData.dependencies)) {
      fail('PACKAGE_ASSET_INVALID', 'Canonical M20 asset summary is malformed.');
    }
    const visualStatus = noNoseReviewStatus(asset);
    return freezeObject({
      id: canonicalData.id, assetVersion: canonicalData.assetVersion, schemaVersion: canonicalData.schemaVersion,
      sourceClass: canonicalData.sourceClass, name: canonicalData.name,
      dependencyCount: canonicalData.dependencies.length, visualStatus
    });
  }
  function parsePackage(raw) {
    requireM20();
    if (typeof raw !== 'string') fail('PACKAGE_INPUT_REQUIRED', 'Import requires the original package JSON text.');
    if (utf8ByteLength(raw, PACKAGE_MAX_BYTES) > PACKAGE_MAX_BYTES) fail('PACKAGE_TOO_LARGE', 'Package exceeds the current defensive M20 byte ceiling.');
    utf8(raw); // Verify the bounded encoder output before parsing.
    let envelope;
    try { envelope = parseJson(raw); }
    catch (_) { fail('PACKAGE_JSON_INVALID', 'Package is not valid JSON.'); }
    exactKeys(envelope, ['format', 'packageVersion', 'assetJson', 'dependencies', 'integrity'], 'PACKAGE_FIELDS_INVALID', 'Package envelope');
    if (envelope.format !== PACKAGE_FORMAT) fail('PACKAGE_FORMAT_UNSUPPORTED', 'Unsupported character package format.');
    if (envelope.packageVersion !== PACKAGE_VERSION) fail('PACKAGE_VERSION_UNSUPPORTED', 'Unsupported character package version.');
    if (typeof envelope.assetJson !== 'string') fail('PACKAGE_ASSET_INVALID', 'Package assetJson must contain canonical M20 JSON text.');
    if (!isArray(envelope.dependencies)) fail('PACKAGE_DEPENDENCIES_INVALID', 'Package dependency manifest must be an array.');
    exactKeys(envelope.integrity, ['algorithm', 'digest'], 'PACKAGE_INTEGRITY_INVALID', 'Package integrity');
    if (envelope.integrity.algorithm !== 'SHA-256' || typeof envelope.integrity.digest !== 'string' ||
        !regexTest(/^[a-f0-9]{64}$/, envelope.integrity.digest)) {
      fail('PACKAGE_INTEGRITY_INVALID', 'Package integrity metadata is malformed.');
    }
    // Re-serialization rejects duplicate keys, unsafe extra fields and alternate encodings.
    if (stringifyJson(envelope) !== raw) fail('PACKAGE_NOT_CANONICAL', 'Package envelope must use canonical JSON encoding.');
    let asset;
    try { asset = REFLECT_APPLY(M20_PARSE, dna, [envelope.assetJson]); }
    catch (_) { fail('PACKAGE_ASSET_INVALID', 'M20 rejected the package asset.'); }
    let canonicalAsset;
    try { canonicalAsset = REFLECT_APPLY(M20_SERIALIZE, dna, [asset]); }
    catch (_) { fail('PACKAGE_ASSET_INVALID', 'M20 could not canonicalize the package asset.'); }
    if (canonicalAsset !== envelope.assetJson) fail('PACKAGE_ASSET_NOT_CANONICAL', 'Embedded DNA must match canonical M20 serialization.');
    const canonicalData = canonicalAssetData(canonicalAsset);
    if (stringifyJson(envelope.dependencies) !== stringifyJson(canonicalData.dependencies)) {
      fail('PACKAGE_DEPENDENCY_MANIFEST_MISMATCH', 'Envelope dependencies do not match the canonical M20 asset.');
    }
    return { asset, summary: assetSummary(asset, canonicalData), integrity: envelope.integrity,
      payload: packagePayload(envelope.assetJson, canonicalData.dependencies) };
  }
  async function sha256(value) {
    const subtle = WEB_CRYPTO_PROVIDER.subtle;
    const digestMethod = WEB_CRYPTO_PROVIDER.digestMethod;
    if (!subtle || typeof digestMethod !== 'function' || !webCryptoProviderIntact() ||
        typeof UINT8_ARRAY_DECODER !== 'function' || typeof REFLECT_APPLY !== 'function' ||
        typeof ARRAY_BUFFER_BYTE_LENGTH_GETTER !== 'function') {
      fail('INTEGRITY_UNAVAILABLE', 'Web Crypto SHA-256 is unavailable; package inspection is blocked.');
    }
    const bytes = utf8(value);
    let digest;
    try {
      digest = await REFLECT_APPLY(digestMethod, subtle, ['SHA-256', bytes]);
    } catch (_) {
      fail('INTEGRITY_UNAVAILABLE', 'Web Crypto SHA-256 failed; package inspection is blocked.');
    }
    let digestBytes;
    try {
      if (REFLECT_APPLY(ARRAY_BUFFER_BYTE_LENGTH_GETTER, digest, []) !== 32) {
        fail('INTEGRITY_UNAVAILABLE', 'Web Crypto SHA-256 returned an invalid digest; package inspection is blocked.');
      }
      digestBytes = new UINT8_ARRAY_DECODER(digest);
    } catch (_) {
      fail('INTEGRITY_UNAVAILABLE', 'Web Crypto SHA-256 returned an invalid digest; package inspection is blocked.');
    }
    const hex = '0123456789abcdef';
    let output = '';
    for (let index = 0; index < 32; index += 1) {
      const byte = digestBytes[index];
      output += hex[(byte >> 4) & 15] + hex[byte & 15];
    }
    return output;
  }
  async function inspectInternal(raw) {
    const parsed = parsePackage(raw);
    const actual = await sha256(parsed.payload);
    if (actual !== parsed.integrity.digest) fail('PACKAGE_INTEGRITY_MISMATCH', 'Package SHA-256 does not match its canonical payload.');
    return parsed;
  }
  async function inspectPackage(raw) {
    const parsed = await inspectInternal(raw);
    return freezeObject({
      status: 'INSPECTED', format: PACKAGE_FORMAT, packageVersion: PACKAGE_VERSION,
      summary: parsed.summary, integrity: 'VERIFIED', ownerAuthority: 'NOT_VERIFIED',
      licenseAuthority: 'NOT_VERIFIED', dependencyResolution: 'NOT_RUN',
      visualAcceptance: 'REVIEW_REQUIRED', writesPerformed: false
    });
  }
  function rejection(error) {
    const rawCode = ownDataValue(error, 'code');
    const rawMessage = ownDataValue(error, 'message');
    return freezeObject({
      status: 'REJECTED',
      code: typeof rawCode === 'string' && regexTest(/^[A-Z0-9_]{1,64}$/, rawCode) ? rawCode : 'PACKAGE_INVALID',
      reason: boundedText(rawMessage, 512) || 'Package validation failed.',
      writesPerformed: false
    });
  }
  function blocker(code, module, reason) { return freezeObject({ code, module, reason }); }
  function immutableBlockers(items) {
    const copy = [];
    for (let index = 0; index < items.length; index += 1) defineArrayElement(copy, index, items[index]);
    return freezeObject(copy);
  }
  function importBlockers(authorization) {
    const blockers = [];
    if (!authorization.allowed) {
      defineArrayElement(blockers, blockers.length, blocker('M20_AUTHORITY_UNAVAILABLE', 'M20', authorization.reason));
    }
    defineArrayElement(blockers, blockers.length, blocker('M23_LIBRARY_UNAVAILABLE', 'M23',
      'The authoritative Character Library, owner scope and license-action policy are not present on this base.'));
    defineArrayElement(blockers, blockers.length, blocker('M24_COMPATIBILITY_UNAVAILABLE', 'M24',
      'The canonical project/scene/batch compatibility resolver is not present on this base.'));
    defineArrayElement(blockers, blockers.length, blocker('M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03',
      'No verified Character Library staging and rollback transaction contract is available.'));
    return blockers;
  }
  async function preflightImport(raw) {
    let parsed;
    try { parsed = await inspectInternal(raw); }
    catch (error) { return rejection(error); }
    const authorization = authorizationDecision(parsed.asset, 'modify');
    return freezeObject({
      status: 'BLOCKED', code: 'IMPORT_AUTHORITY_UNAVAILABLE', summary: parsed.summary,
      integrity: 'VERIFIED', authorization: authorization.decision, dependencyResolution: 'NOT_RUN',
      blockers: immutableBlockers(importBlockers(authorization)), writesPerformed: false
    });
  }
  function exportPackage(assetJson) {
    try {
      requireM20();
      if (typeof assetJson !== 'string') {
        fail('PACKAGE_INPUT_REQUIRED', 'Export requires the original M20 JSON text.');
      }
      if (utf8ByteLength(assetJson, PACKAGE_MAX_BYTES) > PACKAGE_MAX_BYTES) {
        fail('PACKAGE_TOO_LARGE', 'Character DNA exceeds the current defensive M20 byte ceiling.');
      }
      const asset = REFLECT_APPLY(M20_PARSE, dna, [assetJson]);
      let canonicalAsset;
      try { canonicalAsset = REFLECT_APPLY(M20_SERIALIZE, dna, [asset]); }
      catch (_) { fail('PACKAGE_ASSET_INVALID', 'M20 could not canonicalize the export candidate.'); }
      const canonicalData = canonicalAssetData(canonicalAsset);
      const authorization = authorizationDecision(asset, 'read');
      const blockers = [];
      if (!authorization.allowed) {
        defineArrayElement(blockers, blockers.length, blocker('M20_AUTHORITY_UNAVAILABLE', 'M20', authorization.reason));
      }
      defineArrayElement(blockers, blockers.length, blocker('M23_EXPORT_POLICY_UNAVAILABLE', 'M23',
        'The Library export and license-distribution policy is not present on this base.'));
      return freezeObject({
        status: 'BLOCKED', code: 'EXPORT_AUTHORITY_UNAVAILABLE',
        summary: assetSummary(asset, canonicalData), blockers: immutableBlockers(blockers), package: null, writesPerformed: false
      });
    } catch (error) {
      // Export is disabled: contract/report failures must return a bounded no-write rejection.
      return rejection(error);
    }
  }
  function lifecycleBlocked(operation, codes) {
    const blockers = [];
    for (let index = 0; index < codes.length; index += 1) {
      const item = codes[index];
      defineArrayElement(blockers, index, blocker(item[0], item[1], item[2]));
    }
    return freezeObject({
      status: 'BLOCKED', code: 'LIFECYCLE_AUTHORITY_UNAVAILABLE', operation,
      blockers: immutableBlockers(blockers),
      writesPerformed: false
    });
  }
  function revise() {
    return lifecycleBlocked('revise', [
      ['M20_REVISION_BACKEND_UNAVAILABLE', 'M20', 'M20 has no trusted immutable asset revision writer.'],
      ['M23_LIBRARY_UNAVAILABLE', 'M23', 'The authoritative Character Library is not present on this base.'],
      ['M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No verified character version transaction exists.']
    ]);
  }
  function duplicate() {
    return lifecycleBlocked('duplicate', [
      ['M20_AUTHORITY_UNAVAILABLE', 'M20', 'Trusted owner and modify authority is unavailable.'],
      ['M23_LICENSE_POLICY_UNAVAILABLE', 'M23', 'Same-owner duplication and license-action policy is unavailable.'],
      ['M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No verified character transaction exists.']
    ]);
  }
  function archive() {
    return lifecycleBlocked('archive', [
      ['M23_LIBRARY_UNAVAILABLE', 'M23', 'The authoritative Library availability/archive contract is not present.'],
      ['M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No verified archive metadata transaction exists.']
    ]);
  }
  function restore() {
    return lifecycleBlocked('restore', [
      ['M23_LIBRARY_UNAVAILABLE', 'M23', 'The authoritative Library availability/restore contract is not present.'],
      ['M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No verified restore transaction exists.']
    ]);
  }
  function m20AuthorityDiagnostic() {
    return M20_AVAILABLE
      ? 'M20 contract is present; status() and commitImport() do not evaluate per-asset authorization; trusted owner/license authority remains unestablished.'
      : 'M20 Character DNA contract is unavailable or malformed; no asset authority can be established.';
  }
  function commitImport() {
    return freezeObject({
      status: 'BLOCKED', code: 'IMPORT_COMMIT_UNAVAILABLE',
      reason: 'Import commit is disabled until trusted M20 owner/license authority, M23 Library policy, M24 compatibility and M03 atomic transaction contracts are available.',
      blockers: immutableBlockers([
        blocker('M20_AUTHORITY_UNAVAILABLE', 'M20', m20AuthorityDiagnostic()),
        blocker('M23_LIBRARY_UNAVAILABLE', 'M23', 'The authoritative Library is not present on this base.'),
        blocker('M24_COMPATIBILITY_UNAVAILABLE', 'M24', 'The compatibility resolver is not present on this base.'),
        blocker('M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No verified atomic Character Library transaction is available.')
      ]),
      writesPerformed: false
    });
  }
  function status() {
    const limitsStatus = M20_AVAILABLE && M20_LIMITS_STATUS === 'PROPOSED_NOT_RATIFIED'
      ? 'PROPOSED_NOT_RATIFIED' : 'UNKNOWN';
    const m20AuthorityReason = m20AuthorityDiagnostic();
    const inspectionAvailable = INSPECTION_AVAILABLE && webCryptoProviderIntact();
    // Array-literal elements are own slots; status remains readable even when the
    // captured definition primitive is untrusted and all inspection is disabled.
    const blockers = inspectionAvailable
      ? [
        blocker('M20_AUTHORITY_UNAVAILABLE', 'M20', m20AuthorityReason),
        blocker('M23_NOT_IN_BASE', 'M23', 'Character Library owner/license/availability authority is not merged into develop.'),
        blocker('M24_NOT_IN_BASE', 'M24', 'Character compatibility resolver is not merged into develop.'),
        blocker('M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No Character Library transaction and rollback contract is available.')
      ]
      : [
        blocker('INTEGRITY_UNAVAILABLE', 'M25',
          'Required native UTF-8 encoding, Web Crypto SHA-256 or digest-decoding primitives are unavailable.'),
        blocker('M20_AUTHORITY_UNAVAILABLE', 'M20', m20AuthorityReason),
        blocker('M23_NOT_IN_BASE', 'M23', 'Character Library owner/license/availability authority is not merged into develop.'),
        blocker('M24_NOT_IN_BASE', 'M24', 'Character compatibility resolver is not merged into develop.'),
        blocker('M03_CHARACTER_TRANSACTION_UNAVAILABLE', 'M03', 'No Character Library transaction and rollback contract is available.')
      ];
    return freezeObject({
      status: 'INSPECTION_ONLY', packageFormat: PACKAGE_FORMAT, packageVersion: PACKAGE_VERSION,
      capabilities: freezeObject({
        inspectPackage: inspectionAvailable, preflightImport: inspectionAvailable, exportPackage: false,
        commitImport: false, revise: false, duplicate: false, archive: false, restore: false
      }),
      integrations: BASELINE, limitsStatus,
      blockers: freezeObject(blockers)
    });
  }
  return freezeObject({
    packageFormat: PACKAGE_FORMAT, packageVersion: PACKAGE_VERSION, status,
    inspectPackage, preflightImport, exportPackage, commitImport, revise, duplicate, archive, restore
  });
});
