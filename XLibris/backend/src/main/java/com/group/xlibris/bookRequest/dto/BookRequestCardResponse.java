
package com.group.xlibris.bookRequest.dto;

import com.group.xlibris.common.BookRequestStatus;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public record BookRequestCardResponse(
        UUID id,
        boolean incoming,
        String bookTitle,
        String personName,
        String personPhotoUrl,
        String personCity,
        String personEmail,
        String personPhone,
        Double personRating,
        Integer overdueReturnsCount,
        int desiredDurationDays,
        BookRequestStatus status,
        Instant createdAt,
        Instant respondedAt,
        Integer queuePosition,
        List<BookRequestStatus> actions
) {
}
