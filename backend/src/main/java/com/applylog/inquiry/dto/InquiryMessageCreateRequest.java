package com.applylog.inquiry.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InquiryMessageCreateRequest(
        @NotBlank(message = "메시지는 필수입니다.")
        @Size(max = 5000, message = "메시지는 5000자 이하여야 합니다.")
        String content
) {
}
