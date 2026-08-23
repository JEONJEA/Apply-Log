package com.applylog.inquiry;

import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.global.pagination.PageResponse;
import com.applylog.inquiry.dto.InquiryCreateRequest;
import com.applylog.inquiry.dto.InquiryMessageCreateRequest;
import com.applylog.inquiry.dto.InquiryMessagePageResponse;
import com.applylog.inquiry.dto.InquiryMessageResponse;
import com.applylog.inquiry.dto.InquiryResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api/v1/inquiries")
public class InquiryController {

    private final InquiryService inquiryService;

    public InquiryController(InquiryService inquiryService) {
        this.inquiryService = inquiryService;
    }

    @PostMapping
    public ResponseEntity<InquiryResponse> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody InquiryCreateRequest request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(inquiryService.create(principal.userId(), request));
    }

    @GetMapping
    public PageResponse<InquiryResponse> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "updatedAt,desc") String sort
    ) {
        return inquiryService.list(principal.userId(), page, size, sort);
    }

    @GetMapping("/{inquiryId}")
    public InquiryResponse get(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId
    ) {
        return inquiryService.get(principal.userId(), inquiryId);
    }

    @GetMapping("/{inquiryId}/messages")
    public InquiryMessagePageResponse messages(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @RequestParam(required = false) UUID beforeId,
            @RequestParam(required = false) UUID afterId,
            @RequestParam(defaultValue = "50") @Min(1) @Max(50) int limit
    ) {
        return inquiryService.userMessages(principal.userId(), inquiryId, beforeId, afterId, limit);
    }

    @PostMapping("/{inquiryId}/messages")
    public InquiryMessageResponse sendMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @Valid @RequestBody InquiryMessageCreateRequest request
    ) {
        return inquiryService.sendUserMessage(principal.userId(), inquiryId, request);
    }
}
