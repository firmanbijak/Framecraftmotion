<?php
declare(strict_types=1);

require_once __DIR__ . '/QuotaPolicy.php';

/**
 * Minimal MySQL/InnoDB quota assignment and slot-ledger service.
 * Call reserveCustomAssetSlot inside the same DB transaction as the asset insert.
 */
final class V9QuotaService
{

    public static function requireAdmin(array $principal): int
    {
        $userId = $principal['user_id'] ?? null;
        $role = $principal['role'] ?? null;

        if (!is_int($userId) || $userId < 1 || $role !== 'admin') {
            throw new DomainException('ADMIN_REQUIRED');
        }
        return $userId;
    }

    /**
     * Create the default Free quota row inside the caller's account-creation transaction.
     * Existing admin-assigned tiers are validated and preserved, never overwritten.
     */
    public static function ensureDefaultAssignment(PDO $pdo, int $userId): void
    {
        if ($userId < 1) {
            throw new InvalidArgumentException('INVALID_USER_ID');
        }
        if (!$pdo->inTransaction()) {
            throw new LogicException('QUOTA_ASSIGNMENT_TRANSACTION_REQUIRED');
        }

        $existing = $pdo->prepare(
            'SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = :user_id'
        );
        $existing->execute(['user_id' => $userId]);
        $planKey = $existing->fetchColumn();

        if (is_string($planKey)) {
            V9QuotaPolicy::limitFor($planKey);
            return;
        }

        $insert = $pdo->prepare(
            "INSERT INTO fc_v9_quota_assignments (user_id, plan_key)
             VALUES (:user_id, 'regular')"
        );
        $insert->execute(['user_id' => $userId]);
    }

    public static function assignPlan(PDO $pdo, int $userId, string $planKey): void
    {
        if ($userId < 1) {
            throw new InvalidArgumentException('INVALID_USER_ID');
        }
        V9QuotaPolicy::limitFor($planKey);

        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }

        try {
            // Lock the existing account first; the quota row may not exist yet.
            $user = $pdo->prepare(
                'SELECT id FROM fc_v9_users WHERE id = :user_id FOR UPDATE'
            );
            $user->execute(['user_id' => $userId]);
            if ($user->fetchColumn() === false) {
                throw new DomainException('USER_NOT_FOUND');
            }

            // One atomic upsert creates the first assignment or updates its tier.
            $assignment = $pdo->prepare(
                'INSERT INTO fc_v9_quota_assignments (user_id, plan_key)
                 VALUES (:user_id, :insert_plan_key)
                 ON DUPLICATE KEY UPDATE plan_key = :update_plan_key'
            );
            $assignment->execute([
                'user_id' => $userId,
                'insert_plan_key' => $planKey,
                'update_plan_key' => $planKey,
            ]);

            if ($ownsTransaction) {
                $pdo->commit();
            }
        } catch (Throwable $error) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }

    public static function snapshotForUser(PDO $pdo, int $userId): array
    {
        if ($userId < 1) {
            throw new InvalidArgumentException('INVALID_USER_ID');
        }

        $assignment = $pdo->prepare(
            'SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = :user_id'
        );
        $assignment->execute(['user_id' => $userId]);
        $planKey = $assignment->fetchColumn();

        if (!is_string($planKey)) {
            throw new DomainException('QUOTA_ASSIGNMENT_NOT_FOUND');
        }

        $counts = ['character' => 0, 'style' => 0];
        $query = $pdo->prepare(
            "SELECT category, COUNT(*) AS active_count
             FROM fc_v9_asset_slots
             WHERE user_id = :user_id AND status = 'active'
             GROUP BY category"
        );
        $query->execute(['user_id' => $userId]);

        foreach ($query->fetchAll(PDO::FETCH_ASSOC) as $row) {
            $category = $row['category'] ?? null;
            if (is_string($category) && array_key_exists($category, $counts)) {
                $counts[$category] = (int) ($row['active_count'] ?? 0);
            }
        }

        return V9QuotaPolicy::snapshot(
            $planKey,
            $counts['character'],
            $counts['style']
        );
    }

    public static function reserveCustomAssetSlot(
        PDO $pdo,
        int $userId,
        string $category,
        string $assetId
    ): array {
        if ($userId < 1 ||
            !in_array($category, ['character', 'style'], true) ||
            !preg_match('/\A[A-Za-z0-9][A-Za-z0-9._:-]{0,127}\z/D', $assetId)) {
            throw new InvalidArgumentException('INVALID_ASSET_SLOT');
        }

        if (!$pdo->inTransaction()) {
            throw new LogicException('QUOTA_RESERVATION_TRANSACTION_REQUIRED');
        }

        try {
            // Lock the quota assignment row so concurrent creates for one account serialize.
            $lockSuffix = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
            $assignment = $pdo->prepare(
                'SELECT plan_key FROM fc_v9_quota_assignments WHERE user_id = :user_id' . $lockSuffix
            );
            $assignment->execute(['user_id' => $userId]);
            $planKey = $assignment->fetchColumn();

            if (!is_string($planKey)) {
                throw new DomainException('QUOTA_ASSIGNMENT_NOT_FOUND');
            }

            $count = $pdo->prepare(
                "SELECT COUNT(*) FROM fc_v9_asset_slots
                 WHERE user_id = :user_id AND category = :category AND status = 'active'"
            );
            $count->execute([
                'user_id' => $userId,
                'category' => $category,
            ]);
            $activeCount = (int) $count->fetchColumn();

            if (!V9QuotaPolicy::canCreate($planKey, $category, $activeCount)) {
                return [
                    'ok' => false,
                    'code' => 'QUOTA_EXCEEDED',
                    'quota' => self::snapshotForUser($pdo, $userId),
                ];
            }

            $insert = $pdo->prepare(
                "INSERT INTO fc_v9_asset_slots (user_id, category, asset_id, status)
                 VALUES (:user_id, :category, :asset_id, 'active')"
            );
            $insert->execute([
                'user_id' => $userId,
                'category' => $category,
                'asset_id' => $assetId,
            ]);

            return [
                'ok' => true,
                'code' => 'RESERVED',
                'quota' => self::snapshotForUser($pdo, $userId),
            ];
        } catch (Throwable $error) {
            // The caller owns the asset transaction and must roll it back on failure.
            throw $error;
        }
    }

    /**
     * Verify that an existing character update still owns its active quota slot.
     * This never reserves a second slot and must run inside the persistence transaction.
     */
    public static function requireCustomAssetSlot(
        PDO $pdo,
        int $userId,
        string $category,
        string $assetId
    ): void {
        if (
            $userId < 1 ||
            !in_array($category, ['character', 'style'], true) ||
            !preg_match('/\A[A-Za-z0-9][A-Za-z0-9._:-]{0,127}\z/D', $assetId)
        ) {
            throw new InvalidArgumentException('INVALID_ASSET_SLOT');
        }
        if (!$pdo->inTransaction()) {
            throw new LogicException('QUOTA_RESERVATION_TRANSACTION_REQUIRED');
        }

        $lockSuffix = $pdo->getAttribute(PDO::ATTR_DRIVER_NAME) === 'mysql' ? ' FOR UPDATE' : '';
        $query = $pdo->prepare(
            "SELECT asset_id FROM fc_v9_asset_slots
             WHERE user_id = :user_id AND category = :category
               AND asset_id = :asset_id AND status = 'active'" . $lockSuffix
        );
        $query->execute([
            'user_id' => $userId,
            'category' => $category,
            'asset_id' => $assetId,
        ]);
        if ($query->fetchColumn() === false) {
            throw new DomainException('QUOTA_SLOT_NOT_FOUND');
        }
    }

    public static function archiveCustomAssetSlot(
        PDO $pdo,
        int $userId,
        string $category,
        string $assetId
    ): bool {
        if ($userId < 1 ||
            !in_array($category, ['character', 'style'], true) ||
            !preg_match('/\A[A-Za-z0-9][A-Za-z0-9._:-]{0,127}\z/D', $assetId)) {
            throw new InvalidArgumentException('INVALID_ASSET_SLOT');
        }

        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }

        try {
            $lock = $pdo->prepare(
                'SELECT user_id FROM fc_v9_quota_assignments WHERE user_id = :user_id FOR UPDATE'
            );
            $lock->execute(['user_id' => $userId]);
            if ($lock->fetchColumn() === false) {
                throw new DomainException('QUOTA_ASSIGNMENT_NOT_FOUND');
            }

            $archive = $pdo->prepare(
                "UPDATE fc_v9_asset_slots SET status = 'archived'
                 WHERE user_id = :user_id AND category = :category
                   AND asset_id = :asset_id AND status = 'active'"
            );
            $archive->execute([
                'user_id' => $userId,
                'category' => $category,
                'asset_id' => $assetId,
            ]);
            $changed = $archive->rowCount() === 1;

            if ($ownsTransaction) {
                $pdo->commit();
            }
            return $changed;
        } catch (Throwable $error) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
        }
    }
}
