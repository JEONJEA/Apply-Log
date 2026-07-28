package com.applylog.trash;

import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface TrashDeletionGroupRepository extends JpaRepository<TrashDeletionGroup, UUID> {
    List<TrashDeletionGroup> findAllByUserIdAndStatusOrderByDeletedAtDesc(UUID userId, TrashGroupStatus status);
    Optional<TrashDeletionGroup> findByIdAndUserId(UUID id, UUID userId);
    List<TrashDeletionGroup> findAllByStatusInAndPurgeAtLessThanEqual(Collection<TrashGroupStatus> statuses, Instant now);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TrashDeletionGroup> findWithLockById(UUID id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<TrashDeletionGroup> findWithLockByIdAndUserId(UUID id, UUID userId);
}
