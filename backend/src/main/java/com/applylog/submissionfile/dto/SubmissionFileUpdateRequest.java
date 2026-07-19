package com.applylog.submissionfile.dto;

import com.applylog.submissionfile.SubmissionFileType;
import com.fasterxml.jackson.annotation.JsonSetter;

public class SubmissionFileUpdateRequest {
    private SubmissionFileType fileType;
    private String description;
    private boolean fileTypePresent;
    private boolean descriptionPresent;

    @JsonSetter("fileType")
    public void setFileType(SubmissionFileType value) { fileType = value; fileTypePresent = true; }
    @JsonSetter("description")
    public void setDescription(String value) { description = value; descriptionPresent = true; }
    public SubmissionFileType fileType() { return fileType; }
    public String description() { return description; }
    public boolean hasFileType() { return fileTypePresent; }
    public boolean hasDescription() { return descriptionPresent; }
    public boolean isEmpty() { return !(fileTypePresent || descriptionPresent); }
}
