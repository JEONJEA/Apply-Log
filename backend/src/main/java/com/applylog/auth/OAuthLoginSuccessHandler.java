package com.applylog.auth;

import java.io.IOException;
import java.net.URI;

import com.applylog.social.OAuthUserProfile;
import com.applylog.social.OAuthUserProfileFactory;
import com.applylog.social.SocialLoginService;
import com.applylog.user.User;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;

import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class OAuthLoginSuccessHandler implements AuthenticationSuccessHandler {

    private final OAuthUserProfileFactory profileFactory;
    private final SocialLoginService socialLoginService;
    private final OAuthAuthorizationCodeService authorizationCodeService;
    private final OAuthProperties properties;
    private final OAuthLoginFailureHandler failureHandler;

    public OAuthLoginSuccessHandler(
            OAuthUserProfileFactory profileFactory,
            SocialLoginService socialLoginService,
            OAuthAuthorizationCodeService authorizationCodeService,
            OAuthProperties properties,
            OAuthLoginFailureHandler failureHandler
    ) {
        this.profileFactory = profileFactory;
        this.socialLoginService = socialLoginService;
        this.authorizationCodeService = authorizationCodeService;
        this.properties = properties;
        this.failureHandler = failureHandler;
    }

    @Override
    public void onAuthenticationSuccess(
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication
    ) throws IOException, ServletException {
        if (!(authentication instanceof OAuth2AuthenticationToken oauthToken)
                || !(oauthToken.getPrincipal() instanceof OAuth2User principal)) {
            throw new ServletException("Unexpected OAuth authentication.");
        }

        try {
            OAuthUserProfile profile = profileFactory.create(oauthToken.getAuthorizedClientRegistrationId(), principal);
            User user = socialLoginService.login(profile);
            String code = authorizationCodeService.issue(user.getId());
            invalidateSession(request);

            URI redirect = UriComponentsBuilder.fromUri(properties.frontendSuccessUrl())
                    .replaceQuery(null)
                    .queryParam("code", code)
                    .build(true)
                    .toUri();
            response.sendRedirect(redirect.toASCIIString());
        } catch (RuntimeException exception) {
            failureHandler.redirect(request, response, exception);
        }
    }

    private void invalidateSession(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
    }
}
