package com.applylog.inquiry;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import com.applylog.global.error.InvalidRequestException;
import com.applylog.global.error.ResourceConflictException;
import com.applylog.global.error.ResourceNotFoundException;
import com.applylog.global.pagination.PageRequestFactory;
import com.applylog.global.pagination.PageResponse;
import com.applylog.global.ratelimit.RateLimitService;
import com.applylog.inquiry.dto.AdminInquiryResponse;
import com.applylog.inquiry.dto.InquiryCreateRequest;
import com.applylog.inquiry.dto.InquiryMessageCreateRequest;
import com.applylog.inquiry.dto.InquiryMessagePageResponse;
import com.applylog.inquiry.dto.InquiryMessageResponse;
import com.applylog.inquiry.dto.InquiryResponse;
import com.applylog.inquiry.dto.InquiryStatusUpdateRequest;
import com.applylog.user.User;
import com.applylog.user.UserRepository;
import com.applylog.user.UserRole;
import org.springframework.data.domain.PageRequest;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class InquiryService {

    private static final Duration RATE_LIMIT_WINDOW = Duration.ofMinutes(10);
    private static final int CREATE_LIMIT = 5;
    private static final int MESSAGE_LIMIT = 20;
    private static final Set<String> SORT_FIELDS = Set.of("createdAt", "updatedAt", "status");

    private final InquiryRepository inquiryRepository;
    private final InquiryMessageRepository messageRepository;
    private final UserRepository userRepository;
    private final RateLimitService rateLimitService;

    public InquiryService(
            InquiryRepository inquiryRepository,
            InquiryMessageRepository messageRepository,
            UserRepository userRepository,
            RateLimitService rateLimitService
    ) {
        this.inquiryRepository = inquiryRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.rateLimitService = rateLimitService;
    }

    @Transactional
    public InquiryResponse create(UUID userId, InquiryCreateRequest request) {
        rateLimitService.check(userId, "create", CREATE_LIMIT, RATE_LIMIT_WINDOW);
        User user = findUser(userId);
        Inquiry inquiry = inquiryRepository.save(Inquiry.create(user, request.title().trim(), request.content()));
        messageRepository.save(InquiryMessage.userMessage(inquiry, user, request.content()));
        return InquiryResponse.from(inquiry);
    }

    @Transactional(readOnly = true)
    public PageResponse<InquiryResponse> list(UUID userId, int page, int size, String sort) {
        return PageResponse.from(
                inquiryRepository.findAllByUserId(userId, PageRequestFactory.create(page, size, sort, SORT_FIELDS)),
                InquiryResponse::from
        );
    }

    @Transactional(readOnly = true)
    public InquiryResponse get(UUID userId, UUID inquiryId) {
        return InquiryResponse.from(findOwned(userId, inquiryId));
    }

    @Transactional(readOnly = true)
    public InquiryMessagePageResponse userMessages(UUID userId, UUID inquiryId, UUID beforeId, UUID afterId, int limit) {
        Inquiry inquiry = findOwned(userId, inquiryId);
        return messages(inquiry, beforeId, afterId, limit);
    }

    @Transactional
    public InquiryMessageResponse sendUserMessage(UUID userId, UUID inquiryId, InquiryMessageCreateRequest request) {
        rateLimitService.check(userId, "message", MESSAGE_LIMIT, RATE_LIMIT_WINDOW);
        Inquiry inquiry = findOwned(userId, inquiryId);
        if (inquiry.getStatus() == InquiryStatus.RESOLVED) {
            throw new ResourceConflictException("해결된 문의에는 추가 메시지를 보낼 수 없습니다.");
        }
        User user = findUser(userId);
        inquiry.receiveUserMessage();
        return InquiryMessageResponse.from(messageRepository.save(
                InquiryMessage.userMessage(inquiry, user, request.content())
        ));
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminInquiryResponse> adminList(UUID adminId, int page, int size, String sort) {
        requireAdmin(adminId);
        return PageResponse.from(
                inquiryRepository.findAll(PageRequestFactory.create(page, size, sort, SORT_FIELDS)),
                AdminInquiryResponse::from
        );
    }

    @Transactional(readOnly = true)
    public AdminInquiryResponse adminGet(UUID adminId, UUID inquiryId) {
        requireAdmin(adminId);
        return AdminInquiryResponse.from(findInquiry(inquiryId));
    }

    @Transactional(readOnly = true)
    public InquiryMessagePageResponse adminMessages(UUID adminId, UUID inquiryId, UUID beforeId, UUID afterId, int limit) {
        requireAdmin(adminId);
        return messages(findInquiry(inquiryId), beforeId, afterId, limit);
    }

    @Transactional
    public InquiryMessageResponse sendAdminMessage(UUID adminId, UUID inquiryId, InquiryMessageCreateRequest request) {
        rateLimitService.check(adminId, "message", MESSAGE_LIMIT, RATE_LIMIT_WINDOW);
        User admin = requireAdmin(adminId);
        Inquiry inquiry = findInquiry(inquiryId);
        if (inquiry.getStatus() == InquiryStatus.RESOLVED) {
            throw new ResourceConflictException("해결된 문의에는 답변할 수 없습니다. 먼저 문의 상태를 확인 중으로 변경해 주세요.");
        }
        inquiry.answer(admin, request.content(), Instant.now());
        return InquiryMessageResponse.from(messageRepository.save(
                InquiryMessage.adminMessage(inquiry, admin, request.content())
        ));
    }

    @Transactional
    public AdminInquiryResponse updateStatus(UUID adminId, UUID inquiryId, InquiryStatusUpdateRequest request) {
        requireAdmin(adminId);
        if (request.status() == InquiryStatus.ANSWERED) {
            throw new InvalidRequestException(
                    "문의 상태를 변경할 수 없습니다.", "status", "ANSWERED는 관리자 답변을 작성할 때 자동으로 설정됩니다."
            );
        }
        Inquiry inquiry = findInquiry(inquiryId);
        inquiry.updateStatus(request.status());
        return AdminInquiryResponse.from(inquiry);
    }

    private InquiryMessagePageResponse messages(Inquiry inquiry, UUID beforeId, UUID afterId, int limit) {
        if (beforeId != null && afterId != null) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "cursor", "beforeId와 afterId를 동시에 사용할 수 없습니다.");
        }

        List<InquiryMessage> loaded;
        boolean hasPrevious;
        boolean hasNext;
        if (beforeId != null) {
            InquiryMessage anchor = findMessage(inquiry.getId(), beforeId);
            loaded = new ArrayList<>(messageRepository.findBefore(
                    inquiry.getId(), anchor.getCreatedAt(), anchor.getId(), PageRequest.of(0, limit + 1)
            ));
            hasPrevious = trimExtra(loaded, limit);
            Collections.reverse(loaded);
            hasNext = true;
        } else if (afterId != null) {
            InquiryMessage anchor = findMessage(inquiry.getId(), afterId);
            loaded = new ArrayList<>(messageRepository.findAfter(
                    inquiry.getId(), anchor.getCreatedAt(), anchor.getId(), PageRequest.of(0, limit + 1)
            ));
            hasNext = trimExtra(loaded, limit);
            hasPrevious = true;
        } else {
            loaded = new ArrayList<>(messageRepository.findByInquiryIdOrderByCreatedAtDescIdDesc(
                    inquiry.getId(), PageRequest.of(0, limit + 1)
            ));
            hasPrevious = trimExtra(loaded, limit);
            Collections.reverse(loaded);
            hasNext = false;
        }

        List<InquiryMessageResponse> content = loaded.stream().map(InquiryMessageResponse::from).toList();
        return new InquiryMessagePageResponse(
                content,
                hasPrevious,
                hasNext,
                content.isEmpty() ? null : content.get(0).id(),
                content.isEmpty() ? null : content.get(content.size() - 1).id()
        );
    }

    private boolean trimExtra(List<InquiryMessage> messages, int limit) {
        boolean hasMore = messages.size() > limit;
        if (hasMore) {
            messages.subList(limit, messages.size()).clear();
        }
        return hasMore;
    }

    private User requireAdmin(UUID userId) {
        User user = findUser(userId);
        if (user.getRole() != UserRole.ADMIN) {
            throw new AccessDeniedException("관리자 권한이 필요합니다.");
        }
        return user;
    }

    private User findUser(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("사용자를 찾을 수 없습니다."));
    }

    private Inquiry findOwned(UUID userId, UUID inquiryId) {
        return inquiryRepository.findByIdAndUserId(inquiryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("문의를 찾을 수 없습니다."));
    }

    private Inquiry findInquiry(UUID inquiryId) {
        return inquiryRepository.findById(inquiryId)
                .orElseThrow(() -> new ResourceNotFoundException("문의를 찾을 수 없습니다."));
    }

    private InquiryMessage findMessage(UUID inquiryId, UUID messageId) {
        return messageRepository.findByIdAndInquiryId(messageId, inquiryId)
                .orElseThrow(() -> new ResourceNotFoundException("메시지를 찾을 수 없습니다."));
    }
}
