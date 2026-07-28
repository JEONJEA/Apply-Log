package com.applylog.recruitment;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.trash.TrashableEntity;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "recruitment_stages",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_recruitment_stages_application_sequence",
                columnNames = {"application_id", "stage_sequence"}),
        indexes = @Index(
                name = "idx_recruitment_stages_application_sequence",
                columnList = "application_id, stage_sequence"))
public class RecruitmentStage extends TrashableEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Column(nullable = false, length = 255)
    private String name;

    @Column(name = "stage_sequence", nullable = false)
    private int sequence;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @Column(name = "completed_at")
    private Instant completedAt;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private StageStatus status;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String memo;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected RecruitmentStage() {
    }

    private RecruitmentStage(Application application, String name, int sequence,
                             Instant scheduledAt, Instant completedAt, StageStatus status, String memo) {
        this.application = application;
        this.name = name;
        this.sequence = sequence;
        this.scheduledAt = scheduledAt;
        this.completedAt = completedAt;
        this.status = status;
        this.memo = memo;
    }

    public static RecruitmentStage create(Application application, String name, int sequence,
                                          Instant scheduledAt, Instant completedAt,
                                          StageStatus status, String memo) {
        return new RecruitmentStage(application, name, sequence, scheduledAt, completedAt, status, memo);
    }

    public void updateName(String value) { name = value; }
    public void updateSequence(int value) { sequence = value; }
    public void updateScheduledAt(Instant value) { scheduledAt = value; }
    public void updateCompletedAt(Instant value) { completedAt = value; }
    public void updateStatus(StageStatus value) { status = value; }
    public void updateMemo(String value) { memo = value; }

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

    public UUID getId() { return id; }
    public Application getApplication() { return application; }
    public String getName() { return name; }
    public int getSequence() { return sequence; }
    public Instant getScheduledAt() { return scheduledAt; }
    public Instant getCompletedAt() { return completedAt; }
    public StageStatus getStatus() { return status; }
    public String getMemo() { return memo; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
