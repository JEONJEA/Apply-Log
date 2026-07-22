package com.applylog.application.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.recruitment.StageStatus;

/** Internal batch-query projection. The first candidate per application is its next stage. */
public record ApplicationNextStageCandidate(
        UUID applicationId,
        UUID stageId,
        String name,
        Instant scheduledAt,
        StageStatus status
) {
    public ApplicationNextStageSummary toSummary() {
        return new ApplicationNextStageSummary(stageId, name, scheduledAt, status);
    }
}
