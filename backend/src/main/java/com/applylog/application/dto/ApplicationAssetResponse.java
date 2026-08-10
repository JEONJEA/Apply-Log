package com.applylog.application.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.ApplicationAsset;
import com.applylog.application.ApplicationAssetPurpose;

public record ApplicationAssetResponse(
        UUID id,
        ApplicationAssetPurpose purpose,
        String originalFileName,
        String contentType,
        long fileSize,
        String description,
        Instant createdAt,
        Instant updatedAt
) {
    public static ApplicationAssetResponse from(ApplicationAsset asset) {
        return new ApplicationAssetResponse(asset.getId(), asset.getPurpose(), asset.getOriginalFileName(),
                asset.getContentType(), asset.getFileSize(), asset.getDescription(),
                asset.getCreatedAt(), asset.getUpdatedAt());
    }
}
