package com.applylog.submissionfile;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.Application;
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
@Table(name = "submission_files", indexes = {
        @Index(name = "idx_submission_files_application_created", columnList = "application_id, created_at")
})
public class SubmissionFile extends TrashableEntity {
    @Id
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Enumerated(EnumType.STRING)
    @Column(name = "file_type", nullable = false, length = 30)
    private SubmissionFileType fileType;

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

    protected SubmissionFile() {
    }

    private SubmissionFile(UUID id, Application application, SubmissionFileType fileType,
                           String originalFileName, String storageKey, String contentType,
                           long fileSize, String description) {
        this.id = id;
        this.application = application;
        this.fileType = fileType;
        this.originalFileName = originalFileName;
        this.storageKey = storageKey;
        this.contentType = contentType;
        this.fileSize = fileSize;
        this.description = description;
    }

    public static SubmissionFile create(UUID id, Application application, SubmissionFileType fileType,
                                        String originalFileName, String storageKey, String contentType,
                                        long fileSize, String description) {
        return new SubmissionFile(id, application, fileType, originalFileName, storageKey, contentType, fileSize, description);
    }

    public void update(SubmissionFileType type, String description) {
        fileType = type;
        this.description = description;
    }

    @PrePersist
    void onCreate() { createdAt = updatedAt = Instant.now(); }
    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public Application getApplication() { return application; }
    public SubmissionFileType getFileType() { return fileType; }
    public String getOriginalFileName() { return originalFileName; }
    public String getStorageKey() { return storageKey; }
    public String getContentType() { return contentType; }
    public long getFileSize() { return fileSize; }
    public String getDescription() { return description; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
