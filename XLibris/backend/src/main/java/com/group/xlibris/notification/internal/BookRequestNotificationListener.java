package com.group.xlibris.notification.internal;

import com.group.xlibris.bookRequest.BookRequestCreatedEvent;
import com.group.xlibris.bookRequest.BookRequestStatusChangedEvent;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.bookRequest.WaitlistPositionChangedEvent;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class BookRequestNotificationListener {

    private final NotificationService notificationService;

    @ApplicationModuleListener
    public void handleBookRequestCreated(
            BookRequestCreatedEvent event
    ) {
        notificationService.createSystemNotification(
                event.ownerId(),
                NotificationType.BOOK_REQUEST_CREATED,
                "Ви отримали новий запит на позику книги"
        );
    }

    @ApplicationModuleListener
    public void handleBookRequestStatusChanged(
            BookRequestStatusChangedEvent event
    ) {
        switch (event.newStatus()) {
            case APPROVED ->
                    notificationService.createSystemNotification(
                            event.requesterId(),
                            NotificationType.BOOK_REQUEST_STATUS_CHANGED,
                            "Ваш запит на позику книги погоджено"
                    );

            case REJECTED ->
                    notificationService.createSystemNotification(
                            event.requesterId(),
                            NotificationType.BOOK_REQUEST_STATUS_CHANGED,
                            "Ваш запит на позику книги відхилено"
                    );

            case CANCELLED -> {
                notificationService.createSystemNotification(
                        event.ownerId(),
                        NotificationType.BOOK_REQUEST_STATUS_CHANGED,
                        "Запит на позику вашої книги скасовано"
                );

                notificationService.createSystemNotification(
                        event.requesterId(),
                        NotificationType.BOOK_REQUEST_STATUS_CHANGED,
                        "Ваш запит на позику книги скасовано"
                );
            }

            case FULFILLED ->
                    notificationService.createSystemNotification(
                            event.ownerId(),
                            NotificationType.BOOK_REQUEST_STATUS_CHANGED,
                            "Позичальник підтвердив отримання книги"
                    );

            default -> {
            }
        }
    }
    @ApplicationModuleListener
    public void handleWaitlistPositionChanged(
            WaitlistPositionChangedEvent event
    ) {
        notificationService.createSystemNotification(
                event.requesterId(),
                NotificationType.WAITLIST_POSITION_CHANGED,
                "Ваша позиція в черзі на книгу «"
                + event.bookTitle()
                + "» змінилася з "
                + event.previousPosition()
                + " на "
                + event.newPosition()
        );
    }
}
