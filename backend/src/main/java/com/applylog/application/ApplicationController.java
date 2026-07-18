package com.applylog.application;

import java.util.List;
import java.util.UUID;

import com.applylog.application.dto.ApplicationCreateRequest;
import com.applylog.application.dto.ApplicationDetail;
import com.applylog.application.dto.ApplicationSummary;
import com.applylog.application.dto.ApplicationUpdateRequest;
import com.applylog.auth.UserPrincipal;
import com.applylog.global.pagination.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/applications")
public class ApplicationController {
    private final ApplicationService service;

    public ApplicationController(ApplicationService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<ApplicationDetail> create(@AuthenticationPrincipal UserPrincipal principal,
                                                     @Valid @RequestBody ApplicationCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(principal.userId(), request));
    }

    @GetMapping
    public PageResponse<ApplicationSummary> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) @Min(1000) @Max(9999) Integer year,
            @RequestParam(required = false) ApplicationHalf half,
            @RequestParam(required = false) String companyName,
            @RequestParam(required = false) String position,
            @RequestParam(required = false, name = "status") List<ApplicationStatus> statuses,
            @RequestParam(required = false, name = "employmentType") List<EmploymentType> employmentTypes,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "updatedAt,desc") String sort
    ) {
        return service.list(principal.userId(), year, half, companyName, position,
                statuses, employmentTypes, page, size, sort);
    }

    @GetMapping("/{applicationId}")
    public ApplicationDetail get(@AuthenticationPrincipal UserPrincipal principal,
                                 @PathVariable UUID applicationId) {
        return service.get(principal.userId(), applicationId);
    }

    @PatchMapping("/{applicationId}")
    public ApplicationDetail update(@AuthenticationPrincipal UserPrincipal principal,
                                    @PathVariable UUID applicationId,
                                    @RequestBody ApplicationUpdateRequest request) {
        return service.update(principal.userId(), applicationId, request);
    }

    @DeleteMapping("/{applicationId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal,
                                       @PathVariable UUID applicationId) {
        service.delete(principal.userId(), applicationId);
        return ResponseEntity.noContent().build();
    }
}
