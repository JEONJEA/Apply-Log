package com.applylog.application.dto;

import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.constraints.NotNull;

public record ApplicationDocumentUpdateRequest(
        @NotNull(message = "문서 내용이 필요합니다.") JsonNode content,
        Long revision
) {
}
