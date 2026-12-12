-- Accounts can now also be created through WSO2 Identity Server.
-- auth_provider gains a third value: LOCAL, GOOGLE or WSO2.

-- The subject claim from WSO2 IS: its stable user id, the same role google_id
-- plays for Google. Sized generously because IS can be set to use the
-- username (often an email address) as the subject instead of a UUID.
ALTER TABLE IF EXISTS users
    ADD COLUMN IF NOT EXISTS wso2_id VARCHAR(255);

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_wso2_id
    ON users (wso2_id) WHERE wso2_id IS NOT NULL;
