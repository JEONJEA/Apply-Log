package com.applylog.company;

import java.util.Locale;
import java.util.Set;
import java.util.UUID;

import com.applylog.company.dto.CompanyCreateRequest;
import com.applylog.company.dto.CompanyResponse;
import com.applylog.company.dto.CompanyUpdateRequest;
import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.global.pagination.PageRequestFactory;
import com.applylog.global.pagination.PageResponse;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CompanyService {
    private static final Set<String> SORT_FIELDS = Set.of("name", "createdAt", "updatedAt");

    private final CompanyRepository companyRepository;
    private final UserRepository userRepository;
    private final CompanyUsageChecker usageChecker;

    public CompanyService(CompanyRepository companyRepository, UserRepository userRepository, CompanyUsageChecker usageChecker) {
        this.companyRepository = companyRepository;
        this.userRepository = userRepository;
        this.usageChecker = usageChecker;
    }

    @Transactional
    public CompanyResponse create(UUID userId, CompanyCreateRequest request) {
        User user = userRepository.findById(userId).orElseThrow(() -> new ResourceNotFoundException("사용자를 찾을 수 없습니다."));
        Company company = Company.create(user, normalizeName(request.name()), request.memo());
        return CompanyResponse.from(companyRepository.save(company));
    }

    @Transactional(readOnly = true)
    public PageResponse<CompanyResponse> list(UUID userId, String name, int page, int size, String sort) {
        Specification<Company> specification = (root, query, cb) -> cb.equal(root.get("user").get("id"), userId);
        if (name != null && !name.isBlank()) {
            String escaped = name.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
            specification = specification.and((root, query, cb) ->
                    cb.like(cb.lower(root.get("name")), "%" + escaped + "%", '\\'));
        }
        return PageResponse.from(
                companyRepository.findAll(specification, PageRequestFactory.create(page, size, sort, SORT_FIELDS)),
                CompanyResponse::from
        );
    }

    @Transactional(readOnly = true)
    public CompanyResponse get(UUID userId, UUID companyId) {
        return CompanyResponse.from(findOwned(userId, companyId));
    }

    @Transactional
    public CompanyResponse update(UUID userId, UUID companyId, CompanyUpdateRequest request) {
        if (!request.hasName() && !request.hasMemo()) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "body", "변경할 필드가 필요합니다.");
        }
        Company company = findOwned(userId, companyId);
        if (request.hasName()) company.updateName(normalizeName(request.name()));
        if (request.hasMemo()) {
            if (request.memo() != null && request.memo().length() > 2000) {
                throw new InvalidRequestException("요청값이 올바르지 않습니다.", "memo", "메모는 2000자 이하여야 합니다.");
            }
            company.updateMemo(request.memo());
        }
        return CompanyResponse.from(company);
    }

    @Transactional
    public void delete(UUID userId, UUID companyId) {
        Company company = findOwned(userId, companyId);
        if (usageChecker.hasJobPostings(userId, companyId)) {
            throw new ResourceConflictException("연결된 채용공고가 있어 기업을 삭제할 수 없습니다.");
        }
        companyRepository.delete(company);
    }

    private Company findOwned(UUID userId, UUID companyId) {
        return companyRepository.findByIdAndUserId(companyId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("기업을 찾을 수 없습니다."));
    }

    private String normalizeName(String name) {
        if (name == null || name.trim().isEmpty()) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "name", "기업명은 필수입니다.");
        }
        String normalized = name.trim();
        if (normalized.length() > 200) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "name", "기업명은 200자 이하여야 합니다.");
        }
        return normalized;
    }
}
