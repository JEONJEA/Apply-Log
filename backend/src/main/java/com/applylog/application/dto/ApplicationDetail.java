package com.applylog.application.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;

public record ApplicationDetail(
        UUID id,
        ApplicationJobPostingSummary jobPosting,
        String temporaryTitle,
        Integer applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        Instant appliedAt,
        ApplicationStatus status,
        String memo,
        Instant createdAt,
        Instant updatedAt
) {
    public static ApplicationDetail from(Application application) {
        return new ApplicationDetail(
                application.getId(), application.getJobPosting() == null ? null : ApplicationJobPostingSummary.from(application.getJobPosting()),
                application.getTemporaryTitle(),
                application.getApplicationYear(), application.getHalf(), application.getEmploymentType(),
                application.getAppliedAt(), application.getStatus(), application.getMemo(),
                application.getCreatedAt(), application.getUpdatedAt()
        );
    }
}
