package com.applylog.coverletter;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import com.applylog.trash.TrashableEntity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.OneToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "cover_letter_answers",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_cover_letter_answers_question",
                columnNames = "question_id"))
public class CoverLetterAnswer extends TrashableEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false, unique = true)
    private CoverLetterQuestion question;

    @Lob
    @Column(nullable = false, columnDefinition = "LONGTEXT")
    private String content;

    @Lob
    @Column(name = "content_json", columnDefinition = "LONGTEXT")
    private String contentJson;

    @Column(name = "content_schema_version")
    private Integer contentSchemaVersion;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private AnswerStatus status;

    @Column(name = "submitted_at")
    private Instant submittedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CoverLetterAnswer() {
    }

    private CoverLetterAnswer(CoverLetterQuestion question, String content, AnswerStatus status) {
        this.question = question;
        this.content = content;
        this.status = status;
        this.submittedAt = status == AnswerStatus.SUBMITTED ? submissionTime() : null;
    }

    public static CoverLetterAnswer create(CoverLetterQuestion question, String content,
                                           AnswerStatus status) {
        return new CoverLetterAnswer(question, content, status);
    }

    public void replace(String value, AnswerStatus nextStatus) {
        AnswerStatus previousStatus = status;
        content = value;
        status = nextStatus;
        if (nextStatus == AnswerStatus.DRAFT) {
            submittedAt = null;
        } else if (previousStatus != AnswerStatus.SUBMITTED) {
            submittedAt = submissionTime();
        }
    }

    public void updateDocumentContent(String value, Integer schemaVersion) {
        contentJson = value;
        contentSchemaVersion = schemaVersion;
    }

    private static Instant submissionTime() {
        return Instant.now().truncatedTo(ChronoUnit.MICROS);
    }

    void detachQuestion() {
        question = null;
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

    public UUID getId() { return id; }
    public CoverLetterQuestion getQuestion() { return question; }
    public String getContent() { return content; }
    public String getContentJson() { return contentJson; }
    public Integer getContentSchemaVersion() { return contentSchemaVersion; }
    public AnswerStatus getStatus() { return status; }
    public Instant getSubmittedAt() { return submittedAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
