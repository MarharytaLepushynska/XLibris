
package com.group.xlibris.loan.dto;

import com.group.xlibris.loan.LoanStatus;
import com.group.xlibris.loan.internal.Loan;
import com.group.xlibris.user.User;
import io.swagger.v3.oas.annotations.media.Schema;
import org.springframework.modulith.NamedInterface;

import java.time.Instant;
import java.util.UUID;

@NamedInterface(value = "api")
@Schema(description = "Book loan card from the point of view of the current user")
public record LoanCardView(
        UUID id,
        UUID bookId,
        String bookTitle,
        UUID personId,
        String personName,
        String personPhotoUrl,
        boolean incoming,
        Instant startDate,
        Instant expectedReturnDate,
        Instant actualReturnDate,
        LoanStatus status
) {
    public static LoanCardView from(Loan loan, UUID viewerId) {
        boolean incoming = loan.getOwner().getId().equals(viewerId);
        User person = incoming ? loan.getRenter() : loan.getOwner();

        return new LoanCardView(
                loan.getId(),
                loan.getBook().getId(),
                loan.getBook().getTitle(),
                person.getId(),
                person.getName(),
                person.getPhotoURL(),
                incoming,
                loan.getStartDate(),
                loan.getExpectedReturnDate(),
                loan.getActualReturnDate(),
                loan.getStatus()
        );
    }
}
