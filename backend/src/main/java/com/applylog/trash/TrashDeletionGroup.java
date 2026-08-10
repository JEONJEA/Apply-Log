package com.applylog.trash;

import java.time.Instant;
import java.util.UUID;

import com.applylog.user.User;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "trash_deletion_groups", indexes = {
        @Index(name = "idx_trash_groups_user_status", columnList = "user_id, status, deleted_at"),
        @Index(name = "idx_trash_groups_status_purge", columnList = "status, purge_at")
})
public class TrashDeletionGroup {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(name = "root_type", nullable = false, length = 20)
    private TrashRootType rootType;

    @Column(name = "root_id", nullable = false)
    private UUID rootId;

    @Column(name = "root_name", nullable = false, length = 200)
    private String rootName;

    @Column(name = "deleted_at", nullable = false)
    private Instant deletedAt;

    @Column(name = "purge_at", nullable = false)
    private Instant purgeAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private TrashGroupStatus status;

    @Column(name = "job_posting_count", nullable = false)
    private long jobPostingCount;
    @Column(name = "application_count", nullable = false)
    private long applicationCount;
    @Column(name = "recruitment_stage_count", nullable = false)
    private long recruitmentStageCount;
    @Column(name = "cover_letter_question_count", nullable = false)
    private long coverLetterQuestionCount;
    @Column(name = "cover_letter_answer_count", nullable = false)
    private long coverLetterAnswerCount;
    @Column(name = "submission_file_count", nullable = false)
    private long submissionFileCount;
    @Column(name = "job_posting_attachment_count", nullable = false)
    private long jobPostingAttachmentCount;
    @Column(name = "application_document_count", nullable = false)
    private long applicationDocumentCount;
    @Column(name = "application_asset_count", nullable = false)
    private long applicationAssetCount;

    @Column(name = "last_error", length = 2000)
    private String lastError;
    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;
    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected TrashDeletionGroup() {}

    public static TrashDeletionGroup create(UUID id, User user, UUID rootId, String rootName,
                                             Instant deletedAt, Instant purgeAt, TrashCounts counts) {
        return create(id, user, TrashRootType.COMPANY, rootId, rootName, deletedAt, purgeAt, counts);
    }

    public static TrashDeletionGroup createApplication(UUID id, User user, UUID rootId, String rootName,
                                                       Instant deletedAt, Instant purgeAt, TrashCounts counts) {
        return create(id, user, TrashRootType.APPLICATION, rootId, rootName, deletedAt, purgeAt, counts);
    }

    private static TrashDeletionGroup create(UUID id, User user, TrashRootType rootType, UUID rootId, String rootName,
                                              Instant deletedAt, Instant purgeAt, TrashCounts counts) {
        TrashDeletionGroup group = new TrashDeletionGroup();
        group.id = id;
        group.user = user;
        group.rootType = rootType;
        group.rootId = rootId;
        group.rootName = rootName;
        group.deletedAt = deletedAt;
        group.purgeAt = purgeAt;
        group.status = TrashGroupStatus.TRASHED;
        group.jobPostingCount = counts.jobPostingCount();
        group.applicationCount = counts.applicationCount();
        group.recruitmentStageCount = counts.recruitmentStageCount();
        group.coverLetterQuestionCount = counts.coverLetterQuestionCount();
        group.coverLetterAnswerCount = counts.coverLetterAnswerCount();
        group.submissionFileCount = counts.submissionFileCount();
        group.jobPostingAttachmentCount = counts.jobPostingAttachmentCount();
        group.applicationDocumentCount = counts.applicationDocumentCount();
        group.applicationAssetCount = counts.applicationAssetCount();
        return group;
    }

    public void markRestored() { status = TrashGroupStatus.RESTORED; lastError = null; }
    public void markPurgePending() { status = TrashGroupStatus.PURGE_PENDING; lastError = null; }
    public void markPurged() { status = TrashGroupStatus.PURGED; lastError = null; }
    public void markPurgeFailed(String error) {
        status = TrashGroupStatus.PURGE_FAILED;
        lastError = error == null ? "알 수 없는 영구 삭제 오류" : error.substring(0, Math.min(error.length(), 2000));
    }

    @PrePersist void onCreate() { createdAt = updatedAt = Instant.now(); }
    @PreUpdate void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public User getUser() { return user; }
    public TrashRootType getRootType() { return rootType; }
    public UUID getRootId() { return rootId; }
    public String getRootName() { return rootName; }
    public Instant getDeletedAt() { return deletedAt; }
    public Instant getPurgeAt() { return purgeAt; }
    public TrashGroupStatus getStatus() { return status; }
    public long getJobPostingCount() { return jobPostingCount; }
    public long getApplicationCount() { return applicationCount; }
    public long getRecruitmentStageCount() { return recruitmentStageCount; }
    public long getCoverLetterQuestionCount() { return coverLetterQuestionCount; }
    public long getCoverLetterAnswerCount() { return coverLetterAnswerCount; }
    public long getSubmissionFileCount() { return submissionFileCount; }
    public long getJobPostingAttachmentCount() { return jobPostingAttachmentCount; }
    public long getApplicationDocumentCount() { return applicationDocumentCount; }
    public long getApplicationAssetCount() { return applicationAssetCount; }
    public String getLastError() { return lastError; }
}
