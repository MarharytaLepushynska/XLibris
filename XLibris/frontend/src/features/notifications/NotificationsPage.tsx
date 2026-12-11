import { useEffect, useRef, useState } from 'react'
import type { NotificationType } from './api'
import type { useNotifications } from './useNotifications'
import './NotificationsPage.css'

type Props = {
    notificationsState: ReturnType<typeof useNotifications>
    onOpenFeedback: (tab: 'pending' | 'received') => void
}

type ReadFilter = 'all' | 'unread' | 'read'

const typeLabels: Record<NotificationType, string> = {
    BOOK_REQUEST_CREATED: 'Новий запит на книгу',
    BOOK_REQUEST_STATUS_CHANGED: 'Зміна статусу запиту',
    WAITLIST_POSITION_CHANGED: 'Зміна позиції в черзі',
    LOAN_DEADLINE_APPROACHING: 'Нагадування про повернення',
    LOAN_STATUS_CHANGED: 'Зміна статусу позики',
    REPORT_STATUS_CHANGED: 'Зміна статусу скарги',
    FEEDBACK_REQUESTED: 'Залиште відгук',
    FEEDBACK_RECEIVED: 'Новий відгук',
}

const filterLabels: Record<NotificationType, string> = {
    BOOK_REQUEST_CREATED: 'Нові запити',
    BOOK_REQUEST_STATUS_CHANGED: 'Статус запитів',
    WAITLIST_POSITION_CHANGED: 'Черга на книгу',
    LOAN_DEADLINE_APPROACHING: 'Нагадування про повернення',
    LOAN_STATUS_CHANGED: 'Статус позик',
    REPORT_STATUS_CHANGED: 'Статус скарг',
    FEEDBACK_REQUESTED: 'Нагадування про відгуки',
    FEEDBACK_RECEIVED: 'Отримані відгуки',
}

const typeIcons: Record<NotificationType, string> = {
    BOOK_REQUEST_CREATED: 'M4 5h7v15H4z M11 5h9v15h-9',
    BOOK_REQUEST_STATUS_CHANGED: 'M5 12l4 4L19 6',
    WAITLIST_POSITION_CHANGED: 'M5 6h14 M5 12h10 M5 18h6',
    LOAN_DEADLINE_APPROACHING:
        'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18 M12 7v5l4 2',
    LOAN_STATUS_CHANGED: 'M4 5h7v15H4z M11 5h9v15h-9',
    REPORT_STATUS_CHANGED:
        'M5 21V4 M5 4h14l-3 5 3 5H5',
    FEEDBACK_REQUESTED:
        'M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3 6.4 20.2 7.5 14 3 9.6l6.2-.9z',
    FEEDBACK_RECEIVED:
        'M20 15a2 2 0 0 1-2 2H9l-5 4V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z M8 8h8 M8 12h5',
}

const dateFormatter = new Intl.DateTimeFormat('uk-UA', {
    dateStyle: 'medium',
    timeStyle: 'short',
})

function translateMessage(message: string): string {
    const formatDate = (value: string) => {
        value = value.replace('. Please return the book.', '').trim()
        const date = new Date(value)

        if (value.includes('T') && !Number.isNaN(date.getTime())) {
            return date.toLocaleDateString('uk-UA', {
                timeZone: 'Europe/Kyiv',
            })
        }

        return value.slice(0, 10).split('-').reverse().join('.')
    }

    const prefixes = [
        {
            english: 'Loan created. Expected return date: ',
            ukrainian: 'Ви отримали книгу. Повернути до ',
        },
        {
            english: 'Your book has been loaned. Expected return date: ',
            ukrainian: 'Вашу книгу позичено. Повернення до ',
        },
        {
            english: 'Loan completed. Book returned on: ',
            ukrainian: 'Ви повернули книгу ',
        },
        {
            english: 'Your book was returned on: ',
            ukrainian: 'Вашу книгу повернено ',
        },
        {
            english: 'Your book loan is overdue. Expected return date: ',
            ukrainian: 'Термін повернення книги минув. Повернути потрібно було до ',
        },
    ]

    for (const item of prefixes) {
        if (message.startsWith(item.english)) {
            const date = message.slice(item.english.length).trim()

            return item.ukrainian + formatDate(date)
        }
    }

    if (message ===
        'The loan has been completed. Please leave feedback for the book owner.') {
        return 'Книгу повернено. Залиште відгук про власника книги'
    }

    if (message ===
        'The loan has been completed. Please leave feedback for the renter.') {
        return 'Книгу повернено. Залиште відгук про позичальника'
    }

    if (
        message.startsWith('Thank you! Your report "')
        || message.startsWith('Your report has been resolved')
        || message.startsWith('A report concerning you has been resolved')
        || message.startsWith('Your report has been rejected')
    ) {
        return message
            .replace(
                /^Thank you! Your report "(.*?)" has been created and is awaiting moderation$/,
                'Вашу скаргу «$1» прийнято. Очікуйте на розгляд модератором',
            )
            .replace(
                'Your report has been resolved. Verdict: ',
                'Вашу скаргу розглянуто. Рішення: ',
            )
            .replace(
                'A report concerning you has been resolved. Verdict: ',
                'Скаргу щодо вас розглянуто. Рішення: ',
            )
            .replace(
                'Your report has been rejected',
                'Вашу скаргу відхилено',
            )
            .replace('Рішення: NONE', 'Рішення: Без застосування санкцій')
            .replace('Рішення: WARNING', 'Рішення: Попередження')
            .replace('Рішення: RATING_PENALTY', 'Рішення: Зниження рейтингу')
            .replace('Рішення: TEMPORARY_BAN', 'Рішення: Тимчасове блокування')
            .replace('Moderator comment: ', 'Коментар модератора: ')
            .replace('Reason: ', 'Причина: ')
    }
    return message
}

function NotificationIcon({ type }: { type: NotificationType }) {
    return (
        <svg
            width="23"
            height="23"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={typeIcons[type]} />
        </svg>
    )
}

export function NotificationsPage({
                                      notificationsState,
                                      onOpenFeedback,
                                  }: Props) {
    const {
        notifications,
        unreadCount,
        isLoading,
        isUpdating,
        error,
        refresh,
        markAsRead,
        markAllAsRead,
    } = notificationsState

    const [readFilter, setReadFilter] =
        useState<ReadFilter>('all')

    const [typeFilter, setTypeFilter] =
        useState<NotificationType | 'all'>('all')

    const [isFilterOpen, setIsFilterOpen] = useState(false)
    const filterRef = useRef<HTMLDivElement>(null)
    const filterButtonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => {
        if (!isFilterOpen) return

        function handleOutsideClick(event: PointerEvent) {
            if (
                event.target instanceof Node &&
                !filterRef.current?.contains(event.target)
            ) {
                setIsFilterOpen(false)
            }
        }

        document.addEventListener('pointerdown', handleOutsideClick)

        return () => {
            document.removeEventListener(
                'pointerdown',
                handleOutsideClick,
            )
        }
    }, [isFilterOpen])

    const filterOptions: {
        value: NotificationType | 'all'
        label: string
    }[] = [
        { value: 'all', label: 'Усі типи' },
        ...Object.entries(filterLabels).map(([value, label]) => ({
            value: value as NotificationType,
            label,
        })),
    ]

    const visibleNotifications = notifications
        .filter(notification => {
            if (readFilter === 'unread' && notification.read) {
                return false
            }

            if (readFilter === 'read' && !notification.read) {
                return false
            }

            return typeFilter === 'all'
                || notification.type === typeFilter
        })
        .sort(
            (first, second) =>
                new Date(second.createdAt).getTime()
                - new Date(first.createdAt).getTime(),
        )

    return (
        <main className="notifications-page">
            <header className="notifications-heading">
                <div>
                    <h1>Сповіщення</h1>
                    <p>
                        Будьте в курсі подій вашої бібліотеки
                    </p>
                </div>

                <button
                    className="notifications-secondary"
                    type="button"
                    onClick={refresh}
                    disabled={isLoading || isUpdating}
                >
                    Оновити
                </button>
            </header>

            <div
                className="notifications-tabs"
                role="group"
                aria-label="Стан сповіщень"
            >
                <button
                    type="button"
                    aria-pressed={readFilter === 'all'}
                    onClick={() => setReadFilter('all')}
                >
                    Усі
                    <span>{notifications.length}</span>
                </button>

                <button
                    type="button"
                    aria-pressed={readFilter === 'unread'}
                    onClick={() => setReadFilter('unread')}
                >
                    Непрочитані
                    <span>{unreadCount}</span>
                </button>

                <button
                    type="button"
                    aria-pressed={readFilter === 'read'}
                    onClick={() => setReadFilter('read')}
                >
                    Прочитані
                </button>
            </div>

            <div className="notifications-toolbar">
                <div
                    className="notifications-dropdown"
                    ref={filterRef}
                    onKeyDown={event => {
                        if (event.key === 'Escape') {
                            setIsFilterOpen(false)
                            filterButtonRef.current?.focus()
                        }
                    }}
                >
                    <button
                        ref={filterButtonRef}
                        type="button"
                        className={`notifications-dropdown-trigger ${
                            isFilterOpen ? 'open' : ''
                        }`}
                        aria-expanded={isFilterOpen}
                        aria-controls="notification-type-options"
                        onClick={() => setIsFilterOpen(previous => !previous)}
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
                            <path d="M4 6h16M7 12h10M10 18h4" />
                        </svg>

                        <span className="notifications-dropdown-label">
           {typeFilter === 'all'
               ? 'Усі типи'
               : filterLabels[typeFilter]}
        </span>

                        <svg
                            className="notifications-dropdown-arrow"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="m6 9 6 6 6-6" />
                        </svg>
                    </button>

                    {isFilterOpen && (
                        <div
                            id="notification-type-options"
                            className="notifications-dropdown-menu"
                            role="group"
                            aria-label="Тип сповіщення"
                        >
                            {filterOptions.map(option => (
                                <button
                                    key={option.value}
                                    type="button"
                                    className={`notifications-dropdown-option ${
                                        typeFilter === option.value
                                            ? 'selected'
                                            : ''
                                    }`}
                                    aria-pressed={typeFilter === option.value}
                                    onClick={() => {
                                        setTypeFilter(option.value)
                                        setIsFilterOpen(false)
                                        filterButtonRef.current?.focus()
                                    }}
                                >
                                    <span>{option.label}</span>

                                    {typeFilter === option.value && (
                                        <svg
                                            width="16"
                                            height="16"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="2"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            aria-hidden="true"
                                        >
                                            <path d="m5 12 4 4L19 6" />
                                        </svg>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <button
                    className="notifications-secondary"
                    type="button"
                    disabled={
                        unreadCount === 0
                        || isUpdating
                        || isLoading
                    }
                    onClick={() => void markAllAsRead()}
                >
                    Позначити всі прочитаними
                </button>
            </div>

            {error && (
                <p className="alert alert-error" role="alert">
                    {error}
                </p>
            )}

            {isLoading && (
                <p
                    className="notifications-empty"
                    role="status"
                >
                    Завантаження сповіщень...
                </p>
            )}

            {!isLoading
                && !error
                && visibleNotifications.length === 0 && (
                    <div className="notifications-empty">
                        <svg
                            width="40"
                            height="40"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                        >
                            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
                        </svg>

                        <h2>
                            {readFilter === 'unread'
                                ? 'Немає непрочитаних сповіщень'
                                : 'Сповіщень поки немає'}
                        </h2>

                        <p>
                            {readFilter === 'all'
                            && typeFilter === 'all'
                                ? 'Тут з’являтимуться нові події вашої бібліотеки'
                                : 'Немає сповіщень за вибраними фільтрами'}
                        </p>
                    </div>
                )}

            <div
                className="notifications-list"
                aria-busy={isLoading || isUpdating}
            >
                {visibleNotifications.map(notification => (
                    <article
                        key={notification.id}
                        className={
                            `notification-card ${
                                notification.read
                                    ? ''
                                    : 'unread'
                            }`
                        }
                    >
                        <div className="notification-icon">
                            <NotificationIcon
                                type={notification.type}
                            />
                        </div>

                        <div className="notification-content">
                            <header className="notification-header">
                                <h2>
                                    {typeLabels[notification.type]}
                                </h2>

                                <time
                                    dateTime={notification.createdAt}
                                >
                                    {dateFormatter.format(
                                        new Date(notification.createdAt),
                                    )}
                                </time>
                            </header>

                            <p className="notification-message">
                                {translateMessage(notification.message)}
                            </p>
                            {(notification.type === 'FEEDBACK_REQUESTED'
                                || notification.type === 'FEEDBACK_RECEIVED') && (
                                <div>
                                    <button
                                        type="button"
                                        className="notifications-secondary"
                                        disabled={isUpdating}
                                        onClick={async () => {
                                            if (!notification.read) {
                                                await markAsRead(notification.id)
                                            }

                                            onOpenFeedback(
                                                notification.type === 'FEEDBACK_RECEIVED'
                                                    ? 'received'
                                                    : 'pending'
                                            )
                                        }}
                                    >
                                        {notification.type === 'FEEDBACK_RECEIVED'
                                            ? 'Переглянути відгук'
                                            : 'Залишити відгук'}
                                    </button>
                                </div>
                            )}
                            <div className="notification-actions">
                                {!notification.read ? (
                                    <button
                                        className="notification-read-button"
                                        type="button"
                                        disabled={isUpdating}
                                        onClick={() =>
                                            void markAsRead(
                                                notification.id,
                                            )
                                        }
                                    >
                                        Позначити прочитаним
                                    </button>
                                ) : (
                                    <span className="notification-read-status">
                                        Прочитано
                                    </span>
                                )}
                            </div>
                        </div>

                        {!notification.read && (
                            <span
                                className="notification-unread-dot"
                                aria-label="Непрочитане сповіщення"
                            />
                        )}
                    </article>
                ))}
            </div>
        </main>
    )
}