package com.applylog.application;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import com.applylog.jobposting.JobPosting;
import com.applylog.coverletter.CoverLetterQuestion;
import com.applylog.recruitment.RecruitmentStage;
import com.applylog.user.User;
import com.applylog.trash.TrashableEntity;
import jakarta.persistence.CascadeType;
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
import jakarta.persistence.OneToMany;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import org.hibernate.annotations.DynamicUpdate;
import org.hibernate.annotations.SQLRestriction;

@Entity
@DynamicUpdate
@SQLRestriction("deleted_at is null")
@Table(name = "applications", indexes = {
        @Index(name = "idx_applications_user_updated", columnList = "user_id, updated_at"),
        @Index(name = "idx_applications_user_season_status", columnList = "user_id, application_year, half, status"),
        @Index(name = "idx_applications_user_employment", columnList = "user_id, employment_type"),
        @Index(name = "idx_applications_user_posting", columnList = "user_id, job_posting_id")
})
public class Application extends TrashableEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "job_posting_id")
    private JobPosting jobPosting;

    @Column(name = "temporary_title", length = 255)
    private String temporaryTitle;

    @Column(name = "page_title", length = 255)
    private String pageTitle;

    @Column(name = "company_name_snapshot", length = 200)
    private String companyNameSnapshot;

    @Column(name = "position_snapshot", length = 200)
    private String positionSnapshot;

    @OneToMany(mappedBy = "application", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<RecruitmentStage> recruitmentStages = new ArrayList<>();

    @OneToMany(mappedBy = "application", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CoverLetterQuestion> coverLetterQuestions = new ArrayList<>();

    @Column(name = "application_year")
    private Integer applicationYear;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ApplicationHalf half;

    @Enumerated(EnumType.STRING)
    @Column(name = "employment_type", length = 20)
    private EmploymentType employmentType;

    @Column(name = "applied_at")
    private Instant appliedAt;

    @Enumerated(EnumType.STRING)
    @Column(length = 20)
    private ApplicationStatus status;

    @Lob
    @Column(columnDefinition = "LONGTEXT")
    private String memo;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Application() {
    }

    private Application(User user, JobPosting jobPosting, String temporaryTitle, Integer applicationYear, ApplicationHalf half,
                        EmploymentType employmentType, Instant appliedAt, ApplicationStatus status, String memo) {
        this.user = user;
        this.jobPosting = jobPosting;
        this.temporaryTitle = temporaryTitle;
        this.applicationYear = applicationYear;
        this.half = half;
        this.employmentType = employmentType;
        this.appliedAt = appliedAt;
        this.status = status;
        this.memo = memo;
    }

    public static Application create(User user, JobPosting jobPosting, String temporaryTitle, Integer applicationYear, ApplicationHalf half,
                                     EmploymentType employmentType, Instant appliedAt,
                                     ApplicationStatus status, String memo) {
        return new Application(user, jobPosting, temporaryTitle, applicationYear, half, employmentType, appliedAt, status, memo);
    }

    public static Application create(User user, JobPosting jobPosting, Integer applicationYear, ApplicationHalf half,
                                     EmploymentType employmentType, Instant appliedAt,
                                     ApplicationStatus status, String memo) {
        return create(user, jobPosting, null, applicationYear, half, employmentType, appliedAt, status, memo);
    }

    public void updateApplicationYear(Integer value) { applicationYear = value; }
    public void updateHalf(ApplicationHalf value) { half = value; }
    public void updateEmploymentType(EmploymentType value) { employmentType = value; }
    public void updateAppliedAt(Instant value) { appliedAt = value; }
    public void updateStatus(ApplicationStatus value) { status = value; }
    public void updateMemo(String value) { memo = value; }
    public void updatePageTitle(String value) { pageTitle = value; }
    public void updateSnapshots(String companyName, String position) {
        companyNameSnapshot = companyName;
        positionSnapshot = position;
    }
    public void updateCompanyNameSnapshot(String value) { companyNameSnapshot = value; }
    public void updatePositionSnapshot(String value) { positionSnapshot = value; }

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
    public User getUser() { return user; }
    public JobPosting getJobPosting() { return jobPosting; }
    public List<RecruitmentStage> getRecruitmentStages() { return recruitmentStages; }
    public List<CoverLetterQuestion> getCoverLetterQuestions() { return coverLetterQuestions; }
    public String getTemporaryTitle() { return temporaryTitle; }
    public String getPageTitle() { return pageTitle; }
    public String getCompanyNameSnapshot() { return companyNameSnapshot; }
    public String getPositionSnapshot() { return positionSnapshot; }
    public Integer getApplicationYear() { return applicationYear; }
    public ApplicationHalf getHalf() { return half; }
    public EmploymentType getEmploymentType() { return employmentType; }
    public Instant getAppliedAt() { return appliedAt; }
    public ApplicationStatus getStatus() { return status; }
    public String getMemo() { return memo; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
