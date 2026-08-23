-- 문의와 관리자 대화형 답변을 위한 스키마.
CREATE TABLE inquiries (
    id BINARY(16) NOT NULL PRIMARY KEY,
    user_id BINARY(16) NOT NULL,
    title VARCHAR(100) NOT NULL,
    content VARCHAR(5000) NOT NULL,
    status VARCHAR(20) NOT NULL,
    admin_answer VARCHAR(5000) NULL,
    answered_by BINARY(16) NULL,
    answered_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_inquiries_user FOREIGN KEY (user_id) REFERENCES users(id),
    CONSTRAINT fk_inquiries_answered_by FOREIGN KEY (answered_by) REFERENCES users(id),
    INDEX idx_inquiries_user_updated (user_id, updated_at),
    INDEX idx_inquiries_status_updated (status, updated_at)
);

CREATE TABLE inquiry_messages (
    id BINARY(16) NOT NULL PRIMARY KEY,
    inquiry_id BINARY(16) NOT NULL,
    sender_user_id BINARY(16) NOT NULL,
    sender_role VARCHAR(20) NOT NULL,
    content VARCHAR(5000) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    CONSTRAINT fk_inquiry_messages_inquiry FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE,
    CONSTRAINT fk_inquiry_messages_sender FOREIGN KEY (sender_user_id) REFERENCES users(id),
    INDEX idx_inquiry_messages_inquiry_created (inquiry_id, created_at)
);
