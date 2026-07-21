package com.applylog.dashboard.dto;

import com.applylog.application.ApplicationStatus;

public record ApplicationStatusCountResponse(ApplicationStatus status, long count) {
}
