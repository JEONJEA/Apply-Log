package com.applylog.storage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.ByteArrayOutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

import com.applylog.global.error.InvalidRequestException;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.util.unit.DataSize;

class FileValidationServiceTest {
    private final FileValidationService service = new FileValidationService(
            new FileStorageProperties("unused", DataSize.ofMegabytes(20)));

    @Test
    void acceptsDocxContainerWithExpectedEntries() throws Exception {
        var file = new MockMultipartFile("file", "resume.docx",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
                zip("[Content_Types].xml", "word/document.xml"));

        assertThat(service.validate(file, FileValidationProfile.SUBMISSION).contentType())
                .isEqualTo("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    }

    @Test
    void rejectsGenericZipRenamedAsDocx() throws Exception {
        var file = new MockMultipartFile("file", "fake.docx", "application/octet-stream", zip("payload.bin"));

        assertThatThrownBy(() -> service.validate(file, FileValidationProfile.SUBMISSION))
                .isInstanceOf(InvalidRequestException.class);
    }

    private byte[] zip(String... names) throws Exception {
        ByteArrayOutputStream output = new ByteArrayOutputStream();
        try (ZipOutputStream zip = new ZipOutputStream(output)) {
            for (String name : names) {
                zip.putNextEntry(new ZipEntry(name));
                zip.write("content".getBytes());
                zip.closeEntry();
            }
        }
        return output.toByteArray();
    }
}
