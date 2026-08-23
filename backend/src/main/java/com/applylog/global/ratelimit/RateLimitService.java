package com.applylog.global.ratelimit;

import java.time.Duration;
import java.util.UUID;

public interface RateLimitService {

    void check(UUID userId, String action, int limit, Duration window);
}
