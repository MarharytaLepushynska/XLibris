
package com.group.xlibris.scheduler;

import com.group.xlibris.loan.LoanService;
import com.group.xlibris.loan.LoanStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class LoanStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(LoanStatisticsScheduler.class);

    private final LoanService loanService;

    public LoanStatisticsScheduler(LoanService loanService) {
        this.loanService = loanService;
    }

    @Scheduled(fixedDelay = 180000)
    public void collectLoanStatistics() {
        Map<LoanStatus, Long> statistics =
                loanService.getLoanStatistics();

        long activeCount = statistics.get(LoanStatus.ACTIVE);
        long totalCount = 0;

        for (Long count : statistics.values()) {
            totalCount += count;
        }

        logger.info(
                "Active loans statistics: {} active loans out of {} total loans",
                activeCount, totalCount
        );
    }
}
