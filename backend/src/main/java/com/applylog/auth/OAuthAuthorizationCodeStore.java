package com.applylog.auth;

import java.time.Duration;
import java.util.Optional;
import java.util.UUID;

public interface OAuthAuthorizationCodeStore {

    void save(String codeHash, UUID userId, Duration ttl);

    Optional<UUID> consume(String codeHash);
}
