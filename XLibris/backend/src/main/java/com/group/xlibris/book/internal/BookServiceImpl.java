package com.group.xlibris.book.internal;

import com.group.xlibris.author.Author;
import com.group.xlibris.author.AuthorService;
import com.group.xlibris.book.*;
import com.group.xlibris.book.dto.BookCardView;
import com.group.xlibris.book.dto.BookRequest;
import com.group.xlibris.book.dto.BookResponse;
import com.group.xlibris.common.BookRequestStatus;
import com.group.xlibris.common.NotFoundException;

import com.group.xlibris.genre.Genre;
import com.group.xlibris.genre.GenreService;
import com.group.xlibris.user.User;
import com.group.xlibris.user.UserService;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.group.xlibris.book.internal.strategy.BookStateTransitionStrategy;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class BookServiceImpl implements BookService {
    private static final Logger log = LoggerFactory.getLogger(BookServiceImpl.class);

    private final BookRepository bookRepository;
    private final List<BookStateTransitionStrategy> strategies;
    private final ApplicationEventPublisher eventPublisher;
    private final UserService userService;
    private final AuthorService authorService;
    private final GenreService genreService;

    private static final String BOOK_NOT_FOUND = "Book (id = %s) was not found";

    public BookServiceImpl(BookRepository bookRepository,
                           List<BookStateTransitionStrategy> strategies,
                           ApplicationEventPublisher eventPublisher,
                           UserService userService,
                           AuthorService authorService,
                           GenreService genreService) {
        this.bookRepository = bookRepository;
        this.strategies = strategies;
        this.eventPublisher = eventPublisher;
        this.userService = userService;
        this.authorService = authorService;
        this.genreService = genreService;
    }

    @Override
    @Cacheable("books")
    public List<BookResponse> getAllBooks() {

        log.debug("Fetching all books");

        return bookRepository.findAllWithAuthorAndGenre()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Override
    public BookResponse getBookById(UUID id) {

        log.debug("Finding book by id={}", id);

        Book book = bookRepository.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(BOOK_NOT_FOUND.formatted(id)));

        return toResponse(book);
    }

    @Override
    public Book getBookReferenceById(UUID id) {
        return bookRepository.getReferenceById(id);
    }



    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public BookResponse createBook(BookRequest request) {
        UUID id = UUID.randomUUID();
        User owner = userService.getEntityById(request.ownerId());
        Author author = request.authorId() == null
                ? null
                : authorService.getEntityById(request.authorId());

        Genre genre = request.genreId() == null
                ? null
                : genreService.getEntityById(request.genreId());

        Book book = new Book(
                id,
                request.title(),
                request.description(),
                request.photoURL(),
                BookStatus.AVAILABLE,
                owner,
                author,
                genre
        );

        Book savedBook = bookRepository.save(book);

        log.info("Book with id={} was created", savedBook.getId());

        return toResponse(savedBook);
    }


    @Override
    @Transactional
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public BookResponse updateBook(
            UUID id,
            BookRequest request,
            UUID currentUserId) {

        Book book = bookRepository.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                BOOK_NOT_FOUND.formatted(id)
                        ));

        if (currentUserId == null ||
            !book.getOwner().getId().equals(currentUserId)) {
            throw new AccessDeniedException(
                    "You can only edit your own books"
            );
        }

        if (request.ownerId() != null &&
            !request.ownerId().equals(currentUserId)) {
            throw new AccessDeniedException(
                    "Book owner cannot be changed"
            );
        }

        Author author = request.authorId() == null
                ? null
                : authorService.getEntityById(request.authorId());

        Genre genre = request.genreId() == null
                ? null
                : genreService.getEntityById(request.genreId());

        book.setTitle(request.title());
        book.setDescription(request.description());
        book.setPhotoURL(request.photoURL());
        book.setAuthor(author);
        book.setGenre(genre);

        Book updatedBook = bookRepository.save(book);

        log.info("Book with id={} was updated", updatedBook.getId());

        return toResponse(updatedBook);
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void deleteBook(UUID id) {
        if (!bookRepository.existsById(id)) {
            throw new NotFoundException(
                    BOOK_NOT_FOUND.formatted(id)
            );
        }

        bookRepository.deleteById(id);

        log.info("Book with id={} was deleted", id);
    }

    private Book getBook(UUID id) {
        return bookRepository.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                BOOK_NOT_FOUND.formatted(id)
                        ));
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void blockBook(UUID id) {
        Book book = getBook(id);

        if (book.getStatus() != BookStatus.AVAILABLE) {
            throw new InvalidBookStateTransitionException(
                    "Book cannot be blocked from status "
                            + book.getStatus()
            );
        }

        book.setStatus(BookStatus.BLOCKED);
        bookRepository.save(book);
        eventPublisher.publishEvent(new BookBlockedEvent(id));

        log.info("Event for Book with id={} was published", id);
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void unblockBook(UUID id) {
        Book book = getBook(id);

        if (book.getStatus() != BookStatus.BLOCKED) {
            throw new InvalidBookStateTransitionException(
                    "Book cannot be unblocked from status "
                            + book.getStatus()
            );
        }

        book.setStatus(BookStatus.AVAILABLE);
        bookRepository.save(book);

        log.info("Book with id={} was unblocked", id);
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void changeStatus(UUID id, BookStatus targetStatus) {
        Book book = bookRepository.findById(id)
                .orElseThrow(() ->
                        new NotFoundException(
                                BOOK_NOT_FOUND.formatted(id)
                        ));

        BookStateTransitionStrategy strategy = strategies.stream()
                .filter(s -> s.supports(book.getStatus(), targetStatus))
                .findFirst()
                .orElseThrow(() ->
                        new InvalidBookStateTransitionException(
                                "Cannot change book status from " + book.getStatus() + " to " + targetStatus));

        BookStatus previousStatus = book.getStatus();

        strategy.apply(book);
        bookRepository.save(book);

        log.info(
                "Status of Book with id={} was changed from {} to {}",
                id,
                previousStatus,
                book.getStatus()
        );

        if (targetStatus == BookStatus.BLOCKED) {
            eventPublisher.publishEvent(new BookBlockedEvent(id));

            log.info("Event for Book with id={} was published", id);

        }


    }

    @Override
    @CacheEvict(
            cacheNames = {"books", "bookCards"},
            allEntries = true,
            condition = "#requestStatus == T(com.group.xlibris.common.BookRequestStatus).FULFILLED"
    )
    public void recalculateAndSaveBookStatus(
            UUID bookId,
            BookRequestStatus requestStatus) {
        if (requestStatus != BookRequestStatus.FULFILLED) {
            return;
        }

        Book book = getBook(bookId);
        book.setStatus(BookStatus.BORROWED);
        bookRepository.save(book);
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void markAvailableAfterReturn(UUID bookId) {
        Book book = getBook(bookId);
        if (book.getStatus() != BookStatus.BORROWED) {
            return;
        }
        book.setStatus(BookStatus.AVAILABLE);
        bookRepository.save(book);
    }

    @Override
    public Book getEntityById(UUID id) {
        return bookRepository.findById(id)
                .orElseThrow(() -> new NotFoundException(BOOK_NOT_FOUND.formatted(id)));
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable("bookCards")
    public List<BookCardView> getAllBookCards() {
        log.debug("Fetching book cards from database");

        return bookRepository.findAllForCards()
                .stream()
                .map(this::toCardView)
                .toList();
    }

    @Override
    @CacheEvict(cacheNames = {"books", "bookCards"}, allEntries = true)
    public void deleteBook(UUID id, UUID currentUserId) {
        Book book = getBook(id);

        if (currentUserId == null || !book.getOwner().getId().equals(currentUserId)) {
            throw new AccessDeniedException("You can only delete your own books");
        }

        try {
            bookRepository.delete(book);
            bookRepository.flush();
        } catch (DataIntegrityViolationException ex) {
            throw new BookInUseException("Book has requests or loans and cannot be deleted");
        }

        log.info("Book with id={} was deleted", id);
    }

    private BookResponse toResponse(Book book) {
        return new BookResponse(
                book.getId(),
                book.getTitle(),
                book.getDescription(),
                book.getPhotoURL(),
                book.getStatus(),
                book.getOwner().getId(),
                book.getAuthor() == null ? null : book.getAuthor().getId(),
                book.getGenre() == null ? null : book.getGenre().getId()
        );
    }

    private BookCardView toCardView(Book book) {
        return new BookCardView(
                book.getId(),
                book.getTitle(),
                book.getDescription(),
                book.getGenre() == null
                        ? null
                        : book.getGenre().getName(),
                book.getAuthor() == null
                        ? null
                        : book.getAuthor().getName(),
                book.getOwner().getName(),
                book.getStatus(),
                book.getOwner().getId()
        );
    }
}