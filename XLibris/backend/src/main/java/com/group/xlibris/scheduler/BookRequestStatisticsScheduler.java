
package com.group.xlibris.scheduler;

import com.group.xlibris.bookRequest.internal.BookRequestEntity;
import com.group.xlibris.bookRequest.internal.BookRequestRepository;
import com.group.xlibris.common.BookRequestStatus;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class BookRequestStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(BookRequestStatisticsScheduler.class);

    private final BookRequestRepository bookRequestRepository;

    public BookRequestStatisticsScheduler(
            BookRequestRepository bookRequestRepository) {
        this.bookRequestRepository = bookRequestRepository;
    }

    @Scheduled(fixedDelay = 300000)
    @SchedulerLock(
            name = "bookRequestStatistics",
            lockAtMostFor = "4m",
            lockAtLeastFor = "1m"
    )
    public void collectRequestStatistics() {
        List<BookRequestEntity> requests = bookRequestRepository.findAll();

        int pending = 0;
        int approved = 0;
        int fulfilled = 0;
        int rejected = 0;
        int cancelled = 0;

        for (BookRequestEntity request : requests) {
            BookRequestStatus status = request.getStatus();

            if (status == BookRequestStatus.PENDING) {
                pending++;
            } else if (status == BookRequestStatus.APPROVED) {
                approved++;
            } else if (status == BookRequestStatus.FULFILLED) {
                fulfilled++;
            } else if (status == BookRequestStatus.REJECTED) {
                rejected++;
            } else if (status == BookRequestStatus.CANCELLED) {
                cancelled++;
            }
        }

        logger.info(
                "Book request statistics: pending={}, approved={}, fulfilled={}, rejected={}, cancelled={}",
                pending, approved, fulfilled, rejected, cancelled
        );
    }
}
