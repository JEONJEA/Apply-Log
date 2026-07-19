package com.applylog.coverletter;

import java.util.List;
import java.util.Locale;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationRepository;
import com.applylog.coverletter.dto.CoverLetterAnswerResponse;
import com.applylog.coverletter.dto.CoverLetterAnswerUpsertRequest;
import com.applylog.coverletter.dto.CoverLetterQuestionCreateRequest;
import com.applylog.coverletter.dto.CoverLetterQuestionResponse;
import com.applylog.coverletter.dto.CoverLetterQuestionUpdateRequest;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CoverLetterService {
    static final int QUESTION_MAX_LENGTH = 5_000;
    static final int ANSWER_MAX_LENGTH = 20_000;
    private static final String DUPLICATE_SEQUENCE_MESSAGE =
            "같은 지원 기록에 동일한 자기소개서 문항 순서를 사용할 수 없습니다.";

    private final CoverLetterQuestionRepository questionRepository;
    private final CoverLetterAnswerRepository answerRepository;
    private final ApplicationRepository applicationRepository;

    public CoverLetterService(CoverLetterQuestionRepository questionRepository,
                              CoverLetterAnswerRepository answerRepository,
                              ApplicationRepository applicationRepository) {
        this.questionRepository = questionRepository;
        this.answerRepository = answerRepository;
        this.applicationRepository = applicationRepository;
    }

    @Transactional
    public CoverLetterQuestionResponse createQuestion(UUID userId, UUID applicationId,
                                                       CoverLetterQuestionCreateRequest request) {
        Application application = findOwnedForUpdate(userId, applicationId);
        String content = validateQuestionContent(request.content());
        int sequence = validateSequence(request.sequence());
        Integer characterLimit = validateCharacterLimit(request.characterLimit());
        ensureSequenceAvailable(applicationId, sequence, null);

        CoverLetterQuestion question = CoverLetterQuestion.create(
                application, content, sequence, characterLimit);
        return CoverLetterQuestionResponse.from(questionRepository.saveAndFlush(question));
    }

    @Transactional(readOnly = true)
    public List<CoverLetterQuestionResponse> listQuestions(UUID userId, UUID applicationId) {
        findOwned(userId, applicationId);
        return questionRepository.findAllByApplicationIdOrderBySequenceAsc(applicationId).stream()
                .map(CoverLetterQuestionResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public CoverLetterQuestionResponse getQuestion(UUID userId, UUID applicationId, UUID questionId) {
        return CoverLetterQuestionResponse.from(findNestedOwned(userId, applicationId, questionId));
    }

    @Transactional
    public CoverLetterQuestionResponse updateQuestion(UUID userId, UUID applicationId, UUID questionId,
                                                       CoverLetterQuestionUpdateRequest request) {
        if (request.isEmpty()) throw invalid("body", "변경할 필드가 필요합니다.");
        findOwnedForUpdate(userId, applicationId);
        CoverLetterQuestion question = findNestedOwned(userId, applicationId, questionId);

        if (request.hasContent()) question.updateContent(validateQuestionContent(request.content()));
        if (request.hasSequence()) {
            int sequence = validateSequence(request.sequence());
            ensureSequenceAvailable(applicationId, sequence, questionId);
            question.updateSequence(sequence);
        }
        if (request.hasCharacterLimit()) {
            Integer characterLimit = validateCharacterLimit(request.characterLimit());
            validateExistingAnswerFits(question, characterLimit);
            question.updateCharacterLimit(characterLimit);
        }
        questionRepository.flush();
        return CoverLetterQuestionResponse.from(question);
    }

    @Transactional
    public void deleteQuestion(UUID userId, UUID applicationId, UUID questionId) {
        findOwnedForUpdate(userId, applicationId);
        questionRepository.delete(findNestedOwned(userId, applicationId, questionId));
    }

    @Transactional
    public CoverLetterAnswerResponse upsertAnswer(UUID userId, UUID applicationId, UUID questionId,
                                                  CoverLetterAnswerUpsertRequest request) {
        findOwnedForUpdate(userId, applicationId);
        CoverLetterQuestion question = findNestedOwned(userId, applicationId, questionId);
        String content = validateAnswerContent(request.content(), question.getCharacterLimit());
        AnswerStatus status = requireStatus(request.status());

        CoverLetterAnswer answer = question.getAnswer();
        if (answer == null) {
            answer = CoverLetterAnswer.create(question, content, status);
            question.attachAnswer(answer);
        } else {
            answer.replace(content, status);
        }
        return CoverLetterAnswerResponse.from(answerRepository.saveAndFlush(answer));
    }

    @Transactional
    public void deleteAnswer(UUID userId, UUID applicationId, UUID questionId) {
        findOwnedForUpdate(userId, applicationId);
        CoverLetterQuestion question = findNestedOwned(userId, applicationId, questionId);
        if (question.getAnswer() == null) {
            throw new ResourceNotFoundException("자기소개서 답변을 찾을 수 없습니다.");
        }
        question.removeAnswer();
        questionRepository.flush();
    }

    private Application findOwned(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private Application findOwnedForUpdate(UUID userId, UUID applicationId) {
        return applicationRepository.findForUpdateByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private CoverLetterQuestion findNestedOwned(UUID userId, UUID applicationId, UUID questionId) {
        return questionRepository.findByIdAndApplicationIdAndApplicationUserId(
                        questionId, applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("자기소개서 문항을 찾을 수 없습니다."));
    }

    private String validateQuestionContent(String value) {
        if (value == null || value.trim().isEmpty()) {
            throw invalid("content", "자기소개서 문항은 필수입니다.");
        }
        String trimmed = value.trim();
        if (codePointCount(trimmed) > QUESTION_MAX_LENGTH) {
            throw invalid("content", "자기소개서 문항은 최대 5,000자까지 작성할 수 있습니다.");
        }
        return trimmed;
    }

    private int validateSequence(Integer value) {
        if (value == null) throw invalid("sequence", "문항 순서는 필수입니다.");
        if (value < 1) throw invalid("sequence", "문항 순서는 1 이상이어야 합니다.");
        return value;
    }

    private Integer validateCharacterLimit(Integer value) {
        if (value != null && (value < 1 || value > ANSWER_MAX_LENGTH)) {
            throw invalid("characterLimit", "답변 글자 수 제한은 1자 이상 20,000자 이하여야 합니다.");
        }
        return value;
    }

    private String validateAnswerContent(String value, Integer questionLimit) {
        if (value == null || value.isEmpty()) {
            throw invalid("content", "자기소개서 답변은 필수입니다.");
        }
        int effectiveLimit = questionLimit == null ? ANSWER_MAX_LENGTH : questionLimit;
        if (codePointCount(value) > effectiveLimit) {
            throw invalid("content", answerLimitMessage(effectiveLimit));
        }
        return value;
    }

    private void validateExistingAnswerFits(CoverLetterQuestion question, Integer characterLimit) {
        if (characterLimit == null || question.getAnswer() == null) return;
        if (codePointCount(question.getAnswer().getContent()) > characterLimit) {
            throw invalid("characterLimit", answerLimitMessage(characterLimit));
        }
    }

    private AnswerStatus requireStatus(AnswerStatus value) {
        if (value == null) throw invalid("status", "답변 상태는 필수입니다.");
        return value;
    }

    private void ensureSequenceAvailable(UUID applicationId, int sequence, UUID excludedQuestionId) {
        boolean duplicate = excludedQuestionId == null
                ? questionRepository.existsByApplicationIdAndSequence(applicationId, sequence)
                : questionRepository.existsByApplicationIdAndSequenceAndIdNot(
                        applicationId, sequence, excludedQuestionId);
        if (duplicate) throw new ResourceConflictException(DUPLICATE_SEQUENCE_MESSAGE);
    }

    private String answerLimitMessage(int limit) {
        return String.format(Locale.KOREA, "답변은 최대 %,d자까지 작성할 수 있습니다.", limit);
    }

    private int codePointCount(String value) {
        return value.codePointCount(0, value.length());
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
