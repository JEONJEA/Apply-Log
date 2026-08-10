package com.applylog.application;

import java.io.IOException;
import java.util.List;
import java.util.UUID;

import com.applylog.application.dto.ApplicationAssetResponse;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.storage.FileDownload;
import com.applylog.storage.FileStorage;
import com.applylog.storage.FileStorageException;
import com.applylog.storage.FileValidationProfile;
import com.applylog.storage.FileValidationService;
import com.applylog.storage.StoredFile;
import com.applylog.storage.ValidatedFile;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class ApplicationAssetService implements ApplicationAssetCleanup {
    private final ApplicationRepository applicationRepository;
    private final ApplicationAssetRepository assetRepository;
    private final FileStorage storage;
    private final FileValidationService validation;

    public ApplicationAssetService(ApplicationRepository applicationRepository,
                                   ApplicationAssetRepository assetRepository,
                                   FileStorage storage,
                                   FileValidationService validation) {
        this.applicationRepository = applicationRepository;
        this.assetRepository = assetRepository;
        this.storage = storage;
        this.validation = validation;
    }

    @Transactional
    public ApplicationAssetResponse upload(UUID userId, UUID applicationId, MultipartFile multipart,
                                           ApplicationAssetPurpose purpose, String description) {
        Application application = findApplication(userId, applicationId);
        if (purpose == null) throw invalid("purpose", "파일 용도가 필요합니다.");
        ValidatedFile file = validation.validate(multipart, FileValidationProfile.DOCUMENT_ASSET);
        UUID assetId = UUID.randomUUID();
        String storageKey = "users/%s/applications/%s/assets/%s".formatted(userId, applicationId, assetId);
        StoredFile stored;
        try {
            stored = storage.store(storageKey, multipart.getInputStream());
        } catch (IOException exception) {
            throw new FileStorageException("지원 페이지 파일을 읽지 못했습니다.", exception);
        }
        ApplicationAsset asset = ApplicationAsset.create(assetId, application, purpose,
                file.originalFileName(), storageKey, file.contentType(), stored.size(), normalizeDescription(description));
        try {
            return ApplicationAssetResponse.from(assetRepository.saveAndFlush(asset));
        } catch (RuntimeException failure) {
            try { storage.deleteIfExists(storageKey); } catch (RuntimeException cleanupFailure) {
                failure.addSuppressed(cleanupFailure);
            }
            throw failure;
        }
    }

    @Transactional(readOnly = true)
    public List<ApplicationAssetResponse> list(UUID userId, UUID applicationId) {
        findApplication(userId, applicationId);
        return assetRepository.findAllByApplicationIdOrderByCreatedAtDesc(applicationId).stream()
                .map(ApplicationAssetResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public FileDownload download(UUID userId, UUID applicationId, UUID assetId) {
        ApplicationAsset asset = findOwnedAsset(userId, applicationId, assetId);
        StoredFile stored = storage.load(asset.getStorageKey());
        return new FileDownload(stored.resource(), asset.getOriginalFileName(), asset.getContentType(), stored.size());
    }

    @Transactional
    public void delete(UUID userId, UUID applicationId, UUID assetId) {
        ApplicationAsset asset = findOwnedAsset(userId, applicationId, assetId);
        if (!storage.deleteIfExists(asset.getStorageKey())) {
            throw new FileStorageException("지원 페이지 파일을 삭제하지 못했습니다.");
        }
        assetRepository.delete(asset);
    }

    @Override
    @Transactional
    public void deleteAllFor(Application application) {
        List<ApplicationAsset> assets = assetRepository.findAllByApplicationIdOrderByCreatedAtDesc(application.getId());
        assets.forEach(asset -> storage.deleteIfExists(asset.getStorageKey()));
        assetRepository.deleteAll(assets);
    }

    private ApplicationAsset findOwnedAsset(UUID userId, UUID applicationId, UUID assetId) {
        findApplication(userId, applicationId);
        return assetRepository.findByIdAndApplicationId(assetId, applicationId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 페이지 파일을 찾을 수 없습니다."));
    }

    private Application findApplication(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private String normalizeDescription(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 1000) throw invalid("description", "설명은 1,000자 이하여야 합니다.");
        return normalized;
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("지원 페이지 파일이 올바르지 않습니다.", field, reason);
    }
}
