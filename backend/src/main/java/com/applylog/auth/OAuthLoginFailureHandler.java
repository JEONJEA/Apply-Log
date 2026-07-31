package com.applylog.auth;

import java.io.IOException;
import java.net.URI;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.stereotype.Component;
import org.springframework.web.util.UriComponentsBuilder;

@Component
public class OAuthLoginFailureHandler implements AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuthLoginFailureHandler.class);

    private final OAuthProperties properties;

    public OAuthLoginFailureHandler(OAuthProperties properties) {
        this.properties = properties;
    }

    @Override
    public void onAuthenticationFailure(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException exception
    ) throws IOException {
        redirect(request, response, exception);
    }

    public void redirect(
            HttpServletRequest request,
            HttpServletResponse response,
            Exception exception
    ) throws IOException {
        log.warn("OAuth login failed: {}", exception.getClass().getSimpleName());
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        URI redirect = UriComponentsBuilder.fromUri(properties.frontendFailureUrl())
                .replaceQuery(null)
                .queryParam("error", "oauth_failed")
                .build(true)
                .toUri();
        response.sendRedirect(redirect.toASCIIString());
    }
}
