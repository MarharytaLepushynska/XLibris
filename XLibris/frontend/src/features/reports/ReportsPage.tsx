import {useEffect, useState, type SyntheticEvent} from 'react'
import {ApiError} from '../../api/client'
import {
    deleteReport,
    getReports,
    resolveReport,
    startReview,
    type Report,
    type ReportAction,
    type ReportStatus,
} from './api'
import {reportActionLabels, reportStatusLabels, reportTypeLabels} from './labels'
import './ReportModal.css'
import './ReportsPage.css'

type StatusFilter = ReportStatus | 'ALL'

const filterLabels: Record<StatusFilter, string> = {
    ALL: 'Усі',
    PENDING: 'Нові',
    IN_REVIEW: 'На розгляді',
    RESOLVED: 'Вирішені',
    REJECTED: 'Відхилені',
}

const filterOrder: StatusFilter[] = ['ALL', 'PENDING', 'IN_REVIEW', 'RESOLVED', 'REJECTED']

const sanctions: ReportAction[] = ['WARNING', 'RATING_PENALTY', 'TEMPORARY_BAN']

const COMMENT_MIN = 5
const COMMENT_MAX = 1000

const dateTime = new Intl.DateTimeFormat('uk-UA', {dateStyle: 'medium', timeStyle: 'short'})

type Props = {
    accessToken: string
    canModerate: boolean
    canDelete: boolean
    onUnauthorized: () => void
}

export function ReportsPage({accessToken, canModerate, canDelete, onUnauthorized}: Props) {
    const [reports, setReports] = useState<Report[] | null>(null)
    const [statusFilter, setStatusFilter] = useState<StatusFilter>(canModerate ? 'PENDING' : 'ALL')
    const [error, setError] = useState('')
    const [announcement, setAnnouncement] = useState('')

    useEffect(() => {
        if (!announcement) return
        const timer = window.setTimeout(() => setAnnouncement(''), 4000)
        return () => window.clearTimeout(timer)
    }, [announcement])

    useEffect(() => {
        const controller = new AbortController()

        void getReports(accessToken, controller.signal)
            .then(result => setReports(
                [...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
            ))
            .catch(error => {
                if (controller.signal.aborted) return
                if (error instanceof ApiError && error.status === 401) {
                    onUnauthorized()
                    return
                }
                setError('Не вдалося завантажити скарги.')
            })

        return () => controller.abort()
    }, [accessToken, onUnauthorized])

    function replaceReport(updated: Report, message: string) {
        setReports(current => current?.map(report => report.id === updated.id ? updated : report) ?? null)
        setAnnouncement(message)
    }

    function removeReport(id: string) {
        setReports(current => current?.filter(report => report.id !== id) ?? null)
        setAnnouncement('Скаргу видалено')
    }

    const visible = statusFilter === 'ALL'
        ? reports ?? []
        : reports?.filter(report => report.status === statusFilter) ?? []

    function countByStatus(filter: StatusFilter) {
        if (!reports) return 0
        return filter === 'ALL' ? reports.length : reports.filter(report => report.status === filter).length
    }

    return (
        <main className="reports-page">
            <header className="reports-heading">
                <h1>Скарги</h1>
                <p>
                    {canModerate
                        ? 'Розгляньте скарги користувачів і ухваліть рішення.'
                        : 'Огляд усіх скарг на платформі.'}
                </p>
            </header>

            <div className="reports-filters" role="group" aria-label="Статус скарги">
                {filterOrder.map(filter => (
                    <button
                        key={filter}
                        className="reports-filter"
                        type="button"
                        aria-pressed={statusFilter === filter}
                        onClick={() => setStatusFilter(filter)}
                    >
                        {filterLabels[filter]}
                        {reports && <span>{countByStatus(filter)}</span>}
                    </button>
                ))}
            </div>

            {error && <p className="report-error" role="alert">{error}</p>}
            {!reports && !error && <p className="reports-empty" role="status">Завантаження скарг…</p>}

            {reports && visible.length === 0 && (
                <div className="reports-empty">
                    <h2>Скарг немає</h2>
                    <p>
                        {statusFilter === 'ALL'
                            ? 'Поки що ніхто не подавав скарг.'
                            : 'Немає скарг із вибраним статусом.'}
                    </p>
                </div>
            )}

            <div className="reports-list">
                {visible.map(report => (
                    <ReportCard
                        key={report.id}
                        accessToken={accessToken}
                        report={report}
                        canModerate={canModerate}
                        canDelete={canDelete}
                        onUpdated={replaceReport}
                        onDeleted={removeReport}
                        onUnauthorized={onUnauthorized}
                    />
                ))}
            </div>

            <div className="users-toast-region" role="status" aria-atomic="true">
                {announcement && (
                    <button
                        className="users-toast reports-toast"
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

type CardProps = {
    accessToken: string
    report: Report
    canModerate: boolean
    canDelete: boolean
    onUpdated: (report: Report, message: string) => void
    onDeleted: (id: string) => void
    onUnauthorized: () => void
}

function ReportCard({accessToken, report, canModerate, canDelete, onUpdated, onDeleted, onUnauthorized}: CardProps) {
    const [isBusy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const [confirmDelete, setConfirmDelete] = useState(false)

    const [decision, setDecision] = useState<'RESOLVED' | 'REJECTED'>('RESOLVED')
    const [verdict, setVerdict] = useState<ReportAction>('WARNING')
    const [comment, setComment] = useState('')

    const commentLength = comment.trim().length
    const canResolve = commentLength >= COMMENT_MIN && !isBusy

    async function run(action: () => Promise<void>, fallback: string) {
        setBusy(true)
        setError('')
        try {
            await action()
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
            } else {
                setError(error instanceof ApiError ? error.message : fallback)
            }
        } finally {
            setBusy(false)
        }
    }

    function handleStartReview() {
        void run(async () => {
            const updated = await startReview(accessToken, report.id)
            onUpdated(updated, `«${report.title}» · ${reportStatusLabels.IN_REVIEW}`)
        }, 'Не вдалося взяти скаргу до розгляду.')
    }

    function handleResolve(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault()
        if (!canResolve) return

        void run(async () => {
            const updated = await resolveReport(accessToken, report.id, {
                resolution: decision,
                moderatorComment: comment.trim(),
                moderatorVerdict: decision === 'REJECTED' ? 'NONE' : verdict,
            })
            onUpdated(updated, `«${report.title}» · ${reportStatusLabels[decision]}`)
        }, 'Не вдалося зберегти рішення.')
    }

    function handleDelete() {
        void run(async () => {
            await deleteReport(accessToken, report.id)
            onDeleted(report.id)
        }, 'Не вдалося видалити скаргу.')
    }

    const isClosed = report.status === 'RESOLVED' || report.status === 'REJECTED'

    return (
        <article className="report-card" data-status={report.status} aria-busy={isBusy}>
            <header className="report-card-header">
                <span className="report-type">{reportTypeLabels[report.type]}</span>
                <span className="report-status" data-status={report.status}>
                    {reportStatusLabels[report.status]}
                </span>
            </header>

            <div>
                <h2 className="report-title">{report.title}</h2>
                <p className="report-subtitle">
                    {dateTime.format(new Date(report.createdAt))}
                    {' · '}
                    {report.bookTitle ? `«${report.bookTitle}»` : 'Без позики'}
                </p>
            </div>

            <div className="report-people">
                <Person name={report.reporterName} caption="Автор скарги"/>
                <span className="report-people-arrow" aria-hidden="true">→</span>
                <Person name={report.targetUserName} caption="Скарга на"/>
            </div>

            <blockquote className="report-description">{report.description}</blockquote>

            {isClosed && (
                <section className="report-verdict" aria-label="Рішення модератора">
                    <strong>
                        {reportStatusLabels[report.status]}
                        {report.moderatorVerdict && report.moderatorVerdict !== 'NONE'
                            && ` · ${reportActionLabels[report.moderatorVerdict]}`}
                    </strong>
                    {report.moderatorComment && <p>{report.moderatorComment}</p>}
                </section>
            )}

            {canModerate && report.status === 'IN_REVIEW' && (
                <form className="report-resolution" onSubmit={handleResolve} noValidate>
                    <fieldset className="report-decision">
                        <legend>Рішення</legend>
                        <label>
                            <input
                                type="radio"
                                name={`decision-${report.id}`}
                                checked={decision === 'RESOLVED'}
                                disabled={isBusy}
                                onChange={() => setDecision('RESOLVED')}
                            />
                            Підтвердити скаргу
                        </label>
                        <label>
                            <input
                                type="radio"
                                name={`decision-${report.id}`}
                                checked={decision === 'REJECTED'}
                                disabled={isBusy}
                                onChange={() => setDecision('REJECTED')}
                            />
                            Відхилити
                        </label>
                    </fieldset>

                    {decision === 'RESOLVED' && (
                        <div className="report-field">
                            <label className="report-field-label" htmlFor={`verdict-${report.id}`}>Санкція</label>
                            <select
                                id={`verdict-${report.id}`}
                                className="report-input"
                                value={verdict}
                                disabled={isBusy}
                                onChange={event => setVerdict(event.target.value as ReportAction)}
                            >
                                {sanctions.map(action => (
                                    <option key={action} value={action}>{reportActionLabels[action]}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div className="report-field">
                        <label className="report-field-label" htmlFor={`comment-${report.id}`}>Коментар</label>
                        <textarea
                            id={`comment-${report.id}`}
                            className="report-input report-textarea"
                            rows={3}
                            maxLength={COMMENT_MAX}
                            placeholder="Поясніть рішення — його побачить користувач"
                            value={comment}
                            disabled={isBusy}
                            onChange={event => setComment(event.target.value)}
                        />
                        <span className="report-field-hint">
                            {commentLength < COMMENT_MIN
                                ? `Щонайменше ${COMMENT_MIN} символів`
                                : `${comment.length} / ${COMMENT_MAX}`}
                        </span>
                    </div>

                    <div className="report-card-actions">
                        <button className="report-primary-button" type="submit" disabled={!canResolve}>
                            {isBusy
                                ? 'Збереження…'
                                : decision === 'RESOLVED' ? 'Підтвердити й застосувати' : 'Відхилити скаргу'}
                        </button>
                    </div>
                </form>
            )}

            <footer className="report-card-footer">
                <a className="report-evidence" href={report.evidenceUrl} target="_blank" rel="noopener noreferrer">
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                         strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/>
                        <path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>
                    </svg>
                    Доказ
                </a>

                <div className="report-card-actions">
                    {canModerate && report.status === 'PENDING' && (
                        <button
                            className="report-primary-button"
                            type="button"
                            disabled={isBusy}
                            onClick={handleStartReview}
                        >
                            {isBusy ? 'Зачекайте…' : 'Взяти до розгляду'}
                        </button>
                    )}

                    {canDelete && (confirmDelete ? (
                        <>
                            <button
                                className="report-secondary-button"
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDelete(false)}
                            >
                                Скасувати
                            </button>
                            <button className="report-delete-button" type="button" disabled={isBusy} onClick={handleDelete}>
                                {isBusy ? 'Видалення…' : 'Так, видалити'}
                            </button>
                        </>
                    ) : (
                        <button className="report-delete-button" type="button" onClick={() => setConfirmDelete(true)}>
                            Видалити
                        </button>
                    ))}
                </div>
            </footer>

            {error && <p className="report-error" role="alert">{error}</p>}
        </article>
    )
}

function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2)
        .map(part => part.charAt(0).toLocaleUpperCase('uk-UA')).join('')
}

function Person({name, caption}: { name: string; caption: string }) {
    return (
        <div className="report-person">
            <span className="report-avatar" aria-hidden="true">{initials(name)}</span>
            <div>
                <span>{caption}</span>
                <strong>{name}</strong>
            </div>
        </div>
    )
}