-- Manual-only V9 persistence FK migration. NEVER run from CI or automatically.
-- Apply only after backend/security review and explicit operator authorization.
--
-- 1) This preflight MUST return zero rows. Stop and reconcile orphaned records if it does not.
SELECT r.user_id, COUNT(*) AS orphan_records
FROM fc_v9_persistence_records AS r
LEFT JOIN fc_v9_users AS u ON u.id = r.user_id
WHERE u.id IS NULL
GROUP BY r.user_id;
--
-- 2) Confirm the constraint is not already present before running the ALTER below:
-- SELECT CONSTRAINT_NAME
-- FROM information_schema.KEY_COLUMN_USAGE
-- WHERE TABLE_SCHEMA = DATABASE()
--   AND TABLE_NAME = 'fc_v9_persistence_records'
--   AND COLUMN_NAME = 'user_id'
--   AND REFERENCED_TABLE_NAME = 'fc_v9_users'
--   AND REFERENCED_COLUMN_NAME = 'id';
--
-- 3) Run exactly once only after the preflight is empty and no equivalent FK exists.
ALTER TABLE fc_v9_persistence_records
    ADD CONSTRAINT fk_fc_v9_persistence_user
    FOREIGN KEY (user_id) REFERENCES fc_v9_users (id)
    ON DELETE RESTRICT ON UPDATE RESTRICT;
