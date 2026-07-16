package com.applylog.jobposting;

import java.time.OffsetDateTime;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.global.pagination.PageResponse;
import com.applylog.jobposting.dto.JobPostingCreateRequest;
import com.applylog.jobposting.dto.JobPostingDetail;
import com.applylog.jobposting.dto.JobPostingSummary;
import com.applylog.jobposting.dto.JobPostingUpdateRequest;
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
@RequestMapping("/api/v1/job-postings")
public class JobPostingController {
    private final JobPostingService service;
    public JobPostingController(JobPostingService service) { this.service = service; }

    @PostMapping
    public ResponseEntity<JobPostingDetail> create(@AuthenticationPrincipal UserPrincipal principal,
                                                    @Valid @RequestBody JobPostingCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(principal.userId(), request));
    }

    @GetMapping
    public PageResponse<JobPostingSummary> list(@AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(required = false) UUID companyId, @RequestParam(required = false) String title,
            @RequestParam(required = false) String position,
            @RequestParam(required = false) OffsetDateTime deadlineFrom,
            @RequestParam(required = false) OffsetDateTime deadlineTo,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "updatedAt,desc") String sort) {
        return service.list(principal.userId(), companyId, title, position, deadlineFrom, deadlineTo, page, size, sort);
    }

    @GetMapping("/{jobPostingId}")
    public JobPostingDetail get(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID jobPostingId) {
        return service.get(principal.userId(), jobPostingId);
    }

    @PatchMapping("/{jobPostingId}")
    public JobPostingDetail update(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID jobPostingId,
                                   @RequestBody JobPostingUpdateRequest request) {
        return service.update(principal.userId(), jobPostingId, request);
    }

    @DeleteMapping("/{jobPostingId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID jobPostingId) {
        service.delete(principal.userId(), jobPostingId);
        return ResponseEntity.noContent().build();
    }
}
