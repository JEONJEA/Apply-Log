package com.applylog.global.error;

import java.util.List;

public class InvalidRequestException extends RuntimeException {
    private final List<FieldErrorResponse> fieldErrors;

    public InvalidRequestException(String message, String field, String reason) {
        super(message);
        this.fieldErrors = List.of(new FieldErrorResponse(field, reason));
    }

    public List<FieldErrorResponse> getFieldErrors() {
        return fieldErrors;
    }
}
