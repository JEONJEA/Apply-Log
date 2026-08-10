package com.applylog.application;

import java.time.Clock;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import com.applylog.application.dto.ApplicationCreateRequest;
import com.applylog.application.dto.ApplicationDetail;
import com.applylog.application.dto.ApplicationNextStageCandidate;
import com.applylog.application.dto.ApplicationNextStageSummary;
import com.applylog.application.dto.ApplicationSummary;
import com.applylog.application.dto.ApplicationUpdateRequest;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.global.pagination.PageRequestFactory;
import com.applylog.global.pagination.PageResponse;
import com.applylog.jobposting.JobPosting;
import com.applylog.jobposting.JobPostingRepository;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.recruitment.RecruitmentStageRepository;
import com.applylog.trash.TrashService;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.domain.Page;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApplicationService {
    public static final String DEFAULT_PAGE_TITLE = "제목 없음";
    private static final Set<String> SORT_FIELDS = Set.of(
            "updatedAt", "createdAt", "applicationYear", "appliedAt", "status"
    );

    private final ApplicationRepository applicationRepository;
    private final JobPostingRepository jobPostingRepository;
    private final UserRepository userRepository;
    private final TrashService trashService;
    private final RecruitmentStageRepository recruitmentStageRepository;
    private final Clock clock;

    public ApplicationService(ApplicationRepository applicationRepository,
                              JobPostingRepository jobPostingRepository,
                              UserRepository userRepository,
                              TrashService trashService,
                              RecruitmentStageRepository recruitmentStageRepository,
                              Clock clock) {
        this.applicationRepository = applicationRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.userRepository = userRepository;
        this.trashService = trashService;
        this.recruitmentStageRepository = recruitmentStageRepository;
        this.clock = clock;
    }

    @Transactional
    public ApplicationDetail create(UUID userId, ApplicationCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("사용자를 찾을 수 없습니다."));
        JobPosting posting = request.jobPostingId() == null ? null : findOwnedPosting(userId, request.jobPostingId());
        String temporaryTitle = normalizeTemporaryTitle(request.temporaryTitle());
        String pageTitle = normalizePageTitle(request.pageTitle());
        if (request.applicationYear() != null) validateYear(request.applicationYear(), "applicationYear");

        Application application = Application.create(
                user, posting, temporaryTitle, request.applicationYear(), request.half(), request.employmentType(),
                toInstant(request.appliedAt()), request.status(), request.memo()
        );
        application.updatePageTitle(pageTitle == null ? (temporaryTitle == null ? DEFAULT_PAGE_TITLE : temporaryTitle) : pageTitle);
        if (posting != null) application.updateSnapshots(posting.getCompany().getName(), posting.getPosition());
        if (request.companyNameSnapshot() != null) {
            application.updateCompanyNameSnapshot(normalizeSnapshot(request.companyNameSnapshot(), "companyNameSnapshot"));
        }
        if (request.positionSnapshot() != null) {
            application.updatePositionSnapshot(normalizeSnapshot(request.positionSnapshot(), "positionSnapshot"));
        }
        return ApplicationDetail.from(applicationRepository.save(application));
    }

    @Transactional(readOnly = true)
    public PageResponse<ApplicationSummary> list(UUID userId, Integer year, ApplicationHalf half,
                                                 String companyName, String position,
                                                 List<ApplicationStatus> statuses,
                                                 List<EmploymentType> employmentTypes,
                                                 int page, int size, String sort) {
        if (year != null) validateYear(year, "year");
        Specification<Application> specification = ownedBy(userId);
        if (year != null) {
            specification = specification.and((root, query, cb) -> cb.equal(root.get("applicationYear"), year));
        }
        if (half != null) {
            specification = specification.and((root, query, cb) -> cb.equal(root.get("half"), half));
        }
        specification = addLike(specification, "company", "name", companyName);
        specification = addLike(specification, "jobPosting", "position", position);
        if (statuses != null && !statuses.isEmpty()) {
            specification = specification.and((root, query, cb) -> root.get("status").in(statuses));
        }
        if (employmentTypes != null && !employmentTypes.isEmpty()) {
            specification = specification.and((root, query, cb) -> root.get("employmentType").in(employmentTypes));
        }
        Page<Application> result = applicationRepository.findAll(
                specification, PageRequestFactory.create(page, size, sort, SORT_FIELDS));
        List<UUID> applicationIds = result.getContent().stream().map(Application::getId).toList();
        var nextStages = applicationIds.isEmpty() ? java.util.Map.<UUID, ApplicationNextStageSummary>of()
                : recruitmentStageRepository.findFutureCandidatesByApplicationIdIn(applicationIds, clock.instant()).stream()
                .collect(java.util.stream.Collectors.toMap(
                        ApplicationNextStageCandidate::applicationId,
                        ApplicationNextStageCandidate::toSummary,
                        (first, ignored) -> first));
        return PageResponse.from(result, application -> ApplicationSummary.from(application, nextStages.get(application.getId())));
    }

    @Transactional(readOnly = true)
    public ApplicationDetail get(UUID userId, UUID applicationId) {
        return ApplicationDetail.from(findOwned(userId, applicationId));
    }

    @Transactional
    public ApplicationDetail update(UUID userId, UUID applicationId, ApplicationUpdateRequest request) {
        if (request.isEmpty()) {
            throw invalid("body", "변경할 필드가 필요합니다.");
        }
        Application application = findOwned(userId, applicationId);
        if (request.hasApplicationYear()) {
            if (request.applicationYear() != null) validateYear(request.applicationYear(), "applicationYear");
            application.updateApplicationYear(request.applicationYear());
        }
        if (request.hasHalf()) {
            application.updateHalf(request.half());
        }
        if (request.hasEmploymentType()) {
            application.updateEmploymentType(request.employmentType());
        }
        if (request.hasAppliedAt()) {
            application.updateAppliedAt(toInstant(request.appliedAt()));
        }
        if (request.hasStatus()) {
            application.updateStatus(request.status());
        }
        if (request.hasMemo()) {
            application.updateMemo(request.memo());
        }
        if (request.hasPageTitle()) {
            String pageTitle = normalizePageTitle(request.pageTitle());
            application.updatePageTitle(pageTitle == null ? DEFAULT_PAGE_TITLE : pageTitle);
        }
        if (request.hasCompanyNameSnapshot()) {
            application.updateCompanyNameSnapshot(normalizeSnapshot(request.companyNameSnapshot(), "companyNameSnapshot"));
        }
        if (request.hasPositionSnapshot()) {
            application.updatePositionSnapshot(normalizeSnapshot(request.positionSnapshot(), "positionSnapshot"));
        }
        return ApplicationDetail.from(application);
    }

    @Transactional
    public void delete(UUID userId, UUID applicationId) {
        trashService.moveApplicationToTrash(userId, applicationId);
    }

    private Specification<Application> ownedBy(UUID userId) {
        return (root, query, cb) -> {
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("jobPosting", JoinType.LEFT).fetch("company", JoinType.LEFT);
                query.distinct(true);
            }
            return cb.equal(root.get("user").get("id"), userId);
        };
    }

    private Specification<Application> addLike(Specification<Application> specification,
                                                String relation, String field, String value) {
        if (value == null || value.isBlank()) return specification;
        String escaped = escapeLike(value);
        return specification.and((root, query, cb) -> {
            if ("company".equals(relation)) {
                Path<String> postingPath = root.get("jobPosting").get("company").get(field);
                Path<String> snapshotPath = root.get("companyNameSnapshot");
                return cb.or(cb.like(cb.lower(postingPath), "%" + escaped + "%", '\\'),
                        cb.like(cb.lower(snapshotPath), "%" + escaped + "%", '\\'));
            }
            if ("jobPosting".equals(relation) && "position".equals(field)) {
                Path<String> postingPath = root.get(relation).get(field);
                Path<String> snapshotPath = root.get("positionSnapshot");
                return cb.or(cb.like(cb.lower(postingPath), "%" + escaped + "%", '\\'),
                        cb.like(cb.lower(snapshotPath), "%" + escaped + "%", '\\'));
            }
            Path<String> path = root.get(relation).get(field);
            return cb.like(cb.lower(path), "%" + escaped + "%", '\\');
        });
    }

    private String escapeLike(String value) {
        return value.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }

    private Application findOwned(UUID userId, UUID applicationId) {
        return applicationRepository.findByIdAndUserId(applicationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("지원 기록을 찾을 수 없습니다."));
    }

    private JobPosting findOwnedPosting(UUID userId, UUID postingId) {
        return jobPostingRepository.findByIdAndUserId(postingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("채용공고를 찾을 수 없습니다."));
    }

    private String normalizeTemporaryTitle(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 255) throw invalid("temporaryTitle", "임시 기록 제목은 255자 이하여야 합니다.");
        return normalized;
    }

    private String normalizePageTitle(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 255) throw invalid("pageTitle", "지원 기록 제목은 255자 이하여야 합니다.");
        return normalized;
    }

    private String normalizeSnapshot(String value, String field) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 200) throw invalid(field, field.equals("companyNameSnapshot") ? "기업명은 200자 이하여야 합니다." : "직무는 200자 이하여야 합니다.");
        return normalized;
    }

    private void validateYear(Integer year, String field) {
        if (year == null) return;
        if (year < 1000 || year > 9999) throw invalid(field, "지원 연도는 4자리여야 합니다.");
    }

    private Instant toInstant(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
