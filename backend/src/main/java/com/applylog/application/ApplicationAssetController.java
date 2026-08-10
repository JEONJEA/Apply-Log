package com.applylog.application;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.UUID;

import com.applylog.application.dto.ApplicationAssetResponse;
import com.applylog.auth.UserPrincipal;
import com.applylog.storage.FileDownload;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/assets")
public class ApplicationAssetController {
    private final ApplicationAssetService service;

    public ApplicationAssetController(ApplicationAssetService service) { this.service = service; }

    @PostMapping(consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<ApplicationAssetResponse> upload(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @RequestParam MultipartFile file,
            @RequestParam ApplicationAssetPurpose purpose,
            @RequestParam(required = false) String description) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.upload(principal.userId(), applicationId, file, purpose, description));
    }

    @GetMapping
    public List<ApplicationAssetResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                               @PathVariable UUID applicationId) {
        return service.list(principal.userId(), applicationId);
    }

    @GetMapping("/{assetId}/download")
    public ResponseEntity<?> download(@AuthenticationPrincipal UserPrincipal principal,
                                      @PathVariable UUID applicationId,
                                      @PathVariable UUID assetId) {
        return binary(principal, applicationId, assetId, false);
    }

    @GetMapping("/{assetId}/preview")
    public ResponseEntity<?> preview(@AuthenticationPrincipal UserPrincipal principal,
                                     @PathVariable UUID applicationId,
                                     @PathVariable UUID assetId) {
        return binary(principal, applicationId, assetId, true);
    }

    @DeleteMapping("/{assetId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal,
                                       @PathVariable UUID applicationId,
                                       @PathVariable UUID assetId) {
        service.delete(principal.userId(), applicationId, assetId);
        return ResponseEntity.noContent().build();
    }

    private ResponseEntity<?> binary(UserPrincipal principal, UUID applicationId, UUID assetId, boolean inline) {
        FileDownload file = service.download(principal.userId(), applicationId, assetId);
        ContentDisposition disposition = (inline ? ContentDisposition.inline() : ContentDisposition.attachment())
                .filename(file.originalFileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(file.contentType()))
                .contentLength(file.size())
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .body(file.resource());
    }
}
