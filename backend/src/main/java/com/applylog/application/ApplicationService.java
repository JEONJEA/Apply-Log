package com.applylog.application;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import com.applylog.application.dto.ApplicationCreateRequest;
import com.applylog.application.dto.ApplicationDetail;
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
import com.applylog.submissionfile.SubmissionFileCleanup;
import jakarta.persistence.criteria.JoinType;
import jakarta.persistence.criteria.Path;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ApplicationService {
    private static final Set<String> SORT_FIELDS = Set.of(
            "updatedAt", "createdAt", "applicationYear", "appliedAt", "status"
    );

    private final ApplicationRepository applicationRepository;
    private final JobPostingRepository jobPostingRepository;
    private final UserRepository userRepository;
    private final SubmissionFileCleanup submissionFileCleanup;

    public ApplicationService(ApplicationRepository applicationRepository,
                              JobPostingRepository jobPostingRepository,
                              UserRepository userRepository,
                              SubmissionFileCleanup submissionFileCleanup) {
        this.applicationRepository = applicationRepository;
        this.jobPostingRepository = jobPostingRepository;
        this.userRepository = userRepository;
        this.submissionFileCleanup = submissionFileCleanup;
    }

    @Transactional
    public ApplicationDetail create(UUID userId, ApplicationCreateRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("사용자를 찾을 수 없습니다."));
        JobPosting posting = findOwnedPosting(userId, request.jobPostingId());
        validateYear(request.applicationYear(), "applicationYear");
        require(request.half(), "half", "반기는 필수입니다.");
        require(request.employmentType(), "employmentType", "고용 형태는 필수입니다.");
        require(request.status(), "status", "지원 상태는 필수입니다.");

        Application application = Application.create(
                user, posting, request.applicationYear(), request.half(), request.employmentType(),
                toInstant(request.appliedAt()), request.status(), request.memo()
        );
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
        return PageResponse.from(
                applicationRepository.findAll(
                        specification,
                        PageRequestFactory.create(page, size, sort, SORT_FIELDS)
                ),
                ApplicationSummary::from
        );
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
            validateYear(request.applicationYear(), "applicationYear");
            application.updateApplicationYear(request.applicationYear());
        }
        if (request.hasHalf()) {
            application.updateHalf(require(request.half(), "half", "반기는 필수입니다."));
        }
        if (request.hasEmploymentType()) {
            application.updateEmploymentType(require(
                    request.employmentType(), "employmentType", "고용 형태는 필수입니다."
            ));
        }
        if (request.hasAppliedAt()) {
            application.updateAppliedAt(toInstant(request.appliedAt()));
        }
        if (request.hasStatus()) {
            application.updateStatus(require(request.status(), "status", "지원 상태는 필수입니다."));
        }
        if (request.hasMemo()) {
            application.updateMemo(request.memo());
        }
        return ApplicationDetail.from(application);
    }

    @Transactional
    public void delete(UUID userId, UUID applicationId) {
        Application application = findOwned(userId, applicationId);
        submissionFileCleanup.deleteAllFor(application);
        applicationRepository.delete(application);
    }

    private Specification<Application> ownedBy(UUID userId) {
        return (root, query, cb) -> {
            if (query.getResultType() != Long.class && query.getResultType() != long.class) {
                root.fetch("jobPosting", JoinType.INNER).fetch("company", JoinType.INNER);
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
            Path<String> path = "company".equals(relation)
                    ? root.get("jobPosting").get("company").get(field)
                    : root.get(relation).get(field);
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
        if (postingId == null) throw invalid("jobPostingId", "채용공고는 필수입니다.");
        return jobPostingRepository.findByIdAndUserId(postingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("채용공고를 찾을 수 없습니다."));
    }

    private void validateYear(Integer year, String field) {
        if (year == null) throw invalid(field, "지원 연도는 필수입니다.");
        if (year < 1000 || year > 9999) throw invalid(field, "지원 연도는 4자리여야 합니다.");
    }

    private <T> T require(T value, String field, String reason) {
        if (value == null) throw invalid(field, reason);
        return value;
    }

    private Instant toInstant(OffsetDateTime value) {
        return value == null ? null : value.toInstant();
    }

    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
