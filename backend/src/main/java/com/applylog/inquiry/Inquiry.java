package com.applylog.inquiry;

import java.time.Instant;
import java.util.UUID;

import com.applylog.user.User;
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
import jakarta.persistence.ManyToOne;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

@Entity
@Table(name = "inquiries", indexes = {
        @Index(name = "idx_inquiries_user_updated", columnList = "user_id, updated_at"),
        @Index(name = "idx_inquiries_status_updated", columnList = "status, updated_at")
})
public class Inquiry {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @Column(nullable = false, length = 100)
    private String title;

    @Column(nullable = false, length = 5000)
    private String content;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private InquiryStatus status;

    @Column(name = "admin_answer", length = 5000)
    private String adminAnswer;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "answered_by")
    private User answeredBy;

    @Column(name = "answered_at")
    private Instant answeredAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected Inquiry() {
    }

    private Inquiry(User user, String title, String content) {
        this.user = user;
        this.title = title;
        this.content = content;
        this.status = InquiryStatus.RECEIVED;
    }

    public static Inquiry create(User user, String title, String content) {
        return new Inquiry(user, title, content);
    }

    public void receiveUserMessage() {
        if (status == InquiryStatus.RESOLVED) {
            throw new IllegalStateException("해결된 문의에는 메시지를 보낼 수 없습니다.");
        }
        status = InquiryStatus.RECEIVED;
    }

    public void updateStatus(InquiryStatus nextStatus) {
        status = nextStatus;
    }

    public void answer(User admin, String content, Instant answeredAt) {
        if (status == InquiryStatus.RESOLVED) {
            throw new IllegalStateException("해결된 문의에는 답변할 수 없습니다.");
        }
        this.adminAnswer = content;
        this.answeredBy = admin;
        this.answeredAt = answeredAt;
        this.status = InquiryStatus.ANSWERED;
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
    public User getUser() { return user; }
    public String getTitle() { return title; }
    public String getContent() { return content; }
    public InquiryStatus getStatus() { return status; }
    public String getAdminAnswer() { return adminAnswer; }
    public User getAnsweredBy() { return answeredBy; }
    public Instant getAnsweredAt() { return answeredAt; }
    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
