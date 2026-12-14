<?php
declare(strict_types=1);

require_once __DIR__ . '/QuotaPolicy.php';

/**
 * Minimal MySQL/InnoDB quota ledger service.
 * Call reserveCustomAssetSlot inside the same DB transaction as the asset insert.
 */
final class V9QuotaService
{
    /**
     * Consume only a positive integer identity from an existing trusted PHP session.
     * This method does not issue sessions or authenticate credentials.
     */
    public static function requireAuthenticatedUser(array $session): int
    {
        $userId = $session['user_id'] ?? null;
        if (!is_int($userId) || $userId < 1) {
            throw new DomainException('AUTH_REQUIRED');
        }
        return $userId;
    }

    public static function requireAdmin(array $session): int
    {
        $userId = $session['user_id'] ?? null;
        $role = $session['role'] ?? null;

        if (!is_int($userId) || $userId < 1 || $role !== 'admin') {
            throw new DomainException('ADMIN_REQUIRED');
        }
        return $userId;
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
            $lock = $pdo->prepare(
                'SELECT user_id FROM fc_v9_memberships WHERE user_id = :user_id FOR UPDATE'
            );
            $lock->execute(['user_id' => $userId]);
            if ($lock->fetchColumn() === false) {
                throw new DomainException('MEMBERSHIP_NOT_FOUND');
            }

            $update = $pdo->prepare(
                'UPDATE fc_v9_memberships SET plan_key = :plan_key WHERE user_id = :user_id'
            );
            $update->execute([
                'plan_key' => $planKey,
                'user_id' => $userId,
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

        $membership = $pdo->prepare(
            'SELECT plan_key FROM fc_v9_memberships WHERE user_id = :user_id'
        );
        $membership->execute(['user_id' => $userId]);
        $planKey = $membership->fetchColumn();

        if (!is_string($planKey)) {
            throw new DomainException('MEMBERSHIP_NOT_FOUND');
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

        $ownsTransaction = !$pdo->inTransaction();
        if ($ownsTransaction) {
            $pdo->beginTransaction();
        }

        try {
            // Lock the membership row so concurrent creates for one account serialize.
            $membership = $pdo->prepare(
                'SELECT plan_key FROM fc_v9_memberships WHERE user_id = :user_id FOR UPDATE'
            );
            $membership->execute(['user_id' => $userId]);
            $planKey = $membership->fetchColumn();

            if (!is_string($planKey)) {
                throw new DomainException('MEMBERSHIP_NOT_FOUND');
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
                if ($ownsTransaction) {
                    $pdo->rollBack();
                }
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

            if ($ownsTransaction) {
                $pdo->commit();
            }

            return [
                'ok' => true,
                'code' => 'RESERVED',
                'quota' => self::snapshotForUser($pdo, $userId),
            ];
        } catch (Throwable $error) {
            if ($ownsTransaction && $pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $error;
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
                'SELECT user_id FROM fc_v9_memberships WHERE user_id = :user_id FOR UPDATE'
            );
            $lock->execute(['user_id' => $userId]);
            if ($lock->fetchColumn() === false) {
                throw new DomainException('MEMBERSHIP_NOT_FOUND');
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
