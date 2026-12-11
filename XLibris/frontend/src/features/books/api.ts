import {requestJson, uploadFile} from '../../api/client'

export type Book = {
    id: string
    title: string
    description: string | null
    status: 'AVAILABLE' | 'BORROWED' | 'BLOCKED'
    genreName: string | null
    authorName: string | null
    ownerName: string
    ownerId: string
}

export type NamedEntity = {
    id: string
    name: string
}

export type BookPayload = {
    id: string | null
    title: string
    description: string
    photoURL: string | null
    ownerId: string
    authorId: string | null
    genreId: string | null
}

export type BookSuggestion = {
    title: string | null
    authorName: string | null
    authorId: string | null
    genreName: string | null
    genreId: string | null
    language: string | null
    analysisId: string | null
}

export function getBooks(accessToken: string, signal: AbortSignal) {
    return requestJson<Book[]>('/api/v1/books/cards', {accessToken, signal})
}

export function getGenres(accessToken: string, signal?: AbortSignal) {
    return requestJson<NamedEntity[]>('/api/v1/genres', {accessToken, signal})
}

export function getAuthors(accessToken: string, signal?: AbortSignal) {
    return requestJson<NamedEntity[]>('/api/v1/authors', {accessToken, signal})
}

export function createGenre(accessToken: string, name: string) {
    return requestJson<NamedEntity>('/api/v1/genres', {
        method: 'POST',
        accessToken,
        body: {id: null, name},
    })
}

export function createAuthor(accessToken: string, name: string) {
    return requestJson<NamedEntity>('/api/v1/authors', {
        method: 'POST',
        accessToken,
        body: {id: null, name},
    })
}

export function createBook(accessToken: string, payload: BookPayload) {
    return requestJson<Book>('/api/v1/books', {
        method: 'POST',
        accessToken,
        body: payload,
    })
}

export function updateBook(accessToken: string, id: string, payload: BookPayload) {
    return requestJson<Book>(`/api/v1/books/${id}`, {
        method: 'PUT',
        accessToken,
        body: payload,
    })
}

export function recognizeBook(accessToken: string, file: File, signal?: AbortSignal) {
    return uploadFile<BookSuggestion>('/api/ai/book-recognition', file, {accessToken, signal})
}

export type BookOwner = {
    name: string
    city: string | null
    ownerRating: number | null
}

export function getBookOwner(
    accessToken: string,
    ownerId: string,
    signal: AbortSignal,
) {
    return requestJson<BookOwner>(
        `/api/users/${encodeURIComponent(ownerId)}`,
        {accessToken, signal},
    )
}

export function deleteBook(accessToken: string, id: string) {
    return requestJson<void>(`/api/v1/books/${id}`, {
        method: 'DELETE',
        accessToken,
    })
}