package com.applylog.coverletter.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

public record CoverLetterQuestionCreateRequest(
        @NotNull(message = "자기소개서 문항은 필수입니다.")
        String content,
        @NotNull(message = "문항 순서는 필수입니다.")
        @Min(value = 1, message = "문항 순서는 1 이상이어야 합니다.")
        Integer sequence,
        Integer characterLimit
) {
}
