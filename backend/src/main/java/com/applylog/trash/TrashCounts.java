package com.applylog.trash;

public record TrashCounts(long jobPostingCount, long applicationCount, long recruitmentStageCount,
                          long coverLetterQuestionCount, long coverLetterAnswerCount,
                          long submissionFileCount, long jobPostingAttachmentCount,
                          long applicationDocumentCount, long applicationAssetCount) {
    public long fileCount() { return submissionFileCount + jobPostingAttachmentCount + applicationAssetCount; }
}
