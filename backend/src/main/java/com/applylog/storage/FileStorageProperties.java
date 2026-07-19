package com.applylog.storage;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.util.unit.DataSize;

@ConfigurationProperties(prefix = "app.file-storage")
public record FileStorageProperties(String root, DataSize maxFileSize) {
}
