package com.applylog.jobpostingattachment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface JobPostingAttachmentRepository extends JpaRepository<JobPostingAttachment, UUID> {
    List<JobPostingAttachment> findAllByJobPostingIdOrderByCreatedAtDesc(UUID jobPostingId);
    Optional<JobPostingAttachment> findByIdAndJobPostingId(UUID id, UUID jobPostingId);
}
