package com.applylog.jobposting.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.jobposting.JobPosting;

public record JobPostingDetail(
        UUID id, UUID companyId, String companyName, String title, String position,
        Instant recruitmentStartAt, Instant recruitmentDeadlineAt, String sourceUrl,
        String originalContent, Instant createdAt, Instant updatedAt
) {
    public static JobPostingDetail from(JobPosting posting) {
        return new JobPostingDetail(posting.getId(), posting.getCompany().getId(), posting.getCompany().getName(),
                posting.getTitle(), posting.getPosition(), posting.getRecruitmentStartAt(),
                posting.getRecruitmentDeadlineAt(), posting.getSourceUrl(), posting.getOriginalContent(),
                posting.getCreatedAt(), posting.getUpdatedAt());
    }
}
