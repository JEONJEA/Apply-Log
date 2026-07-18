package com.applylog.application.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import com.applylog.jobposting.JobPosting;

public record ApplicationSummary(
        UUID id,
        UUID jobPostingId,
        UUID companyId,
        String companyName,
        String jobPostingTitle,
        String position,
        int applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        Instant appliedAt,
        ApplicationStatus status,
        Instant createdAt,
        Instant updatedAt
) {
    public static ApplicationSummary from(Application application) {
        JobPosting posting = application.getJobPosting();
        return new ApplicationSummary(
                application.getId(), posting.getId(), posting.getCompany().getId(), posting.getCompany().getName(),
                posting.getTitle(), posting.getPosition(), application.getApplicationYear(), application.getHalf(),
                application.getEmploymentType(), application.getAppliedAt(), application.getStatus(),
                application.getCreatedAt(), application.getUpdatedAt()
        );
    }
}
