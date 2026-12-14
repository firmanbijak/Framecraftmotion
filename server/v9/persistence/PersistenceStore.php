<?php
declare(strict_types=1);

namespace Framecraft\V9\Persistence;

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


            foreach ($decoded->scenes as $scene) {
                if (!$scene instanceof \stdClass) {
                    throw new InvalidArgumentException('INVALID_PROJECT_SCENE');
                }
                self::assertBoundedString($scene->id ?? null, 64);
                self::assertBoundedString($scene->name ?? null, 120);
                $duration = $scene->duration ?? null;
                if (
                    (!is_int($duration) && !is_float($duration)) ||
                    !is_finite((float) $duration) ||
                    $duration < 1 || $duration > 120 ||
                    !is_string($scene->code ?? null)
                ) {
                    throw new InvalidArgumentException('INVALID_PROJECT_SCENE');
                }
                if (property_exists($scene, 'sharedCode')) {
                    $shared = $scene->sharedCode;
                    if (
                        !$shared instanceof \stdClass ||
                        !is_int($shared->index ?? null) || $shared->index < 0 ||
                        !is_int($shared->scene ?? null) || $shared->scene < 1 || $shared->scene > 200 ||
                        $scene->code !== ''
                    ) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_REFERENCE');
                    }
                }
            }
            if (($decoded->sharedStorageVersion ?? null) === 1) {
                if (
                    !is_array($decoded->sharedSources ?? null) ||
                    count($decoded->sharedSources) < 1 ||
                    count($decoded->sharedSources) > 200
                ) {
                    throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
                }
                foreach ($decoded->sharedSources as $source) {
                    if (!is_string($source) || strlen($source) > 20 * 1024 * 1024) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
                    }
                }
                foreach ($decoded->scenes as $scene) {
                    if (
                        property_exists($scene, 'sharedCode') &&
                        $scene->sharedCode->index >= count($decoded->sharedSources)
                    ) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_REFERENCE');
                    }
                }
            } elseif (property_exists($decoded, 'sharedSources')) {
                throw new InvalidArgumentException('INVALID_PROJECT_SHARED_SOURCES');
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


            self::assertBoundedString($decoded->name ?? null, 120);
            if (count(preg_split('/\s+/u', trim($decoded->name))) > 3) {
                throw new InvalidArgumentException('INVALID_STYLE_NAME');
            }
            self::assertEnumValue($decoded->sourceMode ?? null, ['manual', 'photo', 'video']);
            self::assertBoundedString($decoded->prompt ?? null, 16384);
            self::assertEnumValue($decoded->look ?? null, ['2d', '3d']);
            self::assertEnumValue($decoded->finish ?? null, ['scribble', 'clean', 'glossy', 'glow']);
            self::assertEnumValue($decoded->pace ?? null, ['energik', 'santai']);
            self::assertBoundedString($decoded->mascot ?? null, 4096, true);

            if (!is_array($decoded->colors) || count($decoded->colors) !== 3) {
                throw new InvalidArgumentException('INVALID_STYLE_COLORS');
            }
            foreach ($decoded->colors as $color) {
                self::assertHexColor($color);
            }

            $background = self::assertObjectShape($decoded->background, ['paper', 'dusk', 'night']);
            foreach (['paper', 'dusk', 'night'] as $themeName) {
                $theme = self::assertObjectShape($background->{$themeName}, ['top', 'bottom', 'pattern']);
                self::assertHexColor($theme->top);
                self::assertHexColor($theme->bottom);
                self::assertBoundedString($theme->pattern, 64);
            }

            if (!is_array($decoded->tags) || count($decoded->tags) > 20) {
                throw new InvalidArgumentException('INVALID_STYLE_TAGS');
            }
            $seenTags = [];
            foreach ($decoded->tags as $tag) {
                self::assertBoundedString($tag, 80);
                if (in_array($tag, $seenTags, true)) {
                    throw new InvalidArgumentException('DUPLICATE_STYLE_TAG');
                }
                $seenTags[] = $tag;
            }

            if (!is_array($decoded->demo) || count($decoded->demo) !== 4) {
                throw new InvalidArgumentException('INVALID_STYLE_DEMOS');
            }
            $demoThemes = [];
            $totalCodeBytes = 0;
            foreach ($decoded->demo as $demo) {
                if (!$demo instanceof \stdClass) {
                    throw new InvalidArgumentException('INVALID_STYLE_DEMO');
                }
                $demoFields = property_exists($demo, 'sfx')
                    ? ['text', 'emphasis', 'theme', 'visual', 'duration', 'code', 'sfx']
                    : ['text', 'emphasis', 'theme', 'visual', 'duration', 'code'];
                self::assertExactFields($demo, $demoFields);
                self::assertBoundedString($demo->text ?? null, 240);
                $wordCount = count(preg_split('/\s+/u', trim($demo->text)));
                if ($wordCount < 3 || $wordCount > 9) {
                    throw new InvalidArgumentException('INVALID_STYLE_DEMO_TEXT');
                }
                self::assertBoundedString($demo->emphasis ?? null, 80);
                if (count(preg_split('/\s+/u', trim($demo->emphasis))) !== 1) {
                    throw new InvalidArgumentException('INVALID_STYLE_DEMO_EMPHASIS');
                }
                self::assertEnumValue($demo->theme ?? null, ['paper', 'dusk', 'night']);
                $demoThemes[$demo->theme] = true;
                self::assertBoundedString($demo->visual ?? null, 4096, true);
                if (
                    (!is_int($demo->duration ?? null) && !is_float($demo->duration ?? null)) ||
                    (float) $demo->duration !== 3.0
                ) {
                    throw new InvalidArgumentException('INVALID_STYLE_DEMO_DURATION');
                }
                self::assertBoundedString($demo->code ?? null, 65536);
                $totalCodeBytes += strlen($demo->code);
                if (property_exists($demo, 'sfx') && (!is_array($demo->sfx) || count($demo->sfx) !== 0)) {
                    throw new InvalidArgumentException('UNREGISTERED_STYLE_SFX');
                }
            }
            if (count($demoThemes) < 2 || $totalCodeBytes > 262144) {
                throw new InvalidArgumentException('INVALID_STYLE_DEMO_SET');
            }

            $metadata = self::assertObjectShape($decoded->metadata, ['createdAt', 'updatedAt']);
            foreach ([$metadata->createdAt, $metadata->updatedAt] as $timestamp) {
                if (
                    !is_string($timestamp) ||
                    !preg_match('/\A\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\z/D', $timestamp) ||
                    strtotime($timestamp) === false
                ) {
                    throw new InvalidArgumentException('INVALID_STYLE_TIMESTAMP');
                }
            }
            if ($metadata->updatedAt < $metadata->createdAt) {
                throw new InvalidArgumentException('INVALID_STYLE_TIMESTAMP_ORDER');
            }

            return ['status' => 'REVIEW_REQUIRED', 'decoded' => $decoded];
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
            !is_int($decoded->assetVersion ?? null) ||
            $decoded->assetVersion < 1 ||
            !is_string($decoded->owner ?? null) ||
            !is_string($decoded->namespace ?? null) ||
            !is_object($decoded->license ?? null) ||
            !is_object($decoded->dna ?? null) ||
            !is_object($decoded->rig ?? null) ||
            !is_array($decoded->dependencies ?? null)
        ) {
            throw new InvalidArgumentException('INVALID_CHARACTER_ENVELOPE');
        }


        self::assertBoundedString($decoded->name ?? null, 120);
        self::assertEnumValue($decoded->sourceClass ?? null, ['official', 'personal', 'owned_marketplace']);
        self::assertOpaqueReference($decoded->owner ?? null);
        self::assertOpaqueReference($decoded->namespace ?? null);

        $license = self::assertObjectShape($decoded->license, ['id', 'version', 'reference']);
        foreach ([$license->id, $license->version, $license->reference] as $value) {
            self::assertOpaqueReference($value);
        }

        $dna = self::assertObjectShape($decoded->dna, [
            'silhouette', 'proportions', 'anatomy', 'face', 'clothingAccessories',
            'palette', 'personality', 'actingStyle', 'poses', 'expressions', 'references',
        ]);
        self::assertBoundedString($dna->silhouette, 4096);
        self::assertBoundedString($dna->personality, 4096);
        self::assertBoundedString($dna->actingStyle, 4096);

        $proportions = self::assertObjectShape($dna->proportions, [
            'headToBody', 'torsoToLegs', 'shoulderToHip', 'armToTorso',
        ]);
        foreach (get_object_vars($proportions) as $number) {
            if ((!is_int($number) && !is_float($number)) || !is_finite((float) $number) || $number <= 0) {
                throw new InvalidArgumentException('INVALID_CHARACTER_PROPORTIONS');
            }
        }
        $anatomy = self::assertObjectShape($dna->anatomy, ['hands', 'fingers', 'wrists']);
        foreach (get_object_vars($anatomy) as $value) {
            self::assertBoundedString($value, 4096);
        }
        $face = self::assertObjectShape($dna->face, ['eyes', 'eyebrows', 'mouth', 'expressionNotes']);
        self::assertBoundedString($face->eyes, 4096);
        self::assertBoundedString($face->eyebrows, 4096);
        self::assertBoundedString($face->mouth, 4096);
        self::assertBoundedString($face->expressionNotes, 4096, true);

        self::assertStringList($dna->clothingAccessories, 128, 4096, true);
        if (!is_array($dna->palette) || count($dna->palette) < 1 || count($dna->palette) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_PALETTE');
        }
        foreach ($dna->palette as $color) {
            self::assertHexColor($color);
        }
        self::assertStringList($dna->poses, 128, 4096, true);
        self::assertStringList($dna->expressions, 128, 4096);
        if (count(array_unique($dna->expressions)) < 2) {
            throw new InvalidArgumentException('INVALID_CHARACTER_EXPRESSIONS');
        }
        if (!is_array($dna->references) || count($dna->references) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCES');
        }
        foreach ($dna->references as $reference) {
            $reference = self::assertObjectShape($reference, ['kind', 'id', 'mimeType', 'sha256']);
            self::assertOpaqueReference($reference->kind);
            self::assertBoundedString($reference->id, 64);
            if (
                !is_string($reference->mimeType) ||
                !preg_match('/\A(?:image\/(?:jpeg|png|webp)|video\/(?:mp4|webm))\z/i', $reference->mimeType) ||
                !is_string($reference->sha256) ||
                !preg_match('/\A[a-f0-9]{64}\z/i', $reference->sha256)
            ) {
                throw new InvalidArgumentException('INVALID_CHARACTER_REFERENCE');
            }
        }

        $rig = self::assertObjectShape($decoded->rig, ['id', 'version', 'type', 'contractVersion', 'parameters']);
        foreach ([$rig->id, $rig->version, $rig->type, $rig->contractVersion] as $value) {
            self::assertOpaqueReference($value);
        }
        if (!$rig->parameters instanceof \stdClass || count(get_object_vars($rig->parameters)) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_RIG_PARAMETERS');
        }
        foreach (get_object_vars($rig->parameters) as $key => $value) {
            if ($key === 'hand_mode' && in_array($value, ['five-finger', 'four-finger'], true)) {
                continue;
            }
            if (
                $key === 'arm_bend' &&
                (is_int($value) || is_float($value)) &&
                is_finite((float) $value) && $value >= 0 && $value <= 1
            ) {
                continue;
            }
            throw new InvalidArgumentException('INVALID_CHARACTER_RIG_PARAMETER');
        }

        if (!is_array($decoded->dependencies) || count($decoded->dependencies) > 128) {
            throw new InvalidArgumentException('INVALID_CHARACTER_DEPENDENCIES');
        }
        $dependencyKeys = [];
        foreach ($decoded->dependencies as $dependency) {
            $dependency = self::assertObjectShape($dependency, ['id', 'version', 'kind', 'namespace']);
            foreach ([$dependency->id, $dependency->version, $dependency->kind, $dependency->namespace] as $value) {
                self::assertOpaqueReference($value);
            }
            $key = $dependency->namespace . '|' . $dependency->id . '|' . $dependency->version;
            if (in_array($key, $dependencyKeys, true)) {
                throw new InvalidArgumentException('DUPLICATE_CHARACTER_DEPENDENCY');
            }
            $dependencyKeys[] = $key;
        }

        // Owner/namespace claims in raw JSON are not authorization.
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

    public function saveRecord(string $kind, ?string $recordId, string $raw): array
    {
        self::assertKind($kind);
        $validated = self::validateRaw($kind, $raw);
        $status = $validated['status'];

        $ownsTransaction = !$this->pdo->inTransaction();
        if ($ownsTransaction) {
            $this->pdo->beginTransaction();
        }

        try {
            if ($recordId === null) {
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
                    'SELECT record_id FROM ' . self::TABLE . '
                     WHERE user_id = :user_id AND kind = :kind AND record_id = :record_id' .
                    $lockSuffix
                );
                $lock->execute([
                    'user_id' => $this->userId,
                    'kind' => $kind,
                    'record_id' => $recordId,
                ]);
                if ($lock->fetchColumn() === false) {
                    throw new OutOfBoundsException('RECORD_NOT_FOUND');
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


    private static function assertObjectShape(mixed $value, array $expected): \stdClass
    {
        if (!$value instanceof \stdClass) {
            throw new InvalidArgumentException('JSON_OBJECT_REQUIRED');
        }
        self::assertExactFields($value, $expected);
        return $value;
    }

    private static function assertBoundedString(mixed $value, int $maxBytes, bool $allowEmpty = false): void
    {
        if (
            !is_string($value) ||
            strlen($value) > $maxBytes ||
            (!$allowEmpty && trim($value) === '')
        ) {
            throw new InvalidArgumentException('INVALID_STRING_FIELD');
        }
    }

    private static function assertStringList(mixed $value, int $maxItems, int $maxBytes, bool $allowEmpty = false): void
    {
        if (!is_array($value) || count($value) > $maxItems) {
            throw new InvalidArgumentException('INVALID_STRING_LIST');
        }
        foreach ($value as $item) {
            self::assertBoundedString($item, $maxBytes, $allowEmpty);
        }
    }

    private static function assertEnumValue(mixed $value, array $allowed): void
    {
        if (!is_string($value) || !in_array($value, $allowed, true)) {
            throw new InvalidArgumentException('INVALID_ENUM_VALUE');
        }
    }

    private static function assertHexColor(mixed $value): void
    {
        if (!is_string($value) || !preg_match('/\A#[a-f0-9]{6}\z/i', $value)) {
            throw new InvalidArgumentException('INVALID_HEX_COLOR');
        }
    }

    private static function assertOpaqueReference(mixed $value): void
    {
        if (
            !is_string($value) ||
            strlen($value) > 256 ||
            !preg_match('/\A[a-z0-9][a-z0-9._:-]*\z/i', $value) ||
            preg_match('/(?:https?:|javascript:|data:|file:|blob:|\\\\|\/\/)/i', $value)
        ) {
            throw new InvalidArgumentException('INVALID_OPAQUE_REFERENCE');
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
