package com.applylog.auth;

import java.util.UUID;

import com.applylog.user.UserRole;

public record UserPrincipal(UUID userId, UserRole role) {
}
