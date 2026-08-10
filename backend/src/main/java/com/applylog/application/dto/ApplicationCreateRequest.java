package com.applylog.application.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import jakarta.validation.constraints.Size;

public record ApplicationCreateRequest(
        UUID jobPostingId,
        @Size(max = 255, message = "임시 기록 제목은 255자 이하여야 합니다.") String temporaryTitle,
        @Size(max = 255, message = "지원 기록 제목은 255자 이하여야 합니다.") String pageTitle,
        @Size(max = 200, message = "기업명은 200자 이하여야 합니다.") String companyNameSnapshot,
        @Size(max = 200, message = "직무는 200자 이하여야 합니다.") String positionSnapshot,
        Integer applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        OffsetDateTime appliedAt,
        ApplicationStatus status,
        String memo
) {
}
