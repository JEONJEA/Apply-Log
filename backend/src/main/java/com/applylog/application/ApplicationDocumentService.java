package com.applylog.application;

import java.util.Map;
import java.util.UUID;
import java.util.LinkedHashMap;

import com.applylog.application.dto.ApplicationDocumentResponse;
import com.applylog.application.dto.ApplicationDocumentUpdateRequest;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApplicationDocumentService {
    public static final int CURRENT_SCHEMA_VERSION = 1;

    private final ApplicationRepository applicationRepository;
    private final ApplicationDocumentRepository documentRepository;
    private final ObjectMapper objectMapper;

    public ApplicationDocumentService(ApplicationRepository applicationRepository,
                                      ApplicationDocumentRepository documentRepository,
                                      ObjectMapper objectMapper) {
        this.applicationRepository = applicationRepository;
        this.documentRepository = documentRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ApplicationDocumentResponse get(UUID userId, UUID applicationId) {
        Application application = findApplication(userId, applicationId);
        return documentRepository.findByApplicationId(applicationId)
                .map(this::toResponse)
                .orElseGet(() -> emptyResponse());
    }

    @Transactional
    public ApplicationDocumentResponse update(UUID userId, UUID applicationId,
                                              ApplicationDocumentUpdateRequest request) {
        Application application = findApplication(userId, applicationId);
        DocumentContent content = validate(request.content());
        if (application.getJobPosting() == null) {
            application.updateCompanyNameSnapshot(firstParagraph(request.content(), ApplicationDocumentSection.COMPANY_NAME.name()));
        }
        ApplicationDocument document = documentRepository.findByApplicationId(applicationId).orElse(null);
        if (document == null) {
            document = documentRepository.saveAndFlush(ApplicationDocument.create(application,
                    content.schemaVersion(), content.serialized()));
        } else {
            if (request.revision() != null && request.revision() != document.getRevision()) {
                throw new ResourceConflictException("지원 페이지가 다른 곳에서 수정되었습니다. 페이지를 새로고침한 뒤 다시 저장해 주세요.");
            }
            document.update(content.schemaVersion(), content.serialized());
            document = documentRepository.saveAndFlush(document);
        }
        return toResponse(document);
    }

    private ApplicationDocumentResponse emptyResponse() {
        return new ApplicationDocumentResponse(CURRENT_SCHEMA_VERSION, emptyContent(), 0L);
    }

    private ApplicationDocumentResponse toResponse(ApplicationDocument document) {
        try {
            return new ApplicationDocumentResponse(document.getSchemaVersion(),
                    objectMapper.readTree(document.getContentJson()), document.getRevision());
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("지원 페이지 문서를 읽을 수 없습니다.", exception);
        }
    }

    private DocumentContent validate(JsonNode content) {
        if (content == null || !content.isObject()) throw invalid("content", "문서 내용은 객체여야 합니다.");
        JsonNode version = content.get("schemaVersion");
        if (version == null || !version.canConvertToInt() || version.intValue() != CURRENT_SCHEMA_VERSION) {
            throw invalid("content.schemaVersion", "지원하지 않는 문서 버전입니다.");
        }
        JsonNode sections = content.get("sections");
        if (sections == null || !sections.isObject()) throw invalid("content.sections", "문서 섹션이 필요합니다.");
        for (ApplicationDocumentSection section : ApplicationDocumentSection.values()) {
            JsonNode value = sections.get(section.name());
            if (value == null || !value.isArray()) {
                throw invalid("content.sections." + section.name(), "섹션 내용은 배열이어야 합니다.");
            }
        }
        try {
            return new DocumentContent(version.intValue(), objectMapper.writeValueAsString(content));
        } catch (JsonProcessingException exception) {
            throw invalid("content", "문서 내용을 저장할 수 없습니다.");
        }
    }

    private JsonNode emptyContent() {
        Map<String, Object> sections = new LinkedHashMap<>();
        for (ApplicationDocumentSection section : ApplicationDocumentSection.values()) sections.put(section.name(), java.util.List.of());
        return objectMapper.createObjectNode()
                .put("schemaVersion", CURRENT_SCHEMA_VERSION)
                .set("sections", objectMapper.valueToTree(sections));
    }

    private String firstParagraph(JsonNode content, String sectionName) {
        JsonNode blocks = content.path("sections").path(sectionName);
        if (!blocks.isArray()) return null;
        for (JsonNode block : blocks) {
            if ("paragraph".equals(block.path("type").asText())) {
                String text = block.path("text").asText("").trim();
                if (!text.isEmpty()) return text;
            }
        }
        return null;
    }

    private Application findApplication(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("지원 페이지 문서가 올바르지 않습니다.", field, reason);
    }

    private record DocumentContent(int schemaVersion, String serialized) {
    }
}
