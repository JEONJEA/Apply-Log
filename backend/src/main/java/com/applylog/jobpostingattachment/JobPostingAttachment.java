package com.applylog.jobpostingattachment;

import java.time.Instant;
import java.util.UUID;

import com.applylog.jobposting.JobPosting;
import com.applylog.trash.TrashableEntity;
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
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "job_posting_attachments", indexes = {
        @Index(name = "idx_posting_attachments_posting_created", columnList = "job_posting_id, created_at")
})
public class JobPostingAttachment extends TrashableEntity {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "job_posting_id", nullable = false)
    private JobPosting jobPosting;

    @Enumerated(EnumType.STRING)
    @Column(name = "attachment_type", nullable = false, length = 20)
    private JobPostingAttachmentType attachmentType;

    @Column(name = "original_file_name", nullable = false, length = 255)
    private String originalFileName;

    @Column(name = "storage_key", nullable = false, unique = true, length = 500)
    private String storageKey;

    @Column(name = "content_type", nullable = false, length = 150)
    private String contentType;

    @Column(name = "file_size", nullable = false)
    private long fileSize;

    @Column(length = 1000)
    private String description;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected JobPostingAttachment() {
    }

    private JobPostingAttachment(UUID id, JobPosting jobPosting, JobPostingAttachmentType attachmentType,
                                 String originalFileName, String storageKey, String contentType,
                                 long fileSize, String description) {
        this.id = id;
        this.jobPosting = jobPosting;
        this.attachmentType = attachmentType;
        this.originalFileName = originalFileName;
        this.storageKey = storageKey;
        this.contentType = contentType;
        this.fileSize = fileSize;
        this.description = description;
    }

    public static JobPostingAttachment create(UUID id, JobPosting jobPosting, JobPostingAttachmentType type,
                                              String originalName, String storageKey, String contentType,
                                              long fileSize, String description) {
        return new JobPostingAttachment(id, jobPosting, type, originalName, storageKey, contentType, fileSize, description);
    }

    public void update(JobPostingAttachmentType type, String description) {
        attachmentType = type;
        this.description = description;
    }

    @PrePersist
    void onCreate() { createdAt = updatedAt = Instant.now(); }
    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public JobPosting getJobPosting() { return jobPosting; }
    public JobPostingAttachmentType getAttachmentType() { return attachmentType; }
    public String getOriginalFileName() { return originalFileName; }
    public String getStorageKey() { return storageKey; }
    public String getContentType() { return contentType; }
    public long getFileSize() { return fileSize; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
