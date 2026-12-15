-- Manual, idempotent migration for V9 email verification.
-- Existing active/disabled accounts retain their current status and remain usable.
-- No account is backfilled to pending_verification.
ALTER TABLE fc_v9_users
    MODIFY account_status ENUM('pending_verification', 'active', 'disabled')
    NOT NULL DEFAULT 'active';

CREATE TABLE IF NOT EXISTS fc_v9_email_verifications (
    user_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    expires_at BIGINT UNSIGNED NOT NULL,
    sent_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_fc_v9_email_verifications_token (token_hash),
    KEY idx_fc_v9_email_verifications_expiry (expires_at),
    CONSTRAINT fk_fc_v9_email_verifications_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
