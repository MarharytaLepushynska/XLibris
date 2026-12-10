import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { PendingFeedbackItem } from './useFeedback'
import './FeedbackPage.css'

type Props = {
    item: PendingFeedbackItem
    isSubmitting: boolean
    error: string
    onClose: () => void
    onSubmit: (
        item: PendingFeedbackItem,
        rating: number,
        comment: string,
    ) => Promise<boolean>
}

const ratingLabels = [
    'Оберіть оцінку',
    'Дуже погано',
    'Погано',
    'Задовільно',
    'Добре',
    'Відмінно',
]

export function FeedbackModal({
                                  item,
                                  isSubmitting,
                                  error,
                                  onClose,
                                  onSubmit,
                              }: Props) {
    const [rating, setRating] = useState(0)
    const [hoverRating, setHoverRating] = useState(0)
    const [comment, setComment] = useState('')

    const dialogRef = useRef<HTMLDialogElement>(null)

    const displayedRating = hoverRating || rating

    const canSubmit =
        rating > 0 &&
        comment.trim().length > 0 &&
        !isSubmitting

    useEffect(() => {
        const dialog = dialogRef.current

        dialog?.showModal()

        return () => {
            dialog?.close()
        }
    }, [])

    async function handleSubmit(event: FormEvent) {
        event.preventDefault()

        if (!canSubmit) return

        const success = await onSubmit(
            item,
            rating,
            comment.trim(),
        )

        if (success) {
            onClose()
        }
    }

    return (
        <dialog
            ref={dialogRef}
            className="feedback-modal"
            aria-labelledby="feedback-modal-title"
            onCancel={event => {
                event.preventDefault()

                if (!isSubmitting) {
                    onClose()
                }
            }}
        >
            <header className="feedback-modal-header">
                <div>
                    <h2 id="feedback-modal-title">
                        Залишити відгук
                    </h2>

                    <p>
                        Оцініть свій досвід обміну книгою
                    </p>
                </div>

                <button
                    type="button"
                    className="feedback-modal-close"
                    aria-label="Закрити"
                    disabled={isSubmitting}
                    onClick={onClose}
                >
                    <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        aria-hidden="true"
                    >
                        <path d="M6 6l12 12M18 6 6 18" />
                    </svg>
                </button>
            </header>

            <div className="feedback-modal-book">
                {item.book?.photoURL ? (
                    <img
                        className="feedback-modal-cover"
                        src={item.book.photoURL}
                        alt={item.book.title}
                    />
                ) : (
                    <div className="feedback-modal-cover-placeholder">
                        <svg
                            width="28"
                            height="28"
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
                )}

                <div className="feedback-modal-book-info">
                    <h3>
                        {item.book?.title || 'Книга'}
                    </h3>

                    <p>
                        {item.user?.name || 'Користувач XLibris'}
                    </p>

                    <span className="feedback-modal-status">
                        Оренду завершено
                    </span>
                </div>
            </div>

            <form
                className="feedback-modal-form"
                onSubmit={handleSubmit}
            >
                <div className="feedback-rating-section">
                    <span className="feedback-field-label">
                        Ваша оцінка
                    </span>

                    <div
                        className="feedback-rating-stars"
                        role="group"
                        aria-label="Оцінка від 1 до 5"
                        onMouseLeave={() => setHoverRating(0)}
                    >
                        {[1, 2, 3, 4, 5].map(star => (
                            <button
                                key={star}
                                type="button"
                                className={`feedback-star ${
                                    star <= displayedRating
                                        ? 'filled'
                                        : ''
                                }`}
                                aria-label={`${star} з 5 — ${ratingLabels[star]}`}
                                aria-pressed={rating === star}
                                disabled={isSubmitting}
                                onMouseEnter={() =>
                                    setHoverRating(star)
                                }
                                onClick={() =>
                                    setRating(star)
                                }
                            >
                                <svg
                                    width="34"
                                    height="34"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.4"
                                    strokeLinejoin="round"
                                    aria-hidden="true"
                                >
                                    <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z" />
                                </svg>
                            </button>
                        ))}
                    </div>

                    <span
                        className="feedback-rating-label"
                        aria-live="polite"
                    >
                        {ratingLabels[displayedRating]}
                    </span>
                </div>

                <div className="feedback-comment-group">
                    <label
                        className="feedback-field-label"
                        htmlFor="feedback-comment"
                    >
                        Коментар
                    </label>

                    <textarea
                        id="feedback-comment"
                        className="feedback-comment"
                        placeholder="Поділіться своїм досвідом..."
                        value={comment}
                        rows={4}
                        required
                        disabled={isSubmitting}
                        onChange={event =>
                            setComment(event.target.value)
                        }
                    />
                </div>

                {error && (
                    <div
                        className="alert alert-error"
                        role="alert"
                    >
                        {error}
                    </div>
                )}

                <footer className="feedback-modal-actions">
                    <button
                        type="button"
                        className="feedback-secondary-button"
                        disabled={isSubmitting}
                        onClick={onClose}
                    >
                        Скасувати
                    </button>

                    <button
                        type="submit"
                        className="feedback-primary-button"
                        disabled={!canSubmit}
                    >
                        {isSubmitting
                            ? 'Надсилання...'
                            : 'Надіслати відгук'}
                    </button>
                </footer>
            </form>
        </dialog>
    )
}