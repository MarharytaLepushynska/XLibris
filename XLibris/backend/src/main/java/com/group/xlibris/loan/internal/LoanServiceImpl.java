package com.group.xlibris.loan.internal;

import com.group.xlibris.audit.AuditAction;
import com.group.xlibris.book.Book;
import com.group.xlibris.book.BookService;
import com.group.xlibris.common.NotFoundException;
import com.group.xlibris.loan.LoanCreatedEvent;
import com.group.xlibris.loan.LoanReturnedEvent;
import com.group.xlibris.common.AccessDeniedException;
import com.group.xlibris.loan.dto.LoanCardView;
import com.group.xlibris.loan.LoanService;
import com.group.xlibris.loan.dto.LoanResponse;
import com.group.xlibris.loan.LoanStatus;
import com.group.xlibris.user.User;
import com.group.xlibris.user.UserService;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

@Service
public class LoanServiceImpl implements LoanService {
    private final LoanRepository loanRepository;
    private final UserService userService;
    private final BookService bookService;
    private final ApplicationEventPublisher eventPublisher;

    private static final Logger log = LoggerFactory.getLogger(LoanServiceImpl.class);

    public LoanServiceImpl(LoanRepository loanRepository, UserService userService, BookService bookService, ApplicationEventPublisher eventPublisher) {
        this.loanRepository = loanRepository;
        this.userService = userService;
        this.bookService = bookService;
        this.eventPublisher = eventPublisher;
    }

    @Override
    public LoanResponse getLoanById(UUID id) {

        log.debug("Finding loan by id={}", id);

        Loan loan = loanRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Loan (id = " + id + ") was not found"));
        return LoanResponse.from(loan);
    }

    @Override
    public Loan getLoanReferenceById(UUID id) {
        return loanRepository.getReferenceById(id);
    }

    @Override
    public List<LoanResponse> getAllLoans(UUID ownerId, UUID renterId, LoanStatus status) {

        log.debug("Fetching loans: ownerId={}, renterId={}, status={}", ownerId, renterId, status);

        List<Loan> loans = loanRepository.findLoansByCriteria(ownerId, renterId);

        return loans.stream()
                .filter(loan -> status == null || loan.getStatus() == status)
                .map(LoanResponse::from)
                .toList();
    }

    @Override
    public List<LoanCardView> getMyLoans(UUID userId) {

        log.debug("Fetching loans of user with id={}", userId);

        return loanRepository.findAllByParticipant(userId).stream()
                .map(loan -> LoanCardView.from(loan, userId))
                .toList();
    }

    @Override
    @Transactional
    @AuditAction("LOAN_CREATE")
    public LoanResponse createLoan(CreateLoanCommand command) {
        Book bookProxy = bookService.getBookReferenceById(command.bookId());
        User ownerProxy = userService.getUserReferenceById(command.ownerId());
        User renterProxy = userService.getUserReferenceById(command.renterId());

        Loan loan = Loan.create(bookProxy, ownerProxy, renterProxy, command.expectedReturnDate());

        userService.recordLoanCreated(command.ownerId(), command.renterId());

        Loan saved = loanRepository.save(loan);
        log.info("Loan with id={} was created", saved.getId());

        eventPublisher.publishEvent(new LoanCreatedEvent(
                saved.getId(),
                saved.getBook().getId(),
                saved.getOwner().getId(),
                saved.getRenter().getId(),
                saved.getStartDate(),
                saved.getExpectedReturnDate()
        ));

        log.info("Event for loan creation was published");

        return LoanResponse.from(saved);
    }

    @Override
    @Transactional
    @AuditAction("LOAN_RETURN")
    public LoanResponse returnLoan(UUID id, UUID currentUserId) {
        Loan loan = loanRepository.findById(id)
                .orElseThrow(() -> new NotFoundException("Loan (id = " + id + ") was not found"));

        if (!loan.getOwner().getId().equals(currentUserId)) {
            throw new AccessDeniedException("Only the book owner can confirm the return");
        }

        loan.assignToReturned();

        if (loan.getActualReturnDate().isAfter(loan.getExpectedReturnDate())) {
            userService.recordOverdueReturn(loan.getRenter().getId());
        }

        Loan saved = loanRepository.save(loan);

        log.info("Loan for book with id={} was marked as returned", saved.getBook().getId());

        eventPublisher.publishEvent(new LoanReturnedEvent(
                saved.getId(),
                saved.getBook().getId(),
                saved.getOwner().getId(),
                saved.getRenter().getId(),
                saved.getActualReturnDate()
        ));

        log.info("Event for loan return was published");

        return LoanResponse.from(saved);
    }

    @Override
    @AuditAction("LOAN_DELETE")
    public void removeLoan(UUID id) {
        if (!loanRepository.existsById(id)) {
            throw new NotFoundException("Loan (id = " + id + ") was not found");
        }
        loanRepository.deleteById(id);

        log.info("Loan with id={} was deleted", id);
    }

    @Override
    public int countOverdueLoans() {
        return (int) loanRepository.findAll().stream()
                .filter(loan -> loan.getStatus() == LoanStatus.OVERDUE)
                .count();
    }

    @Override
    public Map<LoanStatus, Long> getLoanStatistics() {
        Map<LoanStatus, Long> statistics =
                new EnumMap<>(LoanStatus.class);

        for (LoanStatus status : LoanStatus.values()) {
            statistics.put(status, 0L);
        }

        List<Loan> loans = loanRepository.findAll();

        for (Loan loan : loans) {
            LoanStatus status = loan.getStatus();
            statistics.put(status, statistics.get(status) + 1);
        }

        return statistics;
    }
}
