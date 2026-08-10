package com.applylog.application;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ApplicationDocumentRepository extends JpaRepository<ApplicationDocument, UUID> {
    Optional<ApplicationDocument> findByApplicationId(UUID applicationId);
}
