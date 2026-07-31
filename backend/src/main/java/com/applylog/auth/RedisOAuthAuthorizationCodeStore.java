package com.applylog.auth;

import java.time.Duration;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.stereotype.Component;

@Component
public class RedisOAuthAuthorizationCodeStore implements OAuthAuthorizationCodeStore {

    private static final String KEY_PREFIX = "auth:oauth-code:";
    private static final DefaultRedisScript<String> CONSUME_SCRIPT = new DefaultRedisScript<>(
            "local value = redis.call('GET', KEYS[1]); "
                    + "if not value then return nil end; "
                    + "redis.call('DEL', KEYS[1]); "
                    + "return value;",
            String.class
    );

    private final StringRedisTemplate redisTemplate;

    public RedisOAuthAuthorizationCodeStore(StringRedisTemplate redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    @Override
    public void save(String codeHash, UUID userId, Duration ttl) {
        redisTemplate.opsForValue().set(key(codeHash), userId.toString(), ttl);
    }

    @Override
    public Optional<UUID> consume(String codeHash) {
        String value = redisTemplate.execute(CONSUME_SCRIPT, List.of(key(codeHash)));
        if (value == null) {
            return Optional.empty();
        }
        try {
            return Optional.of(UUID.fromString(value));
        } catch (IllegalArgumentException exception) {
            return Optional.empty();
        }
    }

    private String key(String codeHash) {
        return KEY_PREFIX + codeHash;
    }
}
