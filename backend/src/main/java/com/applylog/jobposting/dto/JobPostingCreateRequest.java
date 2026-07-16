package com.applylog.jobposting.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record JobPostingCreateRequest(
        @NotNull(message = "기업은 필수입니다.") UUID companyId,
        @NotBlank(message = "공고명은 필수입니다.") @Size(max = 255) String title,
        @NotBlank(message = "지원 직무는 필수입니다.") @Size(max = 200) String position,
        OffsetDateTime recruitmentStartAt,
        @NotNull(message = "모집 마감 일시는 필수입니다.") OffsetDateTime recruitmentDeadlineAt,
        @Size(max = 2048, message = "원문 URL은 2048자 이하여야 합니다.") String sourceUrl,
        String originalContent
) {
}
