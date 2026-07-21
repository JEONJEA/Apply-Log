package com.applylog.jobpostingattachment;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.jobpostingattachment.dto.JobPostingAttachmentResponse;
import com.applylog.jobpostingattachment.dto.JobPostingAttachmentUpdateRequest;
import com.applylog.storage.FileDownload;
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
@RequestMapping("/api/v1/job-postings/{jobPostingId}/attachments")
public class JobPostingAttachmentController {
    private final JobPostingAttachmentService service;

    public JobPostingAttachmentController(JobPostingAttachmentService service) { this.service = service; }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<JobPostingAttachmentResponse> upload(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID jobPostingId,
            @RequestParam MultipartFile file,
            @RequestParam JobPostingAttachmentType attachmentType,
            @RequestParam(required = false) String description) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.upload(principal.userId(), jobPostingId, file, attachmentType, description));
    }

    @GetMapping
    public List<JobPostingAttachmentResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                                   @PathVariable UUID jobPostingId) {
        return service.list(principal.userId(), jobPostingId);
    }

    @GetMapping("/{attachmentId}")
    public JobPostingAttachmentResponse get(@AuthenticationPrincipal UserPrincipal principal,
                                            @PathVariable UUID jobPostingId, @PathVariable UUID attachmentId) {
        return service.get(principal.userId(), jobPostingId, attachmentId);
    }

    @GetMapping("/{attachmentId}/download")
    public ResponseEntity<?> download(@AuthenticationPrincipal UserPrincipal principal,
                                      @PathVariable UUID jobPostingId, @PathVariable UUID attachmentId) {
        FileDownload file = service.download(principal.userId(), jobPostingId, attachmentId);
        ContentDisposition disposition = ContentDisposition.attachment()
                .filename(file.originalFileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.resource());
    }

    @GetMapping("/{attachmentId}/preview")
    public ResponseEntity<?> preview(@AuthenticationPrincipal UserPrincipal principal,
                                     @PathVariable UUID jobPostingId, @PathVariable UUID attachmentId) {
        FileDownload file = service.preview(principal.userId(), jobPostingId, attachmentId);
        ContentDisposition disposition = ContentDisposition.inline()
                .filename(file.originalFileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok().contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.resource());
    }

    @PatchMapping("/{attachmentId}")
    public JobPostingAttachmentResponse update(@AuthenticationPrincipal UserPrincipal principal,
                                               @PathVariable UUID jobPostingId, @PathVariable UUID attachmentId,
                                               @RequestBody JobPostingAttachmentUpdateRequest request) {
        return service.update(principal.userId(), jobPostingId, attachmentId, request);
    }

    @DeleteMapping("/{attachmentId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal,
                                       @PathVariable UUID jobPostingId, @PathVariable UUID attachmentId) {
        service.delete(principal.userId(), jobPostingId, attachmentId);
        return ResponseEntity.noContent().build();
    }
}
