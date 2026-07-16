package com.applylog.global.pagination;

import java.util.Set;

import com.applylog.global.error.InvalidRequestException;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

public final class PageRequestFactory {
    private PageRequestFactory() {
    }

    public static PageRequest create(int page, int size, String sortValue, Set<String> allowedFields) {
        String[] parts = sortValue.split(",", -1);
        if (parts.length != 2 || !allowedFields.contains(parts[0])) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "sort", "허용되지 않은 정렬 조건입니다.");
        }
        Sort.Direction direction;
        try {
            direction = Sort.Direction.fromString(parts[1]);
        } catch (IllegalArgumentException exception) {
            throw new InvalidRequestException("요청값이 올바르지 않습니다.", "sort", "정렬 방향은 asc 또는 desc여야 합니다.");
        }
        return PageRequest.of(page, size, Sort.by(direction, parts[0]));
    }
}
