package com.applylog.coverletter;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface CoverLetterAnswerRepository extends JpaRepository<CoverLetterAnswer, UUID> {
    Optional<CoverLetterAnswer> findByQuestionIdAndQuestionApplicationIdAndQuestionApplicationUserId(
            UUID questionId, UUID applicationId, UUID userId);
}
