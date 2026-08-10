package com.applylog.application;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationAssetRepository extends JpaRepository<ApplicationAsset, UUID> {
    List<ApplicationAsset> findAllByApplicationIdOrderByCreatedAtDesc(UUID applicationId);
    Optional<ApplicationAsset> findByIdAndApplicationId(UUID id, UUID applicationId);
}
