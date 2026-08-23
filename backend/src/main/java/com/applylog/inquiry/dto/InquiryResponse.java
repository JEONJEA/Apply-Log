package com.applylog.inquiry.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.inquiry.Inquiry;
import com.applylog.inquiry.InquiryStatus;

public record InquiryResponse(
        UUID id,
        String title,
        String content,
        InquiryStatus status,
        String adminAnswer,
        Instant answeredAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static InquiryResponse from(Inquiry inquiry) {
        return new InquiryResponse(
                inquiry.getId(), inquiry.getTitle(), inquiry.getContent(), inquiry.getStatus(),
                inquiry.getAdminAnswer(), inquiry.getAnsweredAt(), inquiry.getCreatedAt(), inquiry.getUpdatedAt()
        );
    }
}
