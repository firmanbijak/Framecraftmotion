-- V9 admin-managed quota assignment and custom-asset slot ledger.
-- Apply manually only after the quota assignment and trusted admin-session contract are reviewed.
-- This schema does not create users, credentials, payments, or billing records.

CREATE TABLE IF NOT EXISTS fc_v9_quota_assignments (
    user_id BIGINT UNSIGNED NOT NULL,
    plan_key ENUM('regular', 'creator', 'pro') NOT NULL DEFAULT 'regular',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    CONSTRAINT fk_v9_quota_assignment_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fc_v9_asset_slots (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    category ENUM('character', 'style') NOT NULL,
    asset_id VARCHAR(128) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    status ENUM('active', 'archived') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_v9_user_category_asset (user_id, category, asset_id),
    KEY ix_v9_user_category_status (user_id, category, status),
    CONSTRAINT fk_v9_slot_quota_assignment
        FOREIGN KEY (user_id) REFERENCES fc_v9_quota_assignments (user_id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
