package com.applylog.coverletter;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.applylog.application.ApplicationRepository;
import com.applylog.auth.UserPrincipal;
import com.applylog.company.CompanyRepository;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.recruitment.RecruitmentStageRepository;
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
class CoverLetterIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired CoverLetterQuestionRepository questionRepository;
    @Autowired CoverLetterAnswerRepository answerRepository;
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
        answerRepository.deleteAll();
        questionRepository.deleteAll();
        stageRepository.deleteAll();
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();

        owner = userRepository.save(User.createSocial("cover-owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("cover-other@example.com", "Other", null));
        UUID ownerCompany = createCompany(owner, "Owner Corp");
        UUID otherCompany = createCompany(other, "Other Corp");
        UUID firstPosting = createPosting(owner, ownerCompany, "Backend");
        UUID secondPosting = createPosting(owner, ownerCompany, "Frontend");
        UUID otherPosting = createPosting(other, otherCompany, "Other");
        firstApplicationId = createApplication(owner, firstPosting);
        secondApplicationId = createApplication(owner, secondPosting);
        otherApplicationId = createApplication(other, otherPosting);
    }

    @Test
    void createsTrimmedQuestionWithOptionalLimitAndNoAnswer() throws Exception {
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(questionBody("  지원 동기를 작성해 주세요.  ", 1, 1_000)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.applicationId").value(firstApplicationId.toString()))
                .andExpect(jsonPath("$.content").value("지원 동기를 작성해 주세요."))
                .andExpect(jsonPath("$.sequence").value(1))
                .andExpect(jsonPath("$.characterLimit").value(1_000))
                .andExpect(jsonPath("$.answer").doesNotExist())
                .andExpect(jsonPath("$.createdAt").exists())
                .andExpect(jsonPath("$.updatedAt").exists());
    }

    @Test
    void validatesQuestionByUnicodeCodePointsSequenceAndLimit() throws Exception {
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("   ", 2, null)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.content").doesNotExist());
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("문항", 0, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("sequence"));
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("문항", 1, 20_001)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("characterLimit"));

        String fiveThousandEmoji = "😀".repeat(5_000);
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(questionBody(fiveThousandEmoji, 1, null)))
                .andExpect(status().isCreated());
        mockMvc.perform(post(questions(secondApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(questionBody("😀".repeat(5_001), 1, null)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].reason")
                        .value("자기소개서 문항은 최대 5,000자까지 작성할 수 있습니다."));
    }

    @Test
    void rejectsDuplicateSequenceOnlyWithinSameApplication() throws Exception {
        createQuestion(owner, firstApplicationId, "첫 문항", 1, null);
        mockMvc.perform(post(questions(firstApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("중복", 1, null)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"))
                .andExpect(jsonPath("$.message").value(
                        "같은 지원 기록에 동일한 자기소개서 문항 순서를 사용할 수 없습니다."));
        mockMvc.perform(post(questions(secondApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("허용", 1, null)))
                .andExpect(status().isCreated());
    }

    @Test
    void listsBySequenceGetsNestedQuestionAndUpdatesWithoutAutomaticReordering() throws Exception {
        UUID third = createQuestion(owner, firstApplicationId, "세 번째", 3, null);
        UUID first = createQuestion(owner, firstApplicationId, "첫 번째", 1, 1_000);
        UUID foreignNested = createQuestion(owner, secondApplicationId, "다른 지원", 2, null);

        mockMvc.perform(get(questions(firstApplicationId)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(first.toString()))
                .andExpect(jsonPath("$[1].id").value(third.toString()));
        mockMvc.perform(get(question(firstApplicationId, foreignNested)).with(auth(owner)))
                .andExpect(status().isNotFound());

        mockMvc.perform(patch(question(firstApplicationId, first)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"  수정 문항  \",\"sequence\":2,\"characterLimit\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value("수정 문항"))
                .andExpect(jsonPath("$.sequence").value(2))
                .andExpect(jsonPath("$.characterLimit").doesNotExist());
        mockMvc.perform(patch(question(firstApplicationId, first)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void upsertsSingleAnswerPreservingWhitespaceAndCountsUnicodeCodePoints() throws Exception {
        UUID questionId = createQuestion(owner, firstApplicationId, "문항", 1, 10);
        String content = "가😀\n ";
        MvcResult created = mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody(content, "DRAFT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value(content))
                .andExpect(jsonPath("$.characterCount").value(4))
                .andExpect(jsonPath("$.status").value("DRAFT"))
                .andExpect(jsonPath("$.submittedAt").doesNotExist())
                .andReturn();
        UUID answerId = idFrom(created);

        mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("교체", "DRAFT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(answerId.toString()))
                .andExpect(jsonPath("$.content").value("교체"));
        mockMvc.perform(get(question(firstApplicationId, questionId)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.answer.id").value(answerId.toString()));
    }

    @Test
    void validatesAnswerContentStatusAndTreatsQuestionLimitAsGuidance() throws Exception {
        UUID limited = createQuestion(owner, firstApplicationId, "제한 문항", 1, 3);
        mockMvc.perform(put(answer(firstApplicationId, limited)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("", "DRAFT")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("content"));
        mockMvc.perform(put(answer(firstApplicationId, limited)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("😀😀😀😀", "DRAFT")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.characterCount").value(4));
        mockMvc.perform(put(answer(firstApplicationId, limited)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"답변\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("status"));

        UUID unlimited = createQuestion(owner, secondApplicationId, "공통 제한", 1, null);
        mockMvc.perform(put(answer(secondApplicationId, unlimited)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(answerBody("가".repeat(20_001), "DRAFT")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].reason")
                        .value("답변은 최대 20,000자까지 작성할 수 있습니다."));
    }

    @Test
    void managesSubmittedAtAcrossStatusTransitionsAndDoesNotChangeApplicationStatus() throws Exception {
        UUID questionId = createQuestion(owner, firstApplicationId, "문항", 1, null);
        MvcResult submitted = mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("제출", "SUBMITTED")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.submittedAt").exists()).andReturn();
        String submittedAt = objectMapper.readTree(submitted.getResponse().getContentAsByteArray())
                .get("submittedAt").asText();

        mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("제출 후 수정", "SUBMITTED")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submittedAt").value(submittedAt));
        mockMvc.perform(get("/api/v1/applications/{id}", firstApplicationId).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PLANNED"));

        mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("다시 초안", "DRAFT")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.submittedAt").doesNotExist());
        mockMvc.perform(put(answer(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("재제출", "SUBMITTED")))
                .andExpect(status().isOk()).andExpect(jsonPath("$.submittedAt").exists());
    }

    @Test
    void allowsQuestionLimitReductionBelowCurrentAnswerLength() throws Exception {
        UUID questionId = createQuestion(owner, firstApplicationId, "문항", 1, 10);
        upsertAnswer(owner, firstApplicationId, questionId, "12345", "DRAFT");
        mockMvc.perform(patch(question(firstApplicationId, questionId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"characterLimit\":4}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.characterLimit").value(4));
    }

    @Test
    void deletesAnswerOrQuestionWithExpectedCascadeAndNoSequenceReordering() throws Exception {
        UUID first = createQuestion(owner, firstApplicationId, "첫 문항", 1, null);
        UUID third = createQuestion(owner, firstApplicationId, "세 문항", 3, null);
        UUID answerId = upsertAnswer(owner, firstApplicationId, first, "답변", "DRAFT");

        mockMvc.perform(delete(answer(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isNoContent());
        if (answerRepository.existsById(answerId)) throw new AssertionError("삭제한 답변이 남아 있습니다.");
        mockMvc.perform(delete(answer(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isNotFound());

        answerId = upsertAnswer(owner, firstApplicationId, first, "다시", "DRAFT");
        mockMvc.perform(delete(question(firstApplicationId, first)).with(auth(owner)))
                .andExpect(status().isNoContent());
        if (answerRepository.existsById(answerId)) throw new AssertionError("문항 삭제 후 답변이 남아 있습니다.");
        mockMvc.perform(get(questions(firstApplicationId)).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].id").value(third.toString()))
                .andExpect(jsonPath("$[0].sequence").value(3));
    }

    @Test
    void hidesOtherUsersResourcesAndRejectsUnauthenticatedRequests() throws Exception {
        UUID otherQuestion = createQuestion(other, otherApplicationId, "비공개", 1, null);
        mockMvc.perform(get(questions(otherApplicationId)).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(post(questions(otherApplicationId)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(questionBody("침범", 2, null)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(question(otherApplicationId, otherQuestion)).with(auth(owner)))
                .andExpect(status().isNotFound());
        mockMvc.perform(patch(question(otherApplicationId, otherQuestion)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"침범\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(put(answer(otherApplicationId, otherQuestion)).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody("침범", "DRAFT")))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete(question(otherApplicationId, otherQuestion)).with(auth(owner)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get(questions(firstApplicationId))).andExpect(status().isUnauthorized());
    }

    @Test
    void deletingApplicationMovesQuestionsAndAnswersToTrash() throws Exception {
        UUID questionId = createQuestion(owner, firstApplicationId, "문항", 1, null);
        UUID answerId = upsertAnswer(owner, firstApplicationId, questionId, "답변", "SUBMITTED");
        mockMvc.perform(delete("/api/v1/applications/{id}", firstApplicationId).with(auth(owner)))
                .andExpect(status().isNoContent());
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "select count(*) from cover_letter_questions where id=? and deletion_group_id is not null", Long.class, questionId)).isOne();
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "select count(*) from cover_letter_answers where id=? and deletion_group_id is not null", Long.class, answerId)).isOne();
    }

    private UUID createCompany(User user, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/companies").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createPosting(User user, UUID companyId, String title) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/job-postings").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "companyId", companyId, "title", title, "position", title,
                                "recruitmentDeadlineAt", "2026-12-31T09:00:00Z"))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createApplication(User user, UUID postingId) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/applications").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "jobPostingId", postingId, "applicationYear", 2026,
                                "half", "FIRST_HALF", "employmentType", "FULL_TIME", "status", "PLANNED"))))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID createQuestion(User user, UUID applicationId, String content,
                                int sequence, Integer characterLimit) throws Exception {
        MvcResult result = mockMvc.perform(post(questions(applicationId)).with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(questionBody(content, sequence, characterLimit)))
                .andExpect(status().isCreated()).andReturn();
        return idFrom(result);
    }

    private UUID upsertAnswer(User user, UUID applicationId, UUID questionId,
                              String content, String statusValue) throws Exception {
        MvcResult result = mockMvc.perform(put(answer(applicationId, questionId)).with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON).content(answerBody(content, statusValue)))
                .andExpect(status().isOk()).andReturn();
        return idFrom(result);
    }

    private String questionBody(String content, int sequence, Integer characterLimit) throws Exception {
        var node = objectMapper.createObjectNode().put("content", content).put("sequence", sequence);
        if (characterLimit != null) node.put("characterLimit", characterLimit);
        return objectMapper.writeValueAsString(node);
    }

    private String answerBody(String content, String statusValue) throws Exception {
        return objectMapper.writeValueAsString(Map.of("content", content, "status", statusValue));
    }

    private UUID idFrom(MvcResult result) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return UUID.fromString(body.get("id").asText());
    }

    private String questions(UUID applicationId) {
        return "/api/v1/applications/" + applicationId + "/cover-letter/questions";
    }

    private String question(UUID applicationId, UUID questionId) {
        return questions(applicationId) + "/" + questionId;
    }

    private String answer(UUID applicationId, UUID questionId) {
        return question(applicationId, questionId) + "/answer";
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
