
package com.group.xlibris.scheduler;

import com.group.xlibris.bookRequest.internal.BookRequestEntity;
import com.group.xlibris.bookRequest.internal.BookRequestRepository;
import com.group.xlibris.common.BookRequestStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class BookRequestScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(BookRequestScheduler.class);

    private final BookRequestRepository bookRequestRepository;

    public BookRequestScheduler(BookRequestRepository bookRequestRepository) {
        this.bookRequestRepository = bookRequestRepository;
    }

    @Scheduled(fixedDelay = 120000)
    public void countPendingRequests() {
        List<BookRequestEntity> requests = bookRequestRepository.findAll();

        int pendingCount = 0;

        for (BookRequestEntity request : requests) {
            if (request.getStatus() == BookRequestStatus.PENDING) {
                pendingCount++;
            }
        }

        logger.info("Pending book requests: {}", pendingCount);
    }
}
