package com.applylog.storage;

import java.util.Set;

public enum FileValidationProfile {
    SUBMISSION(Set.of("pdf", "doc", "docx", "hwp", "hwpx", "ppt", "pptx", "xls", "xlsx", "txt", "png", "jpg", "jpeg")),
    JOB_POSTING_ATTACHMENT(Set.of("pdf", "png", "jpg", "jpeg", "webp", "txt")),
    DOCUMENT_ASSET(Set.of("pdf", "doc", "docx", "hwp", "hwpx", "ppt", "pptx", "xls", "xlsx", "txt", "png", "jpg", "jpeg", "webp"));

    private final Set<String> extensions;

    FileValidationProfile(Set<String> extensions) { this.extensions = extensions; }
    public boolean allows(String extension) { return extensions.contains(extension); }
}
