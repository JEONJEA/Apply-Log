package com.applylog.recruitment;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import com.applylog.dashboard.dto.UpcomingStageResponse;
import com.applylog.application.dto.ApplicationNextStageCandidate;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface RecruitmentStageRepository extends JpaRepository<RecruitmentStage, UUID> {
    List<RecruitmentStage> findAllByApplicationIdOrderBySequenceAsc(UUID applicationId);
    Optional<RecruitmentStage> findByIdAndApplicationIdAndApplicationUserId(
            UUID id, UUID applicationId, UUID userId);
    boolean existsByApplicationIdAndSequence(UUID applicationId, int sequence);
    boolean existsByApplicationIdAndSequenceAndIdNot(UUID applicationId, int sequence, UUID id);

    @Query("""
            select new com.applylog.application.dto.ApplicationNextStageCandidate(
                a.id, rs.id, rs.name, rs.scheduledAt, rs.status)
            from RecruitmentStage rs
            join rs.application a
            where a.id in :applicationIds
              and rs.scheduledAt is not null
              and rs.scheduledAt > :now
              and rs.status not in (com.applylog.recruitment.StageStatus.FAILED,
                                    com.applylog.recruitment.StageStatus.SKIPPED)
            order by a.id asc, rs.scheduledAt asc, rs.id asc
            """)
    List<ApplicationNextStageCandidate> findFutureCandidatesByApplicationIdIn(
            @Param("applicationIds") List<UUID> applicationIds, @Param("now") Instant now);

    @Query("""
            select new com.applylog.dashboard.dto.UpcomingStageResponse(
                rs.id, a.id, rs.name, rs.status, rs.scheduledAt,
                c.name, jp.title, jp.position)
            from RecruitmentStage rs
            join rs.application a
            join a.jobPosting jp
            join jp.company c
            where a.user.id = :userId
              and rs.scheduledAt is not null
              and rs.scheduledAt > :now
              and rs.status not in (com.applylog.recruitment.StageStatus.FAILED,
                                    com.applylog.recruitment.StageStatus.SKIPPED)
            order by rs.scheduledAt asc, rs.id asc
            """)
    List<UpcomingStageResponse> findUpcomingStagesForDashboard(
            @Param("userId") UUID userId, @Param("now") Instant now, Pageable pageable);
}
