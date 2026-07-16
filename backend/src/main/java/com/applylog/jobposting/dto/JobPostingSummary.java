package com.applylog.jobposting.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.jobposting.JobPosting;

public record JobPostingSummary(
        UUID id, UUID companyId, String companyName, String title, String position,
        Instant recruitmentStartAt, Instant recruitmentDeadlineAt, String sourceUrl,
        Instant createdAt, Instant updatedAt
) {
    public static JobPostingSummary from(JobPosting posting) {
        return new JobPostingSummary(posting.getId(), posting.getCompany().getId(), posting.getCompany().getName(),
                posting.getTitle(), posting.getPosition(), posting.getRecruitmentStartAt(),
                posting.getRecruitmentDeadlineAt(), posting.getSourceUrl(), posting.getCreatedAt(), posting.getUpdatedAt());
    }
}
