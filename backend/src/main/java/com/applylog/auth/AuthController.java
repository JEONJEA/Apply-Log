package com.applylog.auth;

import com.applylog.auth.dto.OAuthExchangeRequest;
import com.applylog.auth.dto.RefreshRequest;
import com.applylog.auth.dto.TokenResponse;
import jakarta.validation.Valid;

import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/oauth/exchange")
    public TokenResponse exchange(@Valid @RequestBody OAuthExchangeRequest request) {
        return authService.exchange(request);
    }

    @PostMapping("/refresh")
    public TokenResponse refresh(@Valid @RequestBody RefreshRequest request) {
        return authService.refresh(request);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody RefreshRequest request
    ) {
        authService.logout(principal.userId(), request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/activity")
    public ResponseEntity<Void> activity() {
        return ResponseEntity.noContent().build();
    }
}
