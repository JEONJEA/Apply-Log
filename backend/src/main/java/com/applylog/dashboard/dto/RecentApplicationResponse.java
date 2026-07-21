package com.applylog.dashboard.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;

public record RecentApplicationResponse(
        UUID applicationId,
        String companyName,
        String jobPostingTitle,
        String position,
        Integer applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        ApplicationStatus status,
        Instant appliedAt,
        Instant updatedAt
) {
}
