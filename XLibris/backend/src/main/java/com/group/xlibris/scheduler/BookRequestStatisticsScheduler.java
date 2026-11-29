package com.group.xlibris.scheduler;

import com.group.xlibris.bookRequest.BookRequestService;
import com.group.xlibris.common.BookRequestStatus;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class BookRequestStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(BookRequestStatisticsScheduler.class);

    private final BookRequestService bookRequestService;

    public BookRequestStatisticsScheduler(
            BookRequestService bookRequestService) {
        this.bookRequestService = bookRequestService;
    }

    @Scheduled(fixedDelay = 300000)
    @SchedulerLock(
            name = "bookRequestStatistics",
            lockAtMostFor = "4m",
            lockAtLeastFor = "1m"
    )
    public void collectRequestStatistics() {
        Map<BookRequestStatus, Long> statistics =
                bookRequestService.getRequestStatistics();

        logger.info(
                "Book request statistics: pending={}, approved={}, fulfilled={}, rejected={}, cancelled={}",
                statistics.get(BookRequestStatus.PENDING),
                statistics.get(BookRequestStatus.APPROVED),
                statistics.get(BookRequestStatus.FULFILLED),
                statistics.get(BookRequestStatus.REJECTED),
                statistics.get(BookRequestStatus.CANCELLED)
        );
    }
}