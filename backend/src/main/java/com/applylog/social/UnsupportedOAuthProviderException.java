package com.applylog.social;

public class UnsupportedOAuthProviderException extends RuntimeException {

    public UnsupportedOAuthProviderException() {
        super("Unsupported OAuth provider.");
    }
}
