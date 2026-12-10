package com.group.xlibris.notification.dto;

import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.notification.internal.Notification;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.UUID;

@Schema(description = "Detailed representation of a notification response")
public record NotificationResponse(

        @Schema(description = "Unique id of the notification")
        UUID id,

        @Schema(description = "Unique id of the recipient user")
        UUID userId,

        @Schema(description = "Type of the notification")
        NotificationType type,

        @Schema(description = "Text message content of the notification")
        String message,

        @Schema(description = "Timestamp when the notification was created")
        Instant createdAt,

        @Schema(description = "Whether the notification has been read")
        boolean read,

        @Schema(description = "Timestamp when the notification was read")
        Instant readAt

) {

    public static NotificationResponse from(Notification notification) {
        return new NotificationResponse(
                notification.getId(),
                notification.getUser().getId(),
                notification.getType(),
                notification.getMessage(),
                notification.getCreatedAt(),
                notification.isRead(),
                notification.getReadAt()
        );
    }
}