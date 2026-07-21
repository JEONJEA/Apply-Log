package com.applylog.dashboard.dto;

import java.util.List;

public record DashboardResponse(
        DashboardSummaryResponse summary,
        List<ApplicationStatusCountResponse> applicationStatusCounts,
        List<UpcomingDeadlineResponse> upcomingDeadlines,
        List<UpcomingStageResponse> upcomingStages,
        List<RecentApplicationResponse> recentApplications
) {
}
