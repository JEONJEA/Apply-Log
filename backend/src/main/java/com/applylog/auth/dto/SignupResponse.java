package com.applylog.auth.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.user.User;

public record SignupResponse(UUID id, String email, Instant createdAt) {

    public static SignupResponse from(User user) {
        return new SignupResponse(user.getId(), user.getEmail(), user.getCreatedAt());
    }
}
