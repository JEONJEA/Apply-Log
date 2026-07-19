package com.applylog.submissionfile;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.storage.FileDownload;
import com.applylog.submissionfile.dto.SubmissionFileResponse;
import com.applylog.submissionfile.dto.SubmissionFileUpdateRequest;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/files")
public class SubmissionFileController {
    private final SubmissionFileService service;

    public SubmissionFileController(SubmissionFileService service) { this.service = service; }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<SubmissionFileResponse> upload(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @RequestParam MultipartFile file,
            @RequestParam SubmissionFileType fileType,
            @RequestParam(required = false) String description) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.upload(principal.userId(), applicationId, file, fileType, description));
    }

    @GetMapping
    public List<SubmissionFileResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                             @PathVariable UUID applicationId) {
        return service.list(principal.userId(), applicationId);
    }

    @GetMapping("/{fileId}")
    public SubmissionFileResponse get(@AuthenticationPrincipal UserPrincipal principal,
                                      @PathVariable UUID applicationId, @PathVariable UUID fileId) {
        return service.get(principal.userId(), applicationId, fileId);
    }

    @GetMapping("/{fileId}/download")
    public ResponseEntity<?> download(@AuthenticationPrincipal UserPrincipal principal,
                                      @PathVariable UUID applicationId, @PathVariable UUID fileId) {
        FileDownload file = service.download(principal.userId(), applicationId, fileId);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.originalFileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.resource());
    }

    @PatchMapping("/{fileId}")
    public SubmissionFileResponse update(@AuthenticationPrincipal UserPrincipal principal,
                                         @PathVariable UUID applicationId, @PathVariable UUID fileId,
                                         @RequestBody SubmissionFileUpdateRequest request) {
        return service.update(principal.userId(), applicationId, fileId, request);
    }

    @DeleteMapping("/{fileId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal,
                                       @PathVariable UUID applicationId, @PathVariable UUID fileId) {
        service.delete(principal.userId(), applicationId, fileId);
        return ResponseEntity.noContent().build();
    }
}
