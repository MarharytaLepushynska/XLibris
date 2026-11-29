package com.group.xlibris.scheduler;

import com.group.xlibris.loan.LoanService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
public class LoanScheduler {

    private static final Logger logger =
            LoggerFactory.getLogger(LoanScheduler.class);

    private final LoanService loanService;

    public LoanScheduler(LoanService loanService) {
        this.loanService = loanService;
    }

    @Scheduled(fixedDelay = 60000)
    public void checkOverdueLoans() {
        int overdueCount = loanService.countOverdueLoans();

        logger.info("Overdue loans check: {} overdue loans found",
                overdueCount);
    }
}