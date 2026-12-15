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
