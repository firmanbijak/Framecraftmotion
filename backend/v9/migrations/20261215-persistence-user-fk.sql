-- Manual-only V9 persistence ownership FK migration.
-- NEVER run from CI, application startup, or an automated deployment.
-- Requires the existing fc_v9_users and fc_v9_persistence_records InnoDB tables.
-- Do not delete or rewrite legacy records to make this migration pass.
--
-- 1) This preflight must return zero rows. If any row is returned, STOP and
--    reconcile the legacy owner mapping with an authorized operator.
SELECT r.user_id, COUNT(*) AS orphan_records
FROM fc_v9_persistence_records AS r
LEFT JOIN fc_v9_users AS u ON u.id = r.user_id
WHERE u.id IS NULL
GROUP BY r.user_id;
--
-- 2) Verify the existing index begins with user_id. The clean-install schema
--    creates ix_fc_v9_user_kind_updated(user_id, kind, updated_at), which
--    already satisfies InnoDB's child-side FK index requirement.
SELECT INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'fc_v9_persistence_records'
  AND COLUMN_NAME = 'user_id'
  AND SEQ_IN_INDEX = 1;
--
-- 3) Verify that the FK is absent before applying the one-time ALTER.
SELECT CONSTRAINT_NAME
FROM information_schema.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND TABLE_NAME = 'fc_v9_persistence_records'
  AND COLUMN_NAME = 'user_id'
  AND REFERENCED_TABLE_NAME = 'fc_v9_users'
  AND REFERENCED_COLUMN_NAME = 'id';
--
-- 4) Only after step 1 is empty, step 2 shows a supporting index, step 3
--    shows no existing equivalent constraint, and a migration window is
--    separately approved, execute this statement exactly once:
ALTER TABLE fc_v9_persistence_records
    ADD CONSTRAINT fk_fc_v9_persistence_user
    FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT;
