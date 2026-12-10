package com.group.xlibris.bookRequest;

import java.util.UUID;

public record BookRequestCreatedEvent(
        UUID requestId,
        UUID ownerId
) {
}