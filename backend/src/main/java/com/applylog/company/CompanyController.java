package com.applylog.company;

import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.company.dto.CompanyCreateRequest;
import com.applylog.company.dto.CompanyResponse;
import com.applylog.company.dto.CompanyUpdateRequest;
import com.applylog.global.pagination.PageResponse;
import com.applylog.trash.TrashService;
import com.applylog.trash.dto.CompanyDeletionPreviewResponse;
import com.applylog.trash.dto.CompanyTrashRequest;
import com.applylog.trash.dto.CompanyTrashResponse;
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
@RequestMapping("/api/v1/companies")
public class CompanyController {
    private final CompanyService companyService;
    private final TrashService trashService;

    public CompanyController(CompanyService companyService, TrashService trashService) {
        this.companyService = companyService;
        this.trashService = trashService;
    }

    @PostMapping
    public ResponseEntity<CompanyResponse> create(@AuthenticationPrincipal UserPrincipal principal,
                                                   @Valid @RequestBody CompanyCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(companyService.create(principal.userId(), request));
    }

    @GetMapping
    public PageResponse<CompanyResponse> list(@AuthenticationPrincipal UserPrincipal principal,
                                               @RequestParam(required = false) String name,
                                               @RequestParam(defaultValue = "0") @Min(0) int page,
                                               @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size,
                                               @RequestParam(defaultValue = "updatedAt,desc") String sort) {
        return companyService.list(principal.userId(), name, page, size, sort);
    }

    @GetMapping("/{companyId}")
    public CompanyResponse get(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID companyId) {
        return companyService.get(principal.userId(), companyId);
    }

    @PatchMapping("/{companyId}")
    public CompanyResponse update(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID companyId,
                                  @RequestBody CompanyUpdateRequest request) {
        return companyService.update(principal.userId(), companyId, request);
    }

    @DeleteMapping("/{companyId}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal UserPrincipal principal, @PathVariable UUID companyId) {
        trashService.moveToTrashLegacy(principal.userId(), companyId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/{companyId}/deletion-preview")
    public CompanyDeletionPreviewResponse deletionPreview(@AuthenticationPrincipal UserPrincipal principal,
                                                           @PathVariable UUID companyId) {
        return trashService.preview(principal.userId(), companyId);
    }

    @PostMapping("/{companyId}/trash")
    public CompanyTrashResponse moveToTrash(@AuthenticationPrincipal UserPrincipal principal,
                                            @PathVariable UUID companyId,
                                            @Valid @RequestBody CompanyTrashRequest request) {
        return trashService.moveToTrash(principal.userId(), companyId, request.confirmationName());
    }
}
