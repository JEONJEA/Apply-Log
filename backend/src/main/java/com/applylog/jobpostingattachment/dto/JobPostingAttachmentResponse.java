package com.applylog.jobpostingattachment.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.jobpostingattachment.JobPostingAttachment;
import com.applylog.jobpostingattachment.JobPostingAttachmentType;

public record JobPostingAttachmentResponse(
        UUID id,
        UUID jobPostingId,
        JobPostingAttachmentType attachmentType,
        String originalFileName,
        String contentType,
        long fileSize,
        String description,
        Instant createdAt,
        Instant updatedAt,
        String downloadUrl
) {
    public static JobPostingAttachmentResponse from(JobPostingAttachment file) {
        String url = "/api/v1/job-postings/%s/attachments/%s/download".formatted(
                file.getJobPosting().getId(), file.getId());
        return new JobPostingAttachmentResponse(file.getId(), file.getJobPosting().getId(),
                file.getAttachmentType(), file.getOriginalFileName(), file.getContentType(), file.getFileSize(),
                file.getDescription(), file.getCreatedAt(), file.getUpdatedAt(), url);
    }
}
