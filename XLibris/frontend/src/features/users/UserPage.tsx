import {useEffect, useState} from 'react'
import {ApiError} from '../../api/client'
import {hasRole, type Role} from '../auth/api'
import {
    getModerationUsers,
    updateAccountStatus,
    type ModerationUser,
} from './api'
import './UsersPage.css'

type Filter = 'ALL' | Role | 'BLOCKED'

const filters: { value: Filter; label: string }[] = [
    {value: 'ALL', label: 'Усі'},
    {value: 'USER', label: 'Користувачі'},
    {value: 'MODERATOR', label: 'Модератори'},
    {value: 'ADMIN', label: 'Адміністратори'},
    {value: 'BLOCKED', label: 'Заблоковані'},
]

const roleLabels: Record<Role, string> = {
    USER: 'Користувач',
    MODERATOR: 'Модератор',
    ADMIN: 'Адміністратор',
}

const registrationDate = new Intl.DateTimeFormat('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
})

type Props = {
    accessToken: string
    onUnauthorized: () => void
}

function initials(name: string) {
    return name.trim().split(/\s+/).slice(0, 2)
        .map(part => part.charAt(0).toLocaleUpperCase('uk-UA'))
        .join('')
}

export function UsersPage({accessToken, onUnauthorized}: Props) {
    const [users, setUsers] = useState<ModerationUser[] | null>(null)
    const [query, setQuery] = useState('')
    const [filter, setFilter] = useState<Filter>('ALL')
    const [pendingId, setPendingId] = useState<string | null>(null)
    const [loadError, setLoadError] = useState('')
    const [actionError, setActionError] = useState('')
    const [announcement, setAnnouncement] = useState('')

    const isAdmin = hasRole(accessToken, 'ADMIN')

    useEffect(() => {
        if (!announcement) return

        const timer = window.setTimeout(() => setAnnouncement(''), 4000)
        return () => window.clearTimeout(timer)
    }, [announcement])

    useEffect(() => {
        const controller = new AbortController()

        void getModerationUsers(accessToken, controller.signal)
            .then(result => {
                if (!controller.signal.aborted) setUsers(result)
            })
            .catch((error: unknown) => {
                if (controller.signal.aborted) return

                if (error instanceof ApiError && error.status === 401) {
                    onUnauthorized()
                    return
                }

                setLoadError(
                    error instanceof ApiError && error.status === 403
                        ? 'Ця сторінка недоступна для вашого акаунта.'
                        : 'Не вдалося завантажити користувачів.',
                )
            })

        return () => controller.abort()
    }, [accessToken, onUnauthorized])

    const search = query.trim().toLocaleLowerCase('uk-UA')

    const visibleUsers = (users ?? []).filter(user => {
        const matchesFilter = filter === 'ALL'
            || (filter === 'BLOCKED'
                ? user.accountStatus === 'BLOCKED'
                : user.role === filter)

        const matchesSearch = [user.name, user.email].some(value =>
            value.toLocaleLowerCase('uk-UA').includes(search),
        )

        return matchesFilter && matchesSearch
    })

    async function toggleStatus(user: ModerationUser) {
        if (pendingId !== null) return

        const targetStatus =
            user.accountStatus === 'BLOCKED' ? 'ACTIVE' : 'BLOCKED'

        setPendingId(user.id)
        setActionError('')
        setAnnouncement('')

        try {
            const result = await updateAccountStatus(
                accessToken,
                user.id,
                targetStatus,
            )

            setUsers(current => current?.map(item =>
                item.id === user.id
                    ? {...item, accountStatus: result.status}
                    : item,
            ) ?? null)

            setAnnouncement(
                result.status === 'BLOCKED'
                    ? `Акаунт «${user.name}» заблоковано.`
                    : `Акаунт «${user.name}» розблоковано.`,
            )
        } catch (error) {
            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
                return
            }

            setActionError(
                error instanceof ApiError && error.status === 403
                    ? 'У вас немає дозволу змінити статус цього акаунта.'
                    : 'Не вдалося змінити статус. Спробуйте ще раз.',
            )
        } finally {
            setPendingId(null)
        }
    }

    return (
        <main className="catalog-main">
            <header className="catalog-heading">
                <h1>Користувачі</h1>
                {users && (
                    <span className="users-count">
            Знайдено: {visibleUsers.length}
          </span>
                )}
            </header>

            <input
                className="form-input users-search"
                type="search"
                aria-label="Пошук за іменем або email"
                placeholder="Пошук за іменем або email"
                value={query}
                onChange={event => setQuery(event.target.value)}
            />

            <div className="users-filters" role="group" aria-label="Фільтри користувачів">
                {filters.map(option => (
                    <button
                        className="users-filter"
                        type="button"
                        key={option.value}
                        aria-pressed={filter === option.value}
                        onClick={() => setFilter(option.value)}
                    >
                        {option.label}
                    </button>
                ))}
            </div>

            {loadError && (
                <p className="alert alert-error" role="alert">{loadError}</p>
            )}

            {actionError && (
                <p className="alert alert-error" role="alert">{actionError}</p>
            )}

            {!users && !loadError && <p role="status">Завантаження…</p>}

            {users && visibleUsers.length === 0 && (
                <p>Користувачів не знайдено.</p>
            )}

            <section className="users-grid" aria-label="Список користувачів">
                {visibleUsers.map(user => {
                    const blocked = user.accountStatus === 'BLOCKED'
                    const canChangeStatus = user.role === 'USER'
                        || (isAdmin && user.role === 'MODERATOR')

                    return (
                        <article
                            className="user-card"
                            data-blocked={blocked}
                            key={user.id}
                        >
                            <header className="user-card-header">
               <span className="user-avatar">
                    {user.photoURL ? (
                    <img
                        src={user.photoURL}
                        alt={`Аватарка ${user.name}`}
                        onError={event => {
                        event.currentTarget.style.display = 'none'
                        }}
                    />
                    ) : (
                    initials(user.name)
                    )}
               </span>

                                <div>
                                    <h2>{user.name}</h2>
                                    <span
                                        className="user-badge"
                                        data-role={blocked ? 'BLOCKED' : user.role}
                                    >
                    {blocked ? 'Заблоковано' : roleLabels[user.role]}
                  </span>
                                </div>
                            </header>

                            <div className="user-contact">
                                <p>{user.email}</p>
                                {user.phone && <p>{user.phone}</p>}
                                <p className="user-muted">
                                    {user.city} · з{' '}
                                    {registrationDate.format(new Date(user.registrationDate))}
                                </p>
                            </div>

                            <dl className="user-stats">
                                <div>
                                    <dt>Як власник</dt>
                                    <dd>{user.ownerRating?.toFixed(1) ?? '—'}</dd>
                                    <small>Обмінів: {user.successfulOwnerLoans}</small>
                                </div>

                                <div>
                                    <dt>Як орендар</dt>
                                    <dd>{user.borrowerRating?.toFixed(1) ?? '—'}</dd>
                                    <small>Обмінів: {user.successfulBorrowerLoans}</small>
                                </div>

                                <div>
                                    <dt>Прострочень</dt>
                                    <dd className={user.overdueReturnsCount > 0 ? 'user-overdue' : undefined}>
                                        {user.overdueReturnsCount}
                                    </dd>
                                    <small>повернень</small>
                                </div>
                            </dl>

                            {canChangeStatus && (
                                <button
                                    className="user-status-button"
                                    type="button"
                                    disabled={pendingId !== null}
                                    onClick={() => void toggleStatus(user)}
                                >
                                    {pendingId === user.id
                                        ? 'Збереження…'
                                        : blocked ? 'Розблокувати' : 'Заблокувати'}
                                </button>
                            )}
                        </article>
                    )
                })}
            </section>

            <div className="users-toast-region" role="status" aria-atomic="true">
                {announcement && (
                    <div className="users-toast">{announcement}</div>
                )}
            </div>
        </main>
    )
}
