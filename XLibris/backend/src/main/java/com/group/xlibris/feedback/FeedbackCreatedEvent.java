package com.group.xlibris.feedback;

import java.util.UUID;

public record FeedbackCreatedEvent(
        UUID feedbackId,
        UUID reviewerId,
        UUID reviewedUserId,
        int rating
) {
}