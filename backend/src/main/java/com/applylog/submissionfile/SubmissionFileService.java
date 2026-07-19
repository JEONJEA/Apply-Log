package com.applylog.submissionfile;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationRepository;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.storage.FileDownload;
import com.applylog.storage.FileStorage;
import com.applylog.storage.FileStorageException;
import com.applylog.storage.FileValidationProfile;
import com.applylog.storage.FileValidationService;
import com.applylog.storage.StoredFile;
import com.applylog.storage.ValidatedFile;
import com.applylog.submissionfile.dto.SubmissionFileResponse;
import com.applylog.submissionfile.dto.SubmissionFileUpdateRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class SubmissionFileService implements SubmissionFileCleanup {
    private static final Logger log = LoggerFactory.getLogger(SubmissionFileService.class);

    private final SubmissionFileRepository repository;
    private final ApplicationRepository applicationRepository;
    private final FileStorage storage;
    private final FileValidationService validation;

    public SubmissionFileService(SubmissionFileRepository repository, ApplicationRepository applicationRepository,
                                 FileStorage storage, FileValidationService validation) {
        this.repository = repository;
        this.applicationRepository = applicationRepository;
        this.storage = storage;
        this.validation = validation;
    }

    @Transactional
    public SubmissionFileResponse upload(UUID userId, UUID applicationId, MultipartFile multipart,
                                         SubmissionFileType fileType, String description) {
        Application application = findOwnedApplication(userId, applicationId);
        if (fileType == null) throw invalid("fileType", "파일 유형은 필수입니다.");
        ValidatedFile file = validation.validate(multipart, FileValidationProfile.SUBMISSION);
        String normalizedDescription = normalizeDescription(description);
        UUID fileId = UUID.randomUUID();
        String storageKey = "users/%s/applications/%s/submissions/%s".formatted(userId, applicationId, fileId);
        StoredFile stored;
        try {
            stored = storage.store(storageKey, multipart.getInputStream());
        } catch (IOException exception) {
            throw new FileStorageException("업로드 파일을 읽지 못했습니다.", exception);
        }

        SubmissionFile entity = SubmissionFile.create(fileId, application, fileType, file.originalFileName(),
                storageKey, file.contentType(), stored.size(), normalizedDescription);
        try {
            return SubmissionFileResponse.from(repository.saveAndFlush(entity));
        } catch (RuntimeException databaseFailure) {
            try { storage.deleteIfExists(storageKey); } catch (RuntimeException cleanupFailure) {
                databaseFailure.addSuppressed(cleanupFailure);
            }
            throw databaseFailure;
        }
    }

    @Transactional(readOnly = true)
    public List<SubmissionFileResponse> list(UUID userId, UUID applicationId) {
        findOwnedApplication(userId, applicationId);
        return repository.findAllByApplicationIdOrderByCreatedAtDesc(applicationId).stream()
                .map(SubmissionFileResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public SubmissionFileResponse get(UUID userId, UUID applicationId, UUID fileId) {
        return SubmissionFileResponse.from(findOwned(userId, applicationId, fileId));
    }

    @Transactional(readOnly = true)
    public FileDownload download(UUID userId, UUID applicationId, UUID fileId) {
        SubmissionFile file = findOwned(userId, applicationId, fileId);
        StoredFile stored = storage.load(file.getStorageKey());
        return new FileDownload(stored.resource(), file.getOriginalFileName(), file.getContentType(), stored.size());
    }

    @Transactional
    public SubmissionFileResponse update(UUID userId, UUID applicationId, UUID fileId,
                                         SubmissionFileUpdateRequest request) {
        if (request.isEmpty()) throw invalid("body", "변경할 필드가 필요합니다.");
        SubmissionFile file = findOwned(userId, applicationId, fileId);
        SubmissionFileType type = request.hasFileType()
                ? requireType(request.fileType()) : file.getFileType();
        String description = request.hasDescription()
                ? normalizeDescription(request.description()) : file.getDescription();
        file.update(type, description);
        return SubmissionFileResponse.from(file);
    }

    @Transactional
    public void delete(UUID userId, UUID applicationId, UUID fileId) {
        SubmissionFile file = findOwned(userId, applicationId, fileId);
        deletePhysical(file);
        repository.delete(file);
    }

    @Override
    @Transactional
    public void deleteAllFor(Application application) {
        List<SubmissionFile> files = repository.findAllByApplicationIdOrderByCreatedAtDesc(application.getId());
        files.forEach(this::deletePhysical);
        repository.deleteAll(files);
    }

    private void deletePhysical(SubmissionFile file) {
        if (!storage.deleteIfExists(file.getStorageKey())) {
            log.warn("Submission file content was already missing; metadata will be removed. fileId={}", file.getId());
        }
    }

    private SubmissionFile findOwned(UUID userId, UUID applicationId, UUID fileId) {
        findOwnedApplication(userId, applicationId);
        return repository.findByIdAndApplicationId(fileId, applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("제출 파일을 찾을 수 없습니다."));
    }

    private Application findOwnedApplication(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private SubmissionFileType requireType(SubmissionFileType type) {
        if (type == null) throw invalid("fileType", "파일 유형은 필수입니다.");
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
