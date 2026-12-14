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
                foreach ($decoded->scenes as $scene) {
                    if (
                        property_exists($scene, 'sharedCode') &&
                        (!$scene->sharedCode instanceof \stdClass ||
                            !is_int($scene->sharedCode->index ?? null) ||
                            $scene->sharedCode->index < 0 ||
                            $scene->sharedCode->index >= count($decoded->sharedSources) ||
                            !is_int($scene->sharedCode->scene ?? null) ||
                            $scene->sharedCode->scene < 1 ||
                            $scene->sharedCode->scene > 200 ||
                            $scene->code !== '')
                    ) {
                        throw new InvalidArgumentException('INVALID_PROJECT_SHARED_REFERENCE');
                    }
                }
            } elseif (property_exists($decoded, 'sharedSources')) {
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
