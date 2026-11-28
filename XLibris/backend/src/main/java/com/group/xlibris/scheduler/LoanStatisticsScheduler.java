
package com.group.xlibris.scheduler;

import com.group.xlibris.loan.internal.Loan;
import com.group.xlibris.loan.internal.LoanRepository;
import com.group.xlibris.loan.LoanStatus;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class LoanStatisticsScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(LoanStatisticsScheduler.class);

    private final LoanRepository loanRepository;

    public LoanStatisticsScheduler(LoanRepository loanRepository) {
        this.loanRepository = loanRepository;
    }

    @Scheduled(fixedDelay = 180000)
    public void collectLoanStatistics() {
        List<Loan> loans = loanRepository.findAll();

        int activeCount = 0;

        for (Loan loan : loans) {
            if (loan.getStatus() == LoanStatus.ACTIVE) {
                activeCount++;
            }
        }

        logger.info("Active loans statistics: {} active loans out of {} total loans",
                activeCount, loans.size());
    }
}
