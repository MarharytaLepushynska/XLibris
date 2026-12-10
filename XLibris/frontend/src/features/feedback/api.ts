import { requestJson } from '../../api/client'

export type FeedbackResponse = {
    id: string
    loanId: string
    reviewerId: string
    reviewedUserId: string
    rating: number
    comment: string
    createdAt: string
}

export type PendingFeedbackResponse = {
    loanId: string
    bookId: string
    reviewedUserId: string
    returnedAt: string
}

export type FeedbackRequest = {
    loanId: string
    reviewerId: string
    reviewedUserId: string
    rating: number
    comment: string
}

export type FeedbackBook = {
    id: string
    title: string
    photoURL: string | null
}

export type FeedbackLoan = {
    id: string
    bookId: string
    ownerId: string
    renterId: string
    actualReturnDate: string | null
}

export function getPendingFeedbacks(
    accessToken: string,
    signal?: AbortSignal,
): Promise<PendingFeedbackResponse[]> {
    return requestJson<PendingFeedbackResponse[]>(
        '/api/feedbacks/pending',
        { accessToken, signal },
    )
}

export function getReceivedFeedbacks(
    accessToken: string,
    signal?: AbortSignal,
): Promise<FeedbackResponse[]> {
    return requestJson<FeedbackResponse[]>(
        '/api/feedbacks/received',
        { accessToken, signal },
    )
}

export function getSentFeedbacks(
    accessToken: string,
    signal?: AbortSignal,
): Promise<FeedbackResponse[]> {
    return requestJson<FeedbackResponse[]>(
        '/api/feedbacks/sent',
        { accessToken, signal },
    )
}

export function createFeedback(
    request: FeedbackRequest,
    accessToken: string,
): Promise<FeedbackResponse> {
    return requestJson<FeedbackResponse>(
        '/api/feedbacks',
        {
            method: 'POST',
            body: request,
            accessToken,
        },
    )
}

export function getFeedbackBook(
    bookId: string,
    accessToken: string,
    signal?: AbortSignal,
): Promise<FeedbackBook> {
    return requestJson<FeedbackBook>(
        `/api/v1/books/${encodeURIComponent(bookId)}`,
        { accessToken, signal },
    )
}

export function getFeedbackLoan(
    loanId: string,
    accessToken: string,
    signal?: AbortSignal,
): Promise<FeedbackLoan> {
    return requestJson<FeedbackLoan>(
        `/api/loans/${encodeURIComponent(loanId)}`,
        { accessToken, signal },
    )
}