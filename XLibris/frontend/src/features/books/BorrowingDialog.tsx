import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { createBookRequest } from '../requests/api'
import { getBookOwner, type Book, type BookOwner } from './api'

type Props = {
  book: Book
  accessToken: string
  requesterId: string
  onClose: () => void
  onCreated: () => void
  onUnauthorized: () => void
}

export function BorrowDialog({
  book, accessToken, requesterId, onClose, onCreated, onUnauthorized,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const [owner, setOwner] = useState<BookOwner | null>(null)
  const [ownerFailed, setOwnerFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    setOwner(null)
    setOwnerFailed(false)

    void getBookOwner(accessToken, book.ownerId, signal)
      .then(result => {
        if (!signal.aborted) setOwner(result)
      })
      .catch((error: unknown) => {
        if (signal.aborted) return

        if (error instanceof ApiError && error.status === 401) {
          onUnauthorized()
          return
        }

        setOwnerFailed(true)
      })

    return () => controller.abort()
  }, [accessToken, book.ownerId, onUnauthorized])

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    dialog.showModal()
    return () => dialog.close()
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const data = new FormData(event.currentTarget)
    const days = Number(data.get('days'))

    if (!Number.isInteger(days) || days < 1 || days > 360) {
      setError('Вкажіть цілу кількість днів від 1 до 360.')
      return
    }

    setError('')
    setPending(true)

    try {
      await createBookRequest(accessToken, book.id, requesterId, days)
      onCreated()
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized()
        return
      }

      if (error instanceof ApiError && error.status === 409) {
        setError('У вас уже є відкритий запит на цю книгу.')
      } else if (error instanceof ApiError && error.status === 403) {
        setError('Ваш акаунт не може надіслати запит.')
      } else if (error instanceof ApiError && error.status === 422) {
        setError('На цю книгу зараз не можна надіслати запит.')
      } else {
        setError('Не вдалося надіслати запит. Спробуйте ще раз.')
      }
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="borrow-dialog"
      aria-labelledby="borrow-title"
      onCancel={event => {
        event.preventDefault()
        if (!pending) onClose()
      }}
    >
      <h2 id="borrow-title">Позичити книгу</h2>
      <p className="borrow-book-title">{book.title}</p>

      <section className="borrow-owner" aria-labelledby="borrow-owner-title">
        <h3 id="borrow-owner-title">Власник книги</h3>
        <strong>{owner?.name ?? book.ownerName}</strong>

        {owner && (
          <p>
            {owner.city?.trim() || 'Місто не вказано'}
            {' · '}
            Рейтинг власника {owner.ownerRating?.toFixed(1) ?? '—'}
          </p>
        )}

        {!owner && !ownerFailed && <p role="status">Завантажуємо дані власника…</p>}
        {ownerFailed && <p role="status">Місто й рейтинг зараз недоступні.</p>}
      </section>

      {error && <p className="alert alert-error" role="alert">{error}</p>}

      <form onSubmit={submit}>
        <label className="form-group">
          На скільки днів?
          <input
            autoFocus
            className="form-input"
            name="days"
            type="number"
            min={1}
            max={360}
            step={1}
            defaultValue={14}
            required
            disabled={pending}
          />
        </label>

        <div className="borrow-dialog-actions">
          <button className="book-edit" type="button" disabled={pending} onClick={onClose}>
            Скасувати
          </button>
          <button className="book-borrow" type="submit" disabled={pending}>
            {pending ? 'Надсилаємо…' : 'Надіслати запит'}
          </button>
        </div>
      </form>
    </dialog>
  )
}