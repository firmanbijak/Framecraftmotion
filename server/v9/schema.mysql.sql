-- V9 membership and personal asset quota schema.
-- Apply manually only after auth/session integration and owner approval.
-- No payment, billing, or automatic subscription provisioning is included.

CREATE TABLE IF NOT EXISTS fc_v9_memberships (
    user_id VARCHAR(128) NOT NULL,
    plan ENUM('Reguler', 'Creator', 'Pro') NOT NULL,
    status ENUM('active', 'inactive') NOT NULL DEFAULT 'active',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;

CREATE TABLE IF NOT EXISTS fc_v9_slots (
    user_id VARCHAR(128) NOT NULL,
    asset_id VARCHAR(128) NOT NULL,
    asset_type ENUM('style', 'character') NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, asset_id),
    KEY idx_fc_v9_slots_user (user_id),
    CONSTRAINT fk_fc_v9_slots_membership
        FOREIGN KEY (user_id) REFERENCES fc_v9_memberships (user_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_bin;
