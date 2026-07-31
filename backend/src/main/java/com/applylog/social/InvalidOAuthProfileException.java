package com.applylog.social;

public class InvalidOAuthProfileException extends RuntimeException {

    public InvalidOAuthProfileException() {
        super("OAuth provider profile is missing its required identifier.");
    }
}
