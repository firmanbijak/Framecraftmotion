# V8-2 — Character Voice Profile

## Scope

A local data contract for one character's voice settings, now surfaced as a fail-closed panel in the main Character Studio UI. The module validates and serializes profile data only. It does not own playback, timing, subtitles, provider adapters, project persistence, or audio export.

## Version 1 profile

    {
      "format": "framecraft.character-voice-profile",
      "schemaVersion": 1,
      "characterRef": {
        "namespace": "personal:alice",
        "id": "char_alice_1",
        "assetVersion": 2
      },
      "voice": {
        "voiceName": "Indonesian Warm",
        "speed": 1,
        "pitch": 1,
        "language": "id-ID"
      }
    }

The character key preserves the canonical Character DNA namespace + ID + exact assetVersion. Each profile is bound to one pinned character revision; a namespace, ID, or version mismatch is rejected.

## Validation rules

- All envelope, identity, and voice fields are required. Missing fields, unknown fields, wrong types, empty strings, accessors, inherited records, unsafe keys, duplicate JSON keys, malformed JSON, and oversized input are rejected.
- No default values are inserted. A caller must supply every voice setting explicitly.
- voiceName: single-line, non-empty trimmed text, maximum 80 UTF-8 bytes; C0/C1 controls, Unicode line separators, bidirectional override/mark/isolate controls, markup, and URI-like values are rejected.
- language: required language tag in the supported BCP-47 subset: a 2–3 letter language, optionally followed by a 4-letter script and optionally a 2-letter or 3-digit region (for example id-ID, en-US, zh-Hant-TW, or es-419). Other subtag forms are rejected.
- speed and pitch: finite numeric multipliers from 0.5 through 2 inclusive. No numeric-string coercion.
- Character namespace is a bounded opaque identifier (for example `personal:alice`, `official`, or `marketplace:publisher_a`); URL/path-like namespaces and reserved URI schemes including HTTP(S), FTP, mailto, JavaScript, data, file, and blob are rejected. Character ID and asset version are validated as bounded identifiers.

## API

FramecraftCharacterVoiceProfile exposes validate(input), validateForCharacter(input, expectedCharacterRef), parse(json), and serialize(input). `validate(input)` accepts either a plain data object or a raw JSON string; string input uses the same strict duplicate-key and malformed-JSON checks as `parse(json)`. `parse(json)` remains the explicit JSON-string entry point. `validateForCharacter` accepts a profile only when the Character DNA namespace, ID, and exact `assetVersion` all match the requested character revision; it never falls back to another namespace or revision. The expected reference must be a plain record with exactly `namespace`, `id`, and `assetVersion`; accessor-backed, inherited, or extended references are rejected. This is a local identity-match guard, not a trusted Character DNA authority check: callers must still rely on V8-1's trusted resolver, and unavailable authority keeps runtime use blocked. V8-1's current resolver authorizes only `id` and `assetVersion`, not the namespace. Callers must source `expectedCharacterRef` from trusted Character DNA context and must never derive that expected reference from the untrusted profile; V8-2 compares the namespace but does not extend or replace V8-1 authority. The returned profile and nested records are immutable. The module does not select a fallback voice when a named voice is unavailable.

## Safety boundary

The V8-2 model is included in the main application bundle and the Character Studio shows its per-character profile panel. The panel remains visibly NONAKTIF while the trusted Character DNA resolver and a verified selected-character context are unavailable; all profile controls and apply action stay disabled. User-entered IDs/names are never treated as authority. No network calls, TTS, browser audio activation, provider SDK, paid API, API key, upload, storage, or project mutation. V8-1 authority remains unavailable and V8-5 provider remains disabled; there is no fallback voice or paid-service fallback.

NO NOSE remains REVIEW_REQUIRED. Voice-profile validation is not visual character approval and does not grant a rig or visual PASS.
