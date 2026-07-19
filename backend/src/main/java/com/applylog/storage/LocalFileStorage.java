package com.applylog.storage;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.UUID;

import org.springframework.core.io.FileSystemResource;
import org.springframework.stereotype.Component;

@Component
public class LocalFileStorage implements FileStorage {
    private final Path root;

    public LocalFileStorage(FileStorageProperties properties) {
        root = Path.of(properties.root()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(root);
        } catch (IOException exception) {
            throw new FileStorageException("파일 저장소를 초기화할 수 없습니다.", exception);
        }
    }

    @Override
    public StoredFile store(String storageKey, InputStream content) {
        Path destination = resolve(storageKey);
        Path temporary = destination.resolveSibling(destination.getFileName() + ".tmp-" + UUID.randomUUID());
        try {
            Files.createDirectories(destination.getParent());
            Files.copy(content, temporary, StandardCopyOption.REPLACE_EXISTING);
            try {
                Files.move(temporary, destination, StandardCopyOption.ATOMIC_MOVE);
            } catch (IOException atomicMoveFailure) {
                Files.move(temporary, destination, StandardCopyOption.REPLACE_EXISTING);
            }
            return new StoredFile(storageKey, new FileSystemResource(destination), Files.size(destination));
        } catch (IOException exception) {
            try { Files.deleteIfExists(temporary); } catch (IOException cleanupFailure) {
                exception.addSuppressed(cleanupFailure);
            }
            throw new FileStorageException("파일을 저장하지 못했습니다.", exception);
        }
    }

    @Override
    public StoredFile load(String storageKey) {
        Path path = resolve(storageKey);
        if (!Files.isRegularFile(path)) throw new FileStorageException("저장된 파일을 찾을 수 없습니다.");
        try {
            return new StoredFile(storageKey, new FileSystemResource(path), Files.size(path));
        } catch (IOException exception) {
            throw new FileStorageException("파일을 읽지 못했습니다.", exception);
        }
    }

    @Override
    public boolean deleteIfExists(String storageKey) {
        Path path = resolve(storageKey);
        try {
            boolean deleted = Files.deleteIfExists(path);
            removeEmptyParents(path.getParent());
            return deleted;
        } catch (IOException exception) {
            throw new FileStorageException("파일을 삭제하지 못했습니다.", exception);
        }
    }

    private Path resolve(String storageKey) {
        if (storageKey == null || storageKey.isBlank() || storageKey.indexOf('\0') >= 0) {
            throw new FileStorageException("올바르지 않은 파일 저장 키입니다.");
        }
        Path resolved = root.resolve(storageKey).normalize();
        if (!resolved.startsWith(root)) throw new FileStorageException("파일 저장소 경계를 벗어난 경로입니다.");
        return resolved;
    }

    private void removeEmptyParents(Path directory) throws IOException {
        Path current = directory;
        while (current != null && !current.equals(root) && current.startsWith(root)) {
            if (!Files.exists(current)) {
                current = current.getParent();
                continue;
            }
            try (var entries = Files.list(current)) {
                if (entries.findAny().isPresent()) return;
            }
            Files.deleteIfExists(current);
            current = current.getParent();
        }
    }
}
