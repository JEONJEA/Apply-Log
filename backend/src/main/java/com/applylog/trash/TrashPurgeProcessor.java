package com.applylog.trash;

import java.time.Clock;
import java.util.List;
import java.util.UUID;

import com.applylog.storage.FileStorage;
import jakarta.persistence.EntityManager;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class TrashPurgeProcessor {
    private static final List<String> DELETE_ORDER = List.of("cover_letter_answers", "cover_letter_questions",
            "recruitment_stages", "submission_files", "application_documents", "application_assets",
            "applications", "job_posting_attachments",
            "job_postings", "companies");

    private final TrashDeletionGroupRepository repository;
    private final EntityManager entityManager;
    private final FileStorage fileStorage;
    private final Clock clock;

    public TrashPurgeProcessor(TrashDeletionGroupRepository repository, EntityManager entityManager,
                               FileStorage fileStorage, Clock clock) {
        this.repository = repository;
        this.entityManager = entityManager;
        this.fileStorage = fileStorage;
        this.clock = clock;
    }

    @Transactional
    public void purge(UUID groupId) {
        TrashDeletionGroup group = repository.findWithLockById(groupId).orElse(null);
        if (group == null || (group.getStatus() != TrashGroupStatus.TRASHED
                && group.getStatus() != TrashGroupStatus.PURGE_FAILED)
                || group.getPurgeAt().isAfter(clock.instant())) return;
        group.markPurgePending();
        entityManager.flush();
        try {
            for (String storageKey : storageKeys(groupId)) fileStorage.deleteIfExists(storageKey);
        } catch (RuntimeException exception) {
            group.markPurgeFailed(exception.getMessage());
            return;
        }
        for (String table : DELETE_ORDER) {
            entityManager.createNativeQuery("delete from " + table + " where deletion_group_id=:id")
                    .setParameter("id", groupId).executeUpdate();
        }
        group.markPurged();
    }

    @SuppressWarnings("unchecked")
    private List<String> storageKeys(UUID groupId) {
        java.util.ArrayList<String> keys = new java.util.ArrayList<>(entityManager.createNativeQuery(
                "select storage_key from submission_files where deletion_group_id=:id")
                .setParameter("id", groupId).getResultList());
        keys.addAll(entityManager.createNativeQuery(
                "select storage_key from job_posting_attachments where deletion_group_id=:id")
                .setParameter("id", groupId).getResultList());
        keys.addAll(entityManager.createNativeQuery(
                "select storage_key from application_assets where deletion_group_id=:id")
                .setParameter("id", groupId).getResultList());
        return keys;
    }
}
