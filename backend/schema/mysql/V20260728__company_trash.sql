-- 운영 배포 시 애플리케이션(ddl-auto=validate) 기동 전에 실행한다.
CREATE TABLE trash_deletion_groups (
    id BINARY(16) NOT NULL PRIMARY KEY,
    user_id BINARY(16) NOT NULL,
    root_type VARCHAR(20) NOT NULL,
    root_id BINARY(16) NOT NULL,
    root_name VARCHAR(200) NOT NULL,
    deleted_at DATETIME(6) NOT NULL,
    purge_at DATETIME(6) NOT NULL,
    status VARCHAR(20) NOT NULL,
    job_posting_count BIGINT NOT NULL,
    application_count BIGINT NOT NULL,
    recruitment_stage_count BIGINT NOT NULL,
    cover_letter_question_count BIGINT NOT NULL,
    cover_letter_answer_count BIGINT NOT NULL,
    submission_file_count BIGINT NOT NULL,
    job_posting_attachment_count BIGINT NOT NULL,
    last_error VARCHAR(2000) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_trash_groups_user FOREIGN KEY (user_id) REFERENCES users(id),
    INDEX idx_trash_groups_user_status (user_id, status, deleted_at),
    INDEX idx_trash_groups_status_purge (status, purge_at)
);

ALTER TABLE companies ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_companies_deletion_group (deletion_group_id);
ALTER TABLE job_postings ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_job_postings_deletion_group (deletion_group_id);
ALTER TABLE applications ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_applications_deletion_group (deletion_group_id);
ALTER TABLE recruitment_stages ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_stages_deletion_group (deletion_group_id);
ALTER TABLE cover_letter_questions ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_questions_deletion_group (deletion_group_id);
ALTER TABLE cover_letter_answers ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_answers_deletion_group (deletion_group_id);
ALTER TABLE submission_files ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_submission_files_deletion_group (deletion_group_id);
ALTER TABLE job_posting_attachments ADD COLUMN deleted_at DATETIME(6) NULL, ADD COLUMN deletion_group_id BINARY(16) NULL, ADD COLUMN purge_at DATETIME(6) NULL, ADD INDEX idx_attachments_deletion_group (deletion_group_id);
