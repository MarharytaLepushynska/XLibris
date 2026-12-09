import {useEffect, useState} from 'react'
import {ApiError} from '../../api/client'
import {getAccountStatus, hasRole, hasUserRole, type AccountStatus, getCurrentUser} from '../auth/api'
import {getBooks, type Book} from './api'
import './Catalog.css'

type CatalogProps = {
    accessToken: string
    onLogout: () => void
    onUnauthorized: () => void
    onUsers: () => void
    onRequests: () => void
}

const statusLabels: Record<Book['status'], string> = {
    AVAILABLE: 'Вільна',
    BORROWED: 'Позичена',
    BLOCKED: 'Заблокована',
}

type StatusFilter = 'ALL' | Book['status']
const statusOrder: Book['status'][] = ['AVAILABLE', 'BORROWED', 'BLOCKED']

function chipClass(active: boolean) {
    return active ? 'filter-chip filter-chip-active' : 'filter-chip'
}

function BookCard({book}: { book: Book }) {
    return (
        <article className="book-card">
            <div className="book-card-top">

                <div className="catalog-book-cover" aria-hidden="true">
                    <span>{book.title}</span>
                </div>

                <div className="book-summary">
                    <h3 className="book-title">{book.title}</h3>

                    <p className={`catalog-book-status status-${book.status.toLowerCase()}`}>
                        <span className="status-dot" aria-hidden="true"/>
                        {statusLabels[book.status]}
                    </p>

                    <p className="catalog-book-description">
                        {book.description?.trim() || 'Опис відсутній.'}
                    </p>
                </div>
            </div>

            <dl className="book-details">
                <div>
                    <dt>Жанр</dt>
                    <dd><span className="genre-badge">{book.genreName ?? 'Не вказано'}</span></dd>
                </div>
                <div>
                    <dt>Автор</dt>
                    <dd>{book.authorName ?? 'Не вказано'}</dd>
                </div>
            </dl>
        </article>
    )
}

function CatalogSection({title, books, emptyText}: { title: string; books: Book[]; emptyText: string }) {
    return (
        <section className="catalog-section" aria-label={title}>
            <h2 className="catalog-section-title">{title}</h2>

            {books.length > 0 ? (
                <div className="book-grid">
                    {books.map(book => <BookCard key={book.id} book={book}/>)}
                </div>
            ) : (
                <p className="catalog-empty">{emptyText}</p>
            )}
        </section>
    )
}

export function Catalog({accessToken, onLogout, onUnauthorized, onUsers, onRequests}: CatalogProps) {
    const [books, setBooks] = useState<Book[] | null>(null)
    const [accountStatus, setAccountStatus] = useState<AccountStatus | null>(null)
    const [loadFailed, setLoadFailed] = useState(false)
    const [userId, setUserId] = useState<string | null>(null)

    const [query, setQuery] = useState('')
    const [genre, setGenre] = useState('ALL')
    const [status, setStatus] = useState<StatusFilter>('ALL')

    useEffect(() => {
        const controller = new AbortController()
        const {signal} = controller

        function handleError(error: unknown) {
            if (signal.aborted) return

            if (error instanceof ApiError && error.status === 401) {
                onUnauthorized()
                return
            }
            setLoadFailed(true)
        }

        void getBooks(accessToken, signal).then(result => {
            if (!signal.aborted) setBooks(result)
        }).catch(handleError)

        void getAccountStatus(accessToken, signal).then(account => {
            if (!signal.aborted) setAccountStatus(account.status)
        }).catch(handleError)

        void getCurrentUser(accessToken, signal).then(user => {
            if (!signal.aborted) setUserId(user.id)
        }).catch(error => {
            if (error instanceof ApiError && error.status === 401) onUnauthorized()
        })

        return () => controller.abort()
    }, [accessToken, onUnauthorized])

    const canCreate = accountStatus === 'ACTIVE' && hasUserRole(accessToken)
    const canViewUsers = accountStatus === 'ACTIVE' && (hasRole(accessToken, 'ADMIN') || hasRole(accessToken, 'MODERATOR'))

    const allBooks = books ?? []

    const genres = Array.from(
        new Set(allBooks.map(book => book.genreName).filter(Boolean) as string[])
    ).sort((a, b) => a.localeCompare(b, 'uk'))

    const search = query.trim().toLowerCase()
    const isFiltering = search !== '' || genre !== 'ALL' || status !== 'ALL'

    const visibleBooks = allBooks.filter(book => {
        if (status !== 'ALL' && book.status !== status) return false
        if (genre !== 'ALL' && book.genreName !== genre) return false
        if (search === '') return true

        return book.title.toLowerCase().includes(search)
            || (book.authorName ?? '').toLowerCase().includes(search)
    })

    function resetFilters() {
        setQuery('')
        setGenre('ALL')
        setStatus('ALL')
    }

    const myBooks = visibleBooks.filter(book => book.ownerId === userId)
    const otherBooks = visibleBooks.filter(book => book.ownerId !== userId)

    return (
        <div className="catalog-layout">
            <aside className="catalog-sidebar" aria-label="Навігація">
                <span className="catalog-logo">XLibris</span>

                <nav className="users-nav" aria-label="Розділи">
                    <span className="catalog-nav-current" aria-current="page">
                        Каталог
                    </span>
                    {canCreate && (
                        <button className="requests-nav-button" type="button" onClick={onRequests}>
                            Запити
                        </button>
                    )}

                    {canViewUsers && (
                        <button className="users-nav-link" type="button" onClick={onUsers}>
                            Користувачі
                        </button>
                    )}
                </nav>

                <button className="catalog-logout" type="button" onClick={onLogout}>
                    Вийти
                </button>
            </aside>

            <main className="catalog-main">
                <header className="catalog-heading">
                    <h1>Каталог книг</h1>
                    {canCreate && (
                        <button className="button catalog-add" type="button" disabled>
                            + Додати книгу
                        </button>
                    )}
                </header>

                {accountStatus === 'BLOCKED' && (
                    <p className="alert alert-error" role="status">
                        Ви заблоковані. Зверніться за поштою{' '}
                        <a href="mailto:xlibris@gmail.com">xlibris@gmail.com</a>.
                    </p>
                )}

                {loadFailed && (
                    <p className="alert alert-error" role="alert">
                        Не вдалося завантажити всі дані каталогу.
                    </p>
                )}

                {!loadFailed && books === null && <p role="status">Завантаження…</p>}

                {books && (
                    <>
                        <div className="catalog-search-field">
                            <svg className="catalog-search-icon" viewBox="0 0 24 24" fill="none"
                                 stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                                <circle cx="11" cy="11" r="7"/>
                                <path d="m20 20-3.6-3.6"/>
                            </svg>

                            <input
                                className="catalog-search"
                                type="search"
                                placeholder="Що шукаєте? напр.: Кундера, Ignorance"
                                aria-label="Пошук книг"
                                value={query}
                                onChange={event => setQuery(event.target.value)}
                            />
                        </div>

                        <div className="catalog-filters">
                            <div className="filter-row">
                                <span className="filter-label" id="filter-genre">Жанр</span>
                                <div className="chip-group" role="group" aria-labelledby="filter-genre">
                                    <button
                                        className={chipClass(genre === 'ALL')}
                                        type="button"
                                        aria-pressed={genre === 'ALL'}
                                        onClick={() => setGenre('ALL')}
                                    >
                                        Усі
                                    </button>

                                    {genres.map(name => (
                                        <button
                                            key={name}
                                            className={chipClass(genre === name)}
                                            type="button"
                                            aria-pressed={genre === name}
                                            onClick={() => setGenre(name)}
                                        >
                                            {name}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="filter-row">
                                <span className="filter-label" id="filter-status">Статус</span>
                                <div className="chip-group" role="group" aria-labelledby="filter-status">
                                    <button
                                        className={chipClass(status === 'ALL')}
                                        type="button"
                                        aria-pressed={status === 'ALL'}
                                        onClick={() => setStatus('ALL')}
                                    >
                                        Усі
                                    </button>

                                    {statusOrder.map(value => (
                                        <button
                                            key={value}
                                            className={chipClass(status === value)}
                                            type="button"
                                            aria-pressed={status === value}
                                            onClick={() => setStatus(value)}
                                        >
                                            <span className={`chip-dot status-${value.toLowerCase()}`} aria-hidden="true"/>
                                            {statusLabels[value]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>

                        <div className="catalog-results">
                            <p className="catalog-count" role="status">
                                Знайдено книг: <strong>{visibleBooks.length}</strong>
                            </p>

                            {isFiltering && (
                                <button className="catalog-reset" type="button" onClick={resetFilters}>
                                    Скинути фільтри
                                </button>
                            )}
                        </div>

                        <CatalogSection
                            title="Мої книги"
                            books={myBooks}
                            emptyText={isFiltering
                                ? 'Серед ваших книг нічого не знайдено.'
                                : 'Ви ще не додали жодної книги.'}
                        />
                        <CatalogSection
                            title="Інші книги"
                            books={otherBooks}
                            emptyText={isFiltering
                                ? 'За цими умовами нічого не знайдено.'
                                : 'Інших книг поки немає.'}
                        />
                    </>
                )}
            </main>
        </div>
    )
}
