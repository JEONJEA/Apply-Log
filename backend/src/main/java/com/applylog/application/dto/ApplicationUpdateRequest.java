package com.applylog.application.dto;

import java.time.OffsetDateTime;

import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import com.fasterxml.jackson.annotation.JsonSetter;

public class ApplicationUpdateRequest {
    private String pageTitle;
    private String companyNameSnapshot;
    private String positionSnapshot;
    private Integer applicationYear;
    private ApplicationHalf half;
    private EmploymentType employmentType;
    private OffsetDateTime appliedAt;
    private ApplicationStatus status;
    private String memo;
    private boolean applicationYearPresent;
    private boolean halfPresent;
    private boolean employmentTypePresent;
    private boolean appliedAtPresent;
    private boolean statusPresent;
    private boolean memoPresent;
    private boolean pageTitlePresent;
    private boolean companyNameSnapshotPresent;
    private boolean positionSnapshotPresent;

    @JsonSetter("pageTitle")
    public void setPageTitle(String value) { pageTitle = value; pageTitlePresent = true; }
    @JsonSetter("companyNameSnapshot")
    public void setCompanyNameSnapshot(String value) { companyNameSnapshot = value; companyNameSnapshotPresent = true; }
    @JsonSetter("positionSnapshot")
    public void setPositionSnapshot(String value) { positionSnapshot = value; positionSnapshotPresent = true; }

    @JsonSetter("applicationYear")
    public void setApplicationYear(Integer value) { applicationYear = value; applicationYearPresent = true; }
    @JsonSetter("half")
    public void setHalf(ApplicationHalf value) { half = value; halfPresent = true; }
    @JsonSetter("employmentType")
    public void setEmploymentType(EmploymentType value) { employmentType = value; employmentTypePresent = true; }
    @JsonSetter("appliedAt")
    public void setAppliedAt(OffsetDateTime value) { appliedAt = value; appliedAtPresent = true; }
    @JsonSetter("status")
    public void setStatus(ApplicationStatus value) { status = value; statusPresent = true; }
    @JsonSetter("memo")
    public void setMemo(String value) { memo = value; memoPresent = true; }

    public Integer applicationYear() { return applicationYear; }
    public ApplicationHalf half() { return half; }
    public EmploymentType employmentType() { return employmentType; }
    public OffsetDateTime appliedAt() { return appliedAt; }
    public ApplicationStatus status() { return status; }
    public String memo() { return memo; }
    public String pageTitle() { return pageTitle; }
    public String companyNameSnapshot() { return companyNameSnapshot; }
    public String positionSnapshot() { return positionSnapshot; }
    public boolean hasApplicationYear() { return applicationYearPresent; }
    public boolean hasHalf() { return halfPresent; }
    public boolean hasEmploymentType() { return employmentTypePresent; }
    public boolean hasAppliedAt() { return appliedAtPresent; }
    public boolean hasStatus() { return statusPresent; }
    public boolean hasMemo() { return memoPresent; }
    public boolean hasPageTitle() { return pageTitlePresent; }
    public boolean hasCompanyNameSnapshot() { return companyNameSnapshotPresent; }
    public boolean hasPositionSnapshot() { return positionSnapshotPresent; }
    public boolean isEmpty() {
        return !(applicationYearPresent || halfPresent || employmentTypePresent
                || appliedAtPresent || statusPresent || memoPresent || pageTitlePresent
                || companyNameSnapshotPresent || positionSnapshotPresent);
    }
}
