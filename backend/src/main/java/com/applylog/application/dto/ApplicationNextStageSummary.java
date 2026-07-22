package com.applylog.application.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.recruitment.StageStatus;

/** A small read model used by the application list only. */
public record ApplicationNextStageSummary(
        UUID stageId,
        String name,
        Instant scheduledAt,
        StageStatus status
) {
}
