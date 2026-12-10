package com.group.xlibris.bookRequest.internal;

import com.group.xlibris.audit.AuditAction;
import com.group.xlibris.book.Book;
import com.group.xlibris.book.dto.BookResponse;
import com.group.xlibris.book.BookStatus;
import com.group.xlibris.book.BookService;
import com.group.xlibris.bookRequest.dto.BookRequestCardResponse;
import com.group.xlibris.bookRequest.dto.BookRequestResponse;
import com.group.xlibris.bookRequest.BookRequestService;
import com.group.xlibris.common.BookRequestStatus;
import com.group.xlibris.bookRequest.BookRequestStatusChangedEvent;
import com.group.xlibris.bookRequest.DuplicateBookRequestException;
import com.group.xlibris.bookRequest.InvalidBookRequestStateException;
import com.group.xlibris.bookRequest.InvalidBookStateException;
import com.group.xlibris.common.NotFoundException;
import com.group.xlibris.common.AccessDeniedException;
import com.group.xlibris.user.User;
import com.group.xlibris.user.UserService;
import com.group.xlibris.bookRequest.BookRequestCreatedEvent;
import com.group.xlibris.bookRequest.WaitlistPositionChangedEvent;
import jakarta.transaction.Transactional;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import org.springframework.data.domain.Pageable;
import java.time.Instant;
import java.util.*;

@Service
public class BookRequestServiceImpl implements BookRequestService {
    private final BookRequestRepository repository;
    private final BookService bookService;
    private final ApplicationEventPublisher eventPublisher;
    private final UserService userService;

    private static final Logger log = LoggerFactory.getLogger(BookRequestServiceImpl.class);

    public BookRequestServiceImpl(BookRequestRepository repository,
                                  BookService bookService,
                                  ApplicationEventPublisher eventPublisher,
                                  UserService userService) {
        this.repository = repository;
        this.bookService = bookService;
        this.eventPublisher = eventPublisher;
        this.userService = userService;
    }

    @Override
    @Transactional
    @AuditAction("BOOK_REQUEST_CREATE")
    public BookRequestResponse create(CreateBookRequestCommand command) {
        BookResponse book = bookService.getBookById(command.bookId());
        if (book.ownerId().equals(command.requesterId())) {
            throw new IllegalArgumentException("Cannot request your own book");
        }
        if (book.status() == BookStatus.BLOCKED) {
            throw new InvalidBookStateException("Book is blocked");
        }

        User requester = userService.getEntityById(command.requesterId());
        Book reqBook = bookService.getEntityById(command.bookId());
        User owner = reqBook.getOwner();

        boolean existsAlready = repository.existsByBook_IdAndRequester_IdAndStatusIn(command.bookId(), command.requesterId(),
                List.of(BookRequestStatus.PENDING, BookRequestStatus.APPROVED));
        if (existsAlready) {
            throw new DuplicateBookRequestException("Request for this book was already created");
        }

        BookRequestEntity entity = new BookRequestEntity(
                UUID.randomUUID(),
                reqBook,
                requester,
                owner,
                command.desiredDurationDays(),
                BookRequestStatus.PENDING,
                Instant.now(),
                null
        );
        BookRequestEntity saved = repository.save(entity);

        eventPublisher.publishEvent(new BookRequestCreatedEvent(
                saved.getId(),
                saved.getOwner().getId()
        ));

        log.info("Book request for book with id={} was created", saved.getBook().getId());

        return BookRequestResponse.from(saved);
    }

    @Override
    public BookRequestResponse getById(UUID id) {

        log.debug("Finding book request by id={}", id);

        return BookRequestResponse.from(findOrThrow(id));
    }

    @Override
    public List<BookRequestResponse> getAll(UUID bookId, UUID requesterId, BookRequestStatus status, int page, int size) {

        log.debug("Fetching book requests: bookId={}, requesterId={}, status={}, page={}, size={}", bookId, requesterId, status, page, size);

        Pageable pageble = PageRequest.of(page, size, Sort.by("createdAt").ascending());
        return repository.findWithDetails(bookId, requesterId, status, pageble)
                .stream()
                .map(BookRequestResponse::from)
                .toList();
    }

    @Override
    @Transactional
    @AuditAction("BOOK_REQUEST_UPDATE_STATUS")
    public BookRequestResponse updateStatus(UpdateBookRequestCommand command) {
        BookRequestEntity existing = findOrThrow(command.requestId());
        BookRequestStatus previousStatus = existing.getStatus();
        BookRequestStatus target = command.targetStatus();

        if(!previousStatus.canTransitionTo(target)) {
            throw new InvalidBookRequestStateException(
                    "Cannot transition BookRequest " + command.requestId() +
                    " from " + existing.getStatus() + " to " + command.targetStatus());
        }

        BookResponse book = bookService.getBookById(existing.getBook().getId());
        checkActor(existing, book, command.actorId(), target);

        if (target == BookRequestStatus.APPROVED || target == BookRequestStatus.FULFILLED) {
            if (book.status() != BookStatus.AVAILABLE) {
                throw new InvalidBookStateException("Book must be available");
            }
            checkFirstInQueue(existing);
        }

        boolean queueChanged = previousStatus.isOpen() && !target.isOpen();

        UUID bookId = existing.getBook().getId();

        Map<UUID, Integer> previousPositions = queueChanged ? getQueuePositions(bookId) : Map.of();

        BookRequestResponse response = saveStatus(existing, target);

        if (queueChanged) {
            publishQueuePositionChanges(bookId, previousPositions);
        }

        return response;
    }

    @Override
    @AuditAction("BOOK_REQUEST_DELETE")
    public void delete(UUID id) {
        if(!repository.existsById(id)) {
            throw new NotFoundException("Book request (id= " + id + ") was not found");
        }
        repository.deleteById(id);
        log.info("Book request with id={} was deleted", id);
    }

    @Override
    @Transactional
    public void cancelOpenRequests(UUID bookId) {
        for (BookRequestEntity request : getOpenRequests(bookId)) {
            saveStatus(request, BookRequestStatus.CANCELLED);
        }
        log.info("Book requests for book with id={} were cancelled", bookId);
    }

    private BookRequestEntity findOrThrow(UUID id) {
        return repository.findById(id)
                .orElseThrow(() -> new NotFoundException("Book request (id= " + id + ") was not found"));
    }

    private List<BookRequestEntity> getOpenRequests(UUID bookId) {
        return repository.findByBook_IdAndStatusInOrderByCreatedAtAsc(bookId, List.of(BookRequestStatus.PENDING,
                BookRequestStatus.APPROVED));
    }

    private Map<UUID, Integer> getQueuePositions(UUID bookId) {
        List<BookRequestEntity> queue = getOpenRequests(bookId);

        Map<UUID, Integer> positions = new HashMap<>();

        for (int i = 0; i < queue.size(); i++) {
            positions.put(queue.get(i).getId(), i + 1);
        }

        return positions;
    }

    private void publishQueuePositionChanges(
            UUID bookId,
            Map<UUID, Integer> previousPositions
    ) {
        List<BookRequestEntity> queue = getOpenRequests(bookId);

        for (int i = 0; i < queue.size(); i++) {
            BookRequestEntity request = queue.get(i);

            Integer previousPosition =
                    previousPositions.get(request.getId());

            int newPosition = i + 1;

            if (previousPosition != null
                && previousPosition != newPosition) {

                eventPublisher.publishEvent(
                        new WaitlistPositionChangedEvent(
                                request.getId(),
                                request.getRequester().getId(),
                                request.getBook().getTitle(),
                                previousPosition,
                                newPosition
                        )
                );
            }
        }
    }

    private void checkFirstInQueue(BookRequestEntity request) {
        List<BookRequestEntity> queue = getOpenRequests(request.getBook().getId());
        if (queue.isEmpty() || !queue.getFirst().getId().equals(request.getId())) {
            throw new InvalidBookRequestStateException("Only the first request can be confirmed");
        }
    }

    private void checkActor(BookRequestEntity request, BookResponse book,
                            UUID actorId, BookRequestStatus target) {
        boolean allowed = switch (target) {
            case APPROVED, REJECTED -> book.ownerId().equals(actorId);
            case FULFILLED, CANCELLED -> request.getRequester().getId().equals(actorId);
            default -> false;
        };
        if (!allowed) {
            throw new AccessDeniedException("You cannot perform this action");
        }
    }

    private BookRequestResponse saveStatus(BookRequestEntity request, BookRequestStatus target) {
        BookRequestStatus previous = request.getStatus();
        request.setStatus(target);
        request.setRespondedAt(Instant.now());
        BookRequestEntity saved = repository.save(request);
        log.info("Status of book request with id={} was changed from {} to {}", request.getId(), previous, target);

        eventPublisher.publishEvent(new BookRequestStatusChangedEvent(
                saved.getId(), saved.getBook().getId(), saved.getRequester().getId(), saved.getOwner().getId(),
                saved.getDesiredDurationDays(), previous, saved.getStatus()));
        log.info("Event for changing book request status was published");
        return BookRequestResponse.from(saved);
    }

    @Override
    public int countPendingRequests() {
        return (int) repository.findAll().stream()
                .filter(request -> request.getStatus() == BookRequestStatus.PENDING)
                .count();
    }

    @Override
    public Map<BookRequestStatus, Long> getRequestStatistics() {
        Map<BookRequestStatus, Long> statistics =
                new EnumMap<>(BookRequestStatus.class);

        for (BookRequestStatus status : BookRequestStatus.values()) {
            statistics.put(status, 0L);
        }

        for (BookRequestEntity request : repository.findAll()) {
            BookRequestStatus status = request.getStatus();
            statistics.put(status, statistics.get(status) + 1);
        }

        return statistics;
    }

    @Override
    @Transactional
    public List<BookRequestCardResponse> getMine(UUID userId) {
        Map<UUID, Map<UUID, Integer>> positionsByBook = new HashMap<>();

        return repository.findMineWithDetails(userId).stream()
                .map(request -> {
                    Book book = request.getBook();
                    boolean incoming = request.getOwner().getId().equals(userId);
                    User person = incoming ? request.getRequester() : request.getOwner();
                    BookRequestStatus status = request.getStatus();

                    Integer position = null;
                    if (status.isOpen()) {
                        Map<UUID, Integer> positions = positionsByBook.computeIfAbsent(
                                book.getId(), bookId -> {
                                    List<BookRequestEntity> queue = getOpenRequests(bookId);
                                    Map<UUID, Integer> result = new HashMap<>();
                                    for (int i = 0; i < queue.size(); i++) {
                                        result.put(queue.get(i).getId(), i + 1);
                                    }
                                    return result;
                                });
                        position = positions.get(request.getId());
                    }

                    boolean firstAndAvailable = Integer.valueOf(1).equals(position)
                            && book.getStatus() == BookStatus.AVAILABLE;

                    List<BookRequestStatus> actions = new ArrayList<>();
                    if (status.isOpen()) {
                        if (incoming && book.getOwner().getId().equals(userId)) {
                            if (status == BookRequestStatus.PENDING && firstAndAvailable) {
                                actions.add(BookRequestStatus.APPROVED);
                            }
                            actions.add(BookRequestStatus.REJECTED);
                        } else if (!incoming) {
                            if (status == BookRequestStatus.APPROVED && firstAndAvailable) {
                                actions.add(BookRequestStatus.FULFILLED);
                            }
                            actions.add(BookRequestStatus.CANCELLED);
                        }
                    }

                    boolean canViewContacts = status == BookRequestStatus.APPROVED || status == BookRequestStatus.FULFILLED;

                    return new BookRequestCardResponse(
                            request.getId(),
                            incoming,
                            book.getTitle(),
                            person.getName(),
                            person.getPhotoURL(),
                            person.getCity(),
                            canViewContacts ? person.getEmail() : null,
                            canViewContacts ? person.getPhone() : null,
                            incoming ? person.getBorrowerRating() : person.getOwnerRating(),
                            incoming ? person.getOverdueReturnsCount() : null,
                            request.getDesiredDurationDays(),
                            status,
                            request.getCreatedAt(),
                            request.getRespondedAt(),
                            position,
                            actions
                    );
                })
                .toList();
    }
}
