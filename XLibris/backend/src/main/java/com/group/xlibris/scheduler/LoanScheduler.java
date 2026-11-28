package com.group.xlibris.scheduler;

import com.group.xlibris.loan.LoanStatus;
import com.group.xlibris.loan.internal.Loan;
import com.group.xlibris.loan.internal.LoanRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
public class LoanScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(LoanScheduler.class);

    private final LoanRepository loanRepository;

    public LoanScheduler(LoanRepository loanRepository) {
        this.loanRepository = loanRepository;
    }

    @Scheduled(fixedDelay = 60000)
    public void checkOverdueLoans() {
        List<Loan> loans = loanRepository.findAll();

        int overdueCount = 0;

        for (Loan loan : loans) {
            if (loan.getStatus() == LoanStatus.OVERDUE) {
                overdueCount++;
            }
        }

        logger.info("Overdue loans check: {} overdue loans found",
                overdueCount);
    }
}
