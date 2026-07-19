package com.applylog.coverletter;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoverLetterQuestionRepository extends JpaRepository<CoverLetterQuestion, UUID> {
    @EntityGraph(attributePaths = "answer")
    List<CoverLetterQuestion> findAllByApplicationIdOrderBySequenceAsc(UUID applicationId);

    @EntityGraph(attributePaths = "answer")
    Optional<CoverLetterQuestion> findByIdAndApplicationIdAndApplicationUserId(
            UUID id, UUID applicationId, UUID userId);

    boolean existsByApplicationIdAndSequence(UUID applicationId, int sequence);
    boolean existsByApplicationIdAndSequenceAndIdNot(UUID applicationId, int sequence, UUID id);
}
