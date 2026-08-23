package com.applylog.inquiry.dto;

import com.applylog.inquiry.InquiryStatus;
import jakarta.validation.constraints.NotNull;

public record InquiryStatusUpdateRequest(
        @NotNull(message = "문의 상태는 필수입니다.")
        InquiryStatus status
) {
}
