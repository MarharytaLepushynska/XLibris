package com.group.xlibris.feedback.dto;

import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.UUID;

@Schema(description = "Completed book loan awaiting user feedback")
public record PendingFeedbackResponse(

        UUID loanId,

        UUID bookId,

        UUID reviewedUserId,

        Instant returnedAt

) {
}