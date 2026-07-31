package com.applylog.auth;

import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.net.URI;
import java.time.Duration;

import org.junit.jupiter.api.Test;

class OAuthPropertiesTest {

    @Test
    void rejectsRedirectOutsideAllowedOriginAndExcessiveCodeTtl() {
        assertThatThrownBy(() -> new OAuthProperties(
                URI.create("https://evil.example/oauth/callback"),
                URI.create("https://app.example/login"),
                URI.create("https://app.example"),
                Duration.ofMinutes(2)
        )).isInstanceOf(IllegalArgumentException.class);

        assertThatThrownBy(() -> new OAuthProperties(
                URI.create("https://app.example/oauth/callback"),
                URI.create("https://app.example/login"),
                URI.create("https://app.example"),
                Duration.ofMinutes(6)
        )).isInstanceOf(IllegalArgumentException.class);
    }
}
