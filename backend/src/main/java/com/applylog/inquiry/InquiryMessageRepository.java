package com.applylog.inquiry;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface InquiryMessageRepository extends JpaRepository<InquiryMessage, UUID> {

    List<InquiryMessage> findByInquiryIdOrderByCreatedAtDescIdDesc(UUID inquiryId, Pageable pageable);

    @Query("""
            select m from InquiryMessage m
            where m.inquiry.id = :inquiryId
              and (m.createdAt < :createdAt or (m.createdAt = :createdAt and m.id < :messageId))
            order by m.createdAt desc, m.id desc
            """)
    List<InquiryMessage> findBefore(
            @Param("inquiryId") UUID inquiryId,
            @Param("createdAt") Instant createdAt,
            @Param("messageId") UUID messageId,
            Pageable pageable
    );

    @Query("""
            select m from InquiryMessage m
            where m.inquiry.id = :inquiryId
              and (m.createdAt > :createdAt or (m.createdAt = :createdAt and m.id > :messageId))
            order by m.createdAt asc, m.id asc
            """)
    List<InquiryMessage> findAfter(
            @Param("inquiryId") UUID inquiryId,
            @Param("createdAt") Instant createdAt,
            @Param("messageId") UUID messageId,
            Pageable pageable
    );

    Optional<InquiryMessage> findByIdAndInquiryId(UUID id, UUID inquiryId);
}
