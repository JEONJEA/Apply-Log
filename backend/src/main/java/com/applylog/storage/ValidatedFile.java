package com.applylog.storage;

public record ValidatedFile(String originalFileName, String contentType, long size) {
}
