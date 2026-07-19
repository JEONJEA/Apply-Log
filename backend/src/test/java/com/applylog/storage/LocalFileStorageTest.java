package com.applylog.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayInputStream;
import java.nio.file.Files;
import java.nio.file.Path;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.util.unit.DataSize;

class LocalFileStorageTest {
    @TempDir Path root;

    @Test
    void storesLoadsAndDeletesInsideRoot() throws Exception {
        LocalFileStorage storage = storage();
        String key = "users/user/applications/application/submissions/file";
        storage.store(key, new ByteArrayInputStream("content".getBytes()));

        assertThat(storage.load(key).resource().getContentAsByteArray()).isEqualTo("content".getBytes());
        assertThat(storage.deleteIfExists(key)).isTrue();
        assertThat(Files.exists(root.resolve(key))).isFalse();
        assertThat(storage.deleteIfExists(key)).isFalse();
    }

    @Test
    void rejectsTraversalAndAbsolutePaths() {
        LocalFileStorage storage = storage();
        assertThatThrownBy(() -> storage.store("../../outside", new ByteArrayInputStream(new byte[]{1})))
                .isInstanceOf(FileStorageException.class);
        assertThatThrownBy(() -> storage.load(root.getRoot().resolve("outside").toString()))
                .isInstanceOf(FileStorageException.class);
    }

    private LocalFileStorage storage() {
        return new LocalFileStorage(new FileStorageProperties(root.toString(), DataSize.ofMegabytes(20)));
    }
}
