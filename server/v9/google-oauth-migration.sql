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
