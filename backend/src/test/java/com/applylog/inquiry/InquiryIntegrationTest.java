package com.applylog.inquiry;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.global.ratelimit.RateLimitService;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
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
@Import(InquiryIntegrationTest.RateLimitTestConfig.class)
class InquiryIntegrationTest {

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;
    private User admin;

    @BeforeEach
    void setUp() {
        clearDatabase();
        owner = userRepository.save(User.createSocial("owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("other@example.com", "Other", null));
        admin = User.createSocial("admin@example.com", "Admin", null);
        admin.changeRole(UserRole.ADMIN);
        admin = userRepository.save(admin);
    }

    @AfterEach
    void tearDown() {
        clearDatabase();
    }

    @Test
    void createsInquiryWithInitialUserMessage() throws Exception {
        UUID inquiryId = create(owner, "  로그인 문의  ", "로그인 화면이 열리지 않습니다.");

        mockMvc.perform(get("/api/v1/inquiries/{id}", inquiryId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("로그인 문의"))
                .andExpect(jsonPath("$.status").value("RECEIVED"));
        mockMvc.perform(get("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].senderRole").value("USER"))
                .andExpect(jsonPath("$.content[0].content").value("로그인 화면이 열리지 않습니다."));
    }

    @Test
    void onlyOwnerCanListAndReadInquiry() throws Exception {
        UUID inquiryId = create(owner, "내 문의", "내 문의 내용");
        create(other, "다른 문의", "다른 문의 내용");

        mockMvc.perform(get("/api/v1/inquiries").with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].title").value("내 문의"));
        mockMvc.perform(get("/api/v1/inquiries/{id}", inquiryId).with(auth(other)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(other)))
                .andExpect(status().isNotFound());
    }

    @Test
    void adminMessageUpdatesAnswerFieldsAndUserReplyReopensInquiry() throws Exception {
        UUID inquiryId = create(owner, "답변 문의", "답변이 필요합니다.");

        mockMvc.perform(post("/api/v1/admin/inquiries/{id}/messages", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"확인했습니다.\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.senderRole").value("ADMIN"));
        mockMvc.perform(get("/api/v1/admin/inquiries/{id}", inquiryId).with(auth(admin)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ANSWERED"))
                .andExpect(jsonPath("$.adminAnswer").value("확인했습니다."))
                .andExpect(jsonPath("$.userEmail").value("owner@example.com"));

        mockMvc.perform(post("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"추가 질문입니다.\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/inquiries/{id}", inquiryId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RECEIVED"));
    }

    @Test
    void resolvedInquiryCanReceiveMessagesAndAdminMustReopenBeforeAnswering() throws Exception {
        UUID inquiryId = create(owner, "해결 문의", "해결할 내용입니다.");
        mockMvc.perform(patch("/api/v1/admin/inquiries/{id}/status", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"다시 문의합니다.\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/inquiries/{id}", inquiryId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RECEIVED"));

        mockMvc.perform(patch("/api/v1/admin/inquiries/{id}/status", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"RESOLVED\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/admin/inquiries/{id}/messages", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"답변\"}"))
                .andExpect(status().isConflict());
        mockMvc.perform(patch("/api/v1/admin/inquiries/{id}/status", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"IN_PROGRESS\"}"))
                .andExpect(status().isOk());
        mockMvc.perform(patch("/api/v1/admin/inquiries/{id}/answer", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"재확인했습니다.\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void answeredCanBeSetDirectlyAndNonAdminCannotUseAdminApi() throws Exception {
        UUID inquiryId = create(owner, "상태 문의", "상태를 확인합니다.");
        mockMvc.perform(patch("/api/v1/admin/inquiries/{id}/status", inquiryId).with(auth(admin))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"ANSWERED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ANSWERED"));
        mockMvc.perform(get("/api/v1/admin/inquiries").with(auth(owner)))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403))
                .andExpect(jsonPath("$.code").value("FORBIDDEN"));
    }

    @Test
    void cursorLoadsOlderMessages() throws Exception {
        UUID inquiryId = create(owner, "대화 문의", "첫 메시지");
        sendUserMessage(inquiryId, "두 번째 메시지");
        sendUserMessage(inquiryId, "세 번째 메시지");

        MvcResult result = mockMvc.perform(get("/api/v1/inquiries/{id}/messages", inquiryId)
                        .with(auth(owner)).param("limit", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andReturn();
        JsonNode page = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        String oldestId = page.get("oldestId").asText();
        mockMvc.perform(get("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(owner))
                        .param("beforeId", oldestId).param("limit", "2"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].content").value("첫 메시지"));
    }

    private UUID create(User user, String title, String content) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/inquiries").with(auth(user))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new InquiryBody(title, content))))
                .andExpect(status().isCreated())
                .andReturn();
        return UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("id").asText());
    }

    private void sendUserMessage(UUID inquiryId, String content) throws Exception {
        mockMvc.perform(post("/api/v1/inquiries/{id}/messages", inquiryId).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"content\":\"" + content + "\"}"))
                .andExpect(status().isOk());
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), user.getRole()), null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        ));
    }

    private void clearDatabase() {
        jdbc.update("delete from inquiry_messages");
        jdbc.update("delete from inquiries");
        userRepository.deleteAll();
    }

    private record InquiryBody(String title, String content) {
    }

    @TestConfiguration
    static class RateLimitTestConfig {
        @Bean
        @Primary
        RateLimitService rateLimitService() {
            return (userId, action, limit, window) -> { };
        }
    }
}
