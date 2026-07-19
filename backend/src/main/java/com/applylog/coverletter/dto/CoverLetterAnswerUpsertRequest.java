package com.applylog.coverletter.dto;

import com.applylog.coverletter.AnswerStatus;
import jakarta.validation.constraints.NotNull;

public record CoverLetterAnswerUpsertRequest(
        @NotNull(message = "자기소개서 답변은 필수입니다.")
        String content,
        @NotNull(message = "답변 상태는 필수입니다.")
        AnswerStatus status
) {
}
