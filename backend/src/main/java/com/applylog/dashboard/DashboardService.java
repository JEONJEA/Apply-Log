package com.applylog.dashboard;

import java.time.Clock;
import java.time.Instant;
import java.util.Arrays;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.applylog.application.ApplicationRepository;
import com.applylog.application.ApplicationStatus;
import com.applylog.dashboard.dto.ApplicationStatusCountResponse;
import com.applylog.dashboard.dto.DashboardResponse;
import com.applylog.dashboard.dto.DashboardSummaryResponse;
import com.applylog.dashboard.dto.RecentApplicationResponse;
import com.applylog.dashboard.dto.UpcomingDeadlineResponse;
import com.applylog.dashboard.dto.UpcomingStageResponse;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.recruitment.RecruitmentStageRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DashboardService {
    private static final int ITEM_LIMIT = 5;

    private final ApplicationRepository applicationRepository;
    private final JobPostingRepository jobPostingRepository;
    private final RecruitmentStageRepository recruitmentStageRepository;
    private final Clock clock;

    public DashboardService(ApplicationRepository applicationRepository,
                            JobPostingRepository jobPostingRepository,
                            RecruitmentStageRepository recruitmentStageRepository,
                            Clock clock) {
        this.applicationRepository = applicationRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.recruitmentStageRepository = recruitmentStageRepository;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public DashboardResponse get(UUID userId) {
        Map<ApplicationStatus, Long> counts = new EnumMap<>(ApplicationStatus.class);
        Arrays.stream(ApplicationStatus.values()).forEach(status -> counts.put(status, 0L));
        applicationRepository.countByStatusForDashboard(userId)
                .forEach(item -> counts.put(item.status(), item.count()));

        List<ApplicationStatusCountResponse> statusCounts = Arrays.stream(ApplicationStatus.values())
                .map(status -> new ApplicationStatusCountResponse(status, counts.get(status)))
                .toList();
        DashboardSummaryResponse summary = new DashboardSummaryResponse(
                applicationRepository.countByUserId(userId),
                counts.get(ApplicationStatus.PLANNED),
                counts.get(ApplicationStatus.APPLIED) + counts.get(ApplicationStatus.IN_PROGRESS),
                counts.get(ApplicationStatus.PASSED),
                counts.get(ApplicationStatus.FAILED),
                counts.get(ApplicationStatus.WITHDRAWN)
        );

        Instant now = clock.instant();
        PageRequest limit = PageRequest.of(0, ITEM_LIMIT);
        List<UpcomingDeadlineResponse> deadlines =
                jobPostingRepository.findUpcomingDeadlinesForDashboard(userId, now, limit);
        List<UpcomingStageResponse> stages =
                recruitmentStageRepository.findUpcomingStagesForDashboard(userId, now, limit);
        List<RecentApplicationResponse> recent =
                applicationRepository.findRecentForDashboard(userId, limit);

        return new DashboardResponse(summary, statusCounts, deadlines, stages, recent);
    }
}
