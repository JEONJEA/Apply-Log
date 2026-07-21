package com.applylog.jobpostingattachment;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.jobpostingattachment.dto.JobPostingAttachmentResponse;
import com.applylog.jobpostingattachment.dto.JobPostingAttachmentUpdateRequest;
import com.applylog.storage.FileDownload;
import com.applylog.storage.FileStorage;
import com.applylog.storage.FileStorageException;
import com.applylog.storage.FileValidationProfile;
import com.applylog.storage.FileValidationService;
import com.applylog.storage.StoredFile;
import com.applylog.storage.ValidatedFile;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class JobPostingAttachmentService implements JobPostingAttachmentCleanup {
    private static final Logger log = LoggerFactory.getLogger(JobPostingAttachmentService.class);
    private static final java.util.Set<String> PREVIEW_CONTENT_TYPES = java.util.Set.of(
            "image/png", "image/jpeg", "image/webp", "application/pdf", "text/plain");

    private final JobPostingAttachmentRepository repository;
    private final JobPostingRepository jobPostingRepository;
    private final FileStorage storage;
    private final FileValidationService validation;

    public JobPostingAttachmentService(JobPostingAttachmentRepository repository,
                                       JobPostingRepository jobPostingRepository,
                                       FileStorage storage, FileValidationService validation) {
        this.repository = repository;
        this.jobPostingRepository = jobPostingRepository;
        this.storage = storage;
        this.validation = validation;
    }

    @Transactional
    public JobPostingAttachmentResponse upload(UUID userId, UUID jobPostingId, MultipartFile multipart,
                                               JobPostingAttachmentType type, String description) {
        JobPosting posting = findOwnedPosting(userId, jobPostingId);
        if (type == null) throw invalid("attachmentType", "첨부파일 유형은 필수입니다.");
        ValidatedFile file = validation.validate(multipart, FileValidationProfile.JOB_POSTING_ATTACHMENT);
        UUID fileId = UUID.randomUUID();
        String storageKey = "users/%s/job-postings/%s/attachments/%s".formatted(userId, jobPostingId, fileId);
        StoredFile stored;
        try {
            stored = storage.store(storageKey, multipart.getInputStream());
        } catch (IOException exception) {
            throw new FileStorageException("업로드 파일을 읽지 못했습니다.", exception);
        }
        JobPostingAttachment entity = JobPostingAttachment.create(fileId, posting, type,
                file.originalFileName(), storageKey, file.contentType(), stored.size(), normalizeDescription(description));
        try {
            return JobPostingAttachmentResponse.from(repository.saveAndFlush(entity));
        } catch (RuntimeException databaseFailure) {
            try { storage.deleteIfExists(storageKey); } catch (RuntimeException cleanupFailure) {
                databaseFailure.addSuppressed(cleanupFailure);
            }
            throw databaseFailure;
        }
    }

    @Transactional(readOnly = true)
    public List<JobPostingAttachmentResponse> list(UUID userId, UUID jobPostingId) {
        findOwnedPosting(userId, jobPostingId);
        return repository.findAllByJobPostingIdOrderByCreatedAtDesc(jobPostingId).stream()
                .map(JobPostingAttachmentResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public JobPostingAttachmentResponse get(UUID userId, UUID jobPostingId, UUID attachmentId) {
        return JobPostingAttachmentResponse.from(findOwned(userId, jobPostingId, attachmentId));
    }

    @Transactional(readOnly = true)
    public FileDownload download(UUID userId, UUID jobPostingId, UUID attachmentId) {
        JobPostingAttachment file = findOwned(userId, jobPostingId, attachmentId);
        StoredFile stored = storage.load(file.getStorageKey());
        return new FileDownload(stored.resource(), file.getOriginalFileName(), file.getContentType(), stored.size());
    }

    @Transactional(readOnly = true)
    public FileDownload preview(UUID userId, UUID jobPostingId, UUID attachmentId) {
        JobPostingAttachment file = findOwned(userId, jobPostingId, attachmentId);
        if (!PREVIEW_CONTENT_TYPES.contains(file.getContentType())) {
            throw invalid("contentType", "이 파일 형식은 화면에서 미리 볼 수 없습니다.");
        }
        StoredFile stored = storage.load(file.getStorageKey());
        return new FileDownload(stored.resource(), file.getOriginalFileName(), file.getContentType(), stored.size());
    }

    @Transactional
    public JobPostingAttachmentResponse update(UUID userId, UUID jobPostingId, UUID attachmentId,
                                               JobPostingAttachmentUpdateRequest request) {
        if (request.isEmpty()) throw invalid("body", "변경할 필드가 필요합니다.");
        JobPostingAttachment file = findOwned(userId, jobPostingId, attachmentId);
        JobPostingAttachmentType type = request.hasAttachmentType()
                ? requireType(request.attachmentType()) : file.getAttachmentType();
        String description = request.hasDescription()
                ? normalizeDescription(request.description()) : file.getDescription();
        file.update(type, description);
        return JobPostingAttachmentResponse.from(file);
    }

    @Transactional
    public void delete(UUID userId, UUID jobPostingId, UUID attachmentId) {
        JobPostingAttachment file = findOwned(userId, jobPostingId, attachmentId);
        deletePhysical(file);
        repository.delete(file);
    }

    @Override
    @Transactional
    public void deleteAllFor(JobPosting posting) {
        List<JobPostingAttachment> files = repository.findAllByJobPostingIdOrderByCreatedAtDesc(posting.getId());
        files.forEach(this::deletePhysical);
        repository.deleteAll(files);
    }

    private void deletePhysical(JobPostingAttachment file) {
        if (!storage.deleteIfExists(file.getStorageKey())) {
            log.warn("Job posting attachment content was already missing; metadata will be removed. attachmentId={}", file.getId());
        }
    }

    private JobPostingAttachment findOwned(UUID userId, UUID jobPostingId, UUID attachmentId) {
        findOwnedPosting(userId, jobPostingId);
        return repository.findByIdAndJobPostingId(attachmentId, jobPostingId)
                .orElseThrow(() -> new ResourceNotFoundException("채용공고 첨부파일을 찾을 수 없습니다."));
    }

    private JobPosting findOwnedPosting(UUID userId, UUID jobPostingId) {
        return jobPostingRepository.findByIdAndUserId(jobPostingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("채용공고를 찾을 수 없습니다."));
    }

    private JobPostingAttachmentType requireType(JobPostingAttachmentType type) {
        if (type == null) throw invalid("attachmentType", "첨부파일 유형은 필수입니다.");
        return type;
    }

    private String normalizeDescription(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 1000) throw invalid("description", "설명은 1,000자 이하여야 합니다.");
        return normalized;
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
