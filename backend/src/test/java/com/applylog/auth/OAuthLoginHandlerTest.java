package com.applylog.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.net.URI;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.applylog.social.OAuthUserProfile;
import com.applylog.social.OAuthUserProfileFactory;
import com.applylog.social.SocialLoginService;
import com.applylog.social.SocialProvider;
import com.applylog.user.User;
import org.junit.jupiter.api.Test;

import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;

class OAuthLoginHandlerTest {

    private final OAuthProperties properties = new OAuthProperties(
            URI.create("http://localhost:5173/oauth/callback?discard=me"),
            URI.create("http://localhost:5173/login?discard=me"),
            URI.create("http://localhost:5173"),
            Duration.ofMinutes(2)
    );

    @Test
    void successRedirectContainsOnlyOneTimeCode() throws Exception {
        OAuthUserProfileFactory profileFactory = mock(OAuthUserProfileFactory.class);
        SocialLoginService socialLoginService = mock(SocialLoginService.class);
        OAuthAuthorizationCodeService codeService = mock(OAuthAuthorizationCodeService.class);
        OAuthLoginFailureHandler failureHandler = new OAuthLoginFailureHandler(properties);
        OAuthLoginSuccessHandler handler = new OAuthLoginSuccessHandler(
                profileFactory, socialLoginService, codeService, properties, failureHandler
        );
        DefaultOAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "google-sub"),
                "sub"
        );
        OAuth2AuthenticationToken authentication = new OAuth2AuthenticationToken(
                principal,
                principal.getAuthorities(),
                "google"
        );
        OAuthUserProfile profile = new OAuthUserProfile(
                SocialProvider.GOOGLE, "google-sub", null, false, null, null
        );
        User user = mock(User.class);
        UUID userId = UUID.randomUUID();
        when(user.getId()).thenReturn(userId);
        when(profileFactory.create("google", principal)).thenReturn(profile);
        when(socialLoginService.login(profile)).thenReturn(user);
        when(codeService.issue(userId)).thenReturn("one-time-code");

        MockHttpServletResponse response = new MockHttpServletResponse();
        handler.onAuthenticationSuccess(new MockHttpServletRequest(), response, authentication);

        assertThat(response.getRedirectedUrl())
                .isEqualTo("http://localhost:5173/oauth/callback?code=one-time-code");
    }

    @Test
    void providerAndProcessingFailuresUseSafeFixedRedirect() throws Exception {
        OAuthUserProfileFactory profileFactory = mock(OAuthUserProfileFactory.class);
        SocialLoginService socialLoginService = mock(SocialLoginService.class);
        OAuthAuthorizationCodeService codeService = mock(OAuthAuthorizationCodeService.class);
        OAuthLoginFailureHandler failureHandler = new OAuthLoginFailureHandler(properties);
        OAuthLoginSuccessHandler handler = new OAuthLoginSuccessHandler(
                profileFactory, socialLoginService, codeService, properties, failureHandler
        );
        DefaultOAuth2User principal = new DefaultOAuth2User(
                List.of(new SimpleGrantedAuthority("ROLE_USER")),
                Map.of("sub", "google-sub"),
                "sub"
        );
        OAuth2AuthenticationToken authentication = new OAuth2AuthenticationToken(
                principal,
                principal.getAuthorities(),
                "google"
        );
        when(profileFactory.create("google", principal)).thenThrow(new IllegalStateException("provider payload"));

        MockHttpServletResponse processingResponse = new MockHttpServletResponse();
        handler.onAuthenticationSuccess(new MockHttpServletRequest(), processingResponse, authentication);
        assertThat(processingResponse.getRedirectedUrl())
                .isEqualTo("http://localhost:5173/login?error=oauth_failed");

        MockHttpServletResponse providerResponse = new MockHttpServletResponse();
        failureHandler.onAuthenticationFailure(
                new MockHttpServletRequest(),
                providerResponse,
                new BadCredentialsException("access denied")
        );
        assertThat(providerResponse.getRedirectedUrl())
                .isEqualTo("http://localhost:5173/login?error=oauth_failed");
    }
}
