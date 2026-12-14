<?php
declare(strict_types=1);

/**
 * V9 membership quota authority.
 *
 * This service is intentionally separate from the browser application. The
 * production API remains disabled unless the host explicitly enables it and
 * supplies a trusted server-side session plus a MySQL connection.
 */
final class FcV9QuotaError extends RuntimeException
{
    public string $errorCode;

    public function __construct(string $errorCode, string $message)
    {
        parent::__construct($message);
        $this->errorCode = $errorCode;
    }
}

final class FcV9QuotaService
{
    private const LIMITS = [
        'Reguler' => 5,
        'Creator' => 15,
        'Pro' => 30,
    ];

    private PDO $db;
    private string $driver;

    public function __construct(PDO $db)
    {
        $driver = (string) $db->getAttribute(PDO::ATTR_DRIVER_NAME);
        if (!in_array($driver, ['mysql', 'sqlite'], true)) {
            throw new RuntimeException('Unsupported transactional database driver.');
        }
        $this->db = $db;
        $this->driver = $driver;
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    }

    public static function limits(): array
    {
        return self::LIMITS;
    }

    public static function limitForPlan(string $plan): int
    {
        if (!array_key_exists($plan, self::LIMITS)) {
            throw new FcV9QuotaError('PLAN_INVALID', 'Membership plan is not recognized.');
        }
        return self::LIMITS[$plan];
    }

    public function summary(string $userId): array
    {
        self::assertId($userId, 'USER_ID_INVALID');
        return $this->summaryFor($userId);
    }

    /**
     * Manual admin assignment only. This does not bill, renew, or charge.
     * Downgrades preserve existing slot rows; new reservations are then denied
     * until usage falls below the new plan limit.
     */
    public function assignPlan(string $userId, string $plan): array
    {
        self::assertId($userId, 'USER_ID_INVALID');
        self::limitForPlan($plan);

        return $this->transaction(function () use ($userId, $plan): array {
            if ($this->driver === 'mysql') {
                $sql = "INSERT INTO fc_v9_memberships (user_id, plan, status, updated_at)
                        VALUES (:user_id, :plan, 'active', CURRENT_TIMESTAMP)
                        ON DUPLICATE KEY UPDATE plan = VALUES(plan), status = 'active',
                        updated_at = CURRENT_TIMESTAMP";
            } else {
                $sql = "INSERT INTO fc_v9_memberships (user_id, plan, status, updated_at)
                        VALUES (:user_id, :plan, 'active', CURRENT_TIMESTAMP)
                        ON CONFLICT(user_id) DO UPDATE SET plan = excluded.plan,
                        status = 'active', updated_at = CURRENT_TIMESTAMP";
            }
            $stmt = $this->db->prepare($sql);
            $stmt->execute([':user_id' => $userId, ':plan' => $plan]);
            $this->lockMembership($userId);
            return array_merge(['result' => 'assigned'], $this->summaryFor($userId));
        });
    }

    /**
     * Reserve one personal style/character asset slot atomically.
     * Both resource types use one shared per-account slot pool.
     */
    public function reserve(string $userId, string $assetId, string $assetType): array
    {
        self::assertId($userId, 'USER_ID_INVALID');
        self::assertId($assetId, 'ASSET_ID_INVALID');
        if (!in_array($assetType, ['style', 'character'], true)) {
            throw new FcV9QuotaError('ASSET_TYPE_INVALID', 'Asset type is not supported.');
        }

        return $this->transaction(function () use ($userId, $assetId, $assetType): array {
            $membership = $this->lockMembership($userId);
            if (!$membership) {
                throw new FcV9QuotaError('MEMBERSHIP_NOT_FOUND', 'An active membership is required.');
            }
            if ($membership['status'] !== 'active') {
                throw new FcV9QuotaError('MEMBERSHIP_INACTIVE', 'Membership is inactive.');
            }
            $limit = self::limitForPlan((string) $membership['plan']);

            $existing = $this->db->prepare(
                'SELECT asset_type FROM fc_v9_slots WHERE user_id = :user_id AND asset_id = :asset_id'
            );
            $existing->execute([':user_id' => $userId, ':asset_id' => $assetId]);
            $existingType = $existing->fetchColumn();
            if ($existingType !== false) {
                if ($existingType !== $assetType) {
                    throw new FcV9QuotaError('ASSET_TYPE_CONFLICT', 'Asset ID is already reserved for another type.');
                }
                return array_merge(['result' => 'already_reserved'], $this->summaryFor($userId));
            }

            $used = $this->countSlots($userId);
            if ($used >= $limit) {
                throw new FcV9QuotaError('QUOTA_FULL', 'Membership quota is full.');
            }

            $insert = $this->db->prepare(
                'INSERT INTO fc_v9_slots (user_id, asset_id, asset_type, created_at)
                 VALUES (:user_id, :asset_id, :asset_type, CURRENT_TIMESTAMP)'
            );
            $insert->execute([
                ':user_id' => $userId,
                ':asset_id' => $assetId,
                ':asset_type' => $assetType,
            ]);

            return array_merge(['result' => 'reserved'], $this->summaryFor($userId));
        });
    }

    /**
     * Release is allowed for an inactive membership so users can reduce usage.
     * It never deletes an asset; it releases only the matching quota reference.
     */
    public function release(string $userId, string $assetId): array
    {
        self::assertId($userId, 'USER_ID_INVALID');
        self::assertId($assetId, 'ASSET_ID_INVALID');

        return $this->transaction(function () use ($userId, $assetId): array {
            $membership = $this->lockMembership($userId);
            if (!$membership) {
                throw new FcV9QuotaError('MEMBERSHIP_NOT_FOUND', 'Membership record is unavailable.');
            }
            $delete = $this->db->prepare(
                'DELETE FROM fc_v9_slots WHERE user_id = :user_id AND asset_id = :asset_id'
            );
            $delete->execute([':user_id' => $userId, ':asset_id' => $assetId]);
            $result = $delete->rowCount() === 1 ? 'released' : 'not_found';
            return array_merge(['result' => $result], $this->summaryFor($userId));
        });
    }

    private static function assertId(string $value, string $errorCode): void
    {
        if (!preg_match('/\A[A-Za-z0-9][A-Za-z0-9._:@-]{0,127}\z/', $value)) {
            throw new FcV9QuotaError($errorCode, 'Identifier is invalid.');
        }
    }

    private function transaction(callable $operation): array
    {
        if ($this->db->inTransaction()) {
            throw new RuntimeException('Nested quota transactions are not supported.');
        }
        $this->db->beginTransaction();
        try {
            $result = $operation();
            $this->db->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /**
     * Lock the membership row before counting or changing slots. MySQL uses
     * SELECT ... FOR UPDATE. SQLite tests acquire the write lock via a no-op
     * UPDATE before reading; unsupported drivers are rejected in the ctor.
     */
    private function lockMembership(string $userId): ?array
    {
        if ($this->driver === 'mysql') {
            $stmt = $this->db->prepare(
                'SELECT user_id, plan, status FROM fc_v9_memberships WHERE user_id = :user_id FOR UPDATE'
            );
            $stmt->execute([':user_id' => $userId]);
        } else {
            $touch = $this->db->prepare(
                'UPDATE fc_v9_memberships SET updated_at = updated_at WHERE user_id = :user_id'
            );
            $touch->execute([':user_id' => $userId]);
            $stmt = $this->db->prepare(
                'SELECT user_id, plan, status FROM fc_v9_memberships WHERE user_id = :user_id'
            );
            $stmt->execute([':user_id' => $userId]);
        }
        $row = $stmt->fetch(PDO::FETCH_ASSOC);
        return $row === false ? null : $row;
    }

    private function countSlots(string $userId): int
    {
        $stmt = $this->db->prepare(
            'SELECT COUNT(*) FROM fc_v9_slots WHERE user_id = :user_id'
        );
        $stmt->execute([':user_id' => $userId]);
        return (int) $stmt->fetchColumn();
    }

    private function summaryFor(string $userId): array
    {
        $stmt = $this->db->prepare(
            'SELECT plan, status FROM fc_v9_memberships WHERE user_id = :user_id'
        );
        $stmt->execute([':user_id' => $userId]);
        $membership = $stmt->fetch(PDO::FETCH_ASSOC);
        if ($membership === false) {
            throw new FcV9QuotaError('MEMBERSHIP_NOT_FOUND', 'Membership record is unavailable.');
        }
        $limit = self::limitForPlan((string) $membership['plan']);
        $used = $this->countSlots($userId);
        return [
            'plan' => (string) $membership['plan'],
            'membership_status' => (string) $membership['status'],
            'limit' => $limit,
            'used' => $used,
            'remaining' => max(0, $limit - $used),
            'over_limit' => $used > $limit,
        ];
    }
}
