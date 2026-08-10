package com.applylog.jobposting;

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
class JobPostingIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;
    private UUID ownerCompanyId;
    private UUID otherCompanyId;

    @BeforeEach
    void setUp() throws Exception {
        for (String table : List.of("trash_deletion_groups", "application_assets", "application_documents",
                "cover_letter_answers", "cover_letter_questions", "recruitment_stages", "submission_files",
                "applications", "job_posting_attachments", "job_postings", "companies", "users")) {
            jdbc.update("delete from " + table);
        }
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();
        owner = userRepository.save(User.createSocial("owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("other@example.com", "Other", null));
        ownerCompanyId = createCompany(owner, "Owner Corp");
        otherCompanyId = createCompany(other, "Other Corp");
    }

    @Test
    void createsPostingAndConvertsOffsetTimeToUtc() throws Exception {
        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(ownerCompanyId, "Backend", "Developer",
                                "2026-07-01T09:00:00+09:00", "2026-07-31T18:00:00+09:00",
                                "https://example.com/jobs/1", "채용공고 원문")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyId").value(ownerCompanyId.toString()))
                .andExpect(jsonPath("$.recruitmentStartAt").value("2026-07-01T00:00:00Z"))
                .andExpect(jsonPath("$.originalContent").value("채용공고 원문"));
    }

    @Test
    void createsCompanyLinkedPostingWithAllOptionalDetailsEmpty() throws Exception {
        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"companyId\":\"" + ownerCompanyId + "\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyId").value(ownerCompanyId.toString()))
                .andExpect(jsonPath("$.title").doesNotExist())
                .andExpect(jsonPath("$.position").doesNotExist())
                .andExpect(jsonPath("$.recruitmentDeadlineAt").doesNotExist());
    }

    @Test
    void rejectsOtherUsersCompany() throws Exception {
        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(otherCompanyId, "Title", "Position",
                                null, "2026-07-31T18:00:00+09:00", null, null)))
                .andExpect(status().isNotFound()).andExpect(jsonPath("$.code").value("RESOURCE_NOT_FOUND"));
    }

    @Test
    void rejectsMissingRequiredFieldsInvalidPeriodAndInvalidUrl() throws Exception {
        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_INPUT"));

        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(ownerCompanyId, "Title", "Position",
                                "2026-08-01T00:00:00Z", "2026-07-31T00:00:00Z", null, null)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("recruitmentStartAt"));

        mockMvc.perform(post("/api/v1/job-postings").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(createBody(ownerCompanyId, "Title", "Position",
                                null, "2026-07-31T00:00:00Z", "javascript:alert(1)", null)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors[0].field").value("sourceUrl"));
    }

    @Test
    void filtersListAndDoesNotExposeOriginalContent() throws Exception {
        createPosting(owner, ownerCompanyId, "Backend Engineer", "Platform", "2026-07-20T00:00:00Z", "secret original");
        createPosting(owner, ownerCompanyId, "Frontend Engineer", "Web", "2026-08-20T00:00:00Z", "other original");
        createPosting(other, otherCompanyId, "Backend Other", "Platform", "2026-07-20T00:00:00Z", "not owned");

        mockMvc.perform(get("/api/v1/job-postings").with(auth(owner))
                        .param("companyId", ownerCompanyId.toString()).param("title", "backend")
                        .param("position", "plat").param("deadlineFrom", "2026-07-01T00:00:00Z")
                        .param("deadlineTo", "2026-07-31T23:59:59Z"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title").value("Backend Engineer"))
                .andExpect(jsonPath("$.content[0].companyName").value("Owner Corp"))
                .andExpect(jsonPath("$.content[0].originalContent").doesNotExist());
    }

    @Test
    void detailIncludesOriginalContentAndPostingCanBeUpdatedAndDeleted() throws Exception {
        UUID id = createPosting(owner, ownerCompanyId, "Before", "Old", "2026-07-31T00:00:00Z", "original");
        mockMvc.perform(get("/api/v1/job-postings/{id}", id).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.originalContent").value("original"));

        mockMvc.perform(patch("/api/v1/job-postings/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\" After \",\"sourceUrl\":null,\"originalContent\":\"changed\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.title").value("After"))
                .andExpect(jsonPath("$.sourceUrl").doesNotExist()).andExpect(jsonPath("$.originalContent").value("changed"));

        mockMvc.perform(delete("/api/v1/job-postings/{id}", id).with(auth(owner))).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/job-postings/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void hidesOtherUsersPostingForReadUpdateAndDelete() throws Exception {
        UUID id = createPosting(other, otherCompanyId, "Other", "Role", "2026-07-31T00:00:00Z", "secret");
        mockMvc.perform(get("/api/v1/job-postings/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/job-postings/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"title\":\"Hacked\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/job-postings/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void rejectsPageSizeAboveMaximumAndCompanyDeletionWhenPostingExists() throws Exception {
        createPosting(owner, ownerCompanyId, "Title", "Role", "2026-07-31T00:00:00Z", null);
        mockMvc.perform(get("/api/v1/job-postings").with(auth(owner)).param("size", "101"))
                .andExpect(status().isBadRequest());
        mockMvc.perform(delete("/api/v1/companies/{id}", ownerCompanyId).with(auth(owner)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"));
    }

    private UUID createCompany(User user, String name) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/companies").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("name", name))))
                .andExpect(status().isCreated()).andReturn();
        return UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("id").asText());
    }

    private UUID createPosting(User user, UUID companyId, String title, String position, String deadline, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/job-postings").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createBody(companyId, title, position, null, deadline, null, content)))
                .andExpect(status().isCreated()).andReturn();
        return UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("id").asText());
    }

    private String createBody(UUID companyId, String title, String position, String start, String deadline,
                              String url, String content) throws Exception {
        var node = objectMapper.createObjectNode().put("companyId", companyId.toString()).put("title", title)
                .put("position", position).put("recruitmentDeadlineAt", deadline);
        if (start != null) node.put("recruitmentStartAt", start);
        if (url != null) node.put("sourceUrl", url);
        if (content != null) node.put("originalContent", content);
        return objectMapper.writeValueAsString(node);
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
