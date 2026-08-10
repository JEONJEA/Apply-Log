package com.applylog.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.applylog.dashboard.dto.ApplicationStatusCountResponse;
import com.applylog.dashboard.dto.RecentApplicationResponse;
import com.applylog.jobposting.JobPostingUsageChecker;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ApplicationRepository extends JpaRepository<Application, UUID>,
        JpaSpecificationExecutor<Application>, JobPostingUsageChecker {
    Optional<Application> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Application> findForUpdateByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndJobPostingId(UUID userId, UUID jobPostingId);

    @Query(value = "select count(*) from applications where user_id = :userId and job_posting_id = :jobPostingId", nativeQuery = true)
    long countAllByUserIdAndJobPostingId(@Param("userId") UUID userId, @Param("jobPostingId") UUID jobPostingId);
    long countByUserId(UUID userId);

    @Query("""
            select new com.applylog.dashboard.dto.ApplicationStatusCountResponse(a.status, count(a))
            from Application a
            where a.user.id = :userId and a.status is not null
            group by a.status
            """)
    List<ApplicationStatusCountResponse> countByStatusForDashboard(@Param("userId") UUID userId);

    @Query("""
            select new com.applylog.dashboard.dto.RecentApplicationResponse(
                a.id, c.name, jp.title, jp.position, a.applicationYear, a.half,
                a.employmentType, a.status, a.appliedAt, a.updatedAt)
            from Application a
            left join a.jobPosting jp
            left join jp.company c
            where a.user.id = :userId
            order by a.updatedAt desc, a.id asc
            """)
    List<RecentApplicationResponse> findRecentForDashboard(
            @Param("userId") UUID userId, Pageable pageable);

    @Override
    default boolean hasApplications(UUID userId, UUID jobPostingId) {
        return existsByUserIdAndJobPostingId(userId, jobPostingId);
    }
}
