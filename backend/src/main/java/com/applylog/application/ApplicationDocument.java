package com.applylog.application;

import java.time.Instant;

import com.applylog.trash.TrashableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.MapsId;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "application_documents")
public class ApplicationDocument extends TrashableEntity {
    @Id
    @Column(name = "application_id")
    private java.util.UUID applicationId;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id")
    @MapsId
    private Application application;

    @Column(name = "schema_version", nullable = false)
    private int schemaVersion;

    @Column(name = "content_json", nullable = false, columnDefinition = "LONGTEXT")
    private String contentJson;

    @Version
    @Column(nullable = false)
    private long revision;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected ApplicationDocument() {
    }

    private ApplicationDocument(Application application, int schemaVersion, String contentJson) {
        this.application = application;
        this.schemaVersion = schemaVersion;
        this.contentJson = contentJson;
    }

    public static ApplicationDocument create(Application application, int schemaVersion, String contentJson) {
        return new ApplicationDocument(application, schemaVersion, contentJson);
    }

    public void update(int schemaVersion, String contentJson) {
        this.schemaVersion = schemaVersion;
        this.contentJson = contentJson;
    }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public Application getApplication() { return application; }
    public int getSchemaVersion() { return schemaVersion; }
    public String getContentJson() { return contentJson; }
    public long getRevision() { return revision; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
