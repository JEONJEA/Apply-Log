package com.applylog.company.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record CompanyCreateRequest(
        @NotBlank(message = "기업명은 필수입니다.")
        @Size(max = 200, message = "기업명은 200자 이하여야 합니다.")
        String name,
        @Size(max = 2000, message = "메모는 2000자 이하여야 합니다.")
        String memo
) {
}
