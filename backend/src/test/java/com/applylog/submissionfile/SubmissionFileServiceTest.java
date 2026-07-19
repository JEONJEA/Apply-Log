package com.applylog.submissionfile;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.io.ByteArrayInputStream;
import java.util.Optional;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationRepository;
import com.applylog.storage.FileStorage;
import com.applylog.storage.FileStorageException;
import com.applylog.storage.FileValidationProfile;
import com.applylog.storage.FileValidationService;
import com.applylog.storage.StoredFile;
import com.applylog.storage.ValidatedFile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.web.multipart.MultipartFile;

class SubmissionFileServiceTest {
    private final SubmissionFileRepository repository = mock(SubmissionFileRepository.class);
    private final ApplicationRepository applicationRepository = mock(ApplicationRepository.class);
    private final FileStorage storage = mock(FileStorage.class);
    private final FileValidationService validation = mock(FileValidationService.class);
    private final MultipartFile multipart = mock(MultipartFile.class);
    private final UUID userId = UUID.randomUUID();
    private final UUID applicationId = UUID.randomUUID();
    private SubmissionFileService service;

    @BeforeEach
    void setUp() throws Exception {
        service = new SubmissionFileService(repository, applicationRepository, storage, validation);
        when(applicationRepository.findByIdAndUserId(applicationId, userId)).thenReturn(Optional.of(mock(Application.class)));
        when(validation.validate(multipart, FileValidationProfile.SUBMISSION))
                .thenReturn(new ValidatedFile("resume.pdf", "application/pdf", 4));
        when(multipart.getInputStream()).thenReturn(new ByteArrayInputStream("data".getBytes()));
    }

    @Test
    void storageFailureDoesNotCreateMetadata() {
        when(storage.store(anyString(), any())).thenThrow(new FileStorageException("failed"));

        assertThatThrownBy(() -> service.upload(userId, applicationId, multipart, SubmissionFileType.RESUME, null))
                .isInstanceOf(FileStorageException.class);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void databaseFailureRemovesStoredContent() {
        when(storage.store(anyString(), any())).thenAnswer(invocation -> new StoredFile(
                invocation.getArgument(0), new ByteArrayResource("data".getBytes()), 4));
        when(repository.saveAndFlush(any())).thenThrow(new IllegalStateException("database failed"));

        assertThatThrownBy(() -> service.upload(userId, applicationId, multipart, SubmissionFileType.RESUME, null))
                .isInstanceOf(IllegalStateException.class);
        verify(storage).deleteIfExists(anyString());
    }
}
