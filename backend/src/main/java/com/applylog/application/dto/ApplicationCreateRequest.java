package com.applylog.application.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record ApplicationCreateRequest(
        @NotNull(message = "채용공고는 필수입니다.") UUID jobPostingId,
        @NotNull(message = "지원 연도는 필수입니다.")
        @Min(value = 1000, message = "지원 연도는 4자리여야 합니다.")
        @Max(value = 9999, message = "지원 연도는 4자리여야 합니다.") Integer applicationYear,
        @NotNull(message = "반기는 필수입니다.") ApplicationHalf half,
        @NotNull(message = "고용 형태는 필수입니다.") EmploymentType employmentType,
        OffsetDateTime appliedAt,
        @NotNull(message = "지원 상태는 필수입니다.") ApplicationStatus status,
        String memo
) {
}
