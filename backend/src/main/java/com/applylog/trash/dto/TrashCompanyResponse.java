package com.applylog.trash.dto;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

import com.applylog.trash.TrashDeletionGroup;

public record TrashCompanyResponse(String rootType, UUID companyId, UUID deletionGroupId, String companyName,
        java.time.Instant deletedAt, java.time.Instant purgeAt, long remainingDays,
        long jobPostingCount, long applicationCount, long recruitmentStageCount,
        long coverLetterQuestionCount, long coverLetterAnswerCount,
        long submissionFileCount, long jobPostingAttachmentCount, long applicationDocumentCount,
        long applicationAssetCount, long fileCount,
        boolean restorable) {
    public static TrashCompanyResponse from(TrashDeletionGroup group, Clock clock) {
        long seconds = Math.max(0, Duration.between(clock.instant(), group.getPurgeAt()).getSeconds());
        long days = (seconds + 86_399) / 86_400;
        return new TrashCompanyResponse(group.getRootType().name(), group.getRootId(), group.getId(), group.getRootName(),
                group.getDeletedAt(), group.getPurgeAt(), days,
                group.getJobPostingCount(), group.getApplicationCount(), group.getRecruitmentStageCount(),
                group.getCoverLetterQuestionCount(), group.getCoverLetterAnswerCount(),
                group.getSubmissionFileCount(), group.getJobPostingAttachmentCount(), group.getApplicationDocumentCount(),
                group.getApplicationAssetCount(), group.getSubmissionFileCount() + group.getJobPostingAttachmentCount() + group.getApplicationAssetCount(),
                group.getStatus() == com.applylog.trash.TrashGroupStatus.TRASHED && clock.instant().isBefore(group.getPurgeAt()));
    }
}
