package com.applylog.jobpostingattachment.dto;

import com.applylog.jobpostingattachment.JobPostingAttachmentType;
import com.fasterxml.jackson.annotation.JsonSetter;

public class JobPostingAttachmentUpdateRequest {
    private JobPostingAttachmentType attachmentType;
    private String description;
    private boolean attachmentTypePresent;
    private boolean descriptionPresent;

    @JsonSetter("attachmentType")
    public void setAttachmentType(JobPostingAttachmentType value) { attachmentType = value; attachmentTypePresent = true; }
    @JsonSetter("description")
    public void setDescription(String value) { description = value; descriptionPresent = true; }
    public JobPostingAttachmentType attachmentType() { return attachmentType; }
    public String description() { return description; }
    public boolean hasAttachmentType() { return attachmentTypePresent; }
    public boolean hasDescription() { return descriptionPresent; }
    public boolean isEmpty() { return !(attachmentTypePresent || descriptionPresent); }
}
