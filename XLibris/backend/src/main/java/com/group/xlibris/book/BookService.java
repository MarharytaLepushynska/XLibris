package com.group.xlibris.book;

import com.group.xlibris.book.dto.BookCardView;
import com.group.xlibris.book.dto.BookRequest;
import com.group.xlibris.book.dto.BookResponse;
import com.group.xlibris.common.BookRequestStatus;

import java.util.List;
import java.util.UUID;

public interface BookService {

    List<BookResponse> getAllBooks();

    BookResponse getBookById(UUID id);

    Book getBookReferenceById(UUID id);

    BookResponse createBook(BookRequest request);

    BookResponse updateBook(UUID id, BookRequest request, UUID currentUserId);

    void deleteBook(UUID id);

    void blockBook(UUID id);

    void unblockBook(UUID id);

    void changeStatus(UUID id, BookStatus targetStatus);

    void recalculateAndSaveBookStatus(UUID bookId, BookRequestStatus requestStatus);

    void markAvailableAfterReturn(UUID bookId);

    Book getEntityById(UUID id);

    List<BookCardView> getAllBookCards();

    void deleteBook(UUID id, UUID currentUserId);

}