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
import jakarta.persistence.Table;

@Entity
@Table(name = "inquiry_messages", indexes = {
        @Index(name = "idx_inquiry_messages_inquiry_created", columnList = "inquiry_id, created_at")
})
public class InquiryMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "inquiry_id", nullable = false)
    private Inquiry inquiry;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "sender_user_id", nullable = false)
    private User sender;

    @Enumerated(EnumType.STRING)
    @Column(name = "sender_role", nullable = false, length = 20)
    private InquiryMessageRole senderRole;

    @Column(nullable = false, length = 5000)
    private String content;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected InquiryMessage() {
    }

    private InquiryMessage(Inquiry inquiry, User sender, InquiryMessageRole senderRole, String content) {
        this.inquiry = inquiry;
        this.sender = sender;
        this.senderRole = senderRole;
        this.content = content;
    }

    public static InquiryMessage userMessage(Inquiry inquiry, User sender, String content) {
        return new InquiryMessage(inquiry, sender, InquiryMessageRole.USER, content);
    }

    public static InquiryMessage adminMessage(Inquiry inquiry, User sender, String content) {
        return new InquiryMessage(inquiry, sender, InquiryMessageRole.ADMIN, content);
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
    }

    public UUID getId() { return id; }
    public Inquiry getInquiry() { return inquiry; }
    public User getSender() { return sender; }
    public InquiryMessageRole getSenderRole() { return senderRole; }
    public String getContent() { return content; }
    public Instant getCreatedAt() { return createdAt; }
}
