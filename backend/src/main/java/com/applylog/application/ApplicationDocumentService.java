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
        validateCoverLetterBlocks(sections.path(ApplicationDocumentSection.COVER_LETTER.name()));
        try {
            return new DocumentContent(version.intValue(), objectMapper.writeValueAsString(content));
        } catch (JsonProcessingException exception) {
            throw invalid("content", "문서 내용을 저장할 수 없습니다.");
        }
    }

    private void validateCoverLetterBlocks(JsonNode blocks) {
        for (JsonNode block : blocks) {
            if (!"cover_question".equals(block.path("type").asText())) continue;
            String question = block.path("question").asText("");
            if (question.codePointCount(0, question.length()) > 5_000) {
                throw invalid("content.sections.COVER_LETTER", "자기소개서 문항은 최대 5,000자까지 작성할 수 있습니다.");
            }
            JsonNode characterLimit = block.get("characterLimit");
            if (characterLimit != null && (!characterLimit.isIntegralNumber()
                    || characterLimit.intValue() < 1 || characterLimit.intValue() > 20_000)) {
                throw invalid("content.sections.COVER_LETTER", "자기소개서 글자 수 제한은 1자 이상 20,000자 이하여야 합니다.");
            }
            JsonNode answerBlocks = block.get("answerBlocks");
            if (answerBlocks != null && !answerBlocks.isArray()) {
                throw invalid("content.sections.COVER_LETTER", "자기소개서 답변은 블록 배열이어야 합니다.");
            }
            if (answerTextLength(answerBlocks) > 20_000) {
                throw invalid("content.sections.COVER_LETTER", "자기소개서 답변은 최대 20,000자까지 작성할 수 있습니다.");
            }
            JsonNode answerStatus = block.get("answerStatus");
            if (answerStatus != null && (!answerStatus.isTextual()
                    || !("DRAFT".equals(answerStatus.asText()) || "SUBMITTED".equals(answerStatus.asText())))) {
                throw invalid("content.sections.COVER_LETTER", "자기소개서 답변 상태가 올바르지 않습니다.");
            }
            if ("DRAFT".equals(block.path("answerStatus").asText()) && !block.path("submittedAt").isMissingNode()
                    && !block.path("submittedAt").isNull()) {
                throw invalid("content.sections.COVER_LETTER", "임시 저장 답변에는 제출 시각을 지정할 수 없습니다.");
            }
        }
    }

    private int answerTextLength(JsonNode blocks) {
        if (blocks == null || !blocks.isArray()) return 0;
        int length = 0;
        for (JsonNode block : blocks) {
            if (block.path("text").isTextual()) {
                String text = block.path("text").asText();
                length += text.codePointCount(0, text.length());
            }
            length += answerTextLength(block.path("answerBlocks"));
        }
        return length;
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
