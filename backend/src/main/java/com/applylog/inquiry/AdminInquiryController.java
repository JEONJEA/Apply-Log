package com.applylog.inquiry;

import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.global.pagination.PageResponse;
import com.applylog.inquiry.dto.AdminInquiryResponse;
import com.applylog.inquiry.dto.InquiryMessageCreateRequest;
import com.applylog.inquiry.dto.InquiryMessagePageResponse;
import com.applylog.inquiry.dto.InquiryMessageResponse;
import com.applylog.inquiry.dto.InquiryStatusUpdateRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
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
@RequestMapping("/api/v1/admin/inquiries")
public class AdminInquiryController {

    private final InquiryService inquiryService;

    public AdminInquiryController(InquiryService inquiryService) {
        this.inquiryService = inquiryService;
    }

    @GetMapping
    public PageResponse<AdminInquiryResponse> list(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
            @RequestParam(defaultValue = "updatedAt,desc") String sort
    ) {
        return inquiryService.adminList(principal.userId(), page, size, sort);
    }

    @GetMapping("/{inquiryId}")
    public AdminInquiryResponse get(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId
    ) {
        return inquiryService.adminGet(principal.userId(), inquiryId);
    }

    @PatchMapping("/{inquiryId}/answer")
    public InquiryMessageResponse answer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @Valid @RequestBody InquiryMessageCreateRequest request
    ) {
        return inquiryService.sendAdminMessage(principal.userId(), inquiryId, request);
    }

    @PatchMapping("/{inquiryId}/status")
    public AdminInquiryResponse updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @Valid @RequestBody InquiryStatusUpdateRequest request
    ) {
        return inquiryService.updateStatus(principal.userId(), inquiryId, request);
    }

    @GetMapping("/{inquiryId}/messages")
    public InquiryMessagePageResponse messages(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @RequestParam(required = false) UUID beforeId,
            @RequestParam(required = false) UUID afterId,
            @RequestParam(defaultValue = "50") @Min(1) @Max(50) int limit
    ) {
        return inquiryService.adminMessages(principal.userId(), inquiryId, beforeId, afterId, limit);
    }

    @PostMapping("/{inquiryId}/messages")
    public InquiryMessageResponse sendMessage(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID inquiryId,
            @Valid @RequestBody InquiryMessageCreateRequest request
    ) {
        return inquiryService.sendAdminMessage(principal.userId(), inquiryId, request);
    }
}
