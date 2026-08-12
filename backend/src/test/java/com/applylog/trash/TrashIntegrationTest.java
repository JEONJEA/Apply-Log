package com.applylog.trash;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.ByteArrayInputStream;
import java.sql.Timestamp;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.time.Clock;
import java.time.ZoneOffset;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

import com.applylog.application.Application;
import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationRepository;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import com.applylog.auth.UserPrincipal;
import com.applylog.company.Company;
import com.applylog.company.CompanyRepository;
import com.applylog.coverletter.AnswerStatus;
import com.applylog.coverletter.CoverLetterAnswer;
import com.applylog.coverletter.CoverLetterAnswerRepository;
import com.applylog.coverletter.CoverLetterQuestion;
import com.applylog.coverletter.CoverLetterQuestionRepository;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.jobpostingattachment.JobPostingAttachment;
import com.applylog.jobpostingattachment.JobPostingAttachmentRepository;
import com.applylog.jobpostingattachment.JobPostingAttachmentType;
import com.applylog.recruitment.RecruitmentStage;
import com.applylog.recruitment.RecruitmentStageRepository;
import com.applylog.recruitment.StageStatus;
import com.applylog.storage.FileStorage;
import com.applylog.storage.FileStorageException;
import com.applylog.storage.FileStorageProperties;
import com.applylog.submissionfile.SubmissionFile;
import com.applylog.submissionfile.SubmissionFileRepository;
import com.applylog.submissionfile.SubmissionFileType;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
@Import(TrashIntegrationTest.FixedClockConfig.class)
class TrashIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired UserRepository users;
    @Autowired CompanyRepository companies;
    @Autowired JobPostingRepository postings;
    @Autowired ApplicationRepository applications;
    @Autowired RecruitmentStageRepository stages;
    @Autowired CoverLetterQuestionRepository questions;
    @Autowired CoverLetterAnswerRepository answers;
    @Autowired SubmissionFileRepository submissionFiles;
    @Autowired JobPostingAttachmentRepository attachments;
    @Autowired TrashDeletionGroupRepository groups;
    @Autowired TrashPurgeProcessor purgeProcessor;
    @Autowired TrashPurgeScheduler purgeScheduler;
    @Autowired FileStorage storage;
    @Autowired FileStorageProperties storageProperties;
    @Autowired TrashService trashService;
    @Autowired Clock clock;

    private User owner;
    private User other;

    @BeforeEach
    void setUp() {
        for (String table : List.of("application_assets", "application_documents", "cover_letter_answers", "cover_letter_questions", "recruitment_stages",
                "submission_files", "applications", "job_posting_attachments", "job_postings", "companies",
                "trash_deletion_groups", "users")) jdbc.update("delete from " + table);
        owner = users.save(User.createSocial("trash-owner@example.com", "Owner", null));
        other = users.save(User.createSocial("trash-other@example.com", "Other", null));
    }

    @Test
    void previewsTrashesHidesAndRestoresWholeCompanyGroupWhileKeepingFiles() throws Exception {
        Fixture fixture = createFixture(owner, "복구기업", true);

        mockMvc.perform(get("/api/v1/companies/{id}/deletion-preview", fixture.company().getId()).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobPostingCount").value(1))
                .andExpect(jsonPath("$.applicationCount").value(1))
                .andExpect(jsonPath("$.recruitmentStageCount").value(1))
                .andExpect(jsonPath("$.coverLetterQuestionCount").value(1))
                .andExpect(jsonPath("$.coverLetterAnswerCount").value(1))
                .andExpect(jsonPath("$.submissionFileCount").value(1))
                .andExpect(jsonPath("$.jobPostingAttachmentCount").value(1))
                .andExpect(jsonPath("$.retentionDays").value(30));
        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.summary.totalApplications").value(1));
        mockMvc.perform(get("/api/v1/applications").param("year", "2026").param("status", "APPLIED").with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(1));
        mockMvc.perform(get("/api/v1/companies/{id}/deletion-preview", fixture.company().getId()).with(auth(other)))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/companies/{id}/trash", fixture.company().getId()).with(auth(other))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"confirmationName\":\"복구기업\"}"))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/companies/{id}/trash", fixture.company().getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"confirmationName\":\"다른 이름\"}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("confirmationName"));

        MvcResult trashed = mockMvc.perform(post("/api/v1/companies/{id}/trash", fixture.company().getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"confirmationName\":\"  복구기업  \"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.retentionDays").value(30)).andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(trashed.getResponse().getContentAsByteArray())
                .get("deletionGroupId").asText());
        JsonNode trashBody = objectMapper.readTree(trashed.getResponse().getContentAsByteArray());
        assertThat(Instant.parse(trashBody.get("deletedAt").asText())).isEqualTo(clock.instant());
        assertThat(Instant.parse(trashBody.get("purgeAt").asText())).isEqualTo(clock.instant().plusSeconds(30L * 86_400));
        mockMvc.perform(post("/api/v1/companies/{id}/trash", fixture.company().getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"confirmationName\":\"복구기업\"}"))
                .andExpect(status().isNotFound());

        for (String table : List.of("companies", "job_postings", "applications", "recruitment_stages",
                "cover_letter_questions", "cover_letter_answers", "submission_files", "job_posting_attachments")) {
            Object storedGroup = jdbc.queryForObject("select deletion_group_id from " + table + " where deletion_group_id is not null",
                    (rs, rowNum) -> rs.getObject(1));
            assertThat(storedGroup.toString()).isEqualToIgnoringCase(groupId.toString());
        }
        assertThat(storage.load(fixture.submissionKey()).size()).isPositive();
        assertThat(storage.load(fixture.attachmentKey()).size()).isPositive();

        mockMvc.perform(get("/api/v1/companies/{id}", fixture.company().getId()).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/job-postings/{id}", fixture.posting().getId()).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{id}", fixture.application().getId()).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{id}/stages", fixture.application().getId()).with(auth(owner)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{id}/cover-letter/questions", fixture.application().getId()).with(auth(owner)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{applicationId}/files/{fileId}/download",
                fixture.application().getId(), fixture.submissionId()).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                fixture.posting().getId(), fixture.attachmentId()).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/dashboard").with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.summary.totalApplications").value(0));
        mockMvc.perform(get("/api/v1/applications").param("year", "2026").param("status", "APPLIED").with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.content.length()").value(0));
        mockMvc.perform(get("/api/v1/trash/companies").with(auth(other))).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/trash/companies").with(auth(owner))).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].deletionGroupId").value(groupId.toString()))
                .andExpect(jsonPath("$[0].fileCount").value(2));
        mockMvc.perform(get("/api/v1/trash/companies/{id}", groupId).with(auth(other))).andExpect(status().isNotFound());

        mockMvc.perform(post("/api/v1/trash/companies/{id}/restore", groupId).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.message").value("삭제한 항목과 관련 데이터가 복구되었습니다."));
        mockMvc.perform(get("/api/v1/companies/{id}", fixture.company().getId()).with(auth(owner))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/applications/{applicationId}/files/{fileId}/download",
                fixture.application().getId(), fixture.submissionId()).with(auth(owner))).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/applications/{id}/stages", fixture.application().getId()).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/v1/applications/{id}/cover-letter/questions", fixture.application().getId()).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(1));
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                fixture.posting().getId(), fixture.attachmentId()).with(auth(owner))).andExpect(status().isOk());
        assertThat(submissionFiles.findById(fixture.submissionId()).orElseThrow().getStorageKey()).isEqualTo(fixture.submissionKey());
        mockMvc.perform(post("/api/v1/trash/companies/{id}/restore", groupId).with(auth(owner))).andExpect(status().isConflict());
    }

    @Test
    void previewIncludesZeroCountsForCompanyWithoutChildren() throws Exception {
        Company company = companies.save(Company.create(owner, "빈 기업", null));
        mockMvc.perform(get("/api/v1/companies/{id}/deletion-preview", company.getId()).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobPostingCount").value(0))
                .andExpect(jsonPath("$.applicationCount").value(0))
                .andExpect(jsonPath("$.recruitmentStageCount").value(0))
                .andExpect(jsonPath("$.coverLetterQuestionCount").value(0))
                .andExpect(jsonPath("$.coverLetterAnswerCount").value(0))
                .andExpect(jsonPath("$.submissionFileCount").value(0))
                .andExpect(jsonPath("$.jobPostingAttachmentCount").value(0));
    }

    @Test
    void purgesExpiredGroupFilesAndRowsButNotBeforePurgeAt() throws Exception {
        Fixture fixture = createFixture(owner, "만료기업", true);
        MvcResult result = mockMvc.perform(post("/api/v1/companies/{id}/trash", fixture.company().getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"confirmationName\":\"만료기업\"}"))
                .andExpect(status().isOk()).andReturn();
        UUID groupId = UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("deletionGroupId").asText());

        purgeProcessor.purge(groupId);
        assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isOne();

        jdbc.update("update trash_deletion_groups set purge_at=? where id=?", Timestamp.from(clock.instant().minusSeconds(1)), groupId);
        mockMvc.perform(post("/api/v1/trash/companies/{id}/restore", groupId).with(auth(owner)))
                .andExpect(status().isConflict());
        purgeProcessor.purge(groupId);
        assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isZero();
        assertThat(groups.findById(groupId).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGED);
        assertThatThrownBy(() -> storage.load(fixture.submissionKey())).isInstanceOf(FileStorageException.class);
        assertThatThrownBy(() -> storage.load(fixture.attachmentKey())).isInstanceOf(FileStorageException.class);
    }

    @Test
    void refusesPartialRestoreWhenFileIsMissing() throws Exception {
        Fixture fixture = createFixture(owner, "파일누락기업", true);
        UUID groupId = trash(fixture.company(), owner);
        storage.deleteIfExists(fixture.submissionKey());

        mockMvc.perform(post("/api/v1/trash/companies/{id}/restore", groupId).with(auth(owner)))
                .andExpect(status().isConflict());
        assertThat(groups.findById(groupId).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.TRASHED);
        assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isOne();
    }

    @Test
    void keepsDatabaseOnFileDeleteFailureAndRetriesFailedGroup() throws Exception {
        Fixture fixture = createFixture(owner, "재시도기업", true);
        UUID groupId = trash(fixture.company(), owner);
        jdbc.update("update trash_deletion_groups set purge_at=? where id=?", Timestamp.from(clock.instant().minusSeconds(1)), groupId);

        Path blockingDirectory = Path.of(storageProperties.root()).toAbsolutePath().normalize().resolve(fixture.submissionKey());
        Files.delete(blockingDirectory);
        Files.createDirectories(blockingDirectory);
        Path blocker = blockingDirectory.resolve("cannot-delete");
        Files.writeString(blocker, "block");

        purgeProcessor.purge(groupId);
        assertThat(groups.findById(groupId).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGE_FAILED);
        assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isOne();

        Files.delete(blocker);
        Files.delete(blockingDirectory);
        purgeProcessor.purge(groupId);
        assertThat(groups.findById(groupId).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGED);
        assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isZero();
    }

    @Test
    void schedulerRecordsDatabaseDeleteFailureAndRetriesTheSameGroup() throws Exception {
        Fixture fixture = createFixture(owner, "DB재시도기업", false);
        UUID groupId = trash(fixture.company(), owner);
        jdbc.update("update trash_deletion_groups set purge_at=? where id=?",
                Timestamp.from(clock.instant().minusSeconds(1)), groupId);
        jdbc.execute("create table purge_blockers (id uuid primary key, company_id uuid not null, "
                + "constraint fk_purge_blocker_company foreign key (company_id) references companies(id))");
        try {
            jdbc.update("insert into purge_blockers (id, company_id) values (?, ?)", UUID.randomUUID(), fixture.company().getId());

            purgeScheduler.purgeExpiredGroups();

            TrashDeletionGroup failed = groups.findById(groupId).orElseThrow();
            assertThat(failed.getStatus()).isEqualTo(TrashGroupStatus.PURGE_FAILED);
            assertThat(failed.getLastError()).isNotBlank();
            assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isOne();

            jdbc.update("delete from purge_blockers where company_id=?", fixture.company().getId());
            purgeScheduler.purgeExpiredGroups();

            assertThat(groups.findById(groupId).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGED);
            assertThat(jdbc.queryForObject("select count(*) from companies where deletion_group_id=?", Long.class, groupId)).isZero();
        } finally {
            jdbc.execute("drop table if exists purge_blockers");
        }
    }

    @Test
    void serializesDuplicateTrashAndRestoreRequests() throws Exception {
        Fixture fixture = createFixture(owner, "동시요청기업", false);
        List<String> trashResults = race(() -> {
            try {
                trashService.moveToTrash(owner.getId(), fixture.company().getId(), fixture.company().getName());
                return "SUCCESS";
            } catch (RuntimeException exception) {
                return exception.getClass().getSimpleName();
            }
        });
        assertThat(trashResults).containsExactlyInAnyOrder("SUCCESS", "ResourceNotFoundException");
        assertThat(groups.findAllByUserIdAndStatusOrderByDeletedAtDesc(owner.getId(), TrashGroupStatus.TRASHED)).hasSize(1);

        UUID groupId = groups.findAllByUserIdAndStatusOrderByDeletedAtDesc(owner.getId(), TrashGroupStatus.TRASHED).getFirst().getId();
        List<String> restoreResults = race(() -> {
            try {
                trashService.restore(owner.getId(), groupId);
                return "SUCCESS";
            } catch (RuntimeException exception) {
                return exception.getClass().getSimpleName();
            }
        });
        assertThat(restoreResults).containsExactlyInAnyOrder("SUCCESS", "ResourceConflictException");
        assertThat(companies.findByIdAndUserId(fixture.company().getId(), owner.getId())).isPresent();
    }

    @Test
    void serializesConcurrentPurgeWorkersAndPurgeAgainstRestore() throws Exception {
        Fixture first = createFixture(owner, "중복스케줄기업", true);
        UUID firstGroup = trash(first.company(), owner);
        jdbc.update("update trash_deletion_groups set purge_at=? where id=?", Timestamp.from(clock.instant().minusSeconds(1)), firstGroup);
        List<String> purgeResults = race(() -> {
            purgeProcessor.purge(firstGroup);
            return "DONE";
        });
        assertThat(purgeResults).containsOnly("DONE");
        assertThat(groups.findById(firstGroup).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGED);

        Fixture second = createFixture(owner, "복구경쟁기업", false);
        UUID secondGroup = trash(second.company(), owner);
        jdbc.update("update trash_deletion_groups set purge_at=? where id=?", Timestamp.from(clock.instant().minusSeconds(1)), secondGroup);
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Future<String> restore = executor.submit(() -> {
                start.await();
                try { trashService.restore(owner.getId(), secondGroup); return "RESTORED"; }
                catch (RuntimeException exception) { return exception.getClass().getSimpleName(); }
            });
            Future<String> purge = executor.submit(() -> {
                start.await();
                purgeProcessor.purge(secondGroup);
                return "PURGED";
            });
            start.countDown();
            assertThat(List.of(restore.get(10, TimeUnit.SECONDS), purge.get(10, TimeUnit.SECONDS)))
                    .containsExactlyInAnyOrder("ResourceConflictException", "PURGED");
        }
        assertThat(groups.findById(secondGroup).orElseThrow().getStatus()).isEqualTo(TrashGroupStatus.PURGED);
    }

    private List<String> race(Callable<String> action) throws Exception {
        CountDownLatch start = new CountDownLatch(1);
        try (var executor = Executors.newFixedThreadPool(2)) {
            Future<String> first = executor.submit(() -> { start.await(); return action.call(); });
            Future<String> second = executor.submit(() -> { start.await(); return action.call(); });
            start.countDown();
            return List.of(first.get(10, TimeUnit.SECONDS), second.get(10, TimeUnit.SECONDS));
        }
    }

    private UUID trash(Company company, User user) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/companies/{id}/trash", company.getId()).with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(java.util.Map.of("confirmationName", company.getName()))))
                .andExpect(status().isOk()).andReturn();
        return UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("deletionGroupId").asText());
    }

    private Fixture createFixture(User user, String companyName, boolean withFiles) {
        Company company = companies.save(Company.create(user, companyName, null));
        JobPosting posting = postings.save(JobPosting.create(user, company, "공고", "개발", null, null, null, null));
        Application application = applications.save(Application.create(user, posting, 2026, ApplicationHalf.SECOND_HALF,
                EmploymentType.FULL_TIME, null, ApplicationStatus.APPLIED, null));
        stages.save(RecruitmentStage.create(application, "면접", 1, null, null, StageStatus.PENDING, null));
        CoverLetterQuestion question = questions.save(CoverLetterQuestion.create(application, "지원 동기", 1, 1000));
        CoverLetterAnswer answer = CoverLetterAnswer.create(question, "답변", AnswerStatus.DRAFT);
        question.attachAnswer(answer);
        answers.save(answer);

        UUID submissionId = UUID.randomUUID();
        UUID attachmentId = UUID.randomUUID();
        String submissionKey = "submission/" + submissionId + ".txt";
        String attachmentKey = "attachment/" + attachmentId + ".txt";
        if (withFiles) {
            storage.store(submissionKey, new ByteArrayInputStream("resume".getBytes()));
            storage.store(attachmentKey, new ByteArrayInputStream("posting".getBytes()));
            submissionFiles.save(SubmissionFile.create(submissionId, application, SubmissionFileType.OTHER,
                    "resume.txt", submissionKey, "text/plain", 6, null));
            attachments.save(JobPostingAttachment.create(attachmentId, posting, JobPostingAttachmentType.OTHER,
                    "posting.txt", attachmentKey, "text/plain", 7, null));
        }
        return new Fixture(company, posting, application, submissionId, attachmentId, submissionKey, attachmentKey);
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }

    private record Fixture(Company company, JobPosting posting, Application application,
                           UUID submissionId, UUID attachmentId, String submissionKey, String attachmentKey) {}

    @TestConfiguration
    static class FixedClockConfig {
        @Bean
        @Primary
        Clock trashTestClock() {
            return Clock.fixed(Instant.parse("2026-07-28T06:00:00Z"), ZoneOffset.UTC);
        }
    }
}
