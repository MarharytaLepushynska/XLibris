package com.group.xlibris.book;

public class BookInUseException extends RuntimeException {
    public BookInUseException(String message) {
        super(message);
    }
}
