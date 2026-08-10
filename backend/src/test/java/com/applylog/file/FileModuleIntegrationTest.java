package com.applylog.file;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.authentication;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationHalf;
import com.applylog.application.ApplicationRepository;
import com.applylog.application.ApplicationStatus;
import com.applylog.application.EmploymentType;
import com.applylog.auth.UserPrincipal;
import com.applylog.company.Company;
import com.applylog.company.CompanyRepository;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.jobpostingattachment.JobPostingAttachmentRepository;
import com.applylog.storage.FileStorageProperties;
import com.applylog.submissionfile.SubmissionFileRepository;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@ActiveProfiles("test")
@SpringBootTest
@AutoConfigureMockMvc
class FileModuleIntegrationTest {
    private static final byte[] PDF = "%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF".getBytes();
    private static final byte[] PNG = new byte[]{(byte) 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
            0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0};

    @TempDir static Path tempStorage;

    @DynamicPropertySource
    static void fileStorageProperties(DynamicPropertyRegistry registry) {
        registry.add("app.file-storage.root", () -> tempStorage.toString());
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired CompanyRepository companyRepository;
    @Autowired JobPostingRepository jobPostingRepository;
    @Autowired ApplicationRepository applicationRepository;
    @Autowired SubmissionFileRepository submissionFileRepository;
    @Autowired JobPostingAttachmentRepository attachmentRepository;
    @Autowired FileStorageProperties storageProperties;
    @Autowired JdbcTemplate jdbcTemplate;

    private User owner;
    private User other;
    private Application application;
    private Application otherApplication;
    private JobPosting postingWithoutApplication;

    @BeforeEach
    void setUp() {
        for (String table : List.of("trash_deletion_groups", "application_assets", "application_documents",
                "cover_letter_answers", "cover_letter_questions", "recruitment_stages", "submission_files",
                "applications", "job_posting_attachments", "job_postings", "companies", "users")) {
            jdbcTemplate.update("delete from " + table);
        }
        submissionFileRepository.deleteAll();
        attachmentRepository.deleteAll();
        applicationRepository.deleteAll();
        jobPostingRepository.deleteAll();
        companyRepository.deleteAll();
        userRepository.deleteAll();

        owner = userRepository.save(User.createSocial("owner-file@example.com", "Owner", null));
        other = userRepository.save(User.createSocial("other-file@example.com", "Other", null));
        Company company = companyRepository.save(Company.create(owner, "Apply Corp", null));
        Company otherCompany = companyRepository.save(Company.create(other, "Other Corp", null));
        JobPosting posting = jobPostingRepository.save(posting(owner, company, "Backend"));
        postingWithoutApplication = jobPostingRepository.save(posting(owner, company, "Frontend"));
        JobPosting otherPosting = jobPostingRepository.save(posting(other, otherCompany, "Other"));
        application = applicationRepository.save(application(owner, posting));
        otherApplication = applicationRepository.save(application(other, otherPosting));
    }

    @Test
    void submissionFileCrudDownloadAndSafeFileName() throws Exception {
        UUID fileId = uploadSubmission(application.getId(), owner,
                new MockMultipartFile("file", "../이력서 최종.pdf", "application/pdf", PDF), "RESUME", " 최종본 ");

        var metadata = submissionFileRepository.findById(fileId).orElseThrow();
        Path storedPath = storageRoot().resolve(metadata.getStorageKey());
        assertThat(Files.readAllBytes(storedPath)).isEqualTo(PDF);

        mockMvc.perform(get("/api/v1/applications/{applicationId}/files", application.getId()).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].originalFileName").value("이력서 최종.pdf"))
                .andExpect(jsonPath("$[0].description").value("최종본"))
                .andExpect(jsonPath("$[0].storageKey").doesNotExist())
                .andExpect(jsonPath("$[0].downloadUrl").exists());

        mockMvc.perform(get("/api/v1/applications/{applicationId}/files/{fileId}/download", application.getId(), fileId)
                        .with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().longValue("Content-Length", PDF.length))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("attachment")))
                .andExpect(content().bytes(PDF));

        mockMvc.perform(patch("/api/v1/applications/{applicationId}/files/{fileId}", application.getId(), fileId)
                        .with(auth(owner)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"fileType\":\"CERTIFICATE\",\"description\":null}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.fileType").value("CERTIFICATE"))
                .andExpect(jsonPath("$.description").doesNotExist());

        mockMvc.perform(delete("/api/v1/applications/{applicationId}/files/{fileId}", application.getId(), fileId)
                        .with(auth(owner)))
                .andExpect(status().isNoContent());
        assertThat(Files.exists(storedPath)).isFalse();
        assertThat(submissionFileRepository.findById(fileId)).isEmpty();
    }

    @Test
    void rejectsInvalidSubmissionFilesAndUnauthenticatedRequest() throws Exception {
        mockMvc.perform(multipart("/api/v1/applications/{id}/files", application.getId())
                        .file(new MockMultipartFile("file", "empty.pdf", "application/pdf", new byte[0]))
                        .param("fileType", "RESUME").with(auth(owner)))
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.code").value("INVALID_INPUT"));

        mockMvc.perform(multipart("/api/v1/applications/{id}/files", application.getId())
                        .file(new MockMultipartFile("file", "resume.pdf", "application/pdf", "MZ executable".getBytes()))
                        .param("fileType", "RESUME").with(auth(owner)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(multipart("/api/v1/applications/{id}/files", application.getId())
                        .file(new MockMultipartFile("file", "run.exe", "application/octet-stream", "MZ".getBytes()))
                        .param("fileType", "OTHER").with(auth(owner)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(multipart("/api/v1/applications/{id}/files", application.getId())
                        .file(new MockMultipartFile("file", "resume.pdf", "image/png", PDF))
                        .param("fileType", "RESUME").with(auth(owner)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(multipart("/api/v1/applications/{id}/files", application.getId())
                        .file(new MockMultipartFile("file", "large.pdf", "application/pdf", new byte[20 * 1024 * 1024 + 1]))
                        .param("fileType", "RESUME").with(auth(owner)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/applications/{id}/files", application.getId()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void hidesSubmissionFilesAcrossOwnersAndMismatchedParents() throws Exception {
        UUID ownerFile = uploadSubmission(application.getId(), owner,
                new MockMultipartFile("file", "resume.pdf", "application/pdf", PDF), "RESUME", null);
        UUID otherFile = uploadSubmission(otherApplication.getId(), other,
                new MockMultipartFile("file", "other.pdf", "application/pdf", PDF), "RESUME", null);

        mockMvc.perform(get("/api/v1/applications/{applicationId}/files/{fileId}", application.getId(), otherFile)
                        .with(auth(owner))).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/applications/{applicationId}/files/{fileId}", otherApplication.getId(), ownerFile)
                        .with(auth(owner))).andExpect(status().isNotFound());
    }

    @Test
    void attachmentCrudAllowsMultipleSameTypesAndParentDeleteCleansFiles() throws Exception {
        UUID first = uploadAttachment(postingWithoutApplication.getId(), owner,
                new MockMultipartFile("file", "capture.png", "image/png", PNG), "SCREENSHOT", null);
        UUID second = uploadAttachment(postingWithoutApplication.getId(), owner,
                new MockMultipartFile("file", "capture-2.png", "image/png", PNG), "SCREENSHOT", "메인 화면");
        Path firstPath = storageRoot().resolve(attachmentRepository.findById(first).orElseThrow().getStorageKey());
        Path secondPath = storageRoot().resolve(attachmentRepository.findById(second).orElseThrow().getStorageKey());

        mockMvc.perform(get("/api/v1/job-postings/{id}/attachments", postingWithoutApplication.getId()).with(auth(owner)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(2));
        mockMvc.perform(patch("/api/v1/job-postings/{postingId}/attachments/{id}", postingWithoutApplication.getId(), first)
                        .with(auth(owner)).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"attachmentType\":\"OTHER\",\"description\":\"보관본\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.attachmentType").value("OTHER"));
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/download", postingWithoutApplication.getId(), first)
                        .with(auth(owner))).andExpect(status().isOk()).andExpect(content().bytes(PNG));

        mockMvc.perform(delete("/api/v1/job-postings/{id}", postingWithoutApplication.getId()).with(auth(owner)))
                .andExpect(status().isNoContent());
        assertThat(Files.exists(firstPath)).isFalse();
        assertThat(Files.exists(secondPath)).isFalse();
        assertThat(attachmentRepository.findAll()).isEmpty();
    }

    @Test
    void previewsImagesAndPdfInlineWithOwnershipMimeAndMissingFileProtection() throws Exception {
        UUID imageId = uploadAttachment(postingWithoutApplication.getId(), owner,
                new MockMultipartFile("file", "capture.png", "image/png", PNG), "SCREENSHOT", null);
        UUID pdfId = uploadAttachment(postingWithoutApplication.getId(), owner,
                new MockMultipartFile("file", "posting.pdf", "application/pdf", PDF), "PDF", null);

        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        postingWithoutApplication.getId(), imageId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "image/png"))
                .andExpect(header().longValue("Content-Length", PNG.length))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("inline")))
                .andExpect(header().doesNotExist("X-Storage-Key"))
                .andExpect(content().bytes(PNG));
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        postingWithoutApplication.getId(), pdfId).with(auth(owner)))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/pdf"))
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("inline")));
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        postingWithoutApplication.getId(), imageId).with(auth(other)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        application.getJobPosting().getId(), imageId).with(auth(owner)))
                .andExpect(status().isNotFound());

        jdbcTemplate.update("update job_posting_attachments set content_type = ? where id = ?",
                "application/octet-stream", pdfId.toString());
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        postingWithoutApplication.getId(), pdfId).with(auth(owner)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("contentType"));

        Path imagePath = storageRoot().resolve(attachmentRepository.findById(imageId).orElseThrow().getStorageKey());
        Files.delete(imagePath);
        mockMvc.perform(get("/api/v1/job-postings/{postingId}/attachments/{id}/preview",
                        postingWithoutApplication.getId(), imageId).with(auth(owner)))
                .andExpect(status().isInternalServerError());
    }

    @Test
    void applicationDeleteMovesSubmissionFilesToTrash() throws Exception {
        UUID fileId = uploadSubmission(application.getId(), owner,
                new MockMultipartFile("file", "resume.pdf", "application/pdf", PDF), "RESUME", null);
        Path storedPath = storageRoot().resolve(submissionFileRepository.findById(fileId).orElseThrow().getStorageKey());

        mockMvc.perform(delete("/api/v1/applications/{id}", application.getId()).with(auth(owner)))
                .andExpect(status().isNoContent());
        assertThat(Files.exists(storedPath)).isTrue();
        assertThat(jdbcTemplate.queryForObject(
                "select count(*) from submission_files where id=? and deletion_group_id is not null", Long.class, fileId)).isOne();
    }

    private UUID uploadSubmission(UUID applicationId, User user, MockMultipartFile file,
                                  String type, String description) throws Exception {
        var request = multipart("/api/v1/applications/{id}/files", applicationId)
                .file(file).param("fileType", type).with(auth(user));
        if (description != null) request.param("description", description);
        MvcResult result = mockMvc.perform(request).andExpect(status().isCreated()).andReturn();
        return responseId(result);
    }

    private UUID uploadAttachment(UUID postingId, User user, MockMultipartFile file,
                                  String type, String description) throws Exception {
        var request = multipart("/api/v1/job-postings/{id}/attachments", postingId)
                .file(file).param("attachmentType", type).with(auth(user));
        if (description != null) request.param("description", description);
        MvcResult result = mockMvc.perform(request).andExpect(status().isCreated()).andReturn();
        return responseId(result);
    }

    private UUID responseId(MvcResult result) throws Exception {
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsByteArray());
        return UUID.fromString(body.get("id").asText());
    }

    private JobPosting posting(User user, Company company, String title) {
        return JobPosting.create(user, company, title, "Developer", null,
                Instant.parse("2026-12-31T00:00:00Z"), null, null);
    }

    private Application application(User user, JobPosting posting) {
        return Application.create(user, posting, 2026, ApplicationHalf.SECOND_HALF,
                EmploymentType.FULL_TIME, null, ApplicationStatus.PLANNED, null);
    }

    private Path storageRoot() { return Path.of(storageProperties.root()).toAbsolutePath().normalize(); }

    private RequestPostProcessor auth(User user) {
        return authentication(new UsernamePasswordAuthenticationToken(
                new UserPrincipal(user.getId(), UserRole.USER), null,
                List.of(new SimpleGrantedAuthority("ROLE_USER"))));
    }
}
