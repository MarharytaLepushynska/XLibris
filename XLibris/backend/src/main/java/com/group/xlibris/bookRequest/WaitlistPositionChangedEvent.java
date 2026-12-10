package com.group.xlibris.bookRequest;

import java.util.UUID;

public record WaitlistPositionChangedEvent(
        UUID requestId,
        UUID requesterId,
        String bookTitle,
        int previousPosition,
        int newPosition
) {
}