package com.applylog.application;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.company.CompanyRepository;
import com.applylog.jobposting.JobPostingRepository;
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
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
class ApplicationIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired UserRepository userRepository;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;
    private UUID firstCompanyId;
    private UUID secondCompanyId;
    private UUID otherCompanyId;
    private UUID firstPostingId;
    private UUID secondPostingId;
    private UUID otherPostingId;

    @BeforeEach
    void setUp() throws Exception {
        for (String table : List.of("application_assets", "application_documents", "cover_letter_answers",
                "cover_letter_questions", "recruitment_stages", "submission_files", "applications",
                "job_posting_attachments", "job_postings", "companies", "trash_deletion_groups")) {
            jdbc.update("delete from " + table);
        }
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();
        owner = userRepository.save(User.createSocial("owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("other@example.com", "Other", null));
        firstCompanyId = createCompany(owner, "Apply Corp");
        secondCompanyId = createCompany(owner, "Second Company");
        otherCompanyId = createCompany(other, "Other Corp");
        firstPostingId = createPosting(owner, firstCompanyId, "Backend Engineer", "Backend");
        secondPostingId = createPosting(owner, secondCompanyId, "Frontend Engineer", "Frontend");
        otherPostingId = createPosting(other, otherCompanyId, "Other Engineer", "Backend");
    }

    @Test
    void createsApplicationAndConvertsAppliedAtToUtc() throws Exception {
        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(firstPostingId, 2025, "FIRST_HALF", "FULL_TIME",
                                "APPLIED", "2026-03-03T09:30:00+09:00", "메모")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.jobPosting.id").value(firstPostingId.toString()))
                .andExpect(jsonPath("$.jobPosting.companyName").value("Apply Corp"))
                .andExpect(jsonPath("$.applicationYear").value(2025))
                .andExpect(jsonPath("$.appliedAt").value("2026-03-03T00:30:00Z"))
                .andExpect(jsonPath("$.memo").value("메모"));
    }

    @Test
    void createsTemporaryApplicationWithoutCompanyOrPosting() throws Exception {
        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"temporaryTitle\":\"  기업 미정 전형 기록  \"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.temporaryTitle").value("기업 미정 전형 기록"))
                .andExpect(jsonPath("$.jobPosting").doesNotExist())
                .andExpect(jsonPath("$.applicationYear").doesNotExist())
                .andExpect(jsonPath("$.status").doesNotExist());
    }

    @Test
    void usesDefaultPageTitleWhenTitleIsOmitted() throws Exception {
        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.pageTitle").value("제목 없음"));
    }

    @Test
    void allowsMultipleApplicationsForSamePostingAndOptionalAppliedAt() throws Exception {
        createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "PLANNED", null, null);
        createApplication(owner, firstPostingId, 2026, "SECOND_HALF", "INTERN", "APPLIED", null, null);

        mockMvc.perform(get("/api/v1/applications").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void listsPartialRecordsAndOnlyTheClosestEligibleFutureStage() throws Exception {
        UUID applicationId = createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED", null, null);
        UUID otherApplicationId = createApplication(other, otherPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED", null, null);

        createStage(owner, applicationId, "지난 전형", 1, "2020-01-01T00:00:00Z", "PENDING");
        createStage(owner, applicationId, "제외된 실패 전형", 2, "2099-01-01T00:00:00Z", "FAILED");
        createStage(owner, applicationId, "가까운 면접", 3, "2099-02-01T00:00:00Z", "PENDING");
        createStage(owner, applicationId, "나중 면접", 4, "2099-03-01T00:00:00Z", "IN_PROGRESS");
        createStage(other, otherApplicationId, "다른 사용자 전형", 1, "2099-01-01T00:00:00Z", "PENDING");

        mockMvc.perform(get("/api/v1/applications").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].recruitmentStartAt").doesNotExist())
                .andExpect(jsonPath("$.content[0].nextStage.name").value("가까운 면접"))
                .andExpect(jsonPath("$.content[0].nextStage.status").value("PENDING"));

        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"temporaryTitle\":\"기업 미정 기록\"}"))
                .andExpect(status().isCreated());
        mockMvc.perform(get("/api/v1/applications").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].jobPostingTitle").doesNotExist());
    }

    @Test
    void rejectsOtherUsersPostingAndInvalidInput() throws Exception {
        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(otherPostingId, 2026, "FIRST_HALF", "FULL_TIME",
                                "PLANNED", null, null)))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));

        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(firstPostingId, 26, "FIRST_HALF", "FULL_TIME",
                                "PLANNED", null, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));

        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"jobPostingId\":\"" + firstPostingId + "\",\"applicationYear\":2026}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationYear").value(2026))
                .andExpect(jsonPath("$.half").doesNotExist())
                .andExpect(jsonPath("$.employmentType").doesNotExist())
                .andExpect(jsonPath("$.status").doesNotExist());

        mockMvc.perform(post("/api/v1/applications").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(firstPostingId, 2026, "INVALID", "FULL_TIME",
                                "PLANNED", null, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }

    @Test
    void filtersOwnedApplicationsWithRepeatedEnumParametersAndOmitsMemoFromSummary() throws Exception {
        createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED",
                "2026-02-01T00:00:00Z", "summary-secret");
        createApplication(owner, secondPostingId, 2026, "SECOND_HALF", "INTERN", "IN_PROGRESS",
                null, null);
        createApplication(owner, secondPostingId, 2025, "FIRST_HALF", "PART_TIME", "FAILED",
                null, null);
        createApplication(other, otherPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED",
                null, null);

        mockMvc.perform(get("/api/v1/applications").with(auth(owner))
                        .param("year", "2026")
                        .param("status", "APPLIED", "IN_PROGRESS")
                        .param("employmentType", "FULL_TIME", "INTERN"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].memo").doesNotExist());

        mockMvc.perform(get("/api/v1/applications").with(auth(owner))
                        .param("year", "2026")
                        .param("half", "FIRST_HALF")
                        .param("companyName", "apply")
                        .param("position", "back")
                        .param("status", "APPLIED")
                        .param("employmentType", "FULL_TIME"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].companyName").value("Apply Corp"))
                .andExpect(jsonPath("$.content[0].position").value("Backend"));
    }

    @Test
    void usesUpdatedAtDescendingByDefaultAndValidatesPaginationAndSort() throws Exception {
        UUID olderId = createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "PLANNED", null, null);
        UUID newerId = createApplication(owner, secondPostingId, 2026, "SECOND_HALF", "INTERN", "APPLIED", null, null);
        Thread.sleep(10);
        mockMvc.perform(patch("/api/v1/applications/{id}", olderId).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"memo\":\"updated\"}"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/applications").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content[0].id").value(olderId.toString()))
                .andExpect(jsonPath("$.content[1].id").value(newerId.toString()));
        mockMvc.perform(get("/api/v1/applications").with(auth(owner)).param("size", "101"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/v1/applications").with(auth(owner)).param("sort", "memo,asc"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }

    @Test
    void getsUpdatesAndDeletesOwnedApplication() throws Exception {
        UUID id = createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "PLANNED", null, "before");

        mockMvc.perform(get("/api/v1/applications/{id}", id).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.jobPosting.title").value("Backend Engineer"));
        mockMvc.perform(patch("/api/v1/applications/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"applicationYear\":2027,\"half\":\"SECOND_HALF\","
                                + "\"employmentType\":\"CONTRACT\",\"status\":\"IN_PROGRESS\","
                                + "\"appliedAt\":\"2026-06-01T09:00:00+09:00\",\"memo\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.applicationYear").value(2027))
                .andExpect(jsonPath("$.half").value("SECOND_HALF"))
                .andExpect(jsonPath("$.employmentType").value("CONTRACT"))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.appliedAt").value("2026-06-01T00:00:00Z"))
                .andExpect(jsonPath("$.memo").doesNotExist());

        mockMvc.perform(delete("/api/v1/applications/{id}", id).with(auth(owner)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/applications/{id}", id).with(auth(owner)))
                .andExpect(status().isNotFound());
    }

    @Test
    void hidesOtherUsersApplicationForReadUpdateAndDelete() throws Exception {
        UUID id = createApplication(other, otherPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED", null, null);
        mockMvc.perform(get("/api/v1/applications/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/applications/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"FAILED\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/applications/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void keepsPostingProtectedWhileDeletedApplicationIsInTrash() throws Exception {
        UUID id = createApplication(owner, firstPostingId, 2026, "FIRST_HALF", "FULL_TIME", "APPLIED", null, null);
        mockMvc.perform(delete("/api/v1/job-postings/{id}", firstPostingId).with(auth(owner)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"))
                .andExpect(jsonPath("$.message").value("연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다."));

        mockMvc.perform(delete("/api/v1/applications/{id}", id).with(auth(owner))).andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/v1/job-postings/{id}", firstPostingId).with(auth(owner)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다."));
    }

    private UUID createCompany(User user, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/companies").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createPosting(User user, UUID companyId, String title, String position) throws Exception {
        String body = objectMapper.writeValueAsString(Map.of(
                "companyId", companyId,
                "title", title,
                "position", position,
                "recruitmentDeadlineAt", "2026-12-31T09:00:00Z"
        ));
        MvcResult result = mockMvc.perform(post("/api/v1/job-postings").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createApplication(User user, UUID postingId, int year, String half, String employmentType,
                                   String statusValue, String appliedAt, String memo) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/applications").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(postingId, year, half, employmentType, statusValue, appliedAt, memo)))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private String createBody(UUID postingId, int year, String half, String employmentType,
                              String statusValue, String appliedAt, String memo) throws Exception {
        var node = objectMapper.createObjectNode()
                .put("jobPostingId", postingId.toString())
                .put("applicationYear", year)
                .put("half", half)
                .put("employmentType", employmentType)
                .put("status", statusValue);
        if (appliedAt != null) node.put("appliedAt", appliedAt);
        if (memo != null) node.put("memo", memo);
        return objectMapper.writeValueAsString(node);
    }

    private void createStage(User user, UUID applicationId, String name, int sequence,
                             String scheduledAt, String statusValue) throws Exception {
        mockMvc.perform(post("/api/v1/applications/{applicationId}/stages", applicationId).with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "name", name, "sequence", sequence, "scheduledAt", scheduledAt, "status", statusValue))))
                .andExpect(status().isCreated());
    }

    private UUID idFrom(MvcResult result) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return UUID.fromString(body.get("id").asText());
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
