package com.applylog.auth;

public class SessionExpiredException extends RuntimeException {

    public SessionExpiredException() {
        super("세션이 만료되었습니다.");
    }
}
