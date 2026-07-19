package com.applylog.coverletter.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.coverletter.CoverLetterQuestion;

public record CoverLetterQuestionResponse(
        UUID id,
        UUID applicationId,
        String content,
        int sequence,
        Integer characterLimit,
        CoverLetterAnswerResponse answer,
        Instant createdAt,
        Instant updatedAt
) {
    public static CoverLetterQuestionResponse from(CoverLetterQuestion question) {
        return new CoverLetterQuestionResponse(
                question.getId(), question.getApplication().getId(), question.getContent(),
                question.getSequence(), question.getCharacterLimit(),
                question.getAnswer() == null ? null : CoverLetterAnswerResponse.from(question.getAnswer()),
                question.getCreatedAt(), question.getUpdatedAt()
        );
    }
}
