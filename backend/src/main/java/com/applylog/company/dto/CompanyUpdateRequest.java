package com.applylog.company.dto;

import com.fasterxml.jackson.annotation.JsonSetter;

public class CompanyUpdateRequest {
    private String name;
    private String memo;
    private boolean namePresent;
    private boolean memoPresent;

    @JsonSetter("name")
    public void setName(String name) {
        this.name = name;
        this.namePresent = true;
    }

    @JsonSetter("memo")
    public void setMemo(String memo) {
        this.memo = memo;
        this.memoPresent = true;
    }

    public String name() { return name; }
    public String memo() { return memo; }
    public boolean hasName() { return namePresent; }
    public boolean hasMemo() { return memoPresent; }
}
