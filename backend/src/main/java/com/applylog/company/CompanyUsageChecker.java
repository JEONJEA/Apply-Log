package com.applylog.company;

import java.util.UUID;

public interface CompanyUsageChecker {
    boolean hasJobPostings(UUID userId, UUID companyId);
}
