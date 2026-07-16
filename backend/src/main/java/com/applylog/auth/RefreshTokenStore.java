package com.applylog.auth;

import java.time.Duration;
import java.util.UUID;

public interface RefreshTokenStore {

    void save(UUID userId, String tokenHash, Duration ttl);

    boolean rotate(UUID userId, String currentTokenHash, String newTokenHash, Duration ttl);

    void delete(UUID userId);
}
