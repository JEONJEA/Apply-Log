package com.applylog.dashboard.dto;

import java.time.Instant;
import java.util.UUID;

public record UpcomingDeadlineResponse(
        UUID jobPostingId,
        UUID companyId,
        String companyName,
        String title,
        String position,
        Instant deadline,
        boolean applicationExists
) {
}
