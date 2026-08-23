package com.applylog.auth;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisIdleSessionStore implements IdleSessionStore {

    private static final String KEY_PREFIX = "auth:idle:";
    private static final DefaultRedisScript<Long> TOUCH_SCRIPT = new DefaultRedisScript<>(
            "if redis.call('EXISTS', KEYS[1]) == 0 then return 0 end; "
                    + "redis.call('PEXPIRE', KEYS[1], ARGV[1]); "
                    + "return 1;",
            Long.class
    );

    private final StringRedisTemplate redisTemplate;

    public RedisIdleSessionStore(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void create(UUID userId, Duration ttl) {
        redisTemplate.opsForValue().set(key(userId), "1", ttl);
    }

    @Override
    public boolean touch(UUID userId, Duration ttl) {
        Long result = redisTemplate.execute(
                TOUCH_SCRIPT,
                List.of(key(userId)),
                Long.toString(ttl.toMillis())
        );
        return Long.valueOf(1L).equals(result);
    }

    @Override
    public boolean exists(UUID userId) {
        Boolean result = redisTemplate.hasKey(key(userId));
        return Boolean.TRUE.equals(result);
    }

    @Override
    public void delete(UUID userId) {
        redisTemplate.delete(key(userId));
    }

    private String key(UUID userId) {
        return KEY_PREFIX + userId;
    }
}
