package com.applylog.submissionfile.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.submissionfile.SubmissionFile;
import com.applylog.submissionfile.SubmissionFileType;

public record SubmissionFileResponse(
        UUID id,
        UUID applicationId,
        SubmissionFileType fileType,
        String originalFileName,
        String contentType,
        long fileSize,
        String description,
        Instant createdAt,
        Instant updatedAt,
        String downloadUrl
) {
    public static SubmissionFileResponse from(SubmissionFile file) {
        String url = "/api/v1/applications/%s/files/%s/download".formatted(
                file.getApplication().getId(), file.getId());
        return new SubmissionFileResponse(file.getId(), file.getApplication().getId(), file.getFileType(),
                file.getOriginalFileName(), file.getContentType(), file.getFileSize(), file.getDescription(),
                file.getCreatedAt(), file.getUpdatedAt(), url);
    }
}
