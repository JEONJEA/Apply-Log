package com.applylog.recruitment.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.recruitment.RecruitmentStage;
import com.applylog.recruitment.StageStatus;

public record RecruitmentStageResponse(
        UUID id,
        UUID applicationId,
        String name,
        int sequence,
        Instant scheduledAt,
        Instant completedAt,
        StageStatus status,
        String memo,
        Instant createdAt,
        Instant updatedAt
) {
    public static RecruitmentStageResponse from(RecruitmentStage stage) {
        return new RecruitmentStageResponse(
                stage.getId(), stage.getApplication().getId(), stage.getName(), stage.getSequence(),
                stage.getScheduledAt(), stage.getCompletedAt(), stage.getStatus(), stage.getMemo(),
                stage.getCreatedAt(), stage.getUpdatedAt()
        );
    }
}
