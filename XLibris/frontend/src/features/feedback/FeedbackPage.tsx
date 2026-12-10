import { useState } from 'react'
import {
    useFeedback,
    type FeedbackItem,
    type PendingFeedbackItem,
} from './useFeedback'
import { FeedbackModal } from './FeedbackModal'
import './FeedbackPage.css'

type Props = {
    accessToken: string
    onUnauthorized: () => void
    initialTab?: Tab
}

type Tab = 'pending' | 'received' | 'sent'

function formatDate(value: string | null): string {
    if (!value) return 'Дата невідома'

    const date = new Date(value)

    if (Number.isNaN(date.getTime())) {
        return 'Дата невідома'
    }

    return date.toLocaleDateString('uk-UA')
}

function BookCover({
                       photoURL,
                       title,
                   }: {
    photoURL?: string | null
    title: string
}) {
    if (photoURL) {
        return (
            <img
                className="feedback-book-cover"
                src={photoURL}
                alt={title}
                loading="lazy"
            />
        )
    }

    return (
        <div className="feedback-book-placeholder">
            <svg
                width="27"
                height="27"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinejoin="round"
                aria-hidden="true"
            >
                <path d="M4 4h7v16H4zM11 4h9v16h-9" />
            </svg>
        </div>
    )
}

function UserAvatar({
                        name,
                        photoURL,
                    }: {
    name: string
    photoURL?: string | null
}) {
    const initials = name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part =>
            part[0]?.toLocaleUpperCase('uk-UA') ?? '',
        )
        .join('')

    return (
        <div className="feedback-avatar">
            {photoURL ? (
                <img
                    src={photoURL}
                    alt=""
                    loading="lazy"
                />
            ) : (
                <span>{initials || '?'}</span>
            )}
        </div>
    )
}

function RatingStars({ rating }: { rating: number }) {
    return (
        <div
            className="feedback-display-rating"
            aria-label={`Оцінка ${rating} з 5`}
        >
            <div className="feedback-display-stars">
                {[1, 2, 3, 4, 5].map(star => (
                    <svg
                        key={star}
                        className={
                            star <= rating ? 'filled' : ''
                        }
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z" />
                    </svg>
                ))}
            </div>

            <span>{rating}/5</span>
        </div>
    )
}

function PendingCard({
                         item,
                         onReview,
                     }: {
    item: PendingFeedbackItem
    onReview: (item: PendingFeedbackItem) => void
}) {
    const bookTitle = item.book?.title || 'Книга'

    return (
        <article className="feedback-card">
            <div className="feedback-pending-content">
                <BookCover
                    photoURL={item.book?.photoURL}
                    title={bookTitle}
                />

                <div className="feedback-card-info">
                    <h3>{bookTitle}</h3>

                    <div className="feedback-user-row">
                        <UserAvatar
                            name={
                                item.user?.name
                                || 'Користувач XLibris'
                            }
                            photoURL={item.user?.photoURL}
                        />

                        <span>
                            {item.user?.name
                                || 'Користувач XLibris'}
                        </span>
                    </div>

                    <span className="feedback-date">
                        Повернено {formatDate(item.returnedAt)}
                    </span>
                </div>
            </div>

            <div className="feedback-card-footer">
                <span className="feedback-completed-badge">
                    Книгу повернено
                </span>

                <button
                    type="button"
                    className="feedback-primary-button"
                    onClick={() => onReview(item)}
                >
                    <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z" />
                    </svg>

                    Залишити відгук
                </button>
            </div>
        </article>
    )
}

function ReviewCard({
                        item,
                        isSent,
                    }: {
    item: FeedbackItem
    isSent: boolean
}) {
    const userName =
        item.user?.name || 'Користувач XLibris'

    return (
        <article className="feedback-card">
            <div className="feedback-review-header">
                <UserAvatar
                    name={userName}
                    photoURL={item.user?.photoURL}
                />

                <div className="feedback-review-user">
                    <span className="feedback-review-direction">
                        {isSent ? 'Відгук для' : 'Відгук від'}
                    </span>

                    <h3>{userName}</h3>
                </div>

                <span className="feedback-date">
                    {formatDate(item.createdAt)}
                </span>
            </div>

            <RatingStars rating={item.rating} />

            <p className="feedback-review-comment">
                {item.comment}
            </p>

            {item.book && (
                <div className="feedback-related-book">
                    <BookCover
                        photoURL={item.book.photoURL}
                        title={item.book.title}
                    />

                    <div>
                        <span>Книга</span>
                        <strong>{item.book.title}</strong>
                    </div>
                </div>
            )}
        </article>
    )
}

const emptyMessages: Record<
    Tab,
    { title: string; description: string }
> = {
    pending: {
        title: 'Немає відгуків, які очікують',
        description:
            'Після повернення книги ви зможете залишити відгук про користувача',
    },
    received: {
        title: 'Ви ще не отримували відгуків',
        description:
            'Тут з’являться оцінки та коментарі інших користувачів',
    },
    sent: {
        title: 'Ви ще не залишали відгуків',
        description:
            'Тут зберігатимуться ваші надіслані відгуки',
    },
}

export function FeedbackPage({
                                 accessToken,
                                 onUnauthorized,
                                 initialTab = 'pending',
                             }: Props) {
    const {
        pending,
        received,
        sent,
        isLoading,
        isSubmitting,
        error,
        submitError,
        refresh,
        clearSubmitError,
        submitFeedback,
    } = useFeedback(accessToken, onUnauthorized)

    const [activeTab, setActiveTab] =
        useState<Tab>(initialTab)

    const [selectedItem, setSelectedItem] =
        useState<PendingFeedbackItem | null>(null)

    const tabs: {
        id: Tab
        label: string
        count: number
    }[] = [
        {
            id: 'pending',
            label: 'Очікують',
            count: pending.length,
        },
        {
            id: 'received',
            label: 'Отримані',
            count: received.length,
        },
        {
            id: 'sent',
            label: 'Надіслані',
            count: sent.length,
        },
    ]

    const currentItems =
        activeTab === 'pending'
            ? pending
            : activeTab === 'received'
                ? received
                : sent

    function openModal(item: PendingFeedbackItem) {
        clearSubmitError()
        setSelectedItem(item)
    }

    function closeModal() {
        setSelectedItem(null)
        clearSubmitError()
    }

    async function handleSubmit(
        item: PendingFeedbackItem,
        rating: number,
        comment: string,
    ): Promise<boolean> {
        const success = await submitFeedback(
            item,
            rating,
            comment,
        )

        if (success) {
            setActiveTab('sent')
        }

        return success
    }

    return (
        <section className="feedback-page">
            <header className="feedback-page-header">
                <div>
                    <h1>Відгуки</h1>

                    <p>Ваш досвід обміну книгами</p>
                </div>

                <button
                    type="button"
                    className="feedback-secondary-button"
                    disabled={isLoading || isSubmitting}
                    onClick={refresh}
                >
                    <svg
                        width="17"
                        height="17"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.7"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                    >
                        <path d="M20 7v5h-5M4 17v-5h5" />
                        <path d="M6.1 8a7 7 0 0 1 11.6-2L20 9M4 15l2.3 3a7 7 0 0 0 11.6-2" />
                    </svg>

                    Оновити
                </button>
            </header>

            <div
                className="feedback-tabs"
                role="group"
                aria-label="Категорії відгуків"
            >
                {tabs.map(tab => (
                    <button
                        key={tab.id}
                        type="button"
                        className={`feedback-tab ${
                            activeTab === tab.id
                                ? 'active'
                                : ''
                        }`}
                        aria-pressed={activeTab === tab.id}
                        onClick={() => setActiveTab(tab.id)}
                    >
                        {tab.label}

                        <span className="feedback-tab-count">
                            {tab.count}
                        </span>
                    </button>
                ))}
            </div>

            {error ? (
                <div
                    className="feedback-empty"
                    role="alert"
                >
                    <h3>{error}</h3>

                    <p>Спробуйте завантажити дані ще раз</p>

                    <button
                        type="button"
                        className="feedback-secondary-button"
                        onClick={refresh}
                    >
                        Повторити
                    </button>
                </div>
            ) : isLoading ? (
                <div
                    className="feedback-empty"
                    role="status"
                >
                    <div className="feedback-spinner" />

                    <p>Завантажуємо відгуки...</p>
                </div>
            ) : currentItems.length === 0 ? (
                <div className="feedback-empty">
                    <div className="feedback-empty-icon">
                        <svg
                            width="32"
                            height="32"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z" />
                            <path d="M8 8h8M8 12h5" />
                        </svg>
                    </div>

                    <h3>
                        {emptyMessages[activeTab].title}
                    </h3>

                    <p>
                        {emptyMessages[activeTab].description}
                    </p>
                </div>
            ) : (
                <div className="feedback-list">
                    {activeTab === 'pending'
                        ? pending.map(item => (
                            <PendingCard
                                key={item.loanId}
                                item={item}
                                onReview={openModal}
                            />
                        ))
                        : (
                            activeTab === 'received'
                                ? received
                                : sent
                        ).map(item => (
                            <ReviewCard
                                key={item.id}
                                item={item}
                                isSent={activeTab === 'sent'}
                            />
                        ))
                    }
                </div>
            )}

            {selectedItem && (
                <FeedbackModal
                    key={selectedItem.loanId}
                    item={selectedItem}
                    isSubmitting={isSubmitting}
                    error={submitError}
                    onClose={closeModal}
                    onSubmit={handleSubmit}
                />
            )}
        </section>
    )
}