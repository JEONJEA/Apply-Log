package com.applylog.auth.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record OAuthExchangeRequest(
        @NotBlank(message = "OAuth 인증 코드를 입력해 주세요.")
        @Size(max = 256, message = "OAuth 인증 코드가 너무 깁니다.")
        String code
) {
}
