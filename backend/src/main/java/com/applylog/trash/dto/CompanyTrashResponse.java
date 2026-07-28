package com.applylog.trash.dto;

import java.time.Instant;
import java.util.UUID;

public record CompanyTrashResponse(UUID deletionGroupId, UUID companyId, String companyName,
                                   Instant deletedAt, Instant purgeAt, int retentionDays) {}
