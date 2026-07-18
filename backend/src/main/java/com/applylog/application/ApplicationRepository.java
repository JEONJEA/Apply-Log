package com.applylog.application;

import java.util.Optional;
import java.util.UUID;

import com.applylog.jobposting.JobPostingUsageChecker;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ApplicationRepository extends JpaRepository<Application, UUID>,
        JpaSpecificationExecutor<Application>, JobPostingUsageChecker {
    Optional<Application> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Application> findForUpdateByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndJobPostingId(UUID userId, UUID jobPostingId);

    @Override
    default boolean hasApplications(UUID userId, UUID jobPostingId) {
        return existsByUserIdAndJobPostingId(userId, jobPostingId);
    }
}
