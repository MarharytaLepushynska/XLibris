package com.group.xlibris.notification.internal;

import com.group.xlibris.feedback.FeedbackCreatedEvent;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class FeedbackReceivedNotificationListener {

    private final NotificationService notificationService;

    @ApplicationModuleListener
    public void handleFeedbackCreated(FeedbackCreatedEvent event) {

        notificationService.createSystemNotification(
                event.reviewedUserId(),
                NotificationType.FEEDBACK_RECEIVED,
                "Ви отримали новий відгук з оцінкою "
                + event.rating() + "/5"
        );
    }
}