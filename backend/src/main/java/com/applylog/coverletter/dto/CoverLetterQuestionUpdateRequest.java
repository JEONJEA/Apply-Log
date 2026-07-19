package com.applylog.coverletter.dto;

import com.fasterxml.jackson.annotation.JsonSetter;

public class CoverLetterQuestionUpdateRequest {
    private String content;
    private Integer sequence;
    private Integer characterLimit;
    private boolean contentPresent;
    private boolean sequencePresent;
    private boolean characterLimitPresent;

    @JsonSetter("content")
    public void setContent(String value) { content = value; contentPresent = true; }

    @JsonSetter("sequence")
    public void setSequence(Integer value) { sequence = value; sequencePresent = true; }

    @JsonSetter("characterLimit")
    public void setCharacterLimit(Integer value) { characterLimit = value; characterLimitPresent = true; }

    public String content() { return content; }
    public Integer sequence() { return sequence; }
    public Integer characterLimit() { return characterLimit; }
    public boolean hasContent() { return contentPresent; }
    public boolean hasSequence() { return sequencePresent; }
    public boolean hasCharacterLimit() { return characterLimitPresent; }
    public boolean isEmpty() { return !(contentPresent || sequencePresent || characterLimitPresent); }
}
