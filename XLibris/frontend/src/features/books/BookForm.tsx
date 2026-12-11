import {useEffect, useRef, useState, type ChangeEvent, type SyntheticEvent} from 'react'
import {ApiError} from '../../api/client'
import {
    createAuthor,
    createBook,
    createGenre,
    getAuthors,
    getGenres,
    recognizeBook,
    updateBook,
    type Book,
    type BookPayload,
    type NamedEntity, deleteBook,
} from './api'
import './BookForm.css'

type BookFormProps = {
    accessToken: string
    userId: string
    book: Book | null
    onClose: () => void
    onSaved: () => void
    onDeleted: () => void
}

export function BookForm({accessToken, userId, book, onClose, onSaved, onDeleted}: BookFormProps) {
    const isEdit = book !== null

    const [title, setTitle] = useState(book?.title ?? '')
    const [authorName, setAuthorName] = useState(book?.authorName ?? '')
    const [genreId, setGenreId] = useState('')
    const [newGenreName, setNewGenreName] = useState('')
    const [description, setDescription] = useState(book?.description ?? '')

    const [genres, setGenres] = useState<NamedEntity[]>([])
    const [authors, setAuthors] = useState<NamedEntity[]>([])

    const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
    const [formError, setFormError] = useState<string | null>(null)
    const [isSaving, setSaving] = useState(false)
    const [confirmDelete, setConfirmDelete] = useState(false)
    const [isDeleting, setDeleting] = useState(false)

    const [aiMessage, setAiMessage] = useState<string | null>(null)
    const [isRecognizing, setRecognizing] = useState(false)
    const fileInput = useRef<HTMLInputElement>(null)

    useEffect(() => {
        function handleKey(event: KeyboardEvent) {
            if (event.key === 'Escape') onClose()
        }

        document.addEventListener('keydown', handleKey)
        return () => document.removeEventListener('keydown', handleKey)
    }, [onClose])

    useEffect(() => {
        const controller = new AbortController()

        void Promise.all([
            getGenres(accessToken, controller.signal),
            getAuthors(accessToken, controller.signal),
        ]).then(([loadedGenres, loadedAuthors]) => {
            if (controller.signal.aborted) return

            setGenres(loadedGenres)
            setAuthors(loadedAuthors)

            if (book?.genreName) {
                const match = loadedGenres.find(item => item.name === book.genreName)
                if (match) setGenreId(match.id)
            }
        }).catch(() => {
            // без довідників форма лишається робочою: жанр і автора можна ввести текстом
        })

        return () => controller.abort()
    }, [accessToken, book])

    function validate() {
        const errors: Record<string, string> = {}

        if (title.trim() === '') errors.title = 'Вкажіть назву книги.'
        else if (title.trim().length > 100) errors.title = 'Назва не довша за 100 символів.'

        if (description.trim() === '') errors.description = 'Додайте опис книги.'
        else if (description.trim().length > 2000) errors.description = 'Опис не довший за 2000 символів.'

        if (authorName.trim().length > 255) errors.authorName = 'Імʼя автора не довше за 255 символів.'
        if (newGenreName.trim().length > 50) errors.newGenreName = 'Назва жанру не довша за 50 символів.'

        return errors
    }

    async function resolveAuthorId(): Promise<string | null> {
        const name = authorName.trim()
        if (name === '') return null

        const existing = authors.find(item => item.name.toLowerCase() === name.toLowerCase())
        if (existing) return existing.id

        const created = await createAuthor(accessToken, name)
        return created.id
    }

    async function resolveGenreId(): Promise<string | null> {
        const name = newGenreName.trim()
        if (name === '') return genreId === '' ? null : genreId

        const existing = genres.find(item => item.name.toLowerCase() === name.toLowerCase())
        if (existing) return existing.id

        const created = await createGenre(accessToken, name)
        return created.id
    }

    async function handleSubmit(event: SyntheticEvent<HTMLFormElement>) {
        event.preventDefault()

        const errors = validate()
        setFieldErrors(errors)
        if (Object.keys(errors).length > 0) return

        setSaving(true)
        setFormError(null)

        try {
            const payload: BookPayload = {
                id: book?.id ?? null,
                title: title.trim(),
                description: description.trim(),
                photoURL: null,
                ownerId: book?.ownerId ?? userId,
                authorId: await resolveAuthorId(),
                genreId: await resolveGenreId(),
            }

            if (book) await updateBook(accessToken, book.id, payload)
            else await createBook(accessToken, payload)

            onSaved()
        } catch (error) {
            setFormError(error instanceof ApiError ? error.message : 'Не вдалося зберегти книгу.')
        } finally {
            setSaving(false)
        }
    }

    async function handleDelete() {
        if (!book) return

        setDeleting(true)
        setFormError(null)

        try {
            await deleteBook(accessToken, book.id)
            onDeleted()
        } catch (error) {
            setConfirmDelete(false)
            setFormError(
                error instanceof ApiError && error.status === 409
                    ? 'Цю книгу не можна видалити: з нею вже пов’язані запити або позики.'
                    : error instanceof ApiError ? error.message : 'Не вдалося видалити книгу.',
            )
        } finally {
            setDeleting(false)
        }
    }

    async function handleCover(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        event.target.value = ''
        if (!file) return

        setRecognizing(true)
        setAiMessage('Розпізнаємо обкладинку…')

        try {
            const suggestion = await recognizeBook(accessToken, file)

            if (suggestion.title) setTitle(suggestion.title)
            if (suggestion.authorName) setAuthorName(suggestion.authorName)

            if (suggestion.genreId) {
                setGenreId(suggestion.genreId)
                setNewGenreName('')
            } else if (suggestion.genreName) {
                setNewGenreName(suggestion.genreName)
            }

            setAiMessage('Дані з обкладинки підставлено. Перевірте їх і додайте опис.')
        } catch (error) {
            setAiMessage(error instanceof ApiError ? error.message : 'Не вдалося розпізнати обкладинку.')
        } finally {
            setRecognizing(false)
        }
    }

    return (
        <div className="modal-backdrop" onClick={onClose}>
            <div
                className="modal"
                role="dialog"
                aria-modal="true"
                aria-labelledby="book-form-title"
                onClick={event => event.stopPropagation()}
            >
                <h2 className="modal-title" id="book-form-title">
                    {isEdit ? 'Редагувати книгу' : 'Додати книгу'}
                </h2>

                <form onSubmit={handleSubmit} noValidate>
                    <div className="form-group">
                        <div className="form-label-row">
                            <label htmlFor="book-title">Назва *</label>

                            <button
                                className="ai-button"
                                type="button"
                                disabled={isRecognizing}
                                onClick={() => fileInput.current?.click()}
                            >
                                <span aria-hidden="true">✦</span>
                                {isRecognizing ? 'Розпізнаємо…' : 'Розпізнати обкладинку'}
                            </button>
                        </div>

                        <input
                            id="book-title"
                            className="form-input"
                            type="text"
                            maxLength={100}
                            placeholder="Назва книги"
                            value={title}
                            onChange={event => setTitle(event.target.value)}
                        />

                        <input
                            ref={fileInput}
                            type="file"
                            accept="image/jpeg,image/png"
                            hidden
                            onChange={handleCover}
                        />

                        {fieldErrors.title && <p className="field-error">{fieldErrors.title}</p>}
                        {aiMessage && <p className="field-error" role="status">{aiMessage}</p>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="book-author">Автор</label>

                        <input
                            id="book-author"
                            className="form-input"
                            type="text"
                            list="book-authors"
                            maxLength={255}
                            placeholder="Ім&#x02BC;я автора"
                            value={authorName}
                            onChange={event => setAuthorName(event.target.value)}
                        />

                        <datalist id="book-authors">
                            {authors.map(author => <option key={author.id} value={author.name}/>)}
                        </datalist>

                        <p className="field-hint">Якщо такого автора ще немає, його буде створено.</p>
                        {fieldErrors.authorName && <p className="field-error">{fieldErrors.authorName}</p>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="book-genre">Жанр</label>

                        <select
                            id="book-genre"
                            className="form-input"
                            value={genreId}
                            disabled={newGenreName.trim() !== ''}
                            onChange={event => setGenreId(event.target.value)}
                        >
                            <option value="">Не обрано</option>
                            {genres.map(genre => (
                                <option key={genre.id} value={genre.id}>{genre.name}</option>
                            ))}
                        </select>
                    </div>

                    <div className="form-group">
                        <label htmlFor="book-new-genre">Або новий жанр</label>

                        <input
                            id="book-new-genre"
                            className="form-input"
                            type="text"
                            maxLength={50}
                            placeholder="Назва нового жанру"
                            value={newGenreName}
                            onChange={event => setNewGenreName(event.target.value)}
                        />

                        <p className="field-hint">Заповнене поле має перевагу над списком вище.</p>
                        {fieldErrors.newGenreName && <p className="field-error">{fieldErrors.newGenreName}</p>}
                    </div>

                    <div className="form-group">
                        <label htmlFor="book-description">Опис *</label>

                        <textarea
                            id="book-description"
                            className="form-input form-textarea"
                            rows={5}
                            maxLength={2000}
                            placeholder="Про що ця книга"
                            value={description}
                            onChange={event => setDescription(event.target.value)}
                        />

                        {fieldErrors.description && <p className="field-error">{fieldErrors.description}</p>}
                    </div>

                    {formError && <p className="alert alert-error" role="alert">{formError}</p>}

                    <div className="form-actions">
                        {confirmDelete ? (
                            <>
                                <span className="form-delete-question">Видалити книгу назавжди?</span>
                                <button
                                    className="form-cancel"
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDelete(false)}
                                >
                                    Ні, залишити
                                </button>
                                <button
                                    className="form-delete form-delete-confirm"
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => void handleDelete()}
                                >
                                    {isDeleting ? 'Видаляємо…' : 'Так, видалити'}
                                </button>
                            </>
                        ) : (
                            <>
                                {isEdit && (
                                    <button className="form-delete" type="button"
                                            onClick={() => setConfirmDelete(true)}>
                                        Видалити книгу
                                    </button>
                                )}

                                <button className="form-cancel" type="button" onClick={onClose}>
                                    Скасувати
                                </button>

                                <button className="button form-save" type="submit" disabled={isSaving}>
                                    {isSaving ? 'Зберігаємо…' : isEdit ? 'Зберегти' : 'Додати книгу'}
                                </button>
                            </>
                        )}
                    </div>
                </form>
            </div>
        </div>
    )
}