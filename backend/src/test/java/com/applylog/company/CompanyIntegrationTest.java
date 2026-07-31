package com.applylog.company;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.jdbc.core.JdbcTemplate;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
class CompanyIntegrationTest {
    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;

    @BeforeEach
    void setUp() {
        clearDatabase();
        owner = userRepository.save(User.createSocial("owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("other@example.com", "Other", null));
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    private void clearDatabase() {
        jdbc.update("delete from cover_letter_answers");
        jdbc.update("delete from cover_letter_questions");
        jdbc.update("delete from recruitment_stages");
        jdbc.update("delete from submission_files");
        jdbc.update("delete from applications");
        jdbc.update("delete from job_posting_attachments");
        jdbc.update("delete from job_postings");
        jdbc.update("delete from companies");
        jdbc.update("delete from trash_deletion_groups");
        userRepository.deleteAll();
    }

    @Test
    void createsCompanyAndTrimsName() throws Exception {
        mockMvc.perform(post("/api/v1/companies").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"  위세아이텍  \",\"memo\":\"지원 예정\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.name").value("위세아이텍"))
                .andExpect(jsonPath("$.memo").value("지원 예정"));
    }

    @Test
    void rejectsBlankName() throws Exception {
        mockMvc.perform(post("/api/v1/companies").with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("name"));
    }

    @Test
    void listsOnlyOwnedCompaniesAndSearchesByPartialName() throws Exception {
        create(owner, "위세아이텍", null);
        create(owner, "Apply Corp", null);
        create(other, "위세아이텍 타 사용자", null);

        mockMvc.perform(get("/api/v1/companies").with(auth(owner)).param("name", "위세"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].name").value("위세아이텍"));
    }

    @Test
    void getsUpdatesAndDeletesOwnedCompany() throws Exception {
        UUID id = create(owner, "Before", "memo");

        mockMvc.perform(get("/api/v1/companies/{id}", id).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Before"));
        mockMvc.perform(patch("/api/v1/companies/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"  After  \",\"memo\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("After"))
                .andExpect(jsonPath("$.memo").doesNotExist());
        mockMvc.perform(delete("/api/v1/companies/{id}", id).with(auth(owner)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/companies/{id}", id).with(auth(owner)))
                .andExpect(status().isNotFound());
    }

    @Test
    void hidesOtherUsersCompanyAsNotFound() throws Exception {
        UUID id = create(other, "Other", null);
        mockMvc.perform(get("/api/v1/companies/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(patch("/api/v1/companies/{id}", id).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Hacked\"}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/v1/companies/{id}", id).with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void legacyDeleteWithJobPostingRequiresNewConfirmedTrashApi() throws Exception {
        UUID id = create(owner, "Used", null);
        Company company = companyRepository.findById(id).orElseThrow();
        jobPostingRepository.save(JobPosting.create(
                owner, company, "Title", "Position", null,
                java.time.Instant.parse("2026-07-31T00:00:00Z"), null, null));
        mockMvc.perform(delete("/api/v1/companies/{id}", id).with(auth(owner)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"));
    }

    @Test
    void rejectsPageSizeAboveMaximum() throws Exception {
        mockMvc.perform(get("/api/v1/companies").with(auth(owner)).param("size", "101"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"));
    }

    private UUID create(User user, String name, String memo) throws Exception {
        String body = objectMapper.writeValueAsString(new CompanyBody(name, memo));
        MvcResult result = mockMvc.perform(post("/api/v1/companies").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated()).andReturn();
        JsonNode json = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return UUID.fromString(json.get("id").asText());
    }

    private RequestPostProcessor auth(User user) {
        UserPrincipal principal = new UserPrincipal(user.getId(), UserRole.USER);
        return authentication(new UsernamePasswordAuthenticationToken(
                principal, null, List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }

    private record CompanyBody(String name, String memo) {
    }
}
