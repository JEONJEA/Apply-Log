package com.applylog.company.dto;

import java.time.Instant;
import java.util.UUID;

import com.applylog.company.Company;

public record CompanyResponse(
        UUID id,
        String name,
        String memo,
        Instant createdAt,
        Instant updatedAt
) {
    public static CompanyResponse from(Company company) {
        return new CompanyResponse(
                company.getId(), company.getName(), company.getMemo(),
                company.getCreatedAt(), company.getUpdatedAt()
        );
    }
}
