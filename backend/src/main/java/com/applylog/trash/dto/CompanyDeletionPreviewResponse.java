package com.applylog.trash.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.trash.TrashCounts;

public record CompanyDeletionPreviewResponse(UUID companyId, String companyName,
        long jobPostingCount, long applicationCount, long recruitmentStageCount,
        long coverLetterQuestionCount, long coverLetterAnswerCount,
        long submissionFileCount, long jobPostingAttachmentCount,
        int retentionDays, Instant purgeAt) {
    public static CompanyDeletionPreviewResponse of(UUID id, String name, TrashCounts c, int days, Instant purgeAt) {
        return new CompanyDeletionPreviewResponse(id, name, c.jobPostingCount(), c.applicationCount(),
                c.recruitmentStageCount(), c.coverLetterQuestionCount(), c.coverLetterAnswerCount(),
                c.submissionFileCount(), c.jobPostingAttachmentCount(), days, purgeAt);
    }
}
