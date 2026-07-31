package com.applylog.auth;

import java.net.URI;
import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("app.oauth")
public record OAuthProperties(
        URI frontendSuccessUrl,
        URI frontendFailureUrl,
        URI allowedRedirectOrigin,
        Duration authorizationCodeTtl
) {
    public OAuthProperties {
        requireHttpUrl(frontendSuccessUrl, "frontend-success-url");
        requireHttpUrl(frontendFailureUrl, "frontend-failure-url");
        requireOrigin(allowedRedirectOrigin);
        if (authorizationCodeTtl == null || authorizationCodeTtl.isZero()
                || authorizationCodeTtl.isNegative() || authorizationCodeTtl.compareTo(Duration.ofMinutes(5)) > 0) {
            throw new IllegalArgumentException("OAuth authorization code TTL must be between 1ms and 5 minutes.");
        }
        if (!origin(frontendSuccessUrl).equals(origin(allowedRedirectOrigin))
                || !origin(frontendFailureUrl).equals(origin(allowedRedirectOrigin))) {
            throw new IllegalArgumentException("OAuth frontend redirect URLs must use the allowed redirect origin.");
        }
    }

    private static void requireHttpUrl(URI uri, String name) {
        if (uri == null || uri.getHost() == null
                || (!"http".equalsIgnoreCase(uri.getScheme()) && !"https".equalsIgnoreCase(uri.getScheme()))) {
            throw new IllegalArgumentException("OAuth " + name + " must be an absolute HTTP(S) URL.");
        }
    }

    private static void requireOrigin(URI uri) {
        requireHttpUrl(uri, "allowed-redirect-origin");
        if (uri.getRawPath() != null && !uri.getRawPath().isEmpty() && !"/".equals(uri.getRawPath())) {
            throw new IllegalArgumentException("OAuth allowed redirect origin must not contain a path.");
        }
        if (uri.getRawQuery() != null || uri.getRawFragment() != null || uri.getUserInfo() != null) {
            throw new IllegalArgumentException("OAuth allowed redirect origin must be an origin only.");
        }
    }

    private static String origin(URI uri) {
        int port = uri.getPort();
        return uri.getScheme().toLowerCase() + "://" + uri.getHost().toLowerCase()
                + (port == -1 ? "" : ":" + port);
    }
}
