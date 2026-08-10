-- 지원 기록 자체를 휴지통에 보관할 때 문서와 페이지 파일 수를 함께 기록한다.
ALTER TABLE trash_deletion_groups
    ADD COLUMN application_document_count BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN application_asset_count BIGINT NOT NULL DEFAULT 0;
