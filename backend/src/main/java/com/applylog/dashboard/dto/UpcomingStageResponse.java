package com.applylog.dashboard.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.recruitment.StageStatus;

public record UpcomingStageResponse(
        UUID stageId,
        UUID applicationId,
        String stageName,
        StageStatus stageStatus,
        Instant scheduledAt,
        String companyName,
        String jobPostingTitle,
        String position
) {
}
