package com.applylog.trash;

import java.util.UUID;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrashPurgeFailureRecorder {
    private final TrashDeletionGroupRepository repository;

    public TrashPurgeFailureRecorder(TrashDeletionGroupRepository repository) { this.repository = repository; }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void record(UUID groupId, RuntimeException exception) {
        repository.findWithLockById(groupId).ifPresent(group -> group.markPurgeFailed(exception.getMessage()));
    }
}
