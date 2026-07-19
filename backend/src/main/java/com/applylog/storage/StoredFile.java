package com.applylog.storage;

import org.springframework.core.io.Resource;

public record StoredFile(String storageKey, Resource resource, long size) {
}
