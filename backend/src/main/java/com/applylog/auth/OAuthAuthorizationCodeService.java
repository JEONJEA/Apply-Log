package com.applylog.auth;

import java.security.SecureRandom;
import java.util.Base64;
import java.util.UUID;

import org.springframework.stereotype.Service;

@Service
public class OAuthAuthorizationCodeService {

    private static final int CODE_BYTES = 32;

    private final OAuthAuthorizationCodeStore codeStore;
    private final OAuthProperties properties;
    private final TokenHash tokenHash;
    private final SecureRandom secureRandom = new SecureRandom();

    public OAuthAuthorizationCodeService(
            OAuthAuthorizationCodeStore codeStore,
            OAuthProperties properties,
            TokenHash tokenHash
    ) {
        this.codeStore = codeStore;
        this.properties = properties;
        this.tokenHash = tokenHash;
    }

    public String issue(UUID userId) {
        byte[] bytes = new byte[CODE_BYTES];
        secureRandom.nextBytes(bytes);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        codeStore.save(tokenHash.hash(code), userId, properties.authorizationCodeTtl());
        return code;
    }

    public UUID consume(String code) {
        return codeStore.consume(tokenHash.hash(code)).orElseThrow(InvalidTokenException::new);
    }
}
