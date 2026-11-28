
package com.group.xlibris.scheduler;

import com.group.xlibris.loan.LoanStatus;
import com.group.xlibris.loan.internal.Loan;
import com.group.xlibris.loan.internal.LoanRepository;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class OverdueLoansReportScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(OverdueLoansReportScheduler.class);

    private final LoanRepository loanRepository;

    public OverdueLoansReportScheduler(LoanRepository loanRepository) {
        this.loanRepository = loanRepository;
    }

    @Scheduled(fixedDelay = 300000)
    @SchedulerLock(
            name = "overdueLoansReport",
            lockAtMostFor = "4m",
            lockAtLeastFor = "1m"
    )
    public void generateOverdueLoansReport() {
        List<Loan> loans = loanRepository.findAll();

        int overdueCount = 0;

        for (Loan loan : loans) {
            if (loan.getStatus() == LoanStatus.OVERDUE) {
                overdueCount++;
            }
        }

        logger.info("Overdue loans report: {} overdue loans out of {} total loans",
                overdueCount, loans.size());
    }
}
