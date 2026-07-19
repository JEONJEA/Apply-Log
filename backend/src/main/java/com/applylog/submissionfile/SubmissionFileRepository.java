package com.applylog.submissionfile;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface SubmissionFileRepository extends JpaRepository<SubmissionFile, UUID> {
    List<SubmissionFile> findAllByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
    Optional<SubmissionFile> findByIdAndApplicationId(UUID id, UUID applicationId);
}
