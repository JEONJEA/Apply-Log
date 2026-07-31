package com.applylog.user;

import java.util.List;
import java.util.UUID;

import com.applylog.social.SocialAccount;
import com.applylog.social.SocialProvider;

public record UserResponse(
        UUID id,
        String email,
        String name,
        String profileImageUrl,
        List<SocialProvider> providers,
        UserRole role
) {

    public static UserResponse from(User user, List<SocialAccount> socialAccounts) {
        return new UserResponse(
                user.getId(),
                user.getEmail(),
                user.getName(),
                user.getProfileImageUrl(),
                socialAccounts.stream().map(SocialAccount::getProvider).toList(),
                user.getRole()
        );
    }
}
