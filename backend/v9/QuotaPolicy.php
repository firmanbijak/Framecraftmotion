<?php
declare(strict_types=1);

/**
 * V9 server-side membership quota policy.
 * Limits are independent for custom characters and custom styles.
 */
final class V9QuotaPolicy
{
    private const PLAN_LIMITS = [
        'regular' => 5,
        'creator' => 15,
        'pro' => 30,
    ];

    private const PLAN_LABELS = [
        'regular' => 'Reguler',
        'creator' => 'Creator',
        'pro' => 'Pro',
    ];

    private const CATEGORIES = ['character', 'style'];

    public static function plans(): array
    {
        $plans = [];
        foreach (self::PLAN_LIMITS as $key => $limit) {
            $plans[$key] = [
                'label' => self::PLAN_LABELS[$key],
                'limit_per_category' => $limit,
            ];
        }
        return $plans;
    }

    public static function limitFor(string $planKey): int
    {
        if (!array_key_exists($planKey, self::PLAN_LIMITS)) {
            throw new InvalidArgumentException('UNKNOWN_PLAN');
        }
        return self::PLAN_LIMITS[$planKey];
    }

    public static function canCreate(string $planKey, string $category, int $activeCount): bool
    {
        if (!in_array($category, self::CATEGORIES, true) || $activeCount < 0) {
            return false;
        }

        try {
            return $activeCount < self::limitFor($planKey);
        } catch (InvalidArgumentException $error) {
            return false;
        }
    }

    public static function snapshot(string $planKey, int $characterUsed, int $styleUsed): array
    {
        $limit = self::limitFor($planKey);
        if ($characterUsed < 0 || $styleUsed < 0) {
            throw new InvalidArgumentException('INVALID_USAGE');
        }

        return [
            'plan' => [
                'key' => $planKey,
                'label' => self::PLAN_LABELS[$planKey],
            ],
            'limits' => [
                'character' => $limit,
                'style' => $limit,
            ],
            'used' => [
                'character' => $characterUsed,
                'style' => $styleUsed,
            ],
            'remaining' => [
                'character' => max(0, $limit - $characterUsed),
                'style' => max(0, $limit - $styleUsed),
            ],
            'can_create' => [
                'character' => $characterUsed < $limit,
                'style' => $styleUsed < $limit,
            ],
        ];
    }
}
