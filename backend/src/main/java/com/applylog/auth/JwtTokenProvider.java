package com.applylog.auth;

import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import javax.crypto.SecretKey;

import com.applylog.auth.dto.TokenResponse;
import com.applylog.user.User;
import com.applylog.user.UserRole;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;

import org.springframework.stereotype.Component;

@Component
public class JwtTokenProvider {

    private static final String ROLE_CLAIM = "role";
    private static final String TYPE_CLAIM = "type";
    private static final String ACCESS_TYPE = "access";
    private static final String REFRESH_TYPE = "refresh";

    private final JwtProperties properties;
    private final Clock clock;
    private final SecretKey signingKey;

    public JwtTokenProvider(JwtProperties properties, Clock clock) {
        if (properties.accessTokenExpiration().isNegative()
                || properties.accessTokenExpiration().isZero()
                || properties.refreshTokenExpiration().isNegative()
                || properties.refreshTokenExpiration().isZero()) {
            throw new IllegalArgumentException("JWT expiration must be positive.");
        }
        this.properties = properties;
        this.clock = clock;
        this.signingKey = Keys.hmacShaKeyFor(properties.secret().getBytes(StandardCharsets.UTF_8));
    }

    public TokenResponse issueTokenPair(User user) {
        String accessToken = createToken(
                user.getId(),
                user.getRole(),
                ACCESS_TYPE,
                properties.accessTokenExpiration()
        );
        String refreshToken = createToken(
                user.getId(),
                user.getRole(),
                REFRESH_TYPE,
                properties.refreshTokenExpiration()
        );
        return new TokenResponse(
                "Bearer",
                accessToken,
                properties.accessTokenExpiration().toSeconds(),
                refreshToken,
                properties.refreshTokenExpiration().toSeconds()
        );
    }

    public UserPrincipal parseAccessToken(String token) {
        Claims claims = parseClaims(token, ACCESS_TYPE);
        return new UserPrincipal(
                UUID.fromString(claims.getSubject()),
                UserRole.valueOf(claims.get(ROLE_CLAIM, String.class))
        );
    }

    public UUID parseRefreshToken(String token) {
        Claims claims = parseClaims(token, REFRESH_TYPE);
        return UUID.fromString(claims.getSubject());
    }

    public Duration refreshTokenExpiration() {
        return properties.refreshTokenExpiration();
    }

    private String createToken(UUID userId, UserRole role, String type, Duration expiration) {
        Instant issuedAt = clock.instant();
        return Jwts.builder()
                .subject(userId.toString())
                .claim(ROLE_CLAIM, role.name())
                .claim(TYPE_CLAIM, type)
                .issuedAt(Date.from(issuedAt))
                .expiration(Date.from(issuedAt.plus(expiration)))
                .id(UUID.randomUUID().toString())
                .signWith(signingKey)
                .compact();
    }

    private Claims parseClaims(String token, String expectedType) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(signingKey)
                    .clock(() -> Date.from(clock.instant()))
                    .build()
                    .parseSignedClaims(token)
                    .getPayload();
            if (!expectedType.equals(claims.get(TYPE_CLAIM, String.class))) {
                throw new InvalidTokenException();
            }
            return claims;
        } catch (JwtException | IllegalArgumentException exception) {
            throw new InvalidTokenException();
        }
    }
}
