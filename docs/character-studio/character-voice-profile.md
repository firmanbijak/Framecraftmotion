# V8-2 — Character Voice Profile

## Scope

A standalone, local data contract for one character's voice settings. The module validates and serializes profile data only. It does not own dialogue UI, playback, timing, subtitles, provider adapters, project persistence, or audio export.

## Version 1 profile

    {
      "format": "framecraft.character-voice-profile",
      "schemaVersion": 1,
      "character": {
        "id": "char_alice_1",
        "assetVersion": 2,
        "namespace": "personal:alice"
      },
      "voice": {
        "voiceName": "Indonesian Warm",
        "speed": 1,
        "pitch": 1,
        "language": "id-ID"
      }
    }

The character key uses the existing Character DNA identity dimensions: namespace, ID, and exact asset version. Each profile is bound to one character revision.

## Validation rules

- All envelope, identity, and voice fields are required. Missing fields, unknown fields, wrong types, empty strings, accessors, inherited records, unsafe keys, duplicate JSON keys, malformed JSON, and oversized input are rejected.
- `validate`, `parse`, and `serialize` never invent missing values. The explicit `createDefault(character, voiceName, language)` factory supplies only neutral `speed: 1` and `pitch: 1`; the caller must still choose a voice name and language.
- voiceName: non-empty trimmed text, maximum 80 UTF-8 bytes; markup and URL-like values are rejected.
- language: required language tag in the supported BCP-47 subset, such as id-ID, en-US, or zh-Hant-TW.
- speed and pitch: finite numeric multipliers from 0.5 through 2 inclusive. No numeric-string coercion.
- Character ID, namespace, and asset version are validated as bounded identifiers.

## API

FramecraftCharacterVoiceProfile exposes validate(input), createDefault(character, voiceName, language), parse(json), and serialize(input). The returned profile and nested records are immutable. The module does not select a fallback voice when a named voice is unavailable.

## Safety boundary

No network calls, TTS or browser audio activation, provider SDK, backend, paid API, API key, upload, storage, or project mutation. This module is not wired into the renderer or distribution bundle; it is a standalone model contract for later integration. V8-1 dialogue integration and V8-5 provider work remain separate.

NO NOSE remains REVIEW_REQUIRED. Voice-profile validation is not visual character approval and does not grant a rig or visual PASS.
