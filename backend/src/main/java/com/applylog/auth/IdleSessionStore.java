package com.applylog.auth;

import java.time.Duration;
import java.util.UUID;

public interface IdleSessionStore {

    void create(UUID userId, Duration ttl);

    boolean touch(UUID userId, Duration ttl);

    boolean exists(UUID userId);

    void delete(UUID userId);
}
