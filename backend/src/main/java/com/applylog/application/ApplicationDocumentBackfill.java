package com.applylog.application;

import java.io.IOException;
import java.time.Instant;
import java.util.UUID;

import com.applylog.coverletter.CoverLetterQuestion;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobpostingattachment.JobPostingAttachment;
import com.applylog.jobpostingattachment.JobPostingAttachmentRepository;
import com.applylog.recruitment.RecruitmentStage;
import com.applylog.storage.FileStorage;
import com.applylog.storage.StoredFile;
import com.applylog.submissionfile.SubmissionFile;
import com.applylog.submissionfile.SubmissionFileRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Converts legacy application fields and files into the document page the first time the app starts.
 * It is intentionally idempotent: a page that already has a document is never overwritten.
 */
@Component
public class ApplicationDocumentBackfill implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(ApplicationDocumentBackfill.class);

    private final ApplicationRepository applicationRepository;
    private final ApplicationDocumentRepository documentRepository;
    private final ApplicationAssetRepository assetRepository;
    private final SubmissionFileRepository submissionFileRepository;
    private final JobPostingAttachmentRepository attachmentRepository;
    private final FileStorage storage;
    private final ObjectMapper objectMapper;
    private final boolean enabled;

    public ApplicationDocumentBackfill(ApplicationRepository applicationRepository,
                                       ApplicationDocumentRepository documentRepository,
                                       ApplicationAssetRepository assetRepository,
                                       SubmissionFileRepository submissionFileRepository,
                                       JobPostingAttachmentRepository attachmentRepository,
                                       FileStorage storage,
                                       ObjectMapper objectMapper,
                                       @Value("${app.application-document.backfill-on-startup:false}") boolean enabled) {
        this.applicationRepository = applicationRepository;
        this.documentRepository = documentRepository;
        this.assetRepository = assetRepository;
        this.submissionFileRepository = submissionFileRepository;
        this.attachmentRepository = attachmentRepository;
        this.storage = storage;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        int count = backfillMissingDocuments();
        int snapshotCount = syncExistingCompanySnapshots();
        if (count > 0 || snapshotCount > 0) {
            log.info("Backfilled {} application document page(s) and {} company snapshot(s)", count, snapshotCount);
        }
    }

    @Transactional
    public int backfillMissingDocuments() {
        int count = 0;
        for (Application application : applicationRepository.findAll()) {
            if (documentRepository.findByApplicationId(application.getId()).isPresent()) continue;
            ObjectNode content = objectMapper.createObjectNode().put("schemaVersion", ApplicationDocumentService.CURRENT_SCHEMA_VERSION);
            ObjectNode sections = content.putObject("sections");
            for (ApplicationDocumentSection section : ApplicationDocumentSection.values()) sections.putArray(section.name());
            migrateApplication(application, sections);
            documentRepository.save(ApplicationDocument.create(application,
                    ApplicationDocumentService.CURRENT_SCHEMA_VERSION, content.toString()));
            count++;
        }
        return count;
    }

    @Transactional
    int syncExistingCompanySnapshots() {
        int count = 0;
        for (Application application : applicationRepository.findAll()) {
            if (application.getJobPosting() != null || application.getCompanyNameSnapshot() != null) continue;
            var document = documentRepository.findByApplicationId(application.getId()).orElse(null);
            if (document == null) continue;
            try {
                JsonNode content = objectMapper.readTree(document.getContentJson());
                JsonNode blocks = content.path("sections").path(ApplicationDocumentSection.COMPANY_NAME.name());
                if (!blocks.isArray()) continue;
                for (JsonNode block : blocks) {
                    String text = block.path("text").asText("").trim();
                    if ("paragraph".equals(block.path("type").asText()) && !text.isEmpty()) {
                        application.updateCompanyNameSnapshot(text);
                        count++;
                        break;
                    }
                }
            } catch (IOException exception) {
                log.warn("Could not sync company snapshot; applicationId={}", application.getId(), exception);
            }
        }
        return count;
    }

    private void migrateApplication(Application application, ObjectNode sections) {
        JobPosting posting = application.getJobPosting();
        ArrayNode companyName = sections.withArray(ApplicationDocumentSection.COMPANY_NAME.name());
        ArrayNode companyInfo = sections.withArray(ApplicationDocumentSection.COMPANY_INFO.name());
        ArrayNode period = sections.withArray(ApplicationDocumentSection.APPLICATION_PERIOD.name());
        ArrayNode stages = sections.withArray(ApplicationDocumentSection.RECRUITMENT_STAGE.name());
        ArrayNode covers = sections.withArray(ApplicationDocumentSection.COVER_LETTER.name());
        ArrayNode jobPosting = sections.withArray(ApplicationDocumentSection.JOB_POSTING.name());
        ArrayNode submissions = sections.withArray(ApplicationDocumentSection.SUBMISSION.name());

        String company = posting == null ? application.getCompanyNameSnapshot() : posting.getCompany().getName();
        if (application.getPageTitle() == null || application.getPageTitle().isBlank()) {
            application.updatePageTitle(firstNonBlank(application.getTemporaryTitle(), company, ApplicationService.DEFAULT_PAGE_TITLE));
        }
        addParagraph(companyName, firstNonBlank(company, application.getPageTitle(), application.getTemporaryTitle()));
        if (posting != null) {
            addParagraph(companyInfo, posting.getCompany().getMemo());
            addParagraph(jobPosting, posting.getTitle());
            addParagraph(jobPosting, posting.getPosition());
            addParagraph(jobPosting, posting.getOriginalContent());
            addUrl(jobPosting, posting.getSourceUrl());
            addPeriod(period, posting.getRecruitmentStartAt(), posting.getRecruitmentDeadlineAt(), application.getAppliedAt());
            for (JobPostingAttachment attachment : attachmentRepository.findAllByJobPostingIdOrderByCreatedAtDesc(posting.getId())) {
                ObjectNode block = migrateAsset(application, attachment.getOriginalFileName(), attachment.getContentType(),
                        attachment.getFileSize(), attachment.getStorageKey(), attachment.getDescription());
                if (block != null) jobPosting.add(block);
            }
        } else {
            addPeriod(period, null, null, application.getAppliedAt());
        }

        application.getRecruitmentStages().stream()
                .sorted(java.util.Comparator.comparingInt(RecruitmentStage::getSequence))
                .forEach(stage -> addParagraph(stages, stage.getSequence() + ". " + stage.getName()
                        + " · " + stage.getStatus() + (stage.getScheduledAt() == null ? "" : " · " + stage.getScheduledAt())));

        application.getCoverLetterQuestions().stream()
                .sorted(java.util.Comparator.comparingInt(CoverLetterQuestion::getSequence))
                .forEach(question -> addCoverQuestion(covers, question));

        for (SubmissionFile file : submissionFileRepository.findAllByApplicationIdOrderByCreatedAtDesc(application.getId())) {
            ObjectNode block = migrateAsset(application, file.getOriginalFileName(), file.getContentType(),
                    file.getFileSize(), file.getStorageKey(), file.getDescription());
            if (block != null) submissions.add(block);
        }
    }

    private void addCoverQuestion(ArrayNode target, CoverLetterQuestion question) {
        ObjectNode block = objectMapper.createObjectNode()
                .put("id", UUID.randomUUID().toString())
                .put("type", "cover_question")
                .put("question", question.getContent() == null ? "" : question.getContent())
                .put("collapsed", true);
        if (question.getCharacterLimit() != null) block.put("characterLimit", question.getCharacterLimit());
        ArrayNode answers = block.putArray("answerBlocks");
        if (question.getAnswer() != null && question.getAnswer().getContent() != null) {
            addParagraph(answers, question.getAnswer().getContent());
        }
        target.add(block);
    }

    private ObjectNode migrateAsset(Application application, String name, String contentType, long fileSize,
                                     String oldStorageKey, String description) {
        UUID assetId = UUID.randomUUID();
        String newStorageKey = "users/%s/applications/%s/assets/%s".formatted(
                application.getUser().getId(), application.getId(), assetId);
        try {
            StoredFile oldFile = storage.load(oldStorageKey);
            try (var input = oldFile.resource().getInputStream()) {
                long storedSize = storage.store(newStorageKey, input).size();
                ApplicationAssetPurpose purpose = contentType != null && contentType.startsWith("image/")
                        ? ApplicationAssetPurpose.INLINE_IMAGE : ApplicationAssetPurpose.ATTACHMENT;
                assetRepository.save(ApplicationAsset.create(assetId, application, purpose, name,
                        newStorageKey, contentType, storedSize, description));
                return objectMapper.createObjectNode().put("id", assetId.toString())
                        .put("type", purpose == ApplicationAssetPurpose.INLINE_IMAGE ? "image" : "file")
                        .put("assetId", assetId.toString()).put("assetName", name).put("contentType", contentType);
            }
        } catch (IOException | RuntimeException exception) {
            storage.deleteIfExists(newStorageKey);
            log.warn("Could not migrate legacy application file; applicationId={}, fileName={}", application.getId(), name, exception);
            return null;
        }
    }

    private void addParagraph(ArrayNode target, String text) {
        if (text == null || text.isBlank()) return;
        target.addObject().put("id", UUID.randomUUID().toString()).put("type", "paragraph").put("text", text);
    }

    private void addUrl(ArrayNode target, String url) {
        if (url == null || url.isBlank()) return;
        target.addObject().put("id", UUID.randomUUID().toString()).put("type", "link").put("url", url).put("label", url);
    }

    private void addPeriod(ArrayNode target, Instant start, Instant deadline, Instant appliedAt) {
        StringBuilder text = new StringBuilder();
        if (start != null || deadline != null) text.append("모집 기간: ").append(start).append(" ~ ").append(deadline);
        if (appliedAt != null) {
            if (!text.isEmpty()) text.append("\n");
            text.append("지원일: ").append(appliedAt);
        }
        addParagraph(target, text.toString());
    }

    private String firstNonBlank(String... values) {
        for (String value : values) if (value != null && !value.isBlank()) return value;
        return null;
    }
}
