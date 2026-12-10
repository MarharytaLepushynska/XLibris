
import {useEffect, useState} from 'react'
import {ApiError} from '../../api/client'
import {getMyLoans, returnLoan, type LoanCard, type LoanStatus} from './api'
import './LoansPage.css'

type StatusFilter = LoanStatus | 'ALL'

const statusLabels: Record<LoanStatus, string> = {
    ACTIVE: 'Активна',
    OVERDUE: 'Протермінована',
    RETURNED: 'Повернута',
}

const filterLabels: Record<StatusFilter, string> = {
    ALL: 'Усі',
    ACTIVE: 'Активні',
    OVERDUE: 'Протерміновані',
    RETURNED: 'Повернуті',
}

const filterOrder: StatusFilter[] = ['ALL', 'ACTIVE', 'OVERDUE', 'RETURNED']

const icons = {
    book: 'M4 5h7v15H4z M11 5h9v15h-9',
    alert: 'M12 3l9 16H3z M12 10v4 M12 17h.01',
}

const date = new Intl.DateTimeFormat('uk-UA', {dateStyle: 'medium'})

function Icon({name, size = 18}: {name: keyof typeof icons; size?: number}) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
        >
            <path d={icons[name]}/>
        </svg>
    )
}

function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2)
        .map(part => part.charAt(0).toLocaleUpperCase('uk-UA')).join('')
}

type Props = {
    accessToken: string
    onUnauthorized: () => void
}

export function LoansPage({accessToken, onUnauthorized}: Props) {
    const [incoming, setIncoming] = useState(true)
    const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL')
    const [loans, setLoans] = useState<LoanCard[] | null>(null)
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

        void getMyLoans(accessToken, controller.signal)
            .then(setLoans)
            .catch(error => {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) {
                    onUnauthorized()
                    return
                }
                setError('Не вдалося завантажити позики.')
            })

        return () => controller.abort()
    }, [accessToken, onUnauthorized])

    async function confirmReturn(loan: LoanCard) {
        if (pendingId !== null) return

        setPendingId(loan.id)
        setError('')
        setAnnouncement('')

        try {
            const result = await returnLoan(accessToken, loan.id)

            setLoans(current => current?.map(item => item.id === loan.id
                ? {...item, status: result.status, actualReturnDate: result.actualReturnDate}
                : item) ?? null)
            setAnnouncement(`«${loan.bookTitle}» · ${statusLabels.RETURNED}`)
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else {
                setError(error instanceof ApiError
                    ? error.message
                    : 'Не вдалося підтвердити повернення.')
            }
        } finally {
            setPendingId(null)
        }
    }

    const tabLoans = loans?.filter(loan => loan.incoming === incoming) ?? []
    const incomingCount = loans?.filter(loan => loan.incoming).length ?? 0
    const outgoingCount = (loans?.length ?? 0) - incomingCount
    const visible = statusFilter === 'ALL'
        ? tabLoans
        : tabLoans.filter(loan => loan.status === statusFilter)

    function countByStatus(filter: StatusFilter) {
        return filter === 'ALL'
            ? tabLoans.length
            : tabLoans.filter(loan => loan.status === filter).length
    }

    return (
        <main className="loans-page">
            <header className="loans-heading">
                <h1>Позики</h1>
                <p>Книги, якими ви поділилися, і ті, що читаєте зараз.</p>
            </header>

            <div className="loans-tabs" role="group" aria-label="Напрямок позик">
                <button type="button" aria-pressed={incoming} onClick={() => setIncoming(true)}>
                    Позичені іншим {loans && <span>{incomingCount}</span>}
                </button>
                <button type="button" aria-pressed={!incoming} onClick={() => setIncoming(false)}>
                    Позичені мною {loans && <span>{outgoingCount}</span>}
                </button>
            </div>

            <div className="loans-filters" role="group" aria-label="Статус позики">
                {filterOrder.map(filter => (
                    <button
                        key={filter}
                        className="loans-filter"
                        type="button"
                        data-status={filter}
                        aria-pressed={statusFilter === filter}
                        onClick={() => setStatusFilter(filter)}
                    >
                        {filterLabels[filter]}
                        {loans && <span>{countByStatus(filter)}</span>}
                    </button>
                ))}
            </div>

            {error && <p className="alert alert-error" role="alert">{error}</p>}
            {!loans && !error && <p className="loans-empty" role="status">Завантаження позик…</p>}

            {loans && visible.length === 0 && (
                <div className="loans-empty">
                    <Icon name="book" size={40}/>
                    <h2>Позик поки немає</h2>
                    <p>
                        {statusFilter === 'ALL'
                            ? incoming
                                ? 'Тут з’являться книги, які ви передали іншим читачам.'
                                : 'Тут з’являться книги, які ви взяли почитати.'
                            : 'Немає позик із вибраним статусом.'}
                    </p>
                </div>
            )}

            <div className="loans-grid">
                {visible.map(loan => (
                    <article className="loan-card" key={loan.id} data-status={loan.status}>
                        <header className="loan-person">
                            <span className="loan-avatar" aria-hidden="true">
                                {loan.personPhotoUrl ? (
                                    <img
                                        src={loan.personPhotoUrl}
                                        alt=""
                                        loading="lazy"
                                    />
                                ) : (
                                    initials(loan.personName)
                                )}
                            </span>

                            <div>
                                <strong>{loan.personName}</strong>
                                <p>{loan.incoming ? 'Орендар' : 'Власник'}</p>
                            </div>
                        </header>

                        <div className="loan-book">
                            <h2>{loan.bookTitle}</h2>
                            <span className="loan-status" data-status={loan.status}>
                                {statusLabels[loan.status]}
                            </span>
                        </div>

                        <dl className="loan-dates">
                            <div>
                                <dt>Видано</dt>
                                <dd>{date.format(new Date(loan.startDate))}</dd>
                            </div>
                            <div>
                                <dt>Повернути до</dt>
                                <dd>{date.format(new Date(loan.expectedReturnDate))}</dd>
                            </div>
                            {loan.actualReturnDate && (
                                <div>
                                    <dt>Повернуто</dt>
                                    <dd>{date.format(new Date(loan.actualReturnDate))}</dd>
                                </div>
                            )}
                        </dl>

                        {loan.status === 'OVERDUE' && !loan.incoming && (
                            <p className="loan-hint">
                                <Icon name="alert" size={16}/>
                                Термін минув. Поверніть книгу власнику якнайшвидше.
                            </p>
                        )}

                        {loan.incoming && loan.status !== 'RETURNED' && (
                            <div className="loan-actions" aria-busy={pendingId === loan.id}>
                                <button
                                    className="button"
                                    type="button"
                                    disabled={pendingId !== null}
                                    onClick={() => void confirmReturn(loan)}
                                >
                                    Підтвердити повернення
                                </button>
                            </div>
                        )}
                    </article>
                ))}
            </div>

            <div className="users-toast-region" role="status" aria-atomic="true">
                {announcement && (
                    <button
                        className="users-toast loan-toast"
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
