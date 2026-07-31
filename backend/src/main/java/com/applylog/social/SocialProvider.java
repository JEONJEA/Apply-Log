package com.applylog.social;

public enum SocialProvider {
    GOOGLE("Google 사용자"),
    NAVER("네이버 사용자");

    private final String fallbackName;

    SocialProvider(String fallbackName) {
        this.fallbackName = fallbackName;
    }

    public String fallbackName() {
        return fallbackName;
    }

    public static SocialProvider fromRegistrationId(String registrationId) {
        return switch (registrationId) {
            case "google" -> GOOGLE;
            case "naver" -> NAVER;
            default -> throw new UnsupportedOAuthProviderException();
        };
    }
}
