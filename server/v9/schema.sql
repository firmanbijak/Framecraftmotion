CREATE TABLE IF NOT EXISTS fc_v9_users (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    membership_tier ENUM('free') NOT NULL DEFAULT 'free',
    account_status ENUM('pending_verification', 'active', 'disabled') NOT NULL DEFAULT 'active',
    role ENUM('user', 'admin') NOT NULL DEFAULT 'user',
    created_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_fc_v9_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fc_v9_sessions (
    token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    expires_at BIGINT UNSIGNED NOT NULL,
    created_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (token_hash),
    KEY idx_fc_v9_sessions_user (user_id),
    KEY idx_fc_v9_sessions_expiry (expires_at),
    CONSTRAINT fk_fc_v9_sessions_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

CREATE TABLE IF NOT EXISTS fc_v9_auth_rate_limits (
    action_key VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL,
    window_started_at BIGINT NOT NULL,
    updated_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (action_key, bucket_hash),
    KEY idx_fc_v9_auth_rate_limits_updated (updated_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fc_v9_google_identities (
    google_sub VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    user_id BIGINT UNSIGNED NOT NULL,
    created_at BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (google_sub),
    UNIQUE KEY uq_fc_v9_google_identity_user (user_id),
    CONSTRAINT fk_fc_v9_google_identity_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fc_v9_google_flows (
    state_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    binding_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    verifier CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    nonce CHAR(43) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    expires_at BIGINT UNSIGNED NOT NULL,
    purpose VARCHAR(8) CHARACTER SET ascii COLLATE ascii_bin NOT NULL DEFAULT 'login',
    user_id BIGINT UNSIGNED NULL,
    session_token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NULL,
    PRIMARY KEY (state_hash),
    KEY idx_fc_v9_google_flow_expiry (expires_at),
    KEY idx_fc_v9_google_flow_user (user_id),
    CONSTRAINT fk_fc_v9_google_flow_user
        FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fc_v9_google_limits (
    bucket_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    window_start BIGINT UNSIGNED NOT NULL,
    attempts INT UNSIGNED NOT NULL,
    PRIMARY KEY (bucket_hash, window_start),
    KEY idx_fc_v9_google_limit_expiry (window_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
