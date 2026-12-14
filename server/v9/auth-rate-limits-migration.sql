-- Manual, idempotent schema migration for V9 authentication rate limiting.
-- Apply only through a separately approved deployment/migration process.
CREATE TABLE IF NOT EXISTS fc_v9_auth_rate_limits (
    action_key VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL,
    window_started_at BIGINT UNSIGNED NOT NULL,
    updated_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (action_key, bucket_hash),
    KEY idx_fc_v9_auth_rate_limits_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
