package com.applylog.jobposting;

import java.util.UUID;

public interface JobPostingUsageChecker {
    boolean hasApplications(UUID userId, UUID jobPostingId);
}
