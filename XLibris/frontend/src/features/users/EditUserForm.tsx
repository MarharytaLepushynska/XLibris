import { useRef, useState, type FormEvent, useEffect} from 'react'
import { ApiError } from '../../api/client'
import type { Role } from '../auth/api'
import { updateUserAsAdmin, type ModerationUser } from './api'

type Props = {
  user: ModerationUser
  accessToken: string
  onSaved: (user: ModerationUser) => void
  onCancel: () => void
  onUnauthorized: () => void
}

export function EditUserForm({
  user, accessToken, onSaved, onCancel, onUnauthorized,
}: Props) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState('')
  const nameInput = useRef<HTMLInputElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)

    useEffect(() => {
        const dialog = dialogRef.current
        if (!dialog) return

        dialog.showModal()
        return () => dialog.close()
    }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '').trim()
    const photoURL = read('photoURL')

    const data = {
      id: user.id,
      name: read('name'),
      city: read('city'),
      photoURL: photoURL || null,
      email: read('email'),
      phone: read('phone'),
      role: read('role') as Role,
      ownerRating: Number(read('ownerRating')),
      borrowerRating: Number(read('borrowerRating')),
      successfulOwnerLoans: Number(read('successfulOwnerLoans')),
      successfulBorrowerLoans: Number(read('successfulBorrowerLoans')),
      overdueReturnsCount: Number(read('overdueReturnsCount')),
    }

    setError('')
    setPending(true)

    try {
      const saved = await updateUserAsAdmin(accessToken, data)
      onSaved({ ...user, ...saved, email: data.email, phone: data.phone })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized()
        return
      }

      setError(error instanceof ApiError && error.status === 403
        ? 'У вас немає дозволу редагувати цього користувача.'
        : error instanceof ApiError && error.status === 400
          ? 'Перевірте введені дані, зокрема email і номер телефону.'
          : 'Не вдалося зберегти зміни. Спробуйте ще раз.')
    } finally {
      setPending(false)
    }
  }

  return (
    <dialog
        ref={dialogRef}
        className="user-edit-dialog"
        aria-labelledby="user-edit-title"
        onCancel={event => {
            event.preventDefault()
            if (!pending) onCancel()
        }}
    >
      <h2 id="user-edit-title">Редагувати користувача</h2>
      {error && <p className="alert alert-error" role="alert">{error}</p>}

      <form onSubmit={submit}>
        <div className="user-edit-grid">
          <label className="form-group">
            Ім’я
            <input className="form-input" name="name" ref={nameInput}
              defaultValue={user.name} maxLength={255} required />
          </label>

          <label className="form-group">
            Місто
            <input className="form-input" name="city"
              defaultValue={user.city} maxLength={70} required />
          </label>

          <label className="form-group">
            Email
            <input className="form-input" name="email" type="email"
              defaultValue={user.email} maxLength={255} required />
          </label>

          <label className="form-group">
            Телефон
            <input className="form-input" name="phone" type="tel"
              defaultValue={user.phone ?? ''}
              pattern="[+]380[0-9]{9}" placeholder="+380501234567" required />
          </label>

          <label className="form-group">
            Посилання на фото
            <input className="form-input" name="photoURL"
              defaultValue={user.photoURL ?? ''} />
          </label>

          <label className="form-group">
            Роль
            <select className="form-input" name="role" defaultValue={user.role}>
              <option value="USER">Користувач</option>
              <option value="MODERATOR">Модератор</option>
              <option value="ADMIN">Адміністратор</option>
            </select>
          </label>

          <label className="form-group">
            Рейтинг як власника
            <input className="form-input" name="ownerRating" type="number"
              step="any" defaultValue={user.ownerRating ?? ''} required />
          </label>

          <label className="form-group">
            Рейтинг як орендаря
            <input className="form-input" name="borrowerRating" type="number"
              step="any" defaultValue={user.borrowerRating ?? ''} required />
          </label>

          <label className="form-group">
            Успішних позик як власник
            <input className="form-input" name="successfulOwnerLoans" type="number"
              min={0} defaultValue={user.successfulOwnerLoans} required />
          </label>

          <label className="form-group">
            Успішних позик як орендар
            <input className="form-input" name="successfulBorrowerLoans" type="number"
              min={0} defaultValue={user.successfulBorrowerLoans} required />
          </label>

          <label className="form-group">
            Прострочених повернень
            <input className="form-input" name="overdueReturnsCount" type="number"
              min={0} defaultValue={user.overdueReturnsCount} required />
          </label>
        </div>

        <div className="user-edit-actions">
          <button className="user-edit-button" type="button"
            onClick={onCancel} disabled={pending}>
            Скасувати
          </button>
          <button className="button" type="submit" disabled={pending}>
            {pending ? 'Збереження…' : 'Зберегти зміни'}
          </button>
        </div>
      </form>
    </dialog>
  )
}