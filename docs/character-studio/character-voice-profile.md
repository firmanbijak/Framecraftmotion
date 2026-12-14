# V8-2 — Character Voice Profile

## Scope

This module defines an isolated, local voice-profile contract keyed to one Character DNA ID. It is a data contract for the V8-1 dialogue layer to consume; it does not own dialogue UI, playback, timing, subtitles, provider adapters, or project persistence.

## Profile shape

The exact version-1 record is:

    {
      "format": "framecraft.character-voice-profile",
      "schemaVersion": 1,
      "characterId": "char_alice_1",
      "voiceId": "system",
      "rate": 1,
      "pitch": 1,
      "volume": 0.8
    }

- Default voice: system/browser default (voiceId = system).
- Default rate and pitch: 1.
- Default volume: 0.8.
- Rate is limited to 0.5–2, pitch to 0.5–2, and volume to 0–1.
- A selected voiceId is an inert local voice identifier, not a URL, path, provider name, API endpoint, or executable instruction. The caller must resolve it against the browser's available local voices; an unavailable voice must remain unavailable rather than silently switching voices.

## API

The browser bundle exposes FramecraftCharacterVoiceProfile. CommonJS tests can require js/character-voice-profile.js.

- defaultFor(characterId) returns a safe immutable default record.
- create(characterId, voiceId, rate, pitch, volume) validates primitive values and returns an immutable record.
- parse(canonicalJson, expectedCharacterId?) accepts only canonical JSON with the exact version-1 fields; duplicate keys, unknown fields, non-canonical whitespace/order, invalid ranges, and character mismatch are rejected.
- serialize(profile) accepts only a profile issued by this module.
- assertForCharacter(profile, characterId) enforces the character binding.
- toUtteranceOptions(profile, characterId) returns the validated voiceId/rate/pitch/volume values for the dialogue owner. It does not instantiate or speak an utterance.

## Boundaries

- No network, provider, paid API, backend, API key, upload, or account service.
- No browser storage or project mutation; persistence is not configured in V8-2.
- No speech playback; V8-1 owns dialogue integration.
- V8-3 editor, V8-4 timing/subtitle, and V8-5 provider shell are not modified.
- Character DNA schema and the M20 parser are unchanged.
- Voice-profile validity is not a visual character approval. NO NOSE remains REVIEW_REQUIRED; this module does not grant a visual or rig PASS.

## Verification

Run the dedicated V8-2 workflow. It checks module syntax, unit tests, canonical distribution assembly parity, inline script syntax, and commit whitespace.
