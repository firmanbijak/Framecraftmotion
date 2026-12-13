# Character DNA Foundation — framecraft.character v1

Status: V7-1 foundation only. This contract defines M20 js/character-model.js v1. It adds no Character Studio UI, renderer, rig engine, AI/provider, marketplace, billing, or server service.

## Identity and versioning

- format is framecraft.character; schemaVersion is exactly 1.
- id is stable and independent of name. newAssetId() reuses the existing M01 uid() output and the existing lowercase ASCII ID shape. A supplied ID is not proof of ownership.
- assetVersion is a positive safe integer for immutable content revisions; schemaVersion versions the envelope. A revision never mutates an earlier pinned version. Revision writes remain unavailable without an authoritative backend.
- Unknown schema versions and unknown/missing fields are rejected. No implicit migration or silent defaulting occurs.

## Canonical envelope

Exact root fields: format, schemaVersion, id, assetVersion, name, sourceClass, owner, namespace, license, dna, rig, dependencies.

- id: lowercase ASCII [a-z0-9][a-z0-9_-]{0,63}.
- name: non-empty, at most 120 UTF-8 bytes.
- sourceClass: official, personal, or owned_marketplace.
- owner and namespace: separate non-empty opaque identifiers. Their claims and relationship are verified by trusted authority, not inferred from untrusted JSON.
- license: exact {id,version,reference}; all are required and bounded by the existing parser envelope. No rights are inferred from these fields.
- dependencies: up to 128 pinned references with exact {id,version,kind,namespace}; kind is an opaque descriptor, not a newly invented enum.

DNA has exact fields silhouette, proportions, anatomy, face, clothingAccessories, palette, personality, actingStyle, poses, expressions, references. Descriptors are bounded non-empty strings. proportions has exact headToBody, torsoToLegs, shoulderToHip, armToTorso fields; each is finite and positive, with no unratified numeric range. anatomy has hands, fingers, wrists as descriptive strings. Clothing/accessory, palette, poses, expressions, and references arrays use the existing M02 limit of 128 items. Palette requires at least one #RRGGBB value and canonical output uppercases hex. Each reference has exact kind, id, mimeType, sha256 fields; MIME must be syntactically type/subtype and SHA-256 is 64 lowercase hex. No raw media, executable content, or arbitrary URL fetch is part of DNA.

rig has exact id, version, type, contractVersion, parameters fields. type and contractVersion remain opaque descriptors until a production rig enum/compatibility registry is ratified. version is a positive safe integer. parameters is a flat object of at most 128 safe keys with finite number, boolean, or bounded string values. This is metadata only; it does not instantiate a rig or renderer. Dependency kind is also an opaque descriptor. validateDependencyGraph(nodes) requires a complete caller-supplied graph and rejects duplicate nodes/edges, missing dependencies, self edges, and cycles. A single valid asset does not prove an external dependency exists.

## Strict parsing and deterministic validation

M20 exposes parse(raw), validate(value), and serialize(value).
- parse rejects BOM, malformed/trailing JSON, duplicate keys (including escaped-equivalent keys), __proto__, prototype, constructor, invalid Unicode, non-finite/non-canonical numbers, unsupported schema, unknown/missing fields, and complexity violations.
- validate rejects non-plain objects, accessors, symbol properties, sparse/extended arrays, cyclic values, non-JSON values, unsafe keys, and bounds violations.
- Resource limits deliberately reuse the existing M02/Style Studio parser envelope: 327,680 UTF-8 bytes raw; depth 8; 2,048 nodes; 327,680 UTF-8 bytes per string (also bounded by raw size); 128 items per array; 128 rig parameter keys; 128 project character refs; 128 character/style pairs; 128 dependency graph nodes. These are parser/resource bounds, not product quotas.
- Canonical output uses fixed field order, sorted dependency references and rig parameter keys, and immutable normalized asset data. Invalid input is rejected, never silently repaired.

## Style separation and composition

Character DNA has no style/styleProfile field or embedded Style DNA. Existing Style Studio remains authoritative and unchanged. A style reference is {format:"framecraft.style-ref",schemaVersion:1,id}. createComposition(character, style) accepts a style ID or canonical framecraft.style v1 object and extracts only its stable ID. It returns a separate framecraft.character-style-pair containing characterId, pinned assetVersion, and styleRef. Neither source is copied into or mutated by the other.

Official style IDs already encode catalog revisions (for example livingtoon-classic@2). Personal Style Studio IDs remain opaque; V7-1 does not invent custom-style revision semantics or change the SS1 schema. Multiple pair records represent many-to-many composition: one character may use multiple styles and one style may be referenced by multiple characters.

## Project pinning

When V7 data is present, a project carries both characterRefs and characterStylePairs.
- characterRefs are immutable framecraft.character-ref records pinning id, assetVersion, schemaVersion, sourceClass, owner/namespace scope, rig version/contract, and dependency references. DNA payload/media is not duplicated in the project.
- characterStylePairs reference an exact character ID/version and a separate style reference.
- addCharacterReference and addStylePair are pure copy-on-write helpers. Validation rejects duplicate character IDs/pairs, dangling refs, and version mismatches. resolveProjectReference never silently substitutes a newer version; it reports unavailable, missing, or version-mismatch unless the exact pinned version is supplied.
- M20 wraps existing M02 normalize, packLocalProject, and serializeProject boundaries. Legacy projects with neither Character DNA field remain unchanged. If either V7 array is present, both must be present and valid. Existing M03 project autosave/backup is local project data only, not Character DNA account storage or a server save.

## Source class, authority, and backend

- official assets are read/use-only; mutation is denied. Official owner/namespace must be verified by the trusted catalog.
- personal assets require an authoritative owner and namespace match for read/use/write. A payload claim is not proof of ownership.
- owned_marketplace assets require authoritative owner, entitlement, and permitted license-action verification. V7-1 has no marketplace, purchase, entitlement, or license service.
- authorize is a pure policy helper and denies by default without a verified trusted context. It is not authentication or a server substitute; no Character DNA authority is wired in this release.
- server.status is "belum tersedia". server.save/load/upload/generate/enqueue/revise/remove throw CHARACTER_BACKEND_UNAVAILABLE. No Character DNA record is written to localStorage, IndexedDB, network, or simulated service. Only pinned project-reference metadata may pass through the existing local project path. No UI is added in V7-1.

## Tests and non-goals

node --test tests/v7_1_character_model.test.js covers canonical parse/serialize, style separation, a 2×3 composition matrix without mutation, strict invalid-input rejection, dependency graph failures, project pinning/legacy compatibility, exact-version resolution, owner/official/marketplace gates, backend fail-closed actions, and project-boundary wrappers. These are model/unit tests, not browser acceptance, visual NO NOSE, production ownership/entitlement, rig rendering, or backend transaction evidence.

Out of scope: Character Studio UI, prompt generation, AI/provider, preview/render/rig engine, multi-character picker/scene assignment, compatibility adaptation, upload/library UI, marketplace, billing, payment, 3D, and V7-2 through V7-7.
