package com.applylog.recruitment;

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

import com.applylog.application.ApplicationRepository;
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
class RecruitmentStageIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired RecruitmentStageRepository stageRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired UserRepository userRepository;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;
    private UUID firstApplicationId;
    private UUID secondApplicationId;
    private UUID otherApplicationId;

    @BeforeEach
    void setUp() throws Exception {
        for (String table : List.of("trash_deletion_groups", "application_assets", "application_documents",
                "cover_letter_answers", "cover_letter_questions", "recruitment_stages", "submission_files",
                "applications", "job_posting_attachments", "job_postings", "companies", "users")) {
            jdbc.update("delete from " + table);
        }
        stageRepository.deleteAll();
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();

        owner = userRepository.save(User.createSocial("stage-owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("stage-other@example.com", "Other", null));
        UUID ownerCompany = createCompany(owner, "Owner Corp");
        UUID otherCompany = createCompany(other, "Other Corp");
        UUID firstPosting = createPosting(owner, ownerCompany, "Backend", "Backend");
        UUID secondPosting = createPosting(owner, ownerCompany, "Frontend", "Frontend");
        UUID otherPosting = createPosting(other, otherCompany, "Other", "Backend");
        firstApplicationId = createApplication(owner, firstPosting, "APPLIED");
        secondApplicationId = createApplication(owner, secondPosting, "PLANNED");
        otherApplicationId = createApplication(other, otherPosting, "IN_PROGRESS");
    }

    @Test
    void createsStageWithTrimmedNameAndOptionalDatesInAnyOrder() throws Exception {
        mockMvc.perform(post(stages(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("  1차 면접  ", 1, "PENDING",
                                "2026-08-10T10:00:00+09:00", "2026-08-09T10:00:00+09:00", "메모")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationId").value(firstApplicationId.toString()))
                .andExpect(jsonPath("$.name").value("1차 면접"))
                .andExpect(jsonPath("$.sequence").value(1))
                .andExpect(jsonPath("$.scheduledAt").value("2026-08-10T01:00:00Z"))
                .andExpect(jsonPath("$.completedAt").value("2026-08-09T01:00:00Z"))
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.createdAt").exists())
                .andExpect(jsonPath("$.updatedAt").exists());
    }

    @Test
    void rejectsBlankNameAndSequenceBelowOne() throws Exception {
        mockMvc.perform(post(stages(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("   ", 1, "PENDING", null, null, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("name"));

        mockMvc.perform(post(stages(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("서류", 0, "PENDING", null, null, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("sequence"));
    }

    @Test
    void rejectsDuplicateSequenceOnlyWithinSameApplication() throws Exception {
        createStage(owner, firstApplicationId, "서류", 1, "PENDING");

        mockMvc.perform(post(stages(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("면접", 1, "PENDING", null, null, null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"))
                .andExpect(jsonPath("$.message").value("같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다."));

        mockMvc.perform(post(stages(secondApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("서류", 1, "PENDING", null, null, null)))
                .andExpect(status().isCreated());
    }

    @Test
    void listsBySequenceAndEnforcesNestedApplicationRelationship() throws Exception {
        UUID third = createStage(owner, firstApplicationId, "최종", 3, "PENDING");
        UUID first = createStage(owner, firstApplicationId, "서류", 1, "PASSED");
        UUID secondApplicationStage = createStage(owner, secondApplicationId, "다른 지원", 2, "PENDING");

        mockMvc.perform(get(stages(firstApplicationId)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(first.toString()))
                .andExpect(jsonPath("$[1].id").value(third.toString()));

        mockMvc.perform(get(stage(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("서류"));
        mockMvc.perform(get(stage(firstApplicationId, secondApplicationStage)).with(auth(owner)))
                .andExpect(status().isNotFound());
    }

    @Test
    void updatesFieldsAndSequenceButDoesNotSynchronizeApplicationStatus() throws Exception {
        UUID first = createStage(owner, firstApplicationId, "서류", 1, "PENDING");
        createStage(owner, firstApplicationId, "면접", 2, "PENDING");

        mockMvc.perform(patch(stage(firstApplicationId, first)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"  코딩 테스트  \",\"sequence\":3,\"status\":\"FAILED\","
                                + "\"scheduledAt\":null,\"completedAt\":\"2026-08-01T12:00:00+09:00\",\"memo\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("코딩 테스트"))
                .andExpect(jsonPath("$.sequence").value(3))
                .andExpect(jsonPath("$.status").value("FAILED"))
                .andExpect(jsonPath("$.scheduledAt").doesNotExist())
                .andExpect(jsonPath("$.completedAt").value("2026-08-01T03:00:00Z"))
                .andExpect(jsonPath("$.memo").doesNotExist());

        mockMvc.perform(get("/api/v1/applications/{id}", firstApplicationId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("APPLIED"));

        mockMvc.perform(patch("/api/v1/applications/{id}", firstApplicationId).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PASSED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get(stage(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("FAILED"));

        mockMvc.perform(patch(stage(firstApplicationId, first)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"sequence\":2}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다."));
    }

    @Test
    void deletesOnlySelectedStageWithoutReorderingRemainingStages() throws Exception {
        UUID first = createStage(owner, firstApplicationId, "서류", 1, "PASSED");
        UUID third = createStage(owner, firstApplicationId, "최종", 3, "PENDING");

        mockMvc.perform(delete(stage(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get(stages(firstApplicationId)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].id").value(third.toString()))
                .andExpect(jsonPath("$[0].sequence").value(3));
    }

    @Test
    void hidesOtherUsersApplicationAndStagesForEveryOperation() throws Exception {
        UUID otherStage = createStage(other, otherApplicationId, "다른 사용자 단계", 1, "PENDING");

        mockMvc.perform(get(stages(otherApplicationId)).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(post(stages(otherApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody("침범", 2, "PENDING", null, null, null)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(stage(otherApplicationId, otherStage)).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(patch(stage(otherApplicationId, otherStage)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"status\":\"PASSED\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete(stage(otherApplicationId, otherStage)).with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void deletingApplicationMovesItsStagesToTrash() throws Exception {
        UUID stageId = createStage(owner, firstApplicationId, "서류", 1, "PENDING");
        mockMvc.perform(delete("/api/v1/applications/{id}", firstApplicationId).with(auth(owner)))
                .andExpect(status().isNoContent());

        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "select count(*) from recruitment_stages where id=? and deletion_group_id is not null", Long.class, stageId)).isOne();
    }

    private UUID createCompany(User user, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/companies").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createPosting(User user, UUID companyId, String title, String position) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/job-postings").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyId", companyId,
                                "title", title,
                                "position", position,
                                "recruitmentDeadlineAt", "2026-12-31T09:00:00Z"))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createApplication(User user, UUID postingId, String statusValue) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/applications").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobPostingId", postingId,
                                "applicationYear", 2026,
                                "half", "FIRST_HALF",
                                "employmentType", "FULL_TIME",
                                "status", statusValue))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createStage(User user, UUID applicationId, String name, int sequence, String statusValue)
            throws Exception {
        MvcResult result = mockMvc.perform(post(stages(applicationId)).with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(stageBody(name, sequence, statusValue, null, null, null)))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private String stageBody(String name, int sequence, String statusValue,
                             String scheduledAt, String completedAt, String memo) throws Exception {
        var node = objectMapper.createObjectNode()
                .put("name", name)
                .put("sequence", sequence)
                .put("status", statusValue);
        if (scheduledAt != null) node.put("scheduledAt", scheduledAt);
        if (completedAt != null) node.put("completedAt", completedAt);
        if (memo != null) node.put("memo", memo);
        return objectMapper.writeValueAsString(node);
    }

    private UUID idFrom(MvcResult result) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return UUID.fromString(body.get("id").asText());
    }

    private String stages(UUID applicationId) {
        return "/api/v1/applications/" + applicationId + "/stages";
    }

    private String stage(UUID applicationId, UUID stageId) {
        return stages(applicationId) + "/" + stageId;
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
