package com.applylog.application;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.storage.FileStorageProperties;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
class ApplicationDocumentIntegrationTest {
    @TempDir static Path tempStorage;

    @DynamicPropertySource
    static void fileStorageProperties(DynamicPropertyRegistry registry) {
        registry.add("app.file-storage.root", () -> tempStorage.toString());
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired ApplicationDocumentRepository documentRepository;
    @Autowired ApplicationAssetRepository assetRepository;
    @Autowired ApplicationDocumentBackfill documentBackfill;
    @Autowired FileStorageProperties storageProperties;
    @Autowired JdbcTemplate jdbc;

    private User owner;
    private User other;
    private Application application;
    private Application otherApplication;

    @BeforeEach
    void setUp() {
        jdbc.update("delete from application_assets");
        jdbc.update("delete from application_documents");
        jdbc.update("delete from trash_deletion_groups");
        jdbc.update("delete from applications");
        assetRepository.deleteAll();
        documentRepository.deleteAll();
        applicationRepository.deleteAll();
        userRepository.deleteAll();
        owner = userRepository.save(User.createSocial("document-owner@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("document-other@example.com", "Other", null));
        application = applicationRepository.save(Application.create(owner, null, "지원 페이지", 2026,
                ApplicationHalf.FIRST_HALF, null, null, ApplicationStatus.PLANNED, null));
        otherApplication = applicationRepository.save(Application.create(other, null, "다른 페이지", 2026,
                ApplicationHalf.SECOND_HALF, null, null, ApplicationStatus.PLANNED, null));
    }

    @AfterEach
    void cleanDocumentRowsForOtherIntegrationTests() {
        assetRepository.deleteAll();
        documentRepository.deleteAll();
    }

    @Test
    void returnsEmptyPageAndPersistsMixedDocumentBlocksWithOptimisticRevision() throws Exception {
        mockMvc.perform(get("/api/v1/applications/{id}/document", application.getId()).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.schemaVersion").value(1))
                .andExpect(jsonPath("$.revision").value(0))
                .andExpect(jsonPath("$.content.sections.COMPANY_NAME.length()").value(0));

        ObjectNode content = documentContent();
        content.with("sections").withArray("COMPANY_NAME").addObject()
                .put("id", UUID.randomUUID().toString()).put("type", "paragraph").put("text", "ApplyLog");
        String body = objectMapper.writeValueAsString(objectMapper.createObjectNode()
                .set("content", content));

        mockMvc.perform(put("/api/v1/applications/{id}/document", application.getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.sections.COMPANY_NAME[0].text").value("ApplyLog"))
                .andExpect(jsonPath("$.revision").value(0));

        ObjectNode updatedContent = content.deepCopy();
        ((ObjectNode) updatedContent.with("sections").withArray("COMPANY_NAME").get(0)).put("text", "ApplyLog updated");
        mockMvc.perform(put("/api/v1/applications/{id}/document", application.getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(bodyWithRevision(updatedContent, 0)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.revision").value(1));

        mockMvc.perform(put("/api/v1/applications/{id}/document", application.getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON).content(bodyWithRevision(content, 0)))
                .andExpect(status().isConflict()).andExpect(jsonPath("$.code").value("RESOURCE_CONFLICT"));
    }

    @Test
    void protectsDocumentOwnershipAndValidatesAllSections() throws Exception {
        mockMvc.perform(get("/api/v1/applications/{id}/document", otherApplication.getId()).with(auth(owner)))
                .andExpect(status().isNotFound());

        ObjectNode invalid = objectMapper.createObjectNode().put("schemaVersion", 1);
        mockMvc.perform(put("/api/v1/applications/{id}/document", application.getId()).with(auth(owner))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.createObjectNode().set("content", invalid).toString()))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_INPUT"));

        mockMvc.perform(get("/api/v1/applications/{id}/document", application.getId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void validatesCoverLetterDocumentBlocks() throws Exception {
        ObjectNode content = documentContent();
        ObjectNode question = content.with("sections").withArray("COVER_LETTER").addObject()
                .put("type", "cover_question").put("question", "문항").put("answerStatus", "DRAFT");
        question.putArray("answerBlocks").addObject().put("type", "paragraph").put("text", "😀".repeat(20_001));

        mockMvc.perform(put("/api/v1/applications/{id}/document", application.getId()).with(auth(owner))
                .contentType(MediaType.APPLICATION_JSON).content(bodyWithRevision(content, 0)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("content.sections.COVER_LETTER"))
                .andExpect(jsonPath("$.fieldErrors[0].reason")
                        .value("자기소개서 답변은 최대 20,000자까지 작성할 수 있습니다."));
    }

    @Test
    void storesAssetsWithOwnershipAndMovesThemToTrashWhenApplicationIsDeleted() throws Exception {
        byte[] text = "붙여넣은 메모".getBytes(java.nio.charset.StandardCharsets.UTF_8);
        var result = mockMvc.perform(multipart("/api/v1/applications/{id}/assets", application.getId())
                        .file(new MockMultipartFile("file", "메모.txt", "text/plain", text))
                        .param("purpose", "ATTACHMENT").with(auth(owner)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.originalFileName").value("메모.txt"))
                .andExpect(jsonPath("$.storageKey").doesNotExist())
                .andReturn();
        UUID assetId = UUID.fromString(objectMapper.readTree(result.getResponse().getContentAsByteArray()).get("id").asText());
        String storageKey = assetRepository.findById(assetId).orElseThrow().getStorageKey();
        Path storedPath = Path.of(storageProperties.root()).resolve(storageKey);

        mockMvc.perform(get("/api/v1/applications/{applicationId}/assets", application.getId()).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].purpose").value("ATTACHMENT"));
        mockMvc.perform(get("/api/v1/applications/{applicationId}/assets/{assetId}/download", application.getId(), assetId)
                        .with(auth(other))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{applicationId}/assets/{assetId}/download", application.getId(), assetId)
                        .with(auth(owner))).andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(content().bytes(text));

        mockMvc.perform(delete("/api/v1/applications/{id}", application.getId()).with(auth(owner)))
                .andExpect(status().isNoContent());
        org.assertj.core.api.Assertions.assertThat(Files.exists(storedPath)).isTrue();
        org.assertj.core.api.Assertions.assertThat(jdbc.queryForObject(
                "select count(*) from application_assets where id=? and deletion_group_id is not null", Long.class, assetId)).isOne();
        mockMvc.perform(get("/api/v1/trash/companies").with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$[0].rootType").value("APPLICATION"))
                .andExpect(jsonPath("$[0].applicationAssetCount").value(1));
    }

    @Test
    void backfillsLegacyApplicationMetadataOnceWithoutOverwritingAnExistingPage() throws Exception {
        org.assertj.core.api.Assertions.assertThat(documentBackfill.backfillMissingDocuments()).isEqualTo(2);
        org.assertj.core.api.Assertions.assertThat(documentBackfill.backfillMissingDocuments()).isZero();
        mockMvc.perform(get("/api/v1/applications/{id}/document", application.getId()).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.sections.COMPANY_NAME[0].text").value("지원 페이지"));
    }

    private ObjectNode documentContent() {
        ObjectNode content = objectMapper.createObjectNode().put("schemaVersion", 1);
        ObjectNode sections = content.putObject("sections");
        for (ApplicationDocumentSection section : ApplicationDocumentSection.values()) sections.putArray(section.name());
        return content;
    }

    private String bodyWithRevision(ObjectNode content, long revision) throws Exception {
        ObjectNode body = objectMapper.createObjectNode().set("content", content.deepCopy());
        body.put("revision", revision);
        return objectMapper.writeValueAsString(body);
    }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
