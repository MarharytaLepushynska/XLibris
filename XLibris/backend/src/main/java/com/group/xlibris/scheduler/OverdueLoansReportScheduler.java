
package com.group.xlibris.scheduler;

import com.group.xlibris.loan.LoanService;
import com.group.xlibris.loan.LoanStatus;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
public class OverdueLoansReportScheduler {

    private final LoanService loanService;

    private static final Logger logger =
            LoggerFactory.getLogger(OverdueLoansReportScheduler.class);

    public OverdueLoansReportScheduler(LoanService loanService) {
        this.loanService = loanService;
    }

    @Scheduled(fixedDelay = 300000)
    @SchedulerLock(
            name = "overdueLoansReport",
            lockAtMostFor = "4m",
            lockAtLeastFor = "1m"
    )
    public void generateOverdueLoansReport() {
        Map<LoanStatus, Long> statistics =
                loanService.getLoanStatistics();

        long overdueCount = statistics.get(LoanStatus.OVERDUE);
        long totalCount = 0;

        for (Long count : statistics.values()) {
            totalCount += count;
        }

        logger.info(
                "Overdue loans report: {} overdue loans out of {} total loans",
                overdueCount, totalCount
        );
    }
}
