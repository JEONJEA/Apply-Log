package com.applylog.coverletter;

import java.util.List;
import java.util.UUID;

import com.applylog.auth.UserPrincipal;
import com.applylog.coverletter.dto.CoverLetterAnswerResponse;
import com.applylog.coverletter.dto.CoverLetterAnswerUpsertRequest;
import com.applylog.coverletter.dto.CoverLetterQuestionCreateRequest;
import com.applylog.coverletter.dto.CoverLetterQuestionResponse;
import com.applylog.coverletter.dto.CoverLetterQuestionUpdateRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/applications/{applicationId}/cover-letter/questions")
public class CoverLetterController {
    private final CoverLetterService service;

    public CoverLetterController(CoverLetterService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<CoverLetterQuestionResponse> createQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @Valid @RequestBody CoverLetterQuestionCreateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(service.createQuestion(principal.userId(), applicationId, request));
    }

    @GetMapping
    public List<CoverLetterQuestionResponse> listQuestions(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId) {
        return service.listQuestions(principal.userId(), applicationId);
    }

    @GetMapping("/{questionId}")
    public CoverLetterQuestionResponse getQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID questionId) {
        return service.getQuestion(principal.userId(), applicationId, questionId);
    }

    @PatchMapping("/{questionId}")
    public CoverLetterQuestionResponse updateQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID questionId,
            @RequestBody CoverLetterQuestionUpdateRequest request) {
        return service.updateQuestion(principal.userId(), applicationId, questionId, request);
    }

    @DeleteMapping("/{questionId}")
    public ResponseEntity<Void> deleteQuestion(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID questionId) {
        service.deleteQuestion(principal.userId(), applicationId, questionId);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{questionId}/answer")
    public CoverLetterAnswerResponse upsertAnswer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID questionId,
            @Valid @RequestBody CoverLetterAnswerUpsertRequest request) {
        return service.upsertAnswer(principal.userId(), applicationId, questionId, request);
    }

    @DeleteMapping("/{questionId}/answer")
    public ResponseEntity<Void> deleteAnswer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID applicationId,
            @PathVariable UUID questionId) {
        service.deleteAnswer(principal.userId(), applicationId, questionId);
        return ResponseEntity.noContent().build();
    }
}
