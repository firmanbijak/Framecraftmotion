-- V9 minimal project/style/character draft persistence.
-- Apply manually only after the server-security and authentication gates are approved.
-- No account, membership, quota, payment, provider, or API-key table is created.

CREATE TABLE IF NOT EXISTS fc_v9_persistence_records (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id BIGINT UNSIGNED NOT NULL,
    kind ENUM('project', 'style', 'character') NOT NULL,
    record_id VARCHAR(40) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    status ENUM('DRAFT', 'REVIEW_REQUIRED') NOT NULL,
    raw_json LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_fc_v9_user_kind_record (user_id, kind, record_id),
    KEY ix_fc_v9_user_kind_updated (user_id, kind, updated_at),
    CONSTRAINT fk_fc_v9_persistence_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
