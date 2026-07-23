package com.applylog.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
@Import(AuthIntegrationTest.RefreshTokenTestConfig.class)
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private InMemoryRefreshTokenStore refreshTokenStore;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();
        refreshTokenStore.clear();
    }

    @Test
    void signupNormalizesEmailAndStoresPasswordHash() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"  User@Example.COM  ","password":"password123"}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value("user@example.com"));

        User saved = userRepository.findByEmail("user@example.com").orElseThrow();
        assertThat(saved.getPasswordHash()).isNotEqualTo("password123");
        assertThat(passwordEncoder.matches("password123", saved.getPasswordHash())).isTrue();
        assertThat(saved.getRole().name()).isEqualTo("USER");
    }

    @Test
    void signupRejectsDuplicateNormalizedEmail() throws Exception {
        signup("user@example.com", "password123");

        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":" USER@example.com ","password":"password123"}
                                """))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("DUPLICATE_EMAIL"));
    }

    @Test
    void signupValidatesPracticalEmailFormat() throws Exception {
        for (String invalid : new String[]{"asd", "asd@", "@asd.com", "asd@asd", "asd@.com", "asd@asd.",
                "asd asd@asd.com"}) {
            mockMvc.perform(post("/api/v1/auth/signup")
                            .contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(Map.of(
                                    "email", invalid, "password", "password123"))))
                    .andExpect(status().isBadRequest())
                    .andExpect(jsonPath("$.fieldErrors[0].field").value("email"))
                    .andExpect(jsonPath("$.fieldErrors[0].reason").value("올바른 이메일 형식을 입력해 주세요."));
        }

        signup("user.name@example.co.kr", "password123");
        signup("user+test@example.com", "password123");
    }

    @Test
    void signupRejectsPasswordsOutsidePolicy() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"user@example.com","password":"onlyletters"}
                                """))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.code").value("INVALID_INPUT"))
                .andExpect(jsonPath("$.fieldErrors[0].field").value("password"));
    }

    @Test
    void loginSucceedsAndFailureMessageDoesNotRevealEmailExistence() throws Exception {
        signup("user@example.com", "password123");

        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":" USER@example.com ","password":"password123"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.tokenType").value("Bearer"))
                .andExpect(jsonPath("$.accessTokenExpiresIn").value(1800))
                .andExpect(jsonPath("$.refreshTokenExpiresIn").value(1209600));

        String wrongPasswordMessage = loginFailureMessage("user@example.com", "wrong-password1");
        String unknownEmailMessage = loginFailureMessage("unknown@example.com", "wrong-password1");
        assertThat(wrongPasswordMessage).isEqualTo(unknownEmailMessage);
    }

    @Test
    void accessTokenAuthenticatesCurrentUserAndTamperedTokenIsRejected() throws Exception {
        signup("user@example.com", "password123");
        JsonNode tokens = login("user@example.com", "password123");
        String accessToken = tokens.get("accessToken").asText();

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("user@example.com"))
                .andExpect(jsonPath("$.role").value("USER"));

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken + "tampered"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void currentUserRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    @Test
    void refreshRotatesTokenAndRejectsPreviousTokenReuse() throws Exception {
        signup("user@example.com", "password123");
        String firstRefreshToken = login("user@example.com", "password123").get("refreshToken").asText();

        JsonNode rotated = refresh(firstRefreshToken, status().isOk());
        String secondRefreshToken = rotated.get("refreshToken").asText();
        assertThat(secondRefreshToken).isNotEqualTo(firstRefreshToken);

        refresh(firstRefreshToken, status().isUnauthorized());
        refresh(secondRefreshToken, status().isOk());
    }

    @Test
    void logoutDeletesRefreshTokenAndPreventsFurtherRefresh() throws Exception {
        signup("user@example.com", "password123");
        JsonNode tokens = login("user@example.com", "password123");
        String accessToken = tokens.get("accessToken").asText();
        String refreshToken = tokens.get("refreshToken").asText();

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + accessToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(status().isNoContent());

        refresh(refreshToken, status().isUnauthorized());
    }

    private void signup(String email, String password) throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isCreated());
    }

    private JsonNode login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private String loginFailureMessage(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("INVALID_CREDENTIALS"))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("message").asText();
    }

    private JsonNode refresh(String refreshToken, org.springframework.test.web.servlet.ResultMatcher statusMatcher)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(statusMatcher)
                .andReturn();
        if (result.getResponse().getContentAsByteArray().length == 0) {
            return objectMapper.createObjectNode();
        }
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    @TestConfiguration
    static class RefreshTokenTestConfig {

        @Bean
        @Primary
        InMemoryRefreshTokenStore inMemoryRefreshTokenStore() {
            return new InMemoryRefreshTokenStore();
        }
    }

    static class InMemoryRefreshTokenStore implements RefreshTokenStore {

        private final Map<UUID, String> hashes = new ConcurrentHashMap<>();

        @Override
        public void save(UUID userId, String tokenHash, Duration ttl) {
            hashes.put(userId, tokenHash);
        }

        @Override
        public synchronized boolean rotate(
                UUID userId,
                String currentTokenHash,
                String newTokenHash,
                Duration ttl
        ) {
            if (!currentTokenHash.equals(hashes.get(userId))) {
                return false;
            }
            hashes.put(userId, newTokenHash);
            return true;
        }

        @Override
        public void delete(UUID userId) {
            hashes.remove(userId);
        }

        void clear() {
            hashes.clear();
        }
    }
}
