package com.group.xlibris.loan;

import com.group.xlibris.loan.internal.CreateLoanCommand;
import com.group.xlibris.loan.dto.LoanResponse;
import com.group.xlibris.loan.dto.LoanCardView;
import com.group.xlibris.loan.internal.Loan;
import org.springframework.modulith.NamedInterface;

import java.util.List;
import java.util.UUID;
import java.util.Map;

@NamedInterface(value = "api")
public interface LoanService {
    LoanResponse getLoanById(UUID id);
    Loan getLoanReferenceById(UUID id);
    List<LoanResponse> getAllLoans(UUID ownerId, UUID renterId, LoanStatus status);
    LoanResponse createLoan(CreateLoanCommand command);
    LoanResponse returnLoan(UUID id, UUID currentUserId);
    void removeLoan(UUID id);
    int countOverdueLoans();
    Map<LoanStatus, Long> getLoanStatistics();
    List<LoanCardView> getMyLoans(UUID userId);
}
