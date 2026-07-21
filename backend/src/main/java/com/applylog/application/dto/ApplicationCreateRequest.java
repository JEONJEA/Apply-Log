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
        Integer applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        OffsetDateTime appliedAt,
        ApplicationStatus status,
        String memo
) {
}
