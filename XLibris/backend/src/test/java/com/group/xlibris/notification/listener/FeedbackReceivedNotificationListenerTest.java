package com.group.xlibris.notification.listener;

import com.group.xlibris.feedback.FeedbackCreatedEvent;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.notification.internal.FeedbackReceivedNotificationListener;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class FeedbackReceivedNotificationListenerTest {

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private FeedbackReceivedNotificationListener listener;

    @Test
    void shouldNotifyReviewedUser() {

        UUID reviewerId = UUID.randomUUID();
        UUID reviewedUserId = UUID.randomUUID();

        var event = new FeedbackCreatedEvent(
                UUID.randomUUID(),
                reviewerId,
                reviewedUserId,
                5
        );

        listener.handleFeedbackCreated(event);

        verify(notificationService).createSystemNotification(
                reviewedUserId,
                NotificationType.FEEDBACK_RECEIVED,
                "Ви отримали новий відгук з оцінкою 5/5"
        );

        verifyNoMoreInteractions(notificationService);
    }

    @Test
    void shouldIncludeActualRatingInNotification() {

        UUID reviewedUserId = UUID.randomUUID();

        var event = new FeedbackCreatedEvent(
                UUID.randomUUID(),
                UUID.randomUUID(),
                reviewedUserId,
                2
        );

        listener.handleFeedbackCreated(event);

        verify(notificationService).createSystemNotification(
                reviewedUserId,
                NotificationType.FEEDBACK_RECEIVED,
                "Ви отримали новий відгук з оцінкою 2/5"
        );

        verifyNoMoreInteractions(notificationService);
    }
}