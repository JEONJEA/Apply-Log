package com.applylog.coverletter;

import java.time.Instant;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.trash.TrashableEntity;
import jakarta.persistence.CascadeType;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.Lob;
import jakarta.persistence.ManyToOne;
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
@Table(name = "cover_letter_questions",
        uniqueConstraints = @UniqueConstraint(
                name = "uk_cover_letter_questions_application_sequence",
                columnNames = {"application_id", "question_sequence"}),
        indexes = @Index(
                name = "idx_cover_letter_questions_application_sequence",
                columnList = "application_id, question_sequence"))
public class CoverLetterQuestion extends TrashableEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "application_id", nullable = false)
    private Application application;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String content;

    @Column(name = "question_sequence", nullable = false)
    private int sequence;

    @Column(name = "character_limit")
    private Integer characterLimit;

    @OneToOne(mappedBy = "question", fetch = FetchType.LAZY,
            cascade = CascadeType.ALL, orphanRemoval = true)
    private CoverLetterAnswer answer;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected CoverLetterQuestion() {
    }

    private CoverLetterQuestion(Application application, String content, int sequence,
                                Integer characterLimit) {
        this.application = application;
        this.content = content;
        this.sequence = sequence;
        this.characterLimit = characterLimit;
    }

    public static CoverLetterQuestion create(Application application, String content, int sequence,
                                             Integer characterLimit) {
        return new CoverLetterQuestion(application, content, sequence, characterLimit);
    }

    public void updateContent(String value) { content = value; }
    public void updateSequence(int value) { sequence = value; }
    public void updateCharacterLimit(Integer value) { characterLimit = value; }

    public void attachAnswer(CoverLetterAnswer value) {
        answer = value;
    }

    public void removeAnswer() {
        if (answer != null) {
            answer.detachQuestion();
            answer = null;
        }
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
    public Application getApplication() { return application; }
    public String getContent() { return content; }
    public int getSequence() { return sequence; }
    public Integer getCharacterLimit() { return characterLimit; }
    public CoverLetterAnswer getAnswer() { return answer; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
