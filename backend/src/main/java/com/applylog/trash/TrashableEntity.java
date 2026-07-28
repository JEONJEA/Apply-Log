package com.applylog.trash;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;

@MappedSuperclass
public abstract class TrashableEntity {
    @Column(name = "deleted_at")
    private Instant deletedAt;

    @Column(name = "deletion_group_id")
    private UUID deletionGroupId;

    @Column(name = "purge_at")
    private Instant purgeAt;

    public void moveToTrash(UUID groupId, Instant deletedAt, Instant purgeAt) {
        if (this.deletedAt != null) throw new IllegalStateException("이미 휴지통으로 이동한 데이터입니다.");
        this.deletionGroupId = groupId;
        this.deletedAt = deletedAt;
        this.purgeAt = purgeAt;
    }

    public Instant getDeletedAt() { return deletedAt; }
    public UUID getDeletionGroupId() { return deletionGroupId; }
    public Instant getPurgeAt() { return purgeAt; }
}
