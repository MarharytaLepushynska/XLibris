import { useEffect, useRef, useState } from 'react'
import { ApiError } from '../../api/client'
import {
    getCurrentUser,
    getUserProfile,
    type UserProfileResponse,
} from '../profile/api'
import {
    getPendingFeedbacks,
    getReceivedFeedbacks,
    getSentFeedbacks,
    getFeedbackBook,
    getFeedbackLoan,
    createFeedback,
    type FeedbackResponse,
    type PendingFeedbackResponse,
    type FeedbackBook,
    type FeedbackLoan,
} from './api'

export type PendingFeedbackItem = PendingFeedbackResponse & {
    book: FeedbackBook | null
    user: UserProfileResponse | null
}

export type FeedbackItem = FeedbackResponse & {
    book: FeedbackBook | null
    user: UserProfileResponse | null
}

type FeedbackData = {
    currentUserId: string
    pending: PendingFeedbackItem[]
    received: FeedbackItem[]
    sent: FeedbackItem[]
}

const emptyData: FeedbackData = {
    currentUserId: '',
    pending: [],
    received: [],
    sent: [],
}

async function loadOptional<T>(
    request: Promise<T>,
): Promise<T | null> {
    try {
        return await request
    } catch (error) {
        if (
            error instanceof ApiError &&
            (error.status === 403 || error.status === 404)
        ) {
            return null
        }

        throw error
    }
}

function loadCached<T>(
    cache: Map<string, Promise<T>>,
    id: string,
    loader: () => Promise<T>,
): Promise<T> {
    const existing = cache.get(id)

    if (existing) {
        return existing
    }

    const request = loader()
    cache.set(id, request)

    return request
}

export function useFeedback(
    accessToken: string,
    onUnauthorized: () => void,
) {
    const [data, setData] =
        useState<FeedbackData>(emptyData)

    const [isLoading, setIsLoading] = useState(true)
    const [isSubmitting, setIsSubmitting] = useState(false)

    const [error, setError] = useState('')
    const [submitError, setSubmitError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    const activeToken = useRef<string | null>(accessToken)

    useEffect(() => {
        activeToken.current = accessToken

        setData(emptyData)
        setSubmitError('')
        setIsSubmitting(false)

        return () => {
            activeToken.current = null
        }
    }, [accessToken])

    useEffect(() => {
        const controller = new AbortController()
        const signal = controller.signal

        const bookCache =
            new Map<string, Promise<FeedbackBook | null>>()

        const userCache =
            new Map<string, Promise<UserProfileResponse | null>>()

        const loanCache =
            new Map<string, Promise<FeedbackLoan | null>>()

        function loadBook(bookId: string) {
            return loadCached(bookCache, bookId, () =>
                loadOptional(
                    getFeedbackBook(bookId, accessToken, signal),
                ),
            )
        }

        function loadUser(userId: string) {
            return loadCached(userCache, userId, () =>
                loadOptional(
                    getUserProfile(userId, accessToken, signal),
                ),
            )
        }

        function loadLoan(loanId: string) {
            return loadCached(loanCache, loanId, () =>
                loadOptional(
                    getFeedbackLoan(loanId, accessToken, signal),
                ),
            )
        }

        async function enrichPending(
            item: PendingFeedbackResponse,
        ): Promise<PendingFeedbackItem> {
            const [book, user] = await Promise.all([
                loadBook(item.bookId),
                loadUser(item.reviewedUserId),
            ])

            return {
                ...item,
                book,
                user,
            }
        }

        async function enrichFeedback(
            item: FeedbackResponse,
            userId: string,
        ): Promise<FeedbackItem> {
            const [loan, user] = await Promise.all([
                loadLoan(item.loanId),
                loadUser(userId),
            ])

            const book = loan
                ? await loadBook(loan.bookId)
                : null

            return {
                ...item,
                book,
                user,
            }
        }

        async function loadFeedbacks() {
            setIsLoading(true)
            setError('')

            try {
                const [
                    currentUser,
                    pending,
                    received,
                    sent,
                ] = await Promise.all([
                    getCurrentUser(accessToken, signal),
                    getPendingFeedbacks(accessToken, signal),
                    getReceivedFeedbacks(accessToken, signal),
                    getSentFeedbacks(accessToken, signal),
                ])

                const [
                    pendingItems,
                    receivedItems,
                    sentItems,
                ] = await Promise.all([
                    Promise.all(
                        pending.map(enrichPending),
                    ),

                    Promise.all(
                        received.map(item =>
                            enrichFeedback(
                                item,
                                item.reviewerId,
                            ),
                        ),
                    ),

                    Promise.all(
                        sent.map(item =>
                            enrichFeedback(
                                item,
                                item.reviewedUserId,
                            ),
                        ),
                    ),
                ])

                if (signal.aborted) return

                setData({
                    currentUserId: currentUser.id,

                    pending: pendingItems.sort(
                        (a, b) =>
                            new Date(b.returnedAt).getTime()
                            - new Date(a.returnedAt).getTime(),
                    ),

                    received: receivedItems.sort(
                        (a, b) =>
                            new Date(b.createdAt).getTime()
                            - new Date(a.createdAt).getTime(),
                    ),

                    sent: sentItems.sort(
                        (a, b) =>
                            new Date(b.createdAt).getTime()
                            - new Date(a.createdAt).getTime(),
                    ),
                })
            } catch (error) {
                if (signal.aborted) return

                if (
                    error instanceof ApiError &&
                    error.status === 401
                ) {
                    onUnauthorized()
                    return
                }

                setError('Не вдалося завантажити відгуки')
            } finally {
                if (!signal.aborted) {
                    setIsLoading(false)
                }
            }
        }

        void loadFeedbacks()

        return () => controller.abort()
    }, [accessToken, onUnauthorized, refreshKey])

    function refresh() {
        setRefreshKey(previous => previous + 1)
    }

    function clearSubmitError() {
        setSubmitError('')
    }

    async function submitFeedback(
        item: PendingFeedbackItem,
        rating: number,
        comment: string,
    ): Promise<boolean> {
        if (isSubmitting || !data.currentUserId) {
            return false
        }

        if (
            !Number.isInteger(rating) ||
            rating < 1 ||
            rating > 5
        ) {
            setSubmitError('Оберіть оцінку від 1 до 5')
            return false
        }

        if (!comment.trim()) {
            setSubmitError('Напишіть коментар')
            return false
        }

        setIsSubmitting(true)
        setSubmitError('')

        try {
            await createFeedback(
                {
                    loanId: item.loanId,
                    reviewerId: data.currentUserId,
                    reviewedUserId: item.reviewedUserId,
                    rating,
                    comment: comment.trim(),
                },
                accessToken,
            )

            if (activeToken.current !== accessToken) {
                return false
            }

            refresh()

            return true
        } catch (error) {
            if (activeToken.current !== accessToken) {
                return false
            }

            if (
                error instanceof ApiError &&
                error.status === 401
            ) {
                onUnauthorized()
                return false
            }

            setSubmitError(
                error instanceof ApiError
                    ? error.message
                    : 'Не вдалося надіслати відгук',
            )

            return false
        } finally {
            if (activeToken.current === accessToken) {
                setIsSubmitting(false)
            }
        }
    }

    return {
        pending: data.pending,
        received: data.received,
        sent: data.sent,
        isLoading,
        isSubmitting,
        error,
        submitError,
        refresh,
        clearSubmitError,
        submitFeedback,
    }
}