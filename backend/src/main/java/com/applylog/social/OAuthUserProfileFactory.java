package com.applylog.social;

import java.util.Map;

import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Component;

@Component
public class OAuthUserProfileFactory {

    public OAuthUserProfile create(String registrationId, OAuth2User principal) {
        SocialProvider provider = SocialProvider.fromRegistrationId(registrationId);
        return switch (provider) {
            case GOOGLE -> google(principal.getAttributes());
            case NAVER -> naver(principal.getAttributes());
        };
    }

    private OAuthUserProfile google(Map<String, Object> attributes) {
        boolean emailVerified = Boolean.TRUE.equals(attributes.get("email_verified"));
        return new OAuthUserProfile(
                SocialProvider.GOOGLE,
                string(attributes.get("sub")),
                emailVerified ? string(attributes.get("email")) : null,
                emailVerified,
                string(attributes.get("name")),
                string(attributes.get("picture"))
        );
    }

    private OAuthUserProfile naver(Map<String, Object> attributes) {
        Object nested = attributes.get("response");
        if (!(nested instanceof Map<?, ?> response)) {
            throw new InvalidOAuthProfileException();
        }
        String name = string(response.get("name"));
        if (name == null) {
            name = string(response.get("nickname"));
        }
        return new OAuthUserProfile(
                SocialProvider.NAVER,
                string(response.get("id")),
                string(response.get("email")),
                false,
                name,
                string(response.get("profile_image"))
        );
    }

    private String string(Object value) {
        return value instanceof String string ? string : null;
    }
}
