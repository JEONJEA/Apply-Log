package com.applylog.application.dto;

import com.fasterxml.jackson.databind.JsonNode;

public record ApplicationDocumentResponse(
        int schemaVersion,
        JsonNode content,
        long revision
) {
}
