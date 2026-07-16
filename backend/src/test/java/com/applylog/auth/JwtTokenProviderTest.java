package com.applylog.auth;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.UUID;

import com.applylog.auth.dto.TokenResponse;
import com.applylog.user.User;
import com.applylog.user.UserRole;
import org.junit.jupiter.api.Test;

class JwtTokenProviderTest {

    private static final String SECRET = "test-secret-that-is-longer-than-thirty-two-characters";

    @Test
    void expiredAccessTokenIsRejected() {
        Instant issuedAt = Instant.parse("2026-07-16T00:00:00Z");
        JwtProperties properties = new JwtProperties(SECRET, Duration.ofSeconds(1), Duration.ofDays(14));
        JwtTokenProvider issuer = new JwtTokenProvider(
                properties,
                Clock.fixed(issuedAt, ZoneOffset.UTC)
        );
        TokenResponse tokens = issuer.issueTokenPair(user());

        JwtTokenProvider verifier = new JwtTokenProvider(
                properties,
                Clock.fixed(issuedAt.plusSeconds(2), ZoneOffset.UTC)
        );

        assertThatThrownBy(() -> verifier.parseAccessToken(tokens.accessToken()))
                .isInstanceOf(InvalidTokenException.class);
    }

    @Test
    void malformedTokenIsRejected() {
        JwtTokenProvider provider = new JwtTokenProvider(
                new JwtProperties(SECRET, Duration.ofMinutes(30), Duration.ofDays(14)),
                Clock.systemUTC()
        );

        assertThatThrownBy(() -> provider.parseAccessToken("not-a-jwt"))
                .isInstanceOf(InvalidTokenException.class);
    }

    private User user() {
        User user = mock(User.class);
        when(user.getId()).thenReturn(UUID.randomUUID());
        when(user.getRole()).thenReturn(UserRole.USER);
        return user;
    }
}
