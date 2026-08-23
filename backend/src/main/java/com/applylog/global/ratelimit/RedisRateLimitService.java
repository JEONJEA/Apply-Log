package com.applylog.global.ratelimit;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import com.applylog.global.error.RateLimitExceededException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisRateLimitService implements RateLimitService {

    private static final Logger log = LoggerFactory.getLogger(RedisRateLimitService.class);
    private static final String KEY_PREFIX = "rate-limit:inquiries:";
    private static final DefaultRedisScript<Long> INCREMENT_SCRIPT = new DefaultRedisScript<>(
            "local current = redis.call('INCR', KEYS[1]); "
                    + "if current == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; "
                    + "return current;",
            Long.class
    );

    private final StringRedisTemplate redisTemplate;

    public RedisRateLimitService(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void check(UUID userId, String action, int limit, Duration window) {
        try {
            Long count = redisTemplate.execute(
                    INCREMENT_SCRIPT,
                    List.of(key(userId, action)),
                    Long.toString(window.toSeconds())
            );
            if (count != null && count > limit) {
                throw new RateLimitExceededException("요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.");
            }
        } catch (RateLimitExceededException exception) {
            throw exception;
        } catch (RuntimeException exception) {
            log.warn("Rate limit store unavailable; allowing request. action={}", action);
        }
    }

    private String key(UUID userId, String action) {
        return KEY_PREFIX + action + ":" + userId;
    }
}
