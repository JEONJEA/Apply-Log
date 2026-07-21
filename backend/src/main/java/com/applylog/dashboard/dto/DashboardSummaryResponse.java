package com.applylog.dashboard.dto;

public record DashboardSummaryResponse(long totalApplications, long plannedApplications,
        long activeApplications, long passedApplications, long failedApplications,
        long withdrawnApplications) {
}
