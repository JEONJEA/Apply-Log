package com.applylog.inquiry.dto;

import java.util.List;
import java.util.UUID;

public record InquiryMessagePageResponse(
        List<InquiryMessageResponse> content,
        boolean hasPrevious,
        boolean hasNext,
        UUID oldestId,
        UUID newestId
) {
}
