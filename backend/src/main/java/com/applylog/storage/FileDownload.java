package com.applylog.storage;

import org.springframework.core.io.Resource;

public record FileDownload(Resource resource, String originalFileName, String contentType, long size) {
}
