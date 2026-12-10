package com.group.xlibris.notification.listener;

import com.group.xlibris.loan.LoanCreatedEvent;
import com.group.xlibris.loan.LoanReturnedEvent;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.notification.internal.LoanNotificationListener;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.UUID;

import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class LoanNotificationListenerTest {

    private static final DateTimeFormatter DATE_FORMATTER =
            DateTimeFormatter.ofPattern("dd.MM.yyyy")
                    .withZone(ZoneId.of("Europe/Kyiv"));

    @Mock
    private NotificationService notificationService;

    @Test
    void shouldNotifyOwnerAndRenterWhenLoanCreated() {

        UUID ownerId = UUID.randomUUID();
        UUID renterId = UUID.randomUUID();

        Instant expectedReturnDate = Instant.now().plusSeconds(86400);

        LoanCreatedEvent event = new LoanCreatedEvent(
                UUID.randomUUID(),
                UUID.randomUUID(),
                ownerId,
                renterId,
                Instant.now(),
                expectedReturnDate
        );

        LoanNotificationListener listener =
                new LoanNotificationListener(notificationService);

        listener.handleLoanCreated(event);

        verify(notificationService).createSystemNotification(
                renterId,
                NotificationType.LOAN_STATUS_CHANGED,
                "Ви отримали книгу. Повернути до "
                + DATE_FORMATTER.format(expectedReturnDate)
        );

        verify(notificationService).createSystemNotification(
                ownerId,
                NotificationType.LOAN_STATUS_CHANGED,
                "Вашу книгу позичено. Повернення до "
                + DATE_FORMATTER.format(expectedReturnDate)
        );
    }

    @Test
    void shouldNotifyOwnerAndRenterWhenLoanReturned() {

        UUID ownerId = UUID.randomUUID();
        UUID renterId = UUID.randomUUID();

        Instant returnDate = Instant.now();

        LoanReturnedEvent event = new LoanReturnedEvent(
                UUID.randomUUID(),
                UUID.randomUUID(),
                ownerId,
                renterId,
                returnDate
        );

        LoanNotificationListener listener =
                new LoanNotificationListener(notificationService);

        listener.handleLoanReturned(event);

        verify(notificationService).createSystemNotification(
                renterId,
                NotificationType.LOAN_STATUS_CHANGED,
                "Ви повернули книгу "
                + DATE_FORMATTER.format(returnDate)
        );

        verify(notificationService).createSystemNotification(
                ownerId,
                NotificationType.LOAN_STATUS_CHANGED,
                "Вашу книгу повернено "
                + DATE_FORMATTER.format(returnDate)
        );
    }
}