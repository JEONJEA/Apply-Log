package com.applylog.jobposting;

import java.util.Optional;
import java.util.UUID;

import com.applylog.company.CompanyUsageChecker;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface JobPostingRepository extends JpaRepository<JobPosting, UUID>,
        JpaSpecificationExecutor<JobPosting>, CompanyUsageChecker {
    Optional<JobPosting> findByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndCompanyId(UUID userId, UUID companyId);

    @Override
    default boolean hasJobPostings(UUID userId, UUID companyId) {
        return existsByUserIdAndCompanyId(userId, companyId);
    }
}
