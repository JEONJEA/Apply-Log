package com.applylog.application.dto;

import java.util.UUID;

import com.applylog.jobposting.JobPosting;

public record ApplicationJobPostingSummary(
        UUID id,
        UUID companyId,
        String companyName,
        String title,
        String position
) {
    public static ApplicationJobPostingSummary from(JobPosting posting) {
        return new ApplicationJobPostingSummary(
                posting.getId(), posting.getCompany().getId(), posting.getCompany().getName(),
                posting.getTitle(), posting.getPosition()
        );
    }
}
