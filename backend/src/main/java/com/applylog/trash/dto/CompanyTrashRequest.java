package com.applylog.trash.dto;

import jakarta.validation.constraints.NotBlank;

public record CompanyTrashRequest(@NotBlank(message = "기업명을 입력해 주세요.") String confirmationName) {}
