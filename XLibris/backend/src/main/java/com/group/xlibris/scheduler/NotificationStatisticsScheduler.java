
package com.group.xlibris.scheduler;

import com.group.xlibris.notification.internal.Notification;
import com.group.xlibris.notification.internal.NotificationRepository;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;

@Component
public class NotificationStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(NotificationStatisticsScheduler.class);

    private final NotificationRepository notificationRepository;

    public NotificationStatisticsScheduler(
            NotificationRepository notificationRepository) {
        this.notificationRepository = notificationRepository;
    }

    @Scheduled(fixedDelay = 600000)
    @SchedulerLock(
            name = "notificationStatistics",
            lockAtMostFor = "9m",
            lockAtLeastFor = "1m"
    )
    public void collectNotificationStatistics() {
        List<Notification> notifications =
                notificationRepository.findAll();

        Instant yesterday = Instant.now().minus(1, ChronoUnit.DAYS);

        long recentCount = 0;

        for (Notification notification : notifications) {
            if (notification.getCreatedAt().isAfter(yesterday)) {
                recentCount++;
            }
        }

        logger.info(
                "Notification statistics: {} notifications created in the last 24 hours",
                recentCount
        );
    }
}
