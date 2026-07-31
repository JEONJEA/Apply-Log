-- Apply after V20260728__company_trash.sql and before starting an environment
-- that uses ddl-auto=validate. This migration intentionally removes test-only
-- password accounts because ApplyLog has no production users at this stage.
--
-- One-time migration: do not re-run after successful application. The schema
-- migration history of the deployment system must record this file as applied.
-- Stop the application first and remove the old test-only FILE_STORAGE_ROOT
-- contents separately; SQL cannot delete orphaned filesystem bytes.

DELETE FROM trash_deletion_groups;
DELETE FROM cover_letter_answers;
DELETE FROM cover_letter_questions;
DELETE FROM recruitment_stages;
DELETE FROM submission_files;
DELETE FROM applications;
DELETE FROM job_posting_attachments;
DELETE FROM job_postings;
DELETE FROM companies;
DELETE FROM users;

ALTER TABLE users
    DROP INDEX uk_users_email,
    DROP COLUMN password_hash,
    MODIFY COLUMN email VARCHAR(320) NULL,
    ADD COLUMN name VARCHAR(100) NOT NULL,
    ADD COLUMN profile_image_url VARCHAR(2048) NULL,
    ADD INDEX idx_users_email (email);

CREATE TABLE social_accounts (
    id BINARY(16) NOT NULL PRIMARY KEY,
    user_id BINARY(16) NOT NULL,
    provider VARCHAR(20) NOT NULL,
    provider_user_id VARCHAR(255) NOT NULL,
    provider_email VARCHAR(320) NULL,
    last_login_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_social_accounts_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT uk_social_accounts_provider_user
        UNIQUE (provider, provider_user_id),
    INDEX idx_social_accounts_user (user_id)
);
