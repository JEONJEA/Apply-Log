package com.applylog.trash.dto;

import java.util.UUID;

public record CompanyRestoreResponse(UUID deletionGroupId, UUID companyId, String companyName, String message) {}
