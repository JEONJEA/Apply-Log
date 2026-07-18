package com.applylog.recruitment;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import com.applylog.application.Application;
import com.applylog.application.ApplicationRepository;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.recruitment.dto.RecruitmentStageCreateRequest;
import com.applylog.recruitment.dto.RecruitmentStageResponse;
import com.applylog.recruitment.dto.RecruitmentStageUpdateRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class RecruitmentStageService {
    private static final String DUPLICATE_SEQUENCE_MESSAGE =
            "같은 지원 기록에 동일한 전형 순서를 사용할 수 없습니다.";

    private final RecruitmentStageRepository stageRepository;
    private final ApplicationRepository applicationRepository;

    public RecruitmentStageService(RecruitmentStageRepository stageRepository,
                                   ApplicationRepository applicationRepository) {
        this.stageRepository = stageRepository;
        this.applicationRepository = applicationRepository;
    }

    @Transactional
    public RecruitmentStageResponse create(UUID userId, UUID applicationId,
                                           RecruitmentStageCreateRequest request) {
        Application application = findOwnedForUpdate(userId, applicationId);
        String name = validateName(request.name());
        int sequence = validateSequence(request.sequence());
        requireStatus(request.status());
        ensureSequenceAvailable(applicationId, sequence, null);

        RecruitmentStage stage = RecruitmentStage.create(
                application, name, sequence, toInstant(request.scheduledAt()),
                toInstant(request.completedAt()), request.status(), request.memo()
        );
        return RecruitmentStageResponse.from(stageRepository.save(stage));
    }

    @Transactional(readOnly = true)
    public List<RecruitmentStageResponse> list(UUID userId, UUID applicationId) {
        findOwned(userId, applicationId);
        return stageRepository.findAllByApplicationIdOrderBySequenceAsc(applicationId).stream()
                .map(RecruitmentStageResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public RecruitmentStageResponse get(UUID userId, UUID applicationId, UUID stageId) {
        return RecruitmentStageResponse.from(findNestedOwned(userId, applicationId, stageId));
    }

    @Transactional
    public RecruitmentStageResponse update(UUID userId, UUID applicationId, UUID stageId,
                                           RecruitmentStageUpdateRequest request) {
        if (request.isEmpty()) throw invalid("body", "변경할 필드가 필요합니다.");
        findOwnedForUpdate(userId, applicationId);
        RecruitmentStage stage = findNestedOwned(userId, applicationId, stageId);

        if (request.hasName()) stage.updateName(validateName(request.name()));
        if (request.hasSequence()) {
            int sequence = validateSequence(request.sequence());
            ensureSequenceAvailable(applicationId, sequence, stageId);
            stage.updateSequence(sequence);
        }
        if (request.hasScheduledAt()) stage.updateScheduledAt(toInstant(request.scheduledAt()));
        if (request.hasCompletedAt()) stage.updateCompletedAt(toInstant(request.completedAt()));
        if (request.hasStatus()) stage.updateStatus(requireStatus(request.status()));
        if (request.hasMemo()) stage.updateMemo(request.memo());
        return RecruitmentStageResponse.from(stage);
    }

    @Transactional
    public void delete(UUID userId, UUID applicationId, UUID stageId) {
        findOwnedForUpdate(userId, applicationId);
        stageRepository.delete(findNestedOwned(userId, applicationId, stageId));
    }

    private Application findOwned(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private Application findOwnedForUpdate(UUID userId, UUID applicationId) {
        return applicationRepository.findForUpdateByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private RecruitmentStage findNestedOwned(UUID userId, UUID applicationId, UUID stageId) {
        return stageRepository.findByIdAndApplicationIdAndApplicationUserId(stageId, applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("전형 단계를 찾을 수 없습니다."));
    }

    private String validateName(String value) {
        if (value == null || value.trim().isEmpty()) throw invalid("name", "단계명은 필수입니다.");
        String trimmed = value.trim();
        if (trimmed.length() > 255) throw invalid("name", "단계명은 255자 이하여야 합니다.");
        return trimmed;
    }

    private int validateSequence(Integer value) {
        if (value == null) throw invalid("sequence", "전형 순서는 필수입니다.");
        if (value < 1) throw invalid("sequence", "전형 순서는 1 이상이어야 합니다.");
        return value;
    }

    private StageStatus requireStatus(StageStatus value) {
        if (value == null) throw invalid("status", "전형 상태는 필수입니다.");
        return value;
    }

    private void ensureSequenceAvailable(UUID applicationId, int sequence, UUID excludedStageId) {
        boolean duplicate = excludedStageId == null
                ? stageRepository.existsByApplicationIdAndSequence(applicationId, sequence)
                : stageRepository.existsByApplicationIdAndSequenceAndIdNot(applicationId, sequence, excludedStageId);
        if (duplicate) throw new ResourceConflictException(DUPLICATE_SEQUENCE_MESSAGE);
    }

    private Instant toInstant(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
