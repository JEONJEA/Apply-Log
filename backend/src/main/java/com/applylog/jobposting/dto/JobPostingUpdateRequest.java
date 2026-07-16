package com.applylog.jobposting.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonSetter;

public class JobPostingUpdateRequest {
    private UUID companyId;
    private String title;
    private String position;
    private OffsetDateTime recruitmentStartAt;
    private OffsetDateTime recruitmentDeadlineAt;
    private String sourceUrl;
    private String originalContent;
    private boolean companyIdPresent, titlePresent, positionPresent, startPresent, deadlinePresent, sourceUrlPresent, contentPresent;

    @JsonSetter("companyId") public void setCompanyId(UUID value) { companyId = value; companyIdPresent = true; }
    @JsonSetter("title") public void setTitle(String value) { title = value; titlePresent = true; }
    @JsonSetter("position") public void setPosition(String value) { position = value; positionPresent = true; }
    @JsonSetter("recruitmentStartAt") public void setRecruitmentStartAt(OffsetDateTime value) { recruitmentStartAt = value; startPresent = true; }
    @JsonSetter("recruitmentDeadlineAt") public void setRecruitmentDeadlineAt(OffsetDateTime value) { recruitmentDeadlineAt = value; deadlinePresent = true; }
    @JsonSetter("sourceUrl") public void setSourceUrl(String value) { sourceUrl = value; sourceUrlPresent = true; }
    @JsonSetter("originalContent") public void setOriginalContent(String value) { originalContent = value; contentPresent = true; }

    public UUID companyId() { return companyId; }
    public String title() { return title; }
    public String position() { return position; }
    public OffsetDateTime recruitmentStartAt() { return recruitmentStartAt; }
    public OffsetDateTime recruitmentDeadlineAt() { return recruitmentDeadlineAt; }
    public String sourceUrl() { return sourceUrl; }
    public String originalContent() { return originalContent; }
    public boolean hasCompanyId() { return companyIdPresent; }
    public boolean hasTitle() { return titlePresent; }
    public boolean hasPosition() { return positionPresent; }
    public boolean hasRecruitmentStartAt() { return startPresent; }
    public boolean hasRecruitmentDeadlineAt() { return deadlinePresent; }
    public boolean hasSourceUrl() { return sourceUrlPresent; }
    public boolean hasOriginalContent() { return contentPresent; }
    public boolean isEmpty() { return !(companyIdPresent || titlePresent || positionPresent || startPresent || deadlinePresent || sourceUrlPresent || contentPresent); }
}
