package com.applylog.social;

public record OAuthUserProfile(
        SocialProvider provider,
        String providerUserId,
        String email,
        boolean emailVerified,
        String name,
        String profileImageUrl
) {
    public OAuthUserProfile {
        if (provider == null || providerUserId == null || providerUserId.isBlank()) {
            throw new InvalidOAuthProfileException();
        }
        providerUserId = providerUserId.trim();
        email = trimToNull(email);
        name = trimToNull(name);
        profileImageUrl = trimToNull(profileImageUrl);
    }

    public String displayName() {
        return name == null ? provider.fallbackName() : name;
    }

    private static String trimToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }
}
