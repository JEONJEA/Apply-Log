package com.applylog.recruitment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface RecruitmentStageRepository extends JpaRepository<RecruitmentStage, UUID> {
    List<RecruitmentStage> findAllByApplicationIdOrderBySequenceAsc(UUID applicationId);
    Optional<RecruitmentStage> findByIdAndApplicationIdAndApplicationUserId(
            UUID id, UUID applicationId, UUID userId);
    boolean existsByApplicationIdAndSequence(UUID applicationId, int sequence);
    boolean existsByApplicationIdAndSequenceAndIdNot(UUID applicationId, int sequence, UUID id);
}
