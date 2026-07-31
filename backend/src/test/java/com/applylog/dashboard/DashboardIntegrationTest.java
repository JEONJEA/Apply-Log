package com.applylog.dashboard;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationRepository;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import com.applylog.auth.UserPrincipal;
import com.applylog.company.Company;
import com.applylog.company.CompanyRepository;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.recruitment.RecruitmentStage;
import com.applylog.recruitment.RecruitmentStageRepository;
import com.applylog.recruitment.StageStatus;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
@Import(DashboardIntegrationTest.FixedClockConfig.class)
class DashboardIntegrationTest {
    private static final Instant NOW = Instant.parse("2026-07-21T00:00:00Z");

    @Autowired MockMvc mockMvc;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired RecruitmentStageRepository recruitmentStageRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired UserRepository userRepository;
    @Autowired JdbcTemplate jdbcTemplate;
    @Autowired EntityManager entityManager;

    private User owner;
    private User other;
    private Company ownerCompany;
    private Company otherCompany;

    @BeforeEach
    void setUp() {
        recruitmentStageRepository.deleteAll();
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();

        owner = userRepository.save(User.createSocial("dashboard-owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("dashboard-other@example.com", "Other", null));
        ownerCompany = companyRepository.save(Company.create(owner, "Owner Corp", null));
        otherCompany = companyRepository.save(Company.create(other, "Other Corp", null));
    }

    @Test
    void returnsZeroSummaryAndEveryStatusWhenNoApplicationsExist() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalApplications").value(0))
                .andExpect(jsonPath("$.summary.plannedApplications").value(0))
                .andExpect(jsonPath("$.summary.activeApplications").value(0))
                .andExpect(jsonPath("$.summary.passedApplications").value(0))
                .andExpect(jsonPath("$.summary.failedApplications").value(0))
                .andExpect(jsonPath("$.summary.withdrawnApplications").value(0))
                .andExpect(jsonPath("$.applicationStatusCounts.length()").value(ApplicationStatus.values().length))
                .andExpect(jsonPath("$.applicationStatusCounts[?(@.status == 'PLANNED')].count").value(0))
                .andExpect(jsonPath("$.upcomingDeadlines.length()").value(0))
                .andExpect(jsonPath("$.upcomingStages.length()").value(0))
                .andExpect(jsonPath("$.recentApplications.length()").value(0));
    }

    @Test
    void summarizesOnlyOwnedApplicationsAndCombinesActiveStatuses() throws Exception {
        JobPosting posting = posting(owner, ownerCompany, "Owner Posting", NOW.plusSeconds(3600));
        JobPosting otherPosting = posting(other, otherCompany, "Other Posting", NOW.plusSeconds(3600));
        application(owner, posting, ApplicationStatus.PLANNED);
        application(owner, posting, ApplicationStatus.APPLIED);
        application(owner, posting, ApplicationStatus.IN_PROGRESS);
        application(owner, posting, ApplicationStatus.IN_PROGRESS);
        application(owner, posting, ApplicationStatus.PASSED);
        application(owner, posting, ApplicationStatus.FAILED);
        application(owner, posting, ApplicationStatus.WITHDRAWN);
        application(other, otherPosting, ApplicationStatus.PASSED);
        long before = applicationRepository.count();

        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalApplications").value(7))
                .andExpect(jsonPath("$.summary.plannedApplications").value(1))
                .andExpect(jsonPath("$.summary.activeApplications").value(3))
                .andExpect(jsonPath("$.summary.passedApplications").value(1))
                .andExpect(jsonPath("$.summary.failedApplications").value(1))
                .andExpect(jsonPath("$.summary.withdrawnApplications").value(1))
                .andExpect(jsonPath("$.applicationStatusCounts[?(@.status == 'IN_PROGRESS')].count").value(2));

        org.assertj.core.api.Assertions.assertThat(applicationRepository.count()).isEqualTo(before);
    }

    @Test
    void returnsFiveNearestOwnedDeadlinesAndCalculatesApplicationExistenceOncePerPosting() throws Exception {
        JobPosting first = null;
        for (int day = 1; day <= 6; day++) {
            JobPosting saved = posting(owner, ownerCompany, "Future " + day, NOW.plusSeconds(day * 86_400L));
            if (day == 1) first = saved;
        }
        posting(owner, ownerCompany, "Past", NOW.minusSeconds(1));
        posting(other, otherCompany, "Other Future", NOW.plusSeconds(60));
        application(owner, first, ApplicationStatus.PLANNED);
        application(owner, first, ApplicationStatus.APPLIED);

        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upcomingDeadlines.length()").value(5))
                .andExpect(jsonPath("$.upcomingDeadlines[0].title").value("Future 1"))
                .andExpect(jsonPath("$.upcomingDeadlines[0].companyName").value("Owner Corp"))
                .andExpect(jsonPath("$.upcomingDeadlines[0].position").value("Backend"))
                .andExpect(jsonPath("$.upcomingDeadlines[0].applicationExists").value(true))
                .andExpect(jsonPath("$.upcomingDeadlines[1].title").value("Future 2"))
                .andExpect(jsonPath("$.upcomingDeadlines[1].applicationExists").value(false))
                .andExpect(jsonPath("$.upcomingDeadlines[4].title").value("Future 5"));
    }

    @Test
    void returnsFiveNearestEligibleOwnedStagesWithContext() throws Exception {
        JobPosting posting = posting(owner, ownerCompany, "Stage Posting", NOW.plusSeconds(86_400));
        Application application = application(owner, posting, ApplicationStatus.IN_PROGRESS);
        for (int hour = 1; hour <= 6; hour++) {
            stage(application, "Stage " + hour, hour, NOW.plusSeconds(hour * 3600L), StageStatus.PENDING);
        }
        stage(application, "No schedule", 10, null, StageStatus.PENDING);
        stage(application, "Past", 11, NOW.minusSeconds(1), StageStatus.PENDING);
        stage(application, "Failed", 12, NOW.plusSeconds(60), StageStatus.FAILED);
        stage(application, "Skipped", 13, NOW.plusSeconds(60), StageStatus.SKIPPED);

        JobPosting otherPosting = posting(other, otherCompany, "Other Stage Posting", NOW.plusSeconds(86_400));
        Application otherApplication = application(other, otherPosting, ApplicationStatus.IN_PROGRESS);
        stage(otherApplication, "Other Stage", 1, NOW.plusSeconds(30), StageStatus.PENDING);

        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.upcomingStages.length()").value(5))
                .andExpect(jsonPath("$.upcomingStages[0].stageName").value("Stage 1"))
                .andExpect(jsonPath("$.upcomingStages[0].stageStatus").value("PENDING"))
                .andExpect(jsonPath("$.upcomingStages[0].companyName").value("Owner Corp"))
                .andExpect(jsonPath("$.upcomingStages[0].jobPostingTitle").value("Stage Posting"))
                .andExpect(jsonPath("$.upcomingStages[0].position").value("Backend"))
                .andExpect(jsonPath("$.upcomingStages[4].stageName").value("Stage 5"));
    }

    @Test
    void returnsFiveMostRecentlyUpdatedOwnedApplications() throws Exception {
        JobPosting posting = posting(owner, ownerCompany, "Recent Posting", NOW.plusSeconds(86_400));
        for (int index = 1; index <= 6; index++) {
            Application saved = application(owner, posting, ApplicationStatus.APPLIED);
            applicationRepository.flush();
            jdbcTemplate.update("update applications set updated_at = ? where id = ?",
                    Timestamp.from(NOW.minusSeconds(index * 60L)), saved.getId().toString());
        }
        JobPosting otherPosting = posting(other, otherCompany, "Other Recent", NOW.plusSeconds(86_400));
        Application otherApplication = application(other, otherPosting, ApplicationStatus.APPLIED);
        applicationRepository.flush();
        jdbcTemplate.update("update applications set updated_at = ? where id = ?",
                Timestamp.from(NOW.plusSeconds(60)), otherApplication.getId().toString());
        entityManager.clear();

        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recentApplications.length()").value(5))
                .andExpect(jsonPath("$.recentApplications[0].companyName").value("Owner Corp"))
                .andExpect(jsonPath("$.recentApplications[0].jobPostingTitle").value("Recent Posting"))
                .andExpect(jsonPath("$.recentApplications[0].position").value("Backend"))
                .andExpect(jsonPath("$.recentApplications[0].applicationYear").value(2026))
                .andExpect(jsonPath("$.recentApplications[0].half").value("SECOND_HALF"))
                .andExpect(jsonPath("$.recentApplications[0].employmentType").value("FULL_TIME"))
                .andExpect(jsonPath("$.recentApplications[0].status").value("APPLIED"));
    }

    @Test
    void rejectsUnauthenticatedDashboardRequest() throws Exception {
        mockMvc.perform(get("/api/v1/dashboard"))
                .andExpect(status().isUnauthorized());
    }

    private JobPosting posting(User user, Company company, String title, Instant deadline) {
        return jobPostingRepository.save(JobPosting.create(
                user, company, title, "Backend", null, deadline, null, null));
    }

    private Application application(User user, JobPosting posting, ApplicationStatus status) {
        return applicationRepository.save(Application.create(
                user, posting, 2026, ApplicationHalf.SECOND_HALF,
                EmploymentType.FULL_TIME, null, status, null));
    }

    private RecruitmentStage stage(Application application, String name, int sequence,
                                   Instant scheduledAt, StageStatus status) {
        return recruitmentStageRepository.save(RecruitmentStage.create(
                application, name, sequence, scheduledAt, null, status, null));
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock fixedDashboardClock() {
            return Clock.fixed(NOW, ZoneOffset.UTC);
        }
    }
}
