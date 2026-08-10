package com.applylog.jobposting;

import java.net.URI;
import java.net.URISyntaxException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import com.applylog.company.Company;
import com.applylog.company.CompanyRepository;
import com.applylog.application.ApplicationRepository;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.global.pagination.PageRequestFactory;
import com.applylog.global.pagination.PageResponse;
import com.applylog.jobposting.dto.JobPostingCreateRequest;
import com.applylog.jobposting.dto.JobPostingDetail;
import com.applylog.jobposting.dto.JobPostingSummary;
import com.applylog.jobposting.dto.JobPostingUpdateRequest;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.jobpostingattachment.JobPostingAttachmentCleanup;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class JobPostingService {
    private static final Set<String> SORT_FIELDS = Set.of("title", "position", "recruitmentDeadlineAt", "createdAt", "updatedAt");

    private final JobPostingRepository repository;
    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final JobPostingUsageChecker usageChecker;
    private final ApplicationRepository applicationRepository;
    private final JobPostingAttachmentCleanup attachmentCleanup;

    public JobPostingService(JobPostingRepository repository, CompanyRepository companyRepository,
                             UserRepository userRepository, JobPostingUsageChecker usageChecker,
                             JobPostingAttachmentCleanup attachmentCleanup,
                             ApplicationRepository applicationRepository) {
        this.repository = repository;
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.usageChecker = usageChecker;
        this.attachmentCleanup = attachmentCleanup;
        this.applicationRepository = applicationRepository;
    }

    @Transactional
    public JobPostingDetail create(UUID userId, JobPostingCreateRequest request) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("사용자를 찾을 수 없습니다."));
        Company company = findOwnedCompany(userId, request.companyId());
        String title = optionalText(request.title(), "title", "공고명", 255);
        String position = optionalText(request.position(), "position", "지원 직무", 200);
        Instant start = toInstant(request.recruitmentStartAt());
        Instant deadline = toInstant(request.recruitmentDeadlineAt());
        validatePeriod(start, deadline);
        String url = validateUrl(request.sourceUrl());
        return JobPostingDetail.from(repository.save(JobPosting.create(
                user, company, title, position, start, deadline, url, request.originalContent())));
    }

    @Transactional(readOnly = true)
    public PageResponse<JobPostingSummary> list(UUID userId, UUID companyId, String title, String position,
                                                OffsetDateTime deadlineFrom, OffsetDateTime deadlineTo,
                                                int page, int size, String sort) {
        Instant from = toInstant(deadlineFrom);
        Instant to = toInstant(deadlineTo);
        if (from != null && to != null && from.isAfter(to)) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "deadlineFrom", "조회 시작은 종료보다 늦을 수 없습니다.");
        }
        Specification<JobPosting> spec = (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
        if (companyId != null) spec = spec.and((root, query, cb) -> cb.equal(root.get("company").get("id"), companyId));
        spec = addLike(spec, "title", title);
        spec = addLike(spec, "position", position);
        if (from != null) spec = spec.and((root, query, cb) -> cb.greaterThanOrEqualTo(root.get("recruitmentDeadlineAt"), from));
        if (to != null) spec = spec.and((root, query, cb) -> cb.lessThanOrEqualTo(root.get("recruitmentDeadlineAt"), to));
        return PageResponse.from(repository.findAll(spec, PageRequestFactory.create(page, size, sort, SORT_FIELDS)), JobPostingSummary::from);
    }

    @Transactional(readOnly = true)
    public JobPostingDetail get(UUID userId, UUID postingId) { return JobPostingDetail.from(findOwned(userId, postingId)); }

    @Transactional
    public JobPostingDetail update(UUID userId, UUID postingId, JobPostingUpdateRequest request) {
        if (request.isEmpty()) throw new InvalidRequestException("요청값이 올바르지 않습니다.", "body", "변경할 필드가 필요합니다.");
        JobPosting posting = findOwned(userId, postingId);
        if (request.hasCompanyId()) {
            if (request.companyId() == null) throw invalid("companyId", "기업은 필수입니다.");
            posting.updateCompany(findOwnedCompany(userId, request.companyId()));
        }
        if (request.hasTitle()) posting.updateTitle(optionalText(request.title(), "title", "공고명", 255));
        if (request.hasPosition()) posting.updatePosition(optionalText(request.position(), "position", "지원 직무", 200));
        if (request.hasRecruitmentStartAt()) posting.updateRecruitmentStartAt(toInstant(request.recruitmentStartAt()));
        if (request.hasRecruitmentDeadlineAt()) {
            posting.updateRecruitmentDeadlineAt(toInstant(request.recruitmentDeadlineAt()));
        }
        if (request.hasSourceUrl()) posting.updateSourceUrl(validateUrl(request.sourceUrl()));
        if (request.hasOriginalContent()) posting.updateOriginalContent(request.originalContent());
        validatePeriod(posting.getRecruitmentStartAt(), posting.getRecruitmentDeadlineAt());
        return JobPostingDetail.from(posting);
    }

    @Transactional
    public void delete(UUID userId, UUID postingId) {
        JobPosting posting = findOwned(userId, postingId);
        if (usageChecker.hasApplications(userId, postingId)
                || applicationRepository.countAllByUserIdAndJobPostingId(userId, postingId) > 0) {
            throw new ResourceConflictException("연결된 지원 기록이 있어 채용공고를 삭제할 수 없습니다.");
        }
        attachmentCleanup.deleteAllFor(posting);
        repository.delete(posting);
    }

    private JobPosting findOwned(UUID userId, UUID postingId) {
        return repository.findByIdAndUserId(postingId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("채용공고를 찾을 수 없습니다."));
    }

    private Company findOwnedCompany(UUID userId, UUID companyId) {
        return companyRepository.findByIdAndUserId(companyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("기업을 찾을 수 없습니다."));
    }

    private Specification<JobPosting> addLike(Specification<JobPosting> spec, String field, String value) {
        if (value == null || value.isBlank()) return spec;
        String escaped = value.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
        return spec.and((root, query, cb) -> cb.like(cb.lower(root.get(field)), "%" + escaped + "%", '\\'));
    }

    private String optionalText(String value, String field, String label, int max) {
        if (value == null || value.trim().isEmpty()) return null;
        String normalized = value.trim();
        if (normalized.length() > max) throw invalid(field, label + "은 " + max + "자 이하여야 합니다.");
        return normalized;
    }

    private void validatePeriod(Instant start, Instant deadline) {
        if (start != null && deadline != null && !start.isBefore(deadline)) throw invalid("recruitmentStartAt", "모집 시작 일시는 마감 일시보다 빨라야 합니다.");
    }

    private String validateUrl(String value) {
        if (value == null || value.isBlank()) return null;
        String normalized = value.trim();
        if (normalized.length() > 2048) throw invalid("sourceUrl", "원문 URL은 2048자 이하여야 합니다.");
        try {
            URI uri = new URI(normalized);
            if (!("http".equalsIgnoreCase(uri.getScheme()) || "https".equalsIgnoreCase(uri.getScheme())) || uri.getHost() == null) {
                throw invalid("sourceUrl", "올바른 HTTP 또는 HTTPS URL이어야 합니다.");
            }
        } catch (URISyntaxException exception) {
            throw invalid("sourceUrl", "올바른 HTTP 또는 HTTPS URL이어야 합니다.");
        }
        return normalized;
    }

    private Instant toInstant(OffsetDateTime value) { return value == null ? null : value.toInstant(); }
    private InvalidRequestException invalid(String field, String reason) {
        return new InvalidRequestException("요청값이 올바르지 않습니다.", field, reason);
    }
}
