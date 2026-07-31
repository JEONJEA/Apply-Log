package com.applylog.social;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

class OAuthUserProfileFactoryTest {

    private final OAuthUserProfileFactory factory = new OAuthUserProfileFactory();

    @Test
    void parsesVerifiedGoogleOidcClaims() {
        OAuthUserProfile profile = factory.create("google", user(Map.of(
                "sub", "google-sub",
                "email", "user@example.com",
                "email_verified", true,
                "name", "Google User",
                "picture", "https://example.com/google.png"
        ), "sub"));

        assertThat(profile.provider()).isEqualTo(SocialProvider.GOOGLE);
        assertThat(profile.providerUserId()).isEqualTo("google-sub");
        assertThat(profile.email()).isEqualTo("user@example.com");
        assertThat(profile.emailVerified()).isTrue();
    }

    @Test
    void ignoresUnverifiedGoogleEmailAndAllowsOptionalClaims() {
        OAuthUserProfile profile = factory.create("google", user(Map.of(
                "sub", "google-sub",
                "email", "unverified@example.com",
                "email_verified", false
        ), "sub"));

        assertThat(profile.email()).isNull();
        assertThat(profile.name()).isNull();
        assertThat(profile.profileImageUrl()).isNull();
        assertThat(profile.displayName()).isEqualTo("Google 사용자");
    }

    @Test
    void rejectsGoogleProfileWithoutSub() {
        assertThatThrownBy(() -> factory.create("google", user(
                Map.of("email_verified", true, "email", "user@example.com"),
                "email"
        ))).isInstanceOf(InvalidOAuthProfileException.class);
    }

    @Test
    void parsesNestedNaverResponseAndAllowsMissingOptionalFields() {
        OAuthUserProfile complete = factory.create("naver", user(Map.of(
                "response", Map.of(
                        "id", "naver-id",
                        "email", "user@naver.com",
                        "nickname", "네이버 별명",
                        "profile_image", "https://example.com/naver.png"
                )
        ), "response"));
        OAuthUserProfile minimal = factory.create("naver", user(Map.of(
                "response", Map.of("id", "naver-minimal")
        ), "response"));

        assertThat(complete.name()).isEqualTo("네이버 별명");
        assertThat(minimal.email()).isNull();
        assertThat(minimal.displayName()).isEqualTo("네이버 사용자");
    }

    @Test
    void rejectsMalformedNaverResponseAndMissingId() {
        assertThatThrownBy(() -> factory.create("naver", user(
                Map.of("response", "invalid"), "response"
        ))).isInstanceOf(InvalidOAuthProfileException.class);
        assertThatThrownBy(() -> factory.create("naver", user(
                Map.of("response", Map.of("email", "user@naver.com")), "response"
        ))).isInstanceOf(InvalidOAuthProfileException.class);
    }

    private OAuth2User user(Map<String, Object> attributes, String nameAttributeKey) {
        return new DefaultOAuth2User(
                java.util.List.of(new SimpleGrantedAuthority("ROLE_USER")),
                attributes,
                nameAttributeKey
        );
    }
}
