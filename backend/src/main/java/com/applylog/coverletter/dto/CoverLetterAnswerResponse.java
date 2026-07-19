package com.applylog.coverletter.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.coverletter.AnswerStatus;
import com.applylog.coverletter.CoverLetterAnswer;

public record CoverLetterAnswerResponse(
        UUID id,
        String content,
        int characterCount,
        AnswerStatus status,
        Instant submittedAt,
        Instant createdAt,
        Instant updatedAt
) {
    public static CoverLetterAnswerResponse from(CoverLetterAnswer answer) {
        String content = answer.getContent();
        return new CoverLetterAnswerResponse(
                answer.getId(), content, content.codePointCount(0, content.length()),
                answer.getStatus(), answer.getSubmittedAt(), answer.getCreatedAt(), answer.getUpdatedAt()
        );
    }
}
