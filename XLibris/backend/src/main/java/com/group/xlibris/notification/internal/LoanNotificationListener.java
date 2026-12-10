package com.group.xlibris.notification.internal;

import com.group.xlibris.loan.LoanCreatedEvent;
import com.group.xlibris.loan.LoanReturnedEvent;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

@Component
@RequiredArgsConstructor
public class LoanNotificationListener {

    private final NotificationService notificationService;

    private static final DateTimeFormatter DATE_FORMATTER =
            DateTimeFormatter.ofPattern("dd.MM.yyyy")
                    .withZone(ZoneId.of("Europe/Kyiv"));

    @ApplicationModuleListener
    public void handleLoanCreated(LoanCreatedEvent event) {

        String returnDate =
                DATE_FORMATTER.format(event.expectedReturnDate());

        notificationService.createSystemNotification(
                event.renterId(),
                NotificationType.LOAN_STATUS_CHANGED,
                "Ви отримали книгу. Повернути до " + returnDate
        );

        notificationService.createSystemNotification(
                event.ownerId(),
                NotificationType.LOAN_STATUS_CHANGED,
                "Вашу книгу позичено. Повернення до " + returnDate
        );
    }

    @ApplicationModuleListener
    public void handleLoanReturned(LoanReturnedEvent event) {

        String returnDate =
                DATE_FORMATTER.format(event.returnDate());

        notificationService.createSystemNotification(
                event.renterId(),
                NotificationType.LOAN_STATUS_CHANGED,
                "Ви повернули книгу " + returnDate
        );

        notificationService.createSystemNotification(
                event.ownerId(),
                NotificationType.LOAN_STATUS_CHANGED,
                "Вашу книгу повернено " + returnDate
        );
    }
}