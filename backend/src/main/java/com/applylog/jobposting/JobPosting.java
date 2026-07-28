package com.applylog.jobposting;

import java.time.Instant;
import java.util.UUID;

import com.applylog.company.Company;
import com.applylog.user.User;
import com.applylog.trash.TrashableEntity;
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
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "job_postings", indexes = {
        @Index(name = "idx_job_postings_user_updated", columnList = "user_id, updated_at"),
        @Index(name = "idx_job_postings_user_company", columnList = "user_id, company_id"),
        @Index(name = "idx_job_postings_user_deadline", columnList = "user_id, recruitment_deadline_at")
})
public class JobPosting extends TrashableEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(length = 255)
    private String title;

    @Column(length = 200)
    private String position;

    @Column(name = "recruitment_start_at")
    private Instant recruitmentStartAt;

    @Column(name = "recruitment_deadline_at")
    private Instant recruitmentDeadlineAt;

    @Column(name = "source_url", length = 2048)
    private String sourceUrl;

    @Lob
    @Column(name = "original_content", columnDefinition = "LONGTEXT")
    private String originalContent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected JobPosting() {
    }

    private JobPosting(User user, Company company, String title, String position, Instant startAt,
                       Instant deadlineAt, String sourceUrl, String originalContent) {
        this.user = user;
        this.company = company;
        this.title = title;
        this.position = position;
        this.recruitmentStartAt = startAt;
        this.recruitmentDeadlineAt = deadlineAt;
        this.sourceUrl = sourceUrl;
        this.originalContent = originalContent;
    }

    public static JobPosting create(User user, Company company, String title, String position, Instant startAt,
                                    Instant deadlineAt, String sourceUrl, String originalContent) {
        return new JobPosting(user, company, title, position, startAt, deadlineAt, sourceUrl, originalContent);
    }

    public void updateCompany(Company company) { this.company = company; }
    public void updateTitle(String title) { this.title = title; }
    public void updatePosition(String position) { this.position = position; }
    public void updateRecruitmentStartAt(Instant value) { this.recruitmentStartAt = value; }
    public void updateRecruitmentDeadlineAt(Instant value) { this.recruitmentDeadlineAt = value; }
    public void updateSourceUrl(String value) { this.sourceUrl = value; }
    public void updateOriginalContent(String value) { this.originalContent = value; }

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void onUpdate() { updatedAt = Instant.now(); }

    public UUID getId() { return id; }
    public User getUser() { return user; }
    public Company getCompany() { return company; }
    public String getTitle() { return title; }
    public String getPosition() { return position; }
    public Instant getRecruitmentStartAt() { return recruitmentStartAt; }
    public Instant getRecruitmentDeadlineAt() { return recruitmentDeadlineAt; }
    public String getSourceUrl() { return sourceUrl; }
    public String getOriginalContent() { return originalContent; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
