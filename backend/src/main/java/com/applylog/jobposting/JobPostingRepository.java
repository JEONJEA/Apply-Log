package com.applylog.jobposting;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.applylog.company.CompanyUsageChecker;
import com.applylog.dashboard.dto.UpcomingDeadlineResponse;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface JobPostingRepository extends JpaRepository<JobPosting, UUID>,
        JpaSpecificationExecutor<JobPosting>, CompanyUsageChecker {
    Optional<JobPosting> findByIdAndUserId(UUID id, UUID userId);
    boolean existsByUserIdAndCompanyId(UUID userId, UUID companyId);

    @Query("""
            select new com.applylog.dashboard.dto.UpcomingDeadlineResponse(
                jp.id, c.id, c.name, jp.title, jp.position, jp.recruitmentDeadlineAt,
                case when count(a.id) > 0 then true else false end)
            from JobPosting jp
            join jp.company c
            left join Application a on a.jobPosting = jp and a.user.id = :userId
            where jp.user.id = :userId and jp.recruitmentDeadlineAt > :now
            group by jp.id, c.id, c.name, jp.title, jp.position, jp.recruitmentDeadlineAt
            order by jp.recruitmentDeadlineAt asc, jp.id asc
            """)
    List<UpcomingDeadlineResponse> findUpcomingDeadlinesForDashboard(
            @Param("userId") UUID userId, @Param("now") Instant now, Pageable pageable);

    @Override
    default boolean hasJobPostings(UUID userId, UUID companyId) {
        return existsByUserIdAndCompanyId(userId, companyId);
    }
}
