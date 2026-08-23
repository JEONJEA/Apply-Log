package com.applylog.inquiry.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.inquiry.InquiryMessage;
import com.applylog.inquiry.InquiryMessageRole;

public record InquiryMessageResponse(
        UUID id,
        UUID inquiryId,
        UUID senderUserId,
        InquiryMessageRole senderRole,
        String content,
        Instant createdAt
) {
    public static InquiryMessageResponse from(InquiryMessage message) {
        return new InquiryMessageResponse(
                message.getId(), message.getInquiry().getId(), message.getSender().getId(),
                message.getSenderRole(), message.getContent(), message.getCreatedAt()
        );
    }
}
