-- 지원 페이지 문서형 편집을 위한 추가 스키마.
-- 기존 기업·채용공고·지원·파일 테이블은 데이터 이관 검증 전까지 유지한다.
ALTER TABLE applications ADD COLUMN page_title VARCHAR(255) NULL;
ALTER TABLE applications ADD COLUMN company_name_snapshot VARCHAR(200) NULL;
ALTER TABLE applications ADD COLUMN position_snapshot VARCHAR(200) NULL;
ALTER TABLE applications ADD INDEX idx_applications_user_page_title (user_id, page_title);

CREATE TABLE application_documents (
    application_id BINARY(16) NOT NULL PRIMARY KEY,
    schema_version INT NOT NULL,
    content_json LONGTEXT NOT NULL,
    revision BIGINT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    deleted_at DATETIME(6) NULL,
    deletion_group_id BINARY(16) NULL,
    purge_at DATETIME(6) NULL,
    CONSTRAINT fk_application_documents_application FOREIGN KEY (application_id) REFERENCES applications(id),
    INDEX idx_application_documents_deletion_group (deletion_group_id)
);

CREATE TABLE application_assets (
    id BINARY(16) NOT NULL PRIMARY KEY,
    application_id BINARY(16) NOT NULL,
    purpose VARCHAR(30) NOT NULL,
    original_file_name VARCHAR(255) NOT NULL,
    storage_key VARCHAR(500) NOT NULL UNIQUE,
    content_type VARCHAR(150) NOT NULL,
    file_size BIGINT NOT NULL,
    description VARCHAR(1000) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    deleted_at DATETIME(6) NULL,
    deletion_group_id BINARY(16) NULL,
    purge_at DATETIME(6) NULL,
    CONSTRAINT fk_application_assets_application FOREIGN KEY (application_id) REFERENCES applications(id),
    INDEX idx_application_assets_application_created (application_id, created_at),
    INDEX idx_application_assets_deletion_group (deletion_group_id)
);

ALTER TABLE cover_letter_answers ADD COLUMN content_json LONGTEXT NULL;
ALTER TABLE cover_letter_answers ADD COLUMN content_schema_version INT NULL;
