package com.applylog.trash;

import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.trash.dto.CompanyRestoreResponse;
import com.applylog.trash.dto.TrashCompanyResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/trash/companies")
public class TrashController {
    private final TrashService trashService;

    public TrashController(TrashService trashService) { this.trashService = trashService; }

    @GetMapping
    public List<TrashCompanyResponse> list(@AuthenticationPrincipal UserPrincipal principal) {
        return trashService.list(principal.userId());
    }

    @GetMapping("/{deletionGroupId}")
    public TrashCompanyResponse detail(@AuthenticationPrincipal UserPrincipal principal,
                                       @PathVariable UUID deletionGroupId) {
        return trashService.detail(principal.userId(), deletionGroupId);
    }

    @PostMapping("/{deletionGroupId}/restore")
    public CompanyRestoreResponse restore(@AuthenticationPrincipal UserPrincipal principal,
                                          @PathVariable UUID deletionGroupId) {
        return trashService.restore(principal.userId(), deletionGroupId);
    }
}
