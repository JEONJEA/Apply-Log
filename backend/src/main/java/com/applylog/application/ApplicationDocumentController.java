package com.applylog.application;

import java.util.UUID;

import com.applylog.application.dto.ApplicationDocumentResponse;
import com.applylog.application.dto.ApplicationDocumentUpdateRequest;
import com.applylog.auth.UserPrincipal;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/document")
public class ApplicationDocumentController {
    private final ApplicationDocumentService service;

    public ApplicationDocumentController(ApplicationDocumentService service) {
        this.service = service;
    }

    @GetMapping
    public ApplicationDocumentResponse get(@AuthenticationPrincipal UserPrincipal principal,
                                           @PathVariable UUID applicationId) {
        return service.get(principal.userId(), applicationId);
    }

    @PutMapping
    public ApplicationDocumentResponse update(@AuthenticationPrincipal UserPrincipal principal,
                                              @PathVariable UUID applicationId,
                                              @Valid @RequestBody ApplicationDocumentUpdateRequest request) {
        return service.update(principal.userId(), applicationId, request);
    }
}
