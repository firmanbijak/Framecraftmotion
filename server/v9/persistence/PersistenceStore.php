<?php
declare(strict_types=1);

namespace Framecraft\V9\Persistence;

use DomainException;
use InvalidArgumentException;
use OutOfBoundsException;
use PDO;
use RuntimeException;
use Throwable;

if (
    PHP_SAPI !== 'cli' &&
    realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')) === __FILE__
) {
    http_response_code(404);
    exit;
}

/**
 * Small owner-scoped MySQL persistence store.
 * Projects remain DRAFT; style and character records remain REVIEW_REQUIRED.
 */
final class PersistenceStore
{
    private const TABLE = 'fc_v9_persistence_records';
    private const BAD_KEYS = ['__proto__', 'prototype', 'constructor'];

    private PDO $pdo;
    private int $userId;

    public function __construct(PDO $pdo, int $userId)
    {
        if ($userId < 1) {
            throw new InvalidArgumentException('INVALID_USER');
        }
        $this->pdo = $pdo;
        $this->userId = $userId;
    }

    /**
     * @param array{depth:int,nodes:int,string:int,aggregate:int,array:int,object:int} $limits
     */
    public static function decodeObject(string $json, int $maxBytes, array $limits): \stdClass
    {
        if ($maxBytes < 1 || strlen($json) > $maxBytes) {
            throw new InvalidArgumentException('PAYLOAD_LIMIT');
        }
        self::assertUniqueKeys($json);

        try {
            $decoded = json_decode($json, false, $limits['depth'], JSON_THROW_ON_ERROR);
        } catch (\JsonException $error) {
            throw new InvalidArgumentException('INVALID_JSON', 0, $error);
        }

        if (!$decoded instanceof \stdClass) {
            throw new InvalidArgumentException('JSON_OBJECT_REQUIRED');
        }

        $stats = ['nodes' => 0, 'aggregate' => 0];
        self::checkBounds($decoded, 0, $limits, $stats);
        return $decoded;
    }

    private static function assertShape(\stdClass $value, array $expected): void
    {
        $actual = array_keys(get_object_vars($value));
        sort($actual, SORT_STRING);
        sort($expected, SORT_STRING);
        if ($actual !== $expected) {
            throw new InvalidArgumentException('INVALID_NESTED_SHAPE');
        }
    }

    private static function assertText(mixed $value, int $maxBytes, bool $allowEmpty = false): string
    {
        if (
            !is_string($value) ||
            strlen($value) > $maxBytes ||
            (!$allowEmpty && trim($value) === '') ||
            preg_match('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/', $value)
        ) {
            throw new InvalidArgumentException('INVALID_TEXT');
        }
        return $value;
    }

    private static function assertDescriptor(mixed $value, int $maxBytes, bool $allowEmpty = false): string
    {
        $text = self::assertText($value, $maxBytes, $allowEmpty);
        if (preg_match('/(?:https?:|javascript:|data:|file:|blob:|\\\\|\\/\\/|<\\/?[a-z][^>]*>|(?:^|\\s)on[a-z]+\\s*=)/i', $text)) {
            throw new InvalidArgumentException('NON_INERT_DESCRIPTOR');
        }
        return $text;
    }

    private static function assertOpaque(mixed $value): string
    {
        $text = self::assertText($value, 16384);
        if (
            !preg_match('/\\A[a-z0-9][a-z0-9._:-]*\\z/iD', $text) ||
            preg_match('/(?:https?:|javascript:|data:|file:|blob:)/i', $text)
        ) {
            throw new InvalidArgumentException('INVALID_OPAQUE_REFERENCE');
        }
        return $text;
    }

    private static function assertInertToken(mixed $value, bool $allowArticulated = false): string
    {
        $text = self::assertDescriptor($value, 16384);
        self::assertNoNose($text);
        if ($allowArticulated && $text === '2d articulated') {
            return $text;
        }
        if (
            !preg_match('/\\A[a-z0-9][a-z0-9_-]*\\z/iD', $text) ||
            preg_match('/\\A(?:on[a-z]+|eval|script|javascript|function|import|require|callback|fetch|url)\\z/i', $text)
        ) {
            throw new InvalidArgumentException('INVALID_INERT_TOKEN');
        }
        return $text;
    }

    private static function assertNoNose(string $value): void
    {
        if (preg_match('/(?:nose|nostril|nasal|snout|muzzle|beak|hidung|moncong)/iu', $value)) {
            throw new InvalidArgumentException('NO_NOSE_REVIEW_REQUIRED');
        }
    }

    private static function assertVocabulary(mixed $value, array $allowed, int $maxBytes = 16384, bool $allowEmpty = false): void
    {
        $text = self::assertDescriptor($value, $maxBytes, $allowEmpty);
        self::assertNoNose($text);
        if (!in_array($text, $allowed, true)) {
            throw new InvalidArgumentException('UNSUPPORTED_CHARACTER_DESCRIPTOR');
        }
    }

    private static function validateCharacter(\stdClass $value): void
    {
        if (!in_array($value->sourceClass ?? null, ['official', 'personal', 'owned_marketplace'], true)) {
            throw new InvalidArgumentException('INVALID_CHARACTER_SOURCE_CLASS');
        }
        self::assertDescriptor($value->name ?? null, 120);
        self::assertOpaque($value->owner ?? null);
        self::assertOpaque($value->namespace ?? null);
        if (!is_int($value->assetVersion ?? null) || $value->assetVersion < 1 || $value->assetVersion > 9007199254740991) {
            throw new InvalidArgumentException('INVALID_CHARACTER_VERSION');
        }

        if (!$value->license instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_LICENSE');
        }
        self::assertShape($value->license, ['id', 'version', 'reference']);
        self::assertOpaque($value->license->id ?? null);
        self::assertOpaque($value->license->version ?? null);
        self::assertOpaque($value->license->reference ?? null);

        if (!$value->dna instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_DNA');
        }
        self::assertShape($value->dna, [
            'silhouette', 'proportions', 'anatomy', 'face', 'clothingAccessories',
            'palette', 'personality', 'actingStyle', 'poses', 'expressions', 'references',
        ]);
        self::assertVocabulary($value->dna->silhouette ?? null, [
            'Rounded head, compact torso, tapered limbs', 'Round', 'Angular', 'Compact',
        ]);
        self::assertVocabulary($value->dna->personality ?? null, [
            'Curious and thoughtful', 'Friendly', 'Reserved',
        ]);
        self::assertVocabulary($value->dna->actingStyle ?? null, [
            'Eye-led gestures with deliberate holds', 'Calm', 'Energetic',
        ]);

        $proportions = $value->dna->proportions ?? null;
        if (!$proportions instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_PROPORTIONS');
        }
        self::assertShape($proportions, ['headToBody', 'torsoToLegs', 'shoulderToHip', 'armToTorso']);
        foreach (get_object_vars($proportions) as $number) {
            if ((!is_int($number) && !is_float($number)) || !is_finite((float) $number) || $number <= 0) {
                throw new InvalidArgumentException('INVALID_CHARACTER_PROPORTION');
            }
        }

        $anatomy = $value->dna->anatomy ?? null;
        if (!$anatomy instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_ANATOMY');
        }
        self::assertShape($anatomy, ['hands', 'fingers', 'wrists']);
        self::assertVocabulary($anatomy->hands ?? null, ['Hands with clear palm structure', 'Open hands']);
        self::assertVocabulary($anatomy->fingers ?? null, ['Five fingers per hand', 'Four fingers per hand']);
        self::assertVocabulary($anatomy->wrists ?? null, ['Continuous narrow wrists', 'Rounded wrists']);

        $face = $value->dna->face ?? null;
        if (!$face instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_FACE');
        }
        self::assertShape($face, ['eyes', 'eyebrows', 'mouth', 'expressionNotes']);
        self::assertVocabulary($face->eyes ?? null, ['Large expressive eyes', 'Round eyes', 'Oval eyes']);
        self::assertVocabulary($face->eyebrows ?? null, ['Soft curved brows', 'Straight brows']);
        self::assertVocabulary($face->mouth ?? null, ['Small expressive mouth', 'Curved mouth']);
        self::assertVocabulary($face->expressionNotes ?? null, ['', 'No additional facial protrusion', 'Eyes and mouth only'], 16384, true);

        $clothing = $value->dna->clothingAccessories ?? null;
        if (!is_array($clothing) || count($clothing) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_CLOTHING');
        }
        foreach ($clothing as $item) {
            self::assertVocabulary($item, ['Blue jacket', 'Simple boots', 'Shirt', 'Hat', 'Shoes']);
        }

        $palette = $value->dna->palette ?? null;
        if (!is_array($palette) || count($palette) < 1 || count($palette) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_PALETTE');
        }
        foreach ($palette as $color) {
            if (!is_string($color) || !preg_match('/\\A#[0-9a-fA-F]{6}\\z/D', $color)) {
                throw new InvalidArgumentException('INVALID_CHARACTER_COLOR');
            }
        }

        $poses = $value->dna->poses ?? null;
        if (!is_array($poses) || count($poses) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_POSES');
        }
        foreach ($poses as $pose) {
            self::assertVocabulary($pose, ['Neutral standing', 'Three-quarter turn', 'Walking', 'Sitting']);
        }

        $expressions = $value->dna->expressions ?? null;
        if (!is_array($expressions) || count($expressions) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_EXPRESSIONS');
        }
        $seenExpressions = [];
        foreach ($expressions as $expression) {
            self::assertVocabulary($expression, ['Calm', 'Surprised', 'Happy', 'Sad', 'Angry', 'Neutral', 'Excited']);
            $seenExpressions[$expression] = true;
        }
        if (count($seenExpressions) < 2) {
            throw new InvalidArgumentException('INSUFFICIENT_CHARACTER_EXPRESSIONS');
        }

        $references = $value->dna->references ?? null;
        if (!is_array($references) || count($references) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCES');
        }
        foreach ($references as $reference) {
            if (!$reference instanceof \stdClass) {
                throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCE');
            }
            self::assertShape($reference, ['kind', 'id', 'mimeType', 'sha256']);
            self::assertInertToken($reference->kind ?? null);
            if (!is_string($reference->id ?? null) || !preg_match('/\\A[a-z0-9][a-z0-9_-]{0,63}\\z/D', $reference->id) || in_array($reference->id, ['prototype', 'constructor'], true)) {
                throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCE_ID');
            }
            if (!is_string($reference->mimeType ?? null) || !preg_match('/\\A(?:image\\/(?:jpeg|png|webp)|video\\/(?:mp4|webm))\\z/iD', $reference->mimeType)) {
                throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCE_MIME');
            }
            if (!is_string($reference->sha256 ?? null) || !preg_match('/\\A[a-f0-9]{64}\\z/D', $reference->sha256)) {
                throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCE_HASH');
            }
        }

        $rig = $value->rig ?? null;
        if (!$rig instanceof \stdClass) {
            throw new InvalidArgumentException('INVALID_CHARACTER_RIG');
        }
        self::assertShape($rig, ['id', 'version', 'type', 'contractVersion', 'parameters']);
        if (!is_string($rig->id ?? null) || !preg_match('/\\A[a-z0-9][a-z0-9_-]{0,63}\\z/D', $rig->id) || in_array($rig->id, ['prototype', 'constructor'], true)) {
            throw new InvalidArgumentException('INVALID_RIG_ID');
        }
        if (!is_int($rig->version ?? null) || $rig->version < 1 || $rig->version > 9007199254740991) {
            throw new InvalidArgumentException('INVALID_RIG_VERSION');
        }
        self::assertInertToken($rig->type ?? null, true);
        if (($rig->contractVersion ?? null) !== '2d-rig/1') {
            self::assertInertToken($rig->contractVersion ?? null);
        }
        if (!$rig->parameters instanceof \stdClass || count(get_object_vars($rig->parameters)) > 128) {
            throw new InvalidArgumentException('INVALID_RIG_PARAMETERS');
        }
        foreach (get_object_vars($rig->parameters) as $key => $item) {
            self::assertNoNose((string) $key);
            if ($key === 'arm_bend') {
                if ((!is_int($item) && !is_float($item)) || !is_finite((float) $item) || $item < 0 || $item > 1) {
                    throw new InvalidArgumentException('INVALID_RIG_PARAMETER');
                }
            } elseif ($key === 'hand_mode') {
                if (!in_array($item, ['five-finger', 'four-finger'], true)) {
                    throw new InvalidArgumentException('INVALID_RIG_PARAMETER');
                }
            } else {
                throw new InvalidArgumentException('UNSUPPORTED_RIG_PARAMETER');
            }
        }

        $dependencies = $value->dependencies ?? null;
        if (!is_array($dependencies) || count($dependencies) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_DEPENDENCIES');
        }
        $seenDependencies = [];
        foreach ($dependencies as $dependency) {
            if (!$dependency instanceof \stdClass) {
                throw new InvalidArgumentException('INVALID_CHARACTER_DEPENDENCY');
            }
            self::assertShape($dependency, ['id', 'version', 'kind', 'namespace']);
            if (!is_string($dependency->id ?? null) || !preg_match('/\\A[a-z0-9][a-z0-9_-]{0,63}\\z/D', $dependency->id) || in_array($dependency->id, ['prototype', 'constructor'], true)) {
                throw new InvalidArgumentException('INVALID_DEPENDENCY_ID');
            }
            if (!is_int($dependency->version ?? null) || $dependency->version < 1 || $dependency->version > 9007199254740991) {
                throw new InvalidArgumentException('INVALID_DEPENDENCY_VERSION');
            }
            self::assertInertToken($dependency->kind ?? null);
            $dependencyNamespace = self::assertOpaque($dependency->namespace ?? null);
            $key = $dependencyNamespace . '|' . $dependency->id . '|' . $dependency->version;
            if (
                isset($seenDependencies[$key]) ||
                ($dependency->id === $value->id && $dependency->version === $value->assetVersion && $dependencyNamespace === $value->namespace)
            ) {
                throw new InvalidArgumentException('INVALID_DEPENDENCY_GRAPH_EDGE');
            }
            $seenDependencies[$key] = true;
        }
    }

    /** @return array{status:string,decoded:\stdClass} */
    public static function validateRaw(string $kind, string $raw): array
    {
        self::assertKind($kind);

        if ($kind === 'project') {
            $limits = [
                'depth' => 64, 'nodes' => 200000,
                'string' => 20 * 1024 * 1024, 'aggregate' => 20 * 1024 * 1024,
                'array' => 2000, 'object' => 1000,
            ];
            $decoded = self::decodeObject($raw, 20 * 1024 * 1024, $limits);

            if (
                ($decoded->version ?? null) !== 4 ||
                !isset($decoded->scenes) ||
                !is_array($decoded->scenes) ||
                count($decoded->scenes) < 1 ||
                count($decoded->scenes) > 200
            ) {
                throw new InvalidArgumentException('INVALID_PROJECT_ENVELOPE');
            }

            foreach ($decoded->scenes as $scene) {
                $duration = $scene instanceof \stdClass ? ($scene->duration ?? null) : null;
                if (
                    !$scene instanceof \stdClass ||
                    !is_string($scene->id ?? null) || trim($scene->id) === '' ||
                    !is_string($scene->name ?? null) || trim($scene->name) === '' ||
                    (!is_int($duration) && !is_float($duration)) ||
                    !is_finite((float) $duration) || $duration < 1 || $duration > 120 ||
                    !is_string($scene->code ?? null)
                ) {
                    throw new InvalidArgumentException('INVALID_PROJECT_SCENE');
                }
            }
            if (($decoded->sharedStorageVersion ?? null) === 1) {
                if (!is_array($decoded->sharedSources ?? null) || count($decoded->sharedSources) < 1 || count($decoded->sharedSources) > 200) {
                    throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
                }
                foreach ($decoded->sharedSources as $source) {
                    if (!is_string($source)) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
                    }
                }
                foreach ($decoded->sharedSources as $source) {
                    if (!is_string($source) || !preg_match('/<\/body\s*>\s*<\/html\s*>$/i', $source)) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
                    }
                }
                foreach ($decoded->scenes as $scene) {
                    if (!property_exists($scene, 'sharedCode')) {
                        continue;
                    }
                    if (!$scene->sharedCode instanceof \stdClass) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_REFERENCE');
                    }
                    self::assertShape($scene->sharedCode, ['index', 'scene']);
                    if (
                        !is_int($scene->sharedCode->index ?? null) ||
                        $scene->sharedCode->index < 0 ||
                        $scene->sharedCode->index >= count($decoded->sharedSources) ||
                        !is_int($scene->sharedCode->scene ?? null) ||
                        $scene->sharedCode->scene < 1 ||
                        $scene->sharedCode->scene > 200 ||
                        $scene->code !== ''
                    ) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_REFERENCE');
                    }
                }
            } elseif (
                property_exists($decoded, 'sharedSources') ||
                array_filter($decoded->scenes, static fn ($scene) => $scene instanceof \stdClass && property_exists($scene, 'sharedCode'))
            ) {
                throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
            }

            foreach (['status', 'reviewStatus', 'owner_id', 'user_id', 'plan'] as $reserved) {
                if (property_exists($decoded, $reserved)) {
                    throw new InvalidArgumentException('RESERVED_PROJECT_FIELD');
                }
            }
            if (
                property_exists($decoded, 'sharedStorageVersion') &&
                $decoded->sharedStorageVersion !== 1
            ) {
                throw new InvalidArgumentException('UNSUPPORTED_PROJECT_STORAGE_VERSION');
            }

            return ['status' => 'DRAFT', 'decoded' => $decoded];
        }

        if ($kind === 'style') {
            $limits = [
                'depth' => 8, 'nodes' => 2048,
                'string' => 65536, 'aggregate' => 262144,
                'array' => 128, 'object' => 128,
            ];
            $decoded = self::decodeObject($raw, 327680, $limits);
            self::assertExactFields($decoded, [
                'format', 'schemaVersion', 'id', 'name', 'sourceMode', 'prompt',
                'look', 'finish', 'colors', 'pace', 'mascot', 'background',
                'tags', 'demo', 'metadata', 'completionMarker',
            ]);

            if (
                ($decoded->format ?? null) !== 'framecraft.style' ||
                ($decoded->schemaVersion ?? null) !== 1 ||
                !is_string($decoded->id ?? null) ||
                !preg_match('/\A[a-z0-9][a-z0-9_-]{0,63}\z/D', $decoded->id) ||
                preg_match('/\A(?:firman|builtin|founder|livingtoon|motion-graphics)(?:[-_]|$)/i', $decoded->id) ||
                ($decoded->completionMarker ?? null) !== '=== AKHIR PERINTAH ==='
            ) {
                throw new InvalidArgumentException('INVALID_STYLE_ENVELOPE');
            }

            // SS1's production pattern registry is currently empty/unverified.
            // Never accept a guessed pattern or persist a style that the canonical
            // Style Studio validator would reject without that registry.
            throw new InvalidArgumentException('STYLE_PATTERN_REGISTRY_UNAVAILABLE');
        }

        $limits = [
            'depth' => 8, 'nodes' => 2048,
            'string' => 16384, 'aggregate' => 131072,
            'array' => 128, 'object' => 128,
        ];
        $decoded = self::decodeObject($raw, 262144, $limits);
        self::assertExactFields($decoded, [
            'format', 'schemaVersion', 'id', 'assetVersion', 'name', 'sourceClass',
            'owner', 'namespace', 'license', 'dna', 'rig', 'dependencies',
        ]);

        if (
            ($decoded->format ?? null) !== 'framecraft.character' ||
            ($decoded->schemaVersion ?? null) !== 1 ||
            !is_string($decoded->id ?? null) ||
            !preg_match('/\A[a-z0-9][a-z0-9_-]{0,63}\z/D', $decoded->id) ||
            in_array($decoded->id, ['prototype', 'constructor'], true)
        ) {
            throw new InvalidArgumentException('INVALID_CHARACTER_ENVELOPE');
        }

        self::validateCharacter($decoded);
        // Owner/namespace claims remain inert metadata, never authorization.
        return ['status' => 'REVIEW_REQUIRED', 'decoded' => $decoded];
    }

    public function listRecords(string $kind): array
    {
        self::assertKind($kind);
        $query = $this->pdo->prepare(
            'SELECT record_id, kind, status, raw_json, created_at, updated_at
             FROM ' . self::TABLE . '
             WHERE user_id = :user_id AND kind = :kind
             ORDER BY updated_at DESC, record_id ASC
             LIMIT 100'
        );
        $query->execute(['user_id' => $this->userId, 'kind' => $kind]);

        return array_map([self::class, 'formatRow'], $query->fetchAll(PDO::FETCH_ASSOC));
    }

    public function readRecord(string $kind, string $recordId): ?array
    {
        self::assertKind($kind);
        self::assertRecordId($recordId);
        $query = $this->pdo->prepare(
            'SELECT record_id, kind, status, raw_json, created_at, updated_at
             FROM ' . self::TABLE . '
             WHERE user_id = :user_id AND kind = :kind AND record_id = :record_id
             LIMIT 1'
        );
        $query->execute([
            'user_id' => $this->userId,
            'kind' => $kind,
            'record_id' => $recordId,
        ]);
        $row = $query->fetch(PDO::FETCH_ASSOC);

        return is_array($row) ? self::formatRow($row) : null;
    }

    /**
     * A new character must reserve its quota slot in this exact asset-write transaction.
     * Updates never reserve again; they must retain the original character ID and active owner slot.
     *
     * @param null|callable(PDO, int, string): array $reserveCustomAssetSlot
     */
    public function saveRecord(
        string $kind,
        ?string $recordId,
        string $raw,
        ?callable $reserveCustomAssetSlot = null
    ): array {
        self::assertKind($kind);
        $validated = self::validateRaw($kind, $raw);
        $status = $validated['status'];

        if ($kind === 'character' && $recordId === null && $reserveCustomAssetSlot === null) {
            throw new DomainException('QUOTA_RESERVATION_UNAVAILABLE');
        }

        $ownsTransaction = !$this->pdo->inTransaction();
        if ($ownsTransaction) {
            $this->pdo->beginTransaction();
        }

        try {
            if ($recordId === null) {
                if ($kind === 'character') {
                    $assetId = $validated['decoded']->id ?? null;
                    if (!is_string($assetId) || $assetId === '') {
                        throw new InvalidArgumentException('INVALID_CHARACTER_ENVELOPE');
                    }
                    $reservation = $reserveCustomAssetSlot($this->pdo, $this->userId, $assetId);
                    if (!is_array($reservation) || ($reservation['ok'] ?? false) !== true) {
                        $reservationCode = is_array($reservation) && is_string($reservation['code'] ?? null)
                            ? $reservation['code']
                            : 'QUOTA_RESERVATION_FAILED';
                        throw new DomainException(
                            $reservationCode === 'QUOTA_EXCEEDED' ? 'QUOTA_EXCEEDED' : 'QUOTA_RESERVATION_FAILED'
                        );
                    }
                }

                $recordId = 'rec_' . bin2hex(random_bytes(16));
                $insert = $this->pdo->prepare(
                    'INSERT INTO ' . self::TABLE . '
                     (user_id, kind, record_id, status, raw_json)
                     VALUES (:user_id, :kind, :record_id, :status, :raw_json)'
                );
                $insert->execute([
                    'user_id' => $this->userId,
                    'kind' => $kind,
                    'record_id' => $recordId,
                    'status' => $status,
                    'raw_json' => $raw,
                ]);
            } else {
                self::assertRecordId($recordId);
                $lockSuffix = $this->pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql'
                    ? ' FOR UPDATE'
                    : '';
                $lock = $this->pdo->prepare(
                    'SELECT record_id, raw_json FROM ' . self::TABLE . '
                     WHERE user_id = :user_id AND kind = :kind AND record_id = :record_id
                     LIMIT 1' . $lockSuffix
                );
                $lock->execute([
                    'user_id' => $this->userId,
                    'kind' => $kind,
                    'record_id' => $recordId,
                ]);
                $existing = $lock->fetch(PDO::FETCH_ASSOC);
                if (!is_array($existing)) {
                    throw new OutOfBoundsException('RECORD_NOT_FOUND');
                }

                if ($kind === 'character') {
                    $existingDecoded = is_string($existing['raw_json'] ?? null)
                        ? json_decode($existing['raw_json'])
                        : null;
                    $existingAssetId = $existingDecoded instanceof \stdClass
                        ? ($existingDecoded->id ?? null)
                        : null;
                    $assetId = $validated['decoded']->id ?? null;
                    if (!is_string($existingAssetId) || !is_string($assetId) || $existingAssetId !== $assetId) {
                        throw new InvalidArgumentException('CHARACTER_ID_IMMUTABLE');
                    }

                    $slot = $this->pdo->prepare(
                        "SELECT asset_id FROM fc_v9_asset_slots
                         WHERE user_id = :user_id AND category = 'character'
                           AND asset_id = :asset_id AND status = 'active'
                         LIMIT 1" . $lockSuffix
                    );
                    $slot->execute([
                        'user_id' => $this->userId,
                        'asset_id' => $assetId,
                    ]);
                    if ($slot->fetchColumn() === false) {
                        throw new DomainException('QUOTA_SLOT_REQUIRED');
                    }
                }

                $update = $this->pdo->prepare(
                    'UPDATE ' . self::TABLE . '
                     SET status = :status, raw_json = :raw_json, updated_at = CURRENT_TIMESTAMP
                     WHERE user_id = :user_id AND kind = :kind AND record_id = :record_id'
                );
                $update->execute([
                    'status' => $status,
                    'raw_json' => $raw,
                    'user_id' => $this->userId,
                    'kind' => $kind,
                    'record_id' => $recordId,
                ]);
            }

            if ($ownsTransaction) {
                $this->pdo->commit();
            }
        } catch (Throwable $error) {
            if ($ownsTransaction && $this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $error;
        }

        $saved = $this->readRecord($kind, $recordId);
        if ($saved === null) {
            throw new RuntimeException('PERSISTENCE_READBACK_FAILED');
        }
        return $saved;
    }

    private static function assertKind(string $kind): void
    {
        if (!in_array($kind, ['project', 'style', 'character'], true)) {
            throw new InvalidArgumentException('INVALID_KIND');
        }
    }

    private static function assertRecordId(string $recordId): void
    {
        if (!preg_match('/\Arec_[a-f0-9]{32}\z/D', $recordId)) {
            throw new InvalidArgumentException('INVALID_RECORD_ID');
        }
    }

    private static function assertExactFields(\stdClass $value, array $expected): void
    {
        $actual = array_keys(get_object_vars($value));
        sort($actual, SORT_STRING);
        sort($expected, SORT_STRING);
        if ($actual !== $expected) {
            throw new InvalidArgumentException('UNEXPECTED_FIELDS');
        }
    }

    private static function assertUniqueKeys(string $json): void
    {
        $stack = [];
        $length = strlen($json);

        for ($index = 0; $index < $length; $index++) {
            if ($json[$index] === '"') {
                $start = $index;
                for ($index++; $index < $length; $index++) {
                    if ($json[$index] === '\\') {
                        $index++;
                        continue;
                    }
                    if ($json[$index] === '"') {
                        break;
                    }
                }
                if ($index >= $length) {
                    throw new InvalidArgumentException('INVALID_JSON_STRING');
                }

                $next = $index + 1;
                while ($next < $length && strpos(" \t\r\n", $json[$next]) !== false) {
                    $next++;
                }

                if (($json[$next] ?? null) === ':') {
                    $stackIndex = count($stack) - 1;
                    if ($stackIndex < 0 || !is_array($stack[$stackIndex])) {
                        throw new InvalidArgumentException('INVALID_JSON_KEY_CONTEXT');
                    }
                    $token = substr($json, $start, $index - $start + 1);
                    try {
                        $key = json_decode($token, false, 4, JSON_THROW_ON_ERROR);
                    } catch (\JsonException $error) {
                        throw new InvalidArgumentException('INVALID_JSON_KEY', 0, $error);
                    }
                    if (!is_string($key) || in_array($key, self::BAD_KEYS, true)) {
                        throw new InvalidArgumentException('FORBIDDEN_JSON_KEY');
                    }
                    if (array_key_exists($key, $stack[$stackIndex])) {
                        throw new InvalidArgumentException('DUPLICATE_JSON_KEY');
                    }
                    $stack[$stackIndex][$key] = true;
                }
            } elseif ($json[$index] === '{') {
                $stack[] = [];
            } elseif ($json[$index] === '[') {
                $stack[] = null;
            } elseif ($json[$index] === '}' || $json[$index] === ']') {
                if ($stack === []) {
                    throw new InvalidArgumentException('INVALID_JSON_NESTING');
                }
                array_pop($stack);
            }
        }
    }

    private static function checkBounds(
        mixed $value,
        int $depth,
        array $limits,
        array &$stats
    ): void {
        if ($depth > $limits['depth'] || ++$stats['nodes'] > $limits['nodes']) {
            throw new InvalidArgumentException('JSON_COMPLEXITY_LIMIT');
        }

        if (is_float($value) && !is_finite($value)) {
            throw new InvalidArgumentException('JSON_NONFINITE_NUMBER');
        }

        if (is_string($value)) {
            $bytes = strlen($value);
            if ($bytes > $limits['string']) {
                throw new InvalidArgumentException('JSON_STRING_LIMIT');
            }
            $stats['aggregate'] += $bytes;
            if ($stats['aggregate'] > $limits['aggregate']) {
                throw new InvalidArgumentException('JSON_AGGREGATE_STRING_LIMIT');
            }
            return;
        }

        if ($value instanceof \stdClass) {
            $members = get_object_vars($value);
            if (count($members) > $limits['object']) {
                throw new InvalidArgumentException('JSON_OBJECT_MEMBER_LIMIT');
            }
            foreach ($members as $key => $child) {
                $keyBytes = strlen((string) $key);
                if ($keyBytes > $limits['string']) {
                    throw new InvalidArgumentException('JSON_KEY_LIMIT');
                }
                $stats['aggregate'] += $keyBytes;
                if ($stats['aggregate'] > $limits['aggregate']) {
                    throw new InvalidArgumentException('JSON_AGGREGATE_STRING_LIMIT');
                }
                self::checkBounds($child, $depth + 1, $limits, $stats);
            }
            return;
        }

        if (is_array($value)) {
            if (count($value) > $limits['array']) {
                throw new InvalidArgumentException('JSON_ARRAY_LIMIT');
            }
            foreach ($value as $child) {
                self::checkBounds($child, $depth + 1, $limits, $stats);
            }
        }
    }

    private static function formatRow(array $row): array
    {
        return [
            'id' => (string) $row['record_id'],
            'kind' => (string) $row['kind'],
            'status' => (string) $row['status'],
            'raw' => (string) $row['raw_json'],
            'createdAt' => (string) $row['created_at'],
            'updatedAt' => (string) $row['updated_at'],
        ];
    }
}
