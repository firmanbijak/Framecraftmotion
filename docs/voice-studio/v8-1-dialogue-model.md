# V8-1 — Two-character dialogue foundation

Status: isolated data-model slice; draft review only.

## Contract
- Exactly two pinned Character DNA references (ID + asset version).
- Each line has a stable line ID, scene ID, contiguous per-scene order, speaker ID, and canonical text.
- Both pinned participants must speak at least once across the complete dialogue; this requirement is global, not per-scene.
- Malformed JSON, duplicate object keys (including escaped-equivalent keys), and unknown fields are rejected.
- Prototype-manipulation keys such as `__proto__`, `constructor`, and `prototype` are rejected as unknown fields at root and nested schema levels.
- Identifiers and language tags are matched against the full input; trailing line terminators are rejected.
- Resource bounds: raw JSON up to 65,536 JavaScript characters, up to 500 lines, and up to 2,000 characters per line.
- Turns alternate independently within each scene; each scene may start with either participant, and each speaker must be one of the two participants.
- Lines from different scenes may interleave; line order and speaker alternation remain independent within each scene.
- The complete dialogue structure and turn order are validated before any trusted Character DNA lookup begins.
- If per-scene turn alternation is invalid, validation stops before invoking the Character DNA resolver.
- The authority object itself is not inspected until that structural validation succeeds.
- Authority checks stop immediately when either pinned reference is unavailable or mismatched; later participants are not queried after a denial.
- If the second lookup throws after the first succeeds, the whole dialogue remains blocked; partial character authorization is never accepted.
- Each of the two pinned references must independently resolve to its exact ID and asset version; resolving the first does not authorize the second.
- Resolver results must be plain records (`Object.prototype` or null prototype) with exactly three own keys (`status`, `id`, `assetVersion`), all data fields; extra string/symbol keys, custom-prototype instances, accessors, inherited, missing, unavailable, throwing, or mismatched authority/results return BLOCKED. Prototype-inspection errors from hostile proxy results also return BLOCKED. The first prototype observation is retained and checked once, avoiding a second inconsistent prototype read.  Each lookup receives a fresh frozen `{id, assetVersion}` request. The resolver is invoked with the trusted authority object as its receiver. Its result must expose own data fields for status, ID, and asset version; inherited, accessor-based, missing, unavailable, throwing, or mismatched authority/results return BLOCKED (DIALOGUE_AUTHORITY_UNAVAILABLE). No local substitute or silent version upgrade.
- The resolver contract is synchronous; Promise/async results are rejected immediately and are never awaited or treated as authority.
- Promise-like authority results are rejected even if they carry spoofed own `status`, `id`, and `assetVersion` fields; inherited `then` accessors are inspected by descriptor and never invoked.
- Own-data `then` methods are rejected without being called, just like inherited thenables and native Promises.
- This check also applies to non-enumerable own `then` properties; enumerability never makes a thenable authority result acceptable.
- Own and inherited `then` accessors are detected from property descriptors and rejected without executing their getters.
- Validation returns a detached, deeply frozen value and does not mutate input.

## Ownership boundary
V8-1 owns dialogue structure and turn-taking only. Per-character voice profile/configuration is Robert's V8-2; editor UI Jessica's V8-3; timing/subtitles Scans' V8-4; provider shell Beaked's V8-5.

## Non-goals
No project schema migration, M02/M03 integration, persistence, audio asset/playback, timing, subtitle, voice ID/model/settings, provider, network, API key, backend, payment, deployment, or renderer wiring. The current Character DNA resolver is unavailable, so product-level validation remains fail-closed until trusted authority is approved and available.

NO NOSE remains REVIEW_REQUIRED. Paid/provider/backend/payment remain OFF. Draft only; merge is Firman's decision.
