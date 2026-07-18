package com.applylog.recruitment.dto;

import java.time.OffsetDateTime;

import com.applylog.recruitment.StageStatus;
import com.fasterxml.jackson.annotation.JsonSetter;

public class RecruitmentStageUpdateRequest {
    private String name;
    private Integer sequence;
    private OffsetDateTime scheduledAt;
    private OffsetDateTime completedAt;
    private StageStatus status;
    private String memo;
    private boolean namePresent;
    private boolean sequencePresent;
    private boolean scheduledAtPresent;
    private boolean completedAtPresent;
    private boolean statusPresent;
    private boolean memoPresent;

    @JsonSetter("name")
    public void setName(String value) { name = value; namePresent = true; }
    @JsonSetter("sequence")
    public void setSequence(Integer value) { sequence = value; sequencePresent = true; }
    @JsonSetter("scheduledAt")
    public void setScheduledAt(OffsetDateTime value) { scheduledAt = value; scheduledAtPresent = true; }
    @JsonSetter("completedAt")
    public void setCompletedAt(OffsetDateTime value) { completedAt = value; completedAtPresent = true; }
    @JsonSetter("status")
    public void setStatus(StageStatus value) { status = value; statusPresent = true; }
    @JsonSetter("memo")
    public void setMemo(String value) { memo = value; memoPresent = true; }

    public String name() { return name; }
    public Integer sequence() { return sequence; }
    public OffsetDateTime scheduledAt() { return scheduledAt; }
    public OffsetDateTime completedAt() { return completedAt; }
    public StageStatus status() { return status; }
    public String memo() { return memo; }
    public boolean hasName() { return namePresent; }
    public boolean hasSequence() { return sequencePresent; }
    public boolean hasScheduledAt() { return scheduledAtPresent; }
    public boolean hasCompletedAt() { return completedAtPresent; }
    public boolean hasStatus() { return statusPresent; }
    public boolean hasMemo() { return memoPresent; }
    public boolean isEmpty() {
        return !(namePresent || sequencePresent || scheduledAtPresent
                || completedAtPresent || statusPresent || memoPresent);
    }
}
