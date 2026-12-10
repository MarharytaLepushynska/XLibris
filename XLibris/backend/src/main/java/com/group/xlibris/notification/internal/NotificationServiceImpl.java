package com.group.xlibris.notification.internal;

import com.group.xlibris.common.NotFoundException;
import com.group.xlibris.notification.NotificationService;
import com.group.xlibris.notification.NotificationType;
import com.group.xlibris.notification.dto.NotificationRequest;
import com.group.xlibris.notification.dto.NotificationResponse;
import com.group.xlibris.user.User;
import com.group.xlibris.user.UserService;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.group.xlibris.common.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;

@Service
public class NotificationServiceImpl implements NotificationService {

    private static final Logger log = LoggerFactory.getLogger(NotificationServiceImpl.class);

    private final NotificationRepository notificationRepository;
    private final UserService userService;

    public NotificationServiceImpl(
            NotificationRepository notificationRepository,
            UserService userService
    ) {
        this.notificationRepository = notificationRepository;
        this.userService = userService;
    }

    @Override
    public NotificationResponse create(NotificationRequest request) {

        return createSystemNotification(
                request.userId(),
                request.type(),
                request.message()
        );
    }

    @Override
    public NotificationResponse createSystemNotification(
            UUID userId,
            NotificationType type,
            String message
    ) {

        User user =
                userService.getUserReferenceById(userId);

        Notification notification = new Notification(
                UUID.randomUUID(),
                user,
                type,
                message,
                Instant.now()
        );

        Notification savedNotification =
                notificationRepository.save(notification);

        log.info("Notification with id={} was created", savedNotification.getId());

        return NotificationResponse.from(savedNotification);
    }

    @Override
    public NotificationResponse getById(UUID id) {

        log.debug("Finding notification by id={}", id);

        Notification notification =
                notificationRepository.findByIdWithUser(id)
                        .orElseThrow(() ->
                                new NotFoundException(
                                        "Notification with id "
                                        + id
                                        + " not found"
                                )
                        );

        return NotificationResponse.from(notification);
    }

    @Override
    public List<NotificationResponse> getAll(UUID userId) {

        log.debug("Fetching notifications: userId={}", userId);

        List<Notification> notifications;

        if (userId == null) {
            notifications =
                    notificationRepository.findAllWithUser();
        } else {
            notifications =
                    notificationRepository.findByUser_Id(userId);
        }

        return notifications
                .stream()
                .map(NotificationResponse::from)
                .toList();
    }

    @Override
    public long countNotificationsCreatedInLast24Hours() {
        Instant yesterday = Instant.now().minus(1, ChronoUnit.DAYS);

        return notificationRepository.findAll().stream()
                .filter(notification ->
                        notification.getCreatedAt().isAfter(yesterday))
                .count();
    }

    @Override
    @Transactional(readOnly = true)
    public NotificationResponse getForUser(UUID id, UUID userId) {
        return NotificationResponse.from(
                findOwnedNotification(id, userId)
        );
    }

    @Override
    @Transactional
    public NotificationResponse markAsRead(UUID id, UUID userId) {

        Notification notification = findOwnedNotification(id, userId);

        notification.markAsRead();

        return NotificationResponse.from(notification);
    }

    @Override
    @Transactional
    public int markAllAsRead(UUID userId) {

        return notificationRepository.markAllAsRead(
                userId,
                Instant.now()
        );
    }

    @Override
    @Transactional(readOnly = true)
    public long countUnread(UUID userId) {

        return notificationRepository
                .countByUser_IdAndReadAtIsNull(userId);
    }

    private Notification findOwnedNotification(UUID id, UUID userId) {

        Notification notification = notificationRepository
                .findByIdWithUser(id)
                .orElseThrow(() -> new NotFoundException(
                        "Notification with id " + id + " not found"
                ));

        if (!notification.getUser().getId().equals(userId)) {
            throw new AccessDeniedException(
                    "You can only access your own notifications"
            );
        }

        return notification;
    }
}