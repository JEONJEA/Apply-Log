package com.applylog.recruitment.dto;

import java.time.OffsetDateTime;

import com.applylog.recruitment.StageStatus;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record RecruitmentStageCreateRequest(
        @NotBlank(message = "단계명은 필수입니다.")
        @Size(max = 255, message = "단계명은 255자 이하여야 합니다.")
        String name,
        @NotNull(message = "전형 순서는 필수입니다.")
        @Min(value = 1, message = "전형 순서는 1 이상이어야 합니다.")
        Integer sequence,
        OffsetDateTime scheduledAt,
        OffsetDateTime completedAt,
        @NotNull(message = "전형 상태는 필수입니다.")
        StageStatus status,
        String memo
) {
}
