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
        String temporaryTitle,
        String pageTitle,
        String companyNameSnapshot,
        String positionSnapshot,
        String jobPostingTitle,
        String position,
        Integer applicationYear,
        ApplicationHalf half,
        EmploymentType employmentType,
        Instant appliedAt,
        ApplicationStatus status,
        Instant recruitmentStartAt,
        Instant recruitmentDeadlineAt,
        ApplicationNextStageSummary nextStage,
        Instant createdAt,
        Instant updatedAt
) {
    public static ApplicationSummary from(Application application, ApplicationNextStageSummary nextStage) {
        JobPosting posting = application.getJobPosting();
        return new ApplicationSummary(
                application.getId(), posting == null ? null : posting.getId(), posting == null ? null : posting.getCompany().getId(),
                posting == null ? application.getCompanyNameSnapshot() : posting.getCompany().getName(), application.getTemporaryTitle(),
                application.getPageTitle(), application.getCompanyNameSnapshot(), application.getPositionSnapshot(),
                posting == null ? null : posting.getTitle(), posting == null ? null : posting.getPosition(), application.getApplicationYear(), application.getHalf(),
                application.getEmploymentType(), application.getAppliedAt(), application.getStatus(),
                posting == null ? null : posting.getRecruitmentStartAt(),
                posting == null ? null : posting.getRecruitmentDeadlineAt(), nextStage,
                application.getCreatedAt(), application.getUpdatedAt()
        );
    }
}
