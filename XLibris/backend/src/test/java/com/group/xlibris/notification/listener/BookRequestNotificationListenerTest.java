package com.group.xlibris.notification.listener;

import com.group.xlibris.bookRequest.WaitlistPositionChangedEvent;
import com.group.xlibris.notification.internal.BookRequestNotificationListener;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.UUID;

import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class BookRequestNotificationListenerTest {

    @Mock
    private NotificationService notificationService;

    @InjectMocks
    private BookRequestNotificationListener listener;

    @Test
    void shouldNotifyRequesterWhenQueuePositionChanges() {

        UUID requesterId = UUID.randomUUID();

        var event = new WaitlistPositionChangedEvent(
                UUID.randomUUID(),
                requesterId,
                "The Virgin Suicides",
                2,
                1
        );

        listener.handleWaitlistPositionChanged(event);

        verify(notificationService).createSystemNotification(
                requesterId,
                NotificationType.WAITLIST_POSITION_CHANGED,
                "Ваша позиція в черзі на книгу «The Virgin Suicides» "
                + "змінилася з 2 на 1"
        );

        verifyNoMoreInteractions(notificationService);
    }

    @Test
    void shouldIncludeActualBookTitleAndPositions() {

        UUID requesterId = UUID.randomUUID();

        var event = new WaitlistPositionChangedEvent(
                UUID.randomUUID(),
                requesterId,
                "The Bell Jar",
                4,
                3
        );

        listener.handleWaitlistPositionChanged(event);

        verify(notificationService).createSystemNotification(
                requesterId,
                NotificationType.WAITLIST_POSITION_CHANGED,
                "Ваша позиція в черзі на книгу «The Bell Jar» "
                + "змінилася з 4 на 3"
        );

        verifyNoMoreInteractions(notificationService);
    }
}