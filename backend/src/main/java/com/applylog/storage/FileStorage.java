package com.applylog.storage;

import java.io.InputStream;

public interface FileStorage {
    StoredFile store(String storageKey, InputStream content);
    StoredFile load(String storageKey);
    boolean deleteIfExists(String storageKey);
}
