package com.applylog.inquiry.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.inquiry.Inquiry;
import com.applylog.inquiry.InquiryStatus;

public record AdminInquiryResponse(
        UUID id,
        UUID userId,
        String userEmail,
        String userName,
        String title,
        String content,
        InquiryStatus status,
        String adminAnswer,
        UUID answeredBy,
        Instant answeredAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static AdminInquiryResponse from(Inquiry inquiry) {
        return new AdminInquiryResponse(
                inquiry.getId(), inquiry.getUser().getId(), inquiry.getUser().getEmail(), inquiry.getUser().getName(),
                inquiry.getTitle(), inquiry.getContent(), inquiry.getStatus(), inquiry.getAdminAnswer(),
                inquiry.getAnsweredBy() == null ? null : inquiry.getAnsweredBy().getId(),
                inquiry.getAnsweredAt(), inquiry.getCreatedAt(), inquiry.getUpdatedAt()
        );
    }
}
