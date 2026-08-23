package com.applylog.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import com.applylog.social.OAuthUserProfile;
import com.applylog.social.SocialAccountRepository;
import com.applylog.social.SocialLoginService;
import com.applylog.social.SocialProvider;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
@Import(AuthIntegrationTest.AuthStoreTestConfig.class)
class AuthIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private SocialAccountRepository socialAccountRepository;

    @Autowired
    private SocialLoginService socialLoginService;

    @Autowired
    private OAuthAuthorizationCodeService authorizationCodeService;

    @Autowired
    private InMemoryRefreshTokenStore refreshTokenStore;

    @Autowired
    private InMemoryOAuthAuthorizationCodeStore authorizationCodeStore;

    @Autowired
    private InMemoryIdleSessionStore idleSessionStore;

    @BeforeEach
    void setUp() {
        socialAccountRepository.deleteAll();
        userRepository.deleteAll();
        refreshTokenStore.clear();
        authorizationCodeStore.clear();
        idleSessionStore.clear();
    }

    @AfterEach
    void tearDown() {
        socialAccountRepository.deleteAll();
        userRepository.deleteAll();
        refreshTokenStore.clear();
        authorizationCodeStore.clear();
        idleSessionStore.clear();
    }

    @Test
    void oauthExchangeIssuesJwtOnceAndCurrentUserIncludesSocialProfile() throws Exception {
        User user = socialLoginService.login(profile(
                SocialProvider.GOOGLE,
                "google-sub",
                "user@example.com",
                "지원자",
                "https://example.com/profile.png"
        ));
        String code = authorizationCodeService.issue(user.getId());

        JsonNode tokens = exchange(code, status().isOk());
        String accessToken = tokens.get("accessToken").asText();

        MvcResult currentUserResult = mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value("user@example.com"))
                .andExpect(jsonPath("$.name").value("지원자"))
                .andExpect(jsonPath("$.profileImageUrl").value("https://example.com/profile.png"))
                .andExpect(jsonPath("$.providers[0]").value("GOOGLE"))
                .andExpect(jsonPath("$.role").value("USER"))
                .andReturn();

        assertThat(currentUserResult.getRequest().getSession(false)).isNull();

        exchange(code, status().isUnauthorized())
                .path("code").asText();
    }

    @Test
    void oauthAuthorizationRequestStillUsesSessionForState() throws Exception {
        MvcResult result = mockMvc.perform(get("/oauth2/authorization/google"))
                .andExpect(status().is3xxRedirection())
                .andReturn();

        assertThat(result.getRequest().getSession(false)).isNotNull();
    }

    @Test
    void expiredAndUnknownOAuthCodesAreRejected() throws Exception {
        User user = socialLoginService.login(profile(
                SocialProvider.NAVER, "naver-id", null, null, null
        ));
        String code = authorizationCodeService.issue(user.getId());
        authorizationCodeStore.expireAll();

        exchange(code, status().isUnauthorized());
        exchange("unknown-code", status().isUnauthorized());
    }

    @Test
    void existingProviderAccountIsReusedAndProfileIsUpdated() {
        User first = socialLoginService.login(profile(
                SocialProvider.GOOGLE, "same-sub", "old@example.com", "이전 이름", null
        ));
        User second = socialLoginService.login(profile(
                SocialProvider.GOOGLE, "same-sub", "new@example.com", "새 이름", "https://example.com/new.png"
        ));

        assertThat(second.getId()).isEqualTo(first.getId());
        assertThat(userRepository.count()).isEqualTo(1);
        assertThat(socialAccountRepository.count()).isEqualTo(1);
        assertThat(second.getName()).isEqualTo("새 이름");
    }

    @Test
    void sameEmailFromDifferentProvidersCreatesSeparateUsers() {
        User google = socialLoginService.login(profile(
                SocialProvider.GOOGLE, "google-sub", "same@example.com", "Google", null
        ));
        User naver = socialLoginService.login(profile(
                SocialProvider.NAVER, "naver-id", "same@example.com", "Naver", null
        ));

        assertThat(naver.getId()).isNotEqualTo(google.getId());
        assertThat(userRepository.count()).isEqualTo(2);
        assertThat(socialAccountRepository.count()).isEqualTo(2);
    }

    @Test
    void simultaneousFirstLoginDoesNotCreateDuplicateUser() throws Exception {
        OAuthUserProfile profile = profile(
                SocialProvider.GOOGLE, "concurrent-sub", "same@example.com", "동시 사용자", null
        );
        ExecutorService executor = Executors.newFixedThreadPool(2);
        CountDownLatch start = new CountDownLatch(1);
        try {
            Future<UUID> first = executor.submit(() -> {
                start.await();
                return socialLoginService.login(profile).getId();
            });
            Future<UUID> second = executor.submit(() -> {
                start.await();
                return socialLoginService.login(profile).getId();
            });
            start.countDown();

            assertThat(first.get()).isEqualTo(second.get());
            assertThat(userRepository.count()).isEqualTo(1);
            assertThat(socialAccountRepository.count()).isEqualTo(1);
        } finally {
            executor.shutdownNow();
        }
    }

    @Test
    void fallbackNameAllowsMissingOptionalProviderProfile() {
        User user = socialLoginService.login(profile(
                SocialProvider.NAVER, "naver-id", null, null, null
        ));

        assertThat(user.getEmail()).isNull();
        assertThat(user.getName()).isEqualTo("네이버 사용자");
        assertThat(user.getProfileImageUrl()).isNull();
    }

    @Test
    void refreshRotatesTokenAndLogoutInvalidatesIt() throws Exception {
        User user = socialLoginService.login(profile(
                SocialProvider.GOOGLE, "google-sub", "user@example.com", "사용자", null
        ));
        JsonNode tokens = exchange(authorizationCodeService.issue(user.getId()), status().isOk());
        String firstRefreshToken = tokens.get("refreshToken").asText();

        JsonNode rotated = refresh(firstRefreshToken, status().isOk());
        String secondRefreshToken = rotated.get("refreshToken").asText();
        refresh(firstRefreshToken, status().isUnauthorized());

        mockMvc.perform(post("/api/v1/auth/logout")
                        .header("Authorization", "Bearer " + rotated.get("accessToken").asText())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", secondRefreshToken))))
                .andExpect(status().isNoContent());
        refresh(secondRefreshToken, status().isUnauthorized());
    }

    @Test
    void idleSessionExpiryRejectsProtectedRequestsAndRefreshes() throws Exception {
        User user = socialLoginService.login(profile(
                SocialProvider.GOOGLE, "google-sub", "user@example.com", "사용자", null
        ));
        JsonNode tokens = exchange(authorizationCodeService.issue(user.getId()), status().isOk());
        String refreshToken = tokens.get("refreshToken").asText();

        idleSessionStore.expire(user.getId());

        assertThat(refresh(refreshToken, status().isUnauthorized())
                .path("code").asText()).isEqualTo("SESSION_EXPIRED");
        assertThat(refreshTokenStore.contains(user.getId())).isFalse();

        JsonNode protectedTokens = exchange(authorizationCodeService.issue(user.getId()), status().isOk());
        String accessToken = protectedTokens.get("accessToken").asText();
        idleSessionStore.expire(user.getId());

        mockMvc.perform(get("/api/v1/users/me")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("SESSION_EXPIRED"));

        assertThat(refreshTokenStore.contains(user.getId())).isFalse();
    }

    @Test
    void activityEndpointRefreshesIdleSession() throws Exception {
        User user = socialLoginService.login(profile(
                SocialProvider.NAVER, "naver-id", null, null, null
        ));
        JsonNode tokens = exchange(authorizationCodeService.issue(user.getId()), status().isOk());
        String accessToken = tokens.get("accessToken").asText();

        mockMvc.perform(post("/api/v1/auth/activity")
                        .header("Authorization", "Bearer " + accessToken))
                .andExpect(status().isNoContent());
    }

    @Test
    void passwordSignupAndLoginEndpointsAreRemoved() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/v1/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void currentUserRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/users/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.code").value("UNAUTHORIZED"));
    }

    private OAuthUserProfile profile(
            SocialProvider provider,
            String providerUserId,
            String email,
            String name,
            String image
    ) {
        return new OAuthUserProfile(provider, providerUserId, email, true, name, image);
    }

    private JsonNode exchange(String code, org.springframework.test.web.servlet.ResultMatcher statusMatcher)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/oauth/exchange")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("code", code))))
                .andExpect(statusMatcher)
                .andReturn();
        return body(result);
    }

    private JsonNode refresh(String refreshToken, org.springframework.test.web.servlet.ResultMatcher statusMatcher)
            throws Exception {
        MvcResult result = mockMvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("refreshToken", refreshToken))))
                .andExpect(statusMatcher)
                .andReturn();
        return body(result);
    }

    private JsonNode body(MvcResult result) throws Exception {
        if (result.getResponse().getContentAsByteArray().length == 0) {
            return objectMapper.createObjectNode();
        }
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    @TestConfiguration
    static class AuthStoreTestConfig {

        @Bean
        @Primary
        InMemoryRefreshTokenStore inMemoryRefreshTokenStore() {
            return new InMemoryRefreshTokenStore();
        }

        @Bean
        @Primary
        InMemoryOAuthAuthorizationCodeStore inMemoryOAuthAuthorizationCodeStore() {
            return new InMemoryOAuthAuthorizationCodeStore();
        }

        @Bean
        @Primary
        InMemoryIdleSessionStore inMemoryIdleSessionStore() {
            return new InMemoryIdleSessionStore();
        }
    }

    static class InMemoryRefreshTokenStore implements RefreshTokenStore {

        private final Map<UUID, String> hashes = new ConcurrentHashMap<>();

        @Override
        public void save(UUID userId, String tokenHash, Duration ttl) {
            hashes.put(userId, tokenHash);
        }

        @Override
        public synchronized boolean rotate(UUID userId, String currentTokenHash, String newTokenHash, Duration ttl) {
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

        boolean contains(UUID userId) {
            return hashes.containsKey(userId);
        }
    }

    static class InMemoryOAuthAuthorizationCodeStore implements OAuthAuthorizationCodeStore {

        private final Map<String, UUID> codes = new ConcurrentHashMap<>();

        @Override
        public void save(String codeHash, UUID userId, Duration ttl) {
            codes.put(codeHash, userId);
        }

        @Override
        public Optional<UUID> consume(String codeHash) {
            return Optional.ofNullable(codes.remove(codeHash));
        }

        void expireAll() {
            codes.clear();
        }

        void clear() {
            codes.clear();
        }
    }

    static class InMemoryIdleSessionStore implements IdleSessionStore {

        private final Map<UUID, Instant> expirations = new ConcurrentHashMap<>();

        @Override
        public void create(UUID userId, Duration ttl) {
            expirations.put(userId, Instant.now().plus(ttl));
        }

        @Override
        public boolean touch(UUID userId, Duration ttl) {
            Instant expiration = expirations.get(userId);
            if (expiration == null || !expiration.isAfter(Instant.now())) {
                expirations.remove(userId);
                return false;
            }
            expirations.put(userId, Instant.now().plus(ttl));
            return true;
        }

        @Override
        public boolean exists(UUID userId) {
            Instant expiration = expirations.get(userId);
            if (expiration == null || !expiration.isAfter(Instant.now())) {
                expirations.remove(userId);
                return false;
            }
            return true;
        }

        @Override
        public void delete(UUID userId) {
            expirations.remove(userId);
        }

        void expire(UUID userId) {
            expirations.put(userId, Instant.EPOCH);
        }

        void clear() {
            expirations.clear();
        }
    }
}
