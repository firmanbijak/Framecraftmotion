# Character DNA Foundation — framecraft.character v1

Status: V7-1 foundation candidate. M20 is js/character-model.js v3. This contract adds no Character Studio UI, renderer, rig engine, AI/provider, marketplace, billing, or server service. Numeric resource limits below are Robert's proposal only; they are not ratified product quotas and remain an OPEN acceptance item until Scans audits them and Jarit/Firman approves them.

## Identity and versioning

- format is framecraft.character; schemaVersion is exactly 1.
- id is stable and independent of name. newAssetId() uses crypto.randomUUID() only. An absent, throwing or malformed UUID v4 source raises CHARACTER_ID_UNAVAILABLE. A candidate cannot reserve an ID. Atomic uniqueness and collision handling remain blocked at the server boundary. It does not use M01 uid(), Math.random(), or timestamps.
- assetVersion is a positive safe integer for immutable content revisions; schemaVersion versions the envelope. A revision never mutates an earlier pinned version. Revision writes remain unavailable without an authoritative backend.
- sourceClass is exactly official, personal, or owned_marketplace.
- owner and namespace are separate opaque identifiers. Payload claims do not prove identity, ownership, namespace, license, or entitlement.

## Canonical envelope

Exact root fields: format, schemaVersion, id, assetVersion, name, sourceClass, owner, namespace, license, dna, rig, dependencies.

- id: lowercase ASCII [a-z0-9][a-z0-9_-]{0,63}, independent of M01.
- name: non-empty, at most 120 UTF-8 bytes.
- owner and namespace: non-empty opaque identifiers. URL, path, data URI, file/blob URI, and executable references are rejected. The trusted account/catalog/marketplace layer must supply and verify the real scope.
- license: exact {id,version,reference}; these are opaque identifier/version/reference metadata only. They do not grant use, modify, duplicate/fork, or redistribute rights. No license-scope authority is wired in V7-1; access remains denied.
- dependencies: up to 128 pinned references with exact {id,version,kind,namespace}; kind is an opaque descriptor, not a newly invented enum. Duplicate and self references are rejected.

DNA has exact fields silhouette, proportions, anatomy, face, clothingAccessories, palette, personality, actingStyle, poses, expressions, references. Descriptors are bounded non-empty strings and reject URL/path/executable references. proportions has exact headToBody, torsoToLegs, shoulderToHip, armToTorso fields; each is finite and positive. anatomy has hands, fingers, wrists as descriptive strings. clothingAccessories, palette, poses, expressions, and references arrays use the proposed 128-item cap; expressions require at least two distinct descriptors. palette requires at least one #RRGGBB value and canonical output uppercases hex. Each reference has exact kind, id, mimeType, sha256 fields; kind is descriptive, MIME is limited to inert raster image/video types, and SHA-256 is 64 lowercase hex. No raw media, font, executable content, arbitrary URL/path, remote fetch, or file reference is part of DNA.

### NO NOSE invariant

The face object has exactly eyes, eyebrows, mouth, and expressionNotes. There is no nose field; unknown face keys are rejected. Explicit nose/nostril/nasal/snout/muzzle/beak/hidung/moncong descriptors and camelCase or delimited rig parameter keys are rejected. This structural/textual guard is not visual proof: noNoseStatus returns REVIEW_REQUIRED for every accepted asset. Visual/rig verification remains a later QA gate; V7-1 does not claim visual NO NOSE PASS.

### Proposed visual vocabulary v1 (ratification pending)

Only exact strings below are accepted. Array fields check each entry. Empty expressionNotes is explicitly allowed. Earlier free-form assets outside this set fail validation without repair or migration. Names, identifiers and media references are inert metadata. No visual use is enabled pending review and ratification.

| Field | Accepted strings |
| --- | --- |
| face.eyes | Large expressive eyes, Round eyes, Oval eyes |
| face.eyebrows | Soft curved brows, Straight brows |
| face.mouth | Small expressive mouth, Curved mouth |
| face.expressionNotes | (empty), No additional facial protrusion, Eyes and mouth only |
| silhouette | “Rounded head, compact torso, tapered limbs”, Round, Angular, Compact |
| actingStyle | Eye-led gestures with deliberate holds, Calm, Energetic |
| expressions | Calm, Surprised, Happy, Sad, Angry, Neutral, Excited |
| poses | Neutral standing, Three-quarter turn, Walking, Sitting |
| anatomy.hands | Hands with clear palm structure, Open hands |
| anatomy.fingers | Five fingers per hand, Four fingers per hand |
| anatomy.wrists | Continuous narrow wrists, Rounded wrists |
| clothingAccessories | Blue jacket, Simple boots, Shirt, Hat, Shoes |
| personality | Curious and thoughtful, Friendly, Reserved |


### Rig and dependency descriptors

rig has exact id, version, type, contractVersion, parameters fields. type and contractVersion are opaque descriptors because no production rig enum/compatibility registry is ratified. version is a positive safe integer. Only arm_bend (finite number from 0 through 1) and hand_mode (five-finger or four-finger) are proposed as optional metadata parameters. Rig type, contract and dependency kind use ASCII identifier tokens with two explicit legacy spellings for type and contract, "2d articulated" and "2d-rig/1". M20.compatibility is always unavailable. No registry or callback can enable usage. This is metadata only; it does not instantiate a rig or renderer. Supported rig compatibility remains unverified until a trusted registry/actual rig exists.

validateDependencyGraph(nodes) requires a complete caller-supplied graph and rejects duplicate nodes/edges, missing dependencies, self edges, cycles, and the proposed aggregate edge cap. A structurally valid single asset does not prove that an external dependency exists.

## Strict parsing and proposed resource envelope

Every public M20 data entry accepts primitive JSON text. Except for parse(raw), methods also accept deeply frozen results registered privately by this same model. External JS objects, including proxies, are rejected before inspection. Pass style IDs and action names as primitive strings. A caller must never stringify untrusted JS objects to bypass this boundary. Import the original JSON text. The project helpers operate on small contract snapshots within the DNA budget. M02 handles full projects separately.
- parse rejects BOM, malformed/trailing JSON, duplicate keys (including escaped-equivalent keys), __proto__, prototype, constructor, invalid Unicode, non-finite/non-canonical numbers, unsupported schema, unknown/missing fields, and complexity violations.
- validate rejects non-plain objects, accessors, symbol properties, sparse/extended arrays, cyclic values, non-JSON values, unsafe keys, URL/path/executable references, and bounds violations.
- Robert's proposal (OPEN / NOT RATIFIED): raw JSON 262,144 UTF-8 bytes; depth 8; 2,048 value nodes; 16,384 UTF-8 bytes per string; 131,072 aggregate UTF-8 bytes across strings/keys; 128 members per object; 128 items per array; 128 structural members before checking the two allowed rig parameters; 128 direct dependencies; 128 project character refs; 128 character/style pairs; 128 dependency graph nodes; 512 aggregate dependency edges. Graph parsing uses 3,201 values instead of 2,048 (root plus five per vertex and edge), with the same global byte budgets. Each edge is counted before DFS. Traversal visits each vertex once and examines each edge once.
- Rationale: DNA contains descriptors and opaque references only, never binary media; raw and aggregate text budgets cap memory; depth/node/member/array/edge budgets bound parser and graph work. These are proposed safety bounds, not quotas and not approved until Scans/Jarit/Firman ratify. The tests exercise N-1/N/N+1 for raw bytes, depth, nodes, string, aggregate string, object members, arrays, graph vertices and graph edges.
- Canonical output uses fixed field order, sorted dependency references and rig parameter keys, and immutable normalized asset data. Invalid input is rejected, never silently repaired.

## Style separation and composition

Character DNA has no style/styleProfile field or embedded Style DNA. Existing Style Studio remains authoritative and unchanged. A style reference is {format:"framecraft.style-ref",schemaVersion:1,id}. createComposition(character, style) accepts a style ID or primitive JSON for a framecraft.style v1 object and extracts only its stable ID. It returns a separate framecraft.character-style-pair containing characterId, pinned assetVersion, and styleRef. Neither source is copied into or mutated by the other.

Official style IDs already encode catalog revisions (for example livingtoon-classic@2). Personal Style Studio IDs remain opaque; V7-1 does not invent custom-style revision semantics or change the SS1 schema. Multiple pair records represent many-to-many composition: one character may use multiple styles and one style may be referenced by multiple characters.

## Project pinning and M02 v5

M20 is loaded after M01 and before M02/M03. M02 is explicitly bumped to v5 and owns the project round-trip bridge: normalize preserves characterRefs/characterStylePairs, and packLocalProject preserves the same canonical fields. serializeProject uses packLocalProject. Legacy projects with neither Character DNA field remain unchanged; if either V7 array is present, both must be present and valid. M03 is unchanged. parseProjectRaw and rawProjectPreserved both use decodeProjectRaw to check decoded keys per object before document materialization. The proposed stack bound is 512 containers within the existing 20 Mi UTF-16 limit. Duplicate keys or excess nesting block import. Internal normalize and packLocalProject receive local state or decoded JSON only. Only their two character arrays enter the strict M20 reader.

- characterRefs are immutable framecraft.character-ref records pinning id, assetVersion, schemaVersion, sourceClass, owner/namespace claims, rig version/contract, and dependency references. DNA payload/media is not duplicated in the project.
- characterStylePairs reference an exact character ID/version and a separate style reference.
- addCharacterReference and addStylePair are pure copy-on-write helpers. Validation rejects duplicate character IDs/pairs, dangling refs, and version mismatches. resolveProjectReference never silently substitutes a newer version; valid pins always report unavailable without an asset or caller callback. Pairing compares the entire canonical pin. No trusted resolver exists.
- Existing M03 project autosave/backup is local project data only, not Character DNA account storage or a server save.

## Source class, authority, and backend

- official assets are intended read/use-only; mutation is denied. The official catalog must verify owner/namespace.
- personal assets require authoritative owner and namespace match for read/use/write.
- owned_marketplace assets require authoritative owner, entitlement, and permitted license-action verification.
- No trusted account/catalog/marketplace authority exists in V7-1. authorize therefore denies every action, including read/use, regardless of caller-supplied context. This is deliberately fail-closed.
- server.status is "belum tersedia". server.save/load/upload/generate/enqueue/revise/remove throw CHARACTER_BACKEND_UNAVAILABLE. No Character DNA record is written to localStorage, IndexedDB, network, or a simulated service. Only pinned project-reference metadata may pass through the existing M03 local project path.

## Tests and non-goals

qa/v7-1/character-dna/character-model.test.js covers canonical parse/serialize, style separation, a 2×3 composition matrix without mutation, strict invalid-input rejection, NO NOSE structural guard and REVIEW_REQUIRED status, proposed resource-boundary N-1/N/N+1, dependency graph failures, project pinning/legacy compatibility, exact-version resolution, default-deny authority, backend fail-closed actions, and M02 v5 project-boundary integration. Passing these unit tests does not ratify the proposed limits or prove browser UI, visual NO NOSE, production ownership/entitlement, rig rendering, or backend transactions.

Out of scope: Character Studio UI, prompt generation, AI/provider, preview/render/rig engine, multi-character picker/scene assignment, compatibility adaptation, upload/library UI, marketplace, billing, payment, 3D, and V7-2 through V7-7.
