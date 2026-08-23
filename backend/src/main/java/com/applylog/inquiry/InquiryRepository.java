package com.applylog.inquiry;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InquiryRepository extends JpaRepository<Inquiry, UUID> {

    Page<Inquiry> findAllByUserId(UUID userId, Pageable pageable);

    @Override
    @EntityGraph(attributePaths = "user")
    Page<Inquiry> findAll(Pageable pageable);

    Optional<Inquiry> findByIdAndUserId(UUID id, UUID userId);
}
