package com.applylog.trash;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.trash")
public record TrashProperties(int retentionDays) {
    public TrashProperties {
        if (retentionDays < 1) throw new IllegalArgumentException("휴지통 보관 기간은 1일 이상이어야 합니다.");
    }
}
