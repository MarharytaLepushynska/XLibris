package com.group.xlibris.scheduler;

import com.group.xlibris.notification.NotificationService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class NotificationStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(NotificationStatisticsScheduler.class);

    private final NotificationService notificationService;

    public NotificationStatisticsScheduler(
            NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @Scheduled(fixedDelay = 600000)
    @SchedulerLock(
            name = "notificationStatistics",
            lockAtMostFor = "9m",
            lockAtLeastFor = "1m"
    )
    public void collectNotificationStatistics() {
        long recentCount =
                notificationService.countNotificationsCreatedInLast24Hours();

        logger.info(
                "Notification statistics: {} notifications created in the last 24 hours",
                recentCount
        );
    }
}