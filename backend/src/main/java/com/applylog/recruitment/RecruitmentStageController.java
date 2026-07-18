package com.applylog.recruitment;

import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.recruitment.dto.RecruitmentStageCreateRequest;
import com.applylog.recruitment.dto.RecruitmentStageResponse;
import com.applylog.recruitment.dto.RecruitmentStageUpdateRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/stages")
public class RecruitmentStageController {
    private final RecruitmentStageService service;

    public RecruitmentStageController(RecruitmentStageService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<RecruitmentStageResponse> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @Valid @RequestBody RecruitmentStageCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.create(principal.userId(), applicationId, request));
    }

    @GetMapping
    public List<RecruitmentStageResponse> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId) {
        return service.list(principal.userId(), applicationId);
    }

    @GetMapping("/{stageId}")
    public RecruitmentStageResponse get(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID stageId) {
        return service.get(principal.userId(), applicationId, stageId);
    }

    @PatchMapping("/{stageId}")
    public RecruitmentStageResponse update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID stageId,
            @RequestBody RecruitmentStageUpdateRequest request) {
        return service.update(principal.userId(), applicationId, stageId, request);
    }

    @DeleteMapping("/{stageId}")
    public ResponseEntity<Void> delete(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID stageId) {
        service.delete(principal.userId(), applicationId, stageId);
        return ResponseEntity.noContent().build();
    }
}
