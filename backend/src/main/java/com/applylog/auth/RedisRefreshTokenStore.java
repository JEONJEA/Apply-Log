package com.applylog.auth;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisRefreshTokenStore implements RefreshTokenStore {

    private static final String KEY_PREFIX = "auth:refresh:";
    private static final DefaultRedisScript<Long> ROTATE_SCRIPT = new DefaultRedisScript<>(
            "local current = redis.call('GET', KEYS[1]); "
                    + "if current ~= ARGV[1] then return 0 end; "
                    + "redis.call('SET', KEYS[1], ARGV[2], 'PX', ARGV[3]); "
                    + "return 1;",
            Long.class
    );

    private final StringRedisTemplate redisTemplate;

    public RedisRefreshTokenStore(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void save(UUID userId, String tokenHash, Duration ttl) {
        redisTemplate.opsForValue().set(key(userId), tokenHash, ttl);
    }

    @Override
    public boolean rotate(UUID userId, String currentTokenHash, String newTokenHash, Duration ttl) {
        Long result = redisTemplate.execute(
                ROTATE_SCRIPT,
                List.of(key(userId)),
                currentTokenHash,
                newTokenHash,
                Long.toString(ttl.toMillis())
        );
        return Long.valueOf(1L).equals(result);
    }

    @Override
    public void delete(UUID userId) {
        redisTemplate.delete(key(userId));
    }

    private String key(UUID userId) {
        return KEY_PREFIX + userId;
    }
}
