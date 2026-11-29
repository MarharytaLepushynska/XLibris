package com.group.xlibris.scheduler;

import com.group.xlibris.bookRequest.BookRequestService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class BookRequestScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(BookRequestScheduler.class);

    private final BookRequestService bookRequestService;

    public BookRequestScheduler(BookRequestService bookRequestService) {
        this.bookRequestService = bookRequestService;
    }

    @Scheduled(fixedDelay = 120000)
    public void countPendingRequests() {
        int pendingCount = bookRequestService.countPendingRequests();

        logger.info("Pending book requests: {}", pendingCount);
    }
}