import {useEffect, useState} from 'react'
import {ApiError} from '../../api/client'
import {getMyRequests, updateRequest, type RequestCard, type RequestStatus} from './api'
import './RequestsPage.css'

const statusLabels: Record<RequestStatus, string> = {
    PENDING: 'Очікує',
    APPROVED: 'Погоджено',
    FULFILLED: 'Книгу отримано',
    REJECTED: 'Відхилено',
    CANCELLED: 'Скасовано',
}

const actionLabels: Record<RequestCard['actions'][number], string> = {
    APPROVED: 'Погодити',
    FULFILLED: 'Підтвердити отримання',
    REJECTED: 'Відхилити',
    CANCELLED: 'Скасувати',
}

const date = new Intl.DateTimeFormat('uk-UA', {dateStyle: 'short'})

function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2)
        .map(part => part.charAt(0).toLocaleUpperCase('uk-UA')).join('')
}

type Props = {
    accessToken: string
    onUnauthorized: () => void
}

export function RequestsPage({accessToken, onUnauthorized}: Props) {
    const [incoming, setIncoming] = useState(true)
    const [requests, setRequests] = useState<RequestCard[] | null>(null)
    const [pendingId, setPendingId] = useState<string | null>(null)
    const [error, setError] = useState('')
    const [announcement, setAnnouncement] = useState('')

    useEffect(() => {
        if (!announcement) return
        const timer = window.setTimeout(() => setAnnouncement(''), 4000)
        return () => window.clearTimeout(timer)
    }, [announcement])

    useEffect(() => {
        const controller = new AbortController()

        void getMyRequests(accessToken, controller.signal)
            .then(setRequests)
            .catch(error => {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) {
                    onUnauthorized()
                    return
                }
                setError('Не вдалося завантажити запити.')
            })

        return () => controller.abort()
    }, [accessToken, onUnauthorized])

    async function changeStatus(
        request: RequestCard,
        status: RequestCard['actions'][number],
    ) {
        if (pendingId !== null) return

        setPendingId(request.id)
        setError('')
        setAnnouncement('')

        try {
            await updateRequest(accessToken, request.id, status)
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else {
                setError(error instanceof ApiError
                    ? error.message
                    : 'Не вдалося змінити статус запиту.')

                // Черга могла змінитися на сервері після відкриття сторінки.
                try {
                    setRequests(await getMyRequests(accessToken))
                } catch {
                    setRequests(null)
                }
            }

            setPendingId(null)
            return
        }

        setAnnouncement(`«${request.bookTitle}» · ${statusLabels[status]}`)

        try {
            // Зміна статусу може відкрити дії для іншої картки в черзі.
            setRequests(await getMyRequests(accessToken))
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else {
                setRequests(null)
                setError('Статус збережено. Поверніться до каталогу й відкрийте запити знову.')
            }
        } finally {
            setPendingId(null)
        }
    }

    const incomingCount = requests?.filter(request => request.incoming).length ?? 0
    const outgoingCount = (requests?.length ?? 0) - incomingCount
    const visible = requests?.filter(request => request.incoming === incoming) ?? []

    return (
        <main className="catalog-main">
            <header className="catalog-heading">
                <h1>Запити</h1>
            </header>

            <div className="requests-tabs" role="group" aria-label="Напрямок запитів">
                <button type="button" aria-pressed={incoming} onClick={() => setIncoming(true)}>
                    До мене {requests && <span>{incomingCount}</span>}
                </button>
                <button type="button" aria-pressed={!incoming} onClick={() => setIncoming(false)}>
                    Від мене {requests && <span>{outgoingCount}</span>}
                </button>
            </div>

            {error && <p className="alert alert-error" role="alert">{error}</p>}
            {!requests && !error && <p role="status">Завантаження…</p>}
            {requests && visible.length === 0 && (
                <p className="requests-empty">
                    У цій вкладці поки немає запитів.
                </p>
            )}

            <div className="requests-grid">
                {visible.map(request => (
                    <article className="request-card" key={request.id}>
                        <header className="request-person">
                            <span className="request-avatar" aria-hidden="true">
                                {request.personPhotoUrl ? (
                                    <img
                                        src={request.personPhotoUrl}
                                        alt=""
                                        loading="lazy"
                                    />
                                ) : (
                                    initials(request.personName)
                                )}
                            </span>

                            <div>
                                <strong>{request.personName}</strong>
                                <p>{request.personCity}</p>
                                <p>
                                    {request.incoming ? 'Рейтинг орендаря' : 'Рейтинг власника'}
                                    {' · '}{request.personRating?.toFixed(1) ?? '—'}
                                    {request.overdueReturnsCount !== null
                                        && ` · Прострочень: ${request.overdueReturnsCount}`}
                                </p>
                            </div>

                            <time dateTime={request.createdAt}>
                                Створено {date.format(new Date(request.createdAt))}
                            </time>
                        </header>

                        {(request.status === 'APPROVED' || request.status === 'FULFILLED') && (request.personEmail || request.personPhone) && (
                            <div className="request-contacts">
                                <strong>Контакти для передачі книги</strong>

                                {request.personEmail && (
                                    <a href={`mailto:${request.personEmail}`}>
                                        {request.personEmail}
                                    </a>
                                )}

                                {request.personPhone && (
                                    <a href={`tel:${request.personPhone}`}>
                                        {request.personPhone}
                                    </a>
                                )}
                            </div>
                        )}

                        <div className="request-book">
                            <h2>{request.bookTitle}</h2>
                            <span className="request-status" data-status={request.status}>
                                {statusLabels[request.status]}
                            </span>
                        </div>

                        <p>Бажана кількість днів · {request.desiredDurationDays}</p>

                        {request.queuePosition !== null && request.queuePosition > 1 && (
                            <p>Місце в черзі · {request.queuePosition}</p>
                        )}

                        {request.status === 'APPROVED' && !request.incoming && (
                            <p>Підтвердіть отримання після того, як власник передасть книгу.</p>
                        )}

                        {request.actions.length > 0 ? (
                            <div className="request-actions" aria-busy={pendingId === request.id}>
                                {request.actions.map(action => (
                                    <button
                                        className={
                                            action === 'APPROVED' || action === 'FULFILLED'
                                                ? 'button'
                                                : 'request-secondary'
                                        }
                                        type="button"
                                        key={action}
                                        disabled={pendingId !== null}
                                        onClick={() => void changeStatus(request, action)}
                                    >
                                        {actionLabels[action]}
                                    </button>
                                ))}
                            </div>
                        ) : request.respondedAt && (
                            <p className="request-processed">
                                Оброблено {date.format(new Date(request.respondedAt))}
                            </p>
                        )}
                    </article>
                ))}
            </div>

            <div className="users-toast-region" role="status" aria-atomic="true">
                {announcement && (
                    <button
                        className="users-toast request-toast"
                        type="button"
                        aria-label={`${announcement}. Закрити сповіщення`}
                        onClick={() => setAnnouncement('')}
                    >
                        {announcement} ×
                    </button>
                )}
            </div>
        </main>
    )
}
