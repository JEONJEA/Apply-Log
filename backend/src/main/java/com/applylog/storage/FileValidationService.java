package com.applylog.storage;

import java.io.IOException;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.HashSet;
import java.util.zip.ZipInputStream;

import com.applylog.global.error.InvalidRequestException;
import org.apache.tika.Tika;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

@Service
public class FileValidationService {
    private static final Set<String> BLOCKED = Set.of(
            "exe", "dll", "bat", "cmd", "ps1", "sh", "js", "jar", "class", "html", "htm", "svg"
    );
    private static final Map<String, Set<String>> MIME_TYPES = Map.ofEntries(
            Map.entry("pdf", Set.of("application/pdf")),
            Map.entry("doc", Set.of("application/msword", "application/x-tika-msoffice", "application/x-ole-storage")),
            Map.entry("docx", Set.of("application/vnd.openxmlformats-officedocument.wordprocessingml.document", "application/x-tika-ooxml", "application/zip")),
            Map.entry("hwp", Set.of("application/x-hwp", "application/haansofthwp", "application/x-tika-msoffice", "application/x-ole-storage", "application/octet-stream")),
            Map.entry("hwpx", Set.of("application/hwp+zip", "application/haansofthwpx", "application/x-tika-ooxml", "application/zip", "application/octet-stream")),
            Map.entry("ppt", Set.of("application/vnd.ms-powerpoint", "application/x-tika-msoffice", "application/x-ole-storage")),
            Map.entry("pptx", Set.of("application/vnd.openxmlformats-officedocument.presentationml.presentation", "application/x-tika-ooxml", "application/zip")),
            Map.entry("xls", Set.of("application/vnd.ms-excel", "application/x-tika-msoffice", "application/x-ole-storage")),
            Map.entry("xlsx", Set.of("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/x-tika-ooxml", "application/zip")),
            Map.entry("txt", Set.of("text/plain")),
            Map.entry("png", Set.of("image/png")),
            Map.entry("jpg", Set.of("image/jpeg")),
            Map.entry("jpeg", Set.of("image/jpeg")),
            Map.entry("webp", Set.of("image/webp"))
    );

    private final long maxFileSize;
    private final Tika tika = new Tika();

    public FileValidationService(FileStorageProperties properties) {
        maxFileSize = properties.maxFileSize().toBytes();
    }

    public ValidatedFile validate(MultipartFile file, FileValidationProfile profile) {
        if (file == null || file.isEmpty() || file.getSize() <= 0) throw invalid("file", "빈 파일은 업로드할 수 없습니다.");
        if (file.getSize() > maxFileSize) throw invalid("file", "파일은 20MB 이하여야 합니다.");

        String fileName = safeFileName(file.getOriginalFilename());
        String extension = extensionOf(fileName);
        if (BLOCKED.contains(extension) || !profile.allows(extension)) {
            throw invalid("file", "허용되지 않은 파일 확장자입니다.");
        }

        String declared = normalizeMime(file.getContentType());
        if (!declared.equals("application/octet-stream") && !isCompatible(extension, declared)) {
            throw invalid("file", "파일 확장자와 요청 Content-Type이 일치하지 않습니다.");
        }

        String detected;
        try (var input = file.getInputStream()) {
            detected = normalizeMime(tika.detect(input, fileName));
        } catch (IOException exception) {
            throw invalid("file", "파일 내용을 확인할 수 없습니다.");
        }
        if (!isCompatible(extension, detected)) {
            throw invalid("file", "파일 확장자와 실제 내용 유형이 일치하지 않습니다.");
        }
        validateZipContainer(file, extension);
        return new ValidatedFile(fileName, canonicalMime(extension, detected), file.getSize());
    }

    private void validateZipContainer(MultipartFile file, String extension) {
        if (!Set.of("docx", "pptx", "xlsx", "hwpx").contains(extension)) return;
        Set<String> entries = new HashSet<>();
        try (var input = new ZipInputStream(file.getInputStream())) {
            for (int count = 0; count < 10_000; count++) {
                var entry = input.getNextEntry();
                if (entry == null) break;
                entries.add(entry.getName().replace('\\', '/').toLowerCase(Locale.ROOT));
            }
        } catch (IOException exception) {
            throw invalid("file", "올바른 문서 컨테이너가 아닙니다.");
        }

        boolean contentTypes = entries.contains("[content_types].xml");
        boolean valid = switch (extension) {
            case "docx" -> contentTypes && entries.stream().anyMatch(name -> name.startsWith("word/"));
            case "pptx" -> contentTypes && entries.stream().anyMatch(name -> name.startsWith("ppt/"));
            case "xlsx" -> contentTypes && entries.stream().anyMatch(name -> name.startsWith("xl/"));
            case "hwpx" -> entries.stream().anyMatch(name -> name.startsWith("contents/"))
                    && (entries.contains("mimetype") || entries.contains("version.xml")
                    || entries.contains("meta-inf/container.xml"));
            default -> true;
        };
        if (!valid) throw invalid("file", "파일 확장자와 문서 컨테이너 내용이 일치하지 않습니다.");
    }

    private String safeFileName(String raw) {
        if (raw == null) throw invalid("file", "원본 파일명이 필요합니다.");
        String normalized = raw.replace('\\', '/');
        normalized = normalized.substring(normalized.lastIndexOf('/') + 1)
                .replaceAll("[\\r\\n\\p{Cntrl}]", "").trim();
        if (normalized.isBlank() || normalized.equals(".") || normalized.equals("..")) {
            throw invalid("file", "올바른 원본 파일명이 필요합니다.");
        }
        if (normalized.length() > 255) throw invalid("file", "원본 파일명은 255자 이하여야 합니다.");
        return normalized;
    }

    private String extensionOf(String fileName) {
        int dot = fileName.lastIndexOf('.');
        if (dot <= 0 || dot == fileName.length() - 1) throw invalid("file", "파일 확장자가 필요합니다.");
        return fileName.substring(dot + 1).toLowerCase(Locale.ROOT);
    }

    private String normalizeMime(String value) {
        if (value == null || value.isBlank()) return "application/octet-stream";
        return value.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
    }

    private boolean isCompatible(String extension, String mimeType) {
        return MIME_TYPES.getOrDefault(extension, Set.of()).contains(mimeType);
    }

    private String canonicalMime(String extension, String detected) {
        return switch (extension) {
            case "pdf" -> "application/pdf";
            case "doc" -> "application/msword";
            case "docx" -> "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
            case "jpg", "jpeg" -> "image/jpeg";
            case "png" -> "image/png";
            case "webp" -> "image/webp";
            case "txt" -> "text/plain";
            case "ppt" -> "application/vnd.ms-powerpoint";
            case "pptx" -> "application/vnd.openxmlformats-officedocument.presentationml.presentation";
            case "xls" -> "application/vnd.ms-excel";
            case "xlsx" -> "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
            case "hwp", "hwpx" -> detected;
            default -> detected;
        };
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
