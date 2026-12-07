import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { login, type Session } from './api'

export function Account() {
  const [session, setSession] = useState<Session | null>(null)
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => {
      setSession(null)
      setNotice('Сесія завершилася. Увійдіть знову.')
    }, session.expiresIn * 1000)
    return () => window.clearTimeout(timer)
  }, [session])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setNotice('')
    setPending(true)

    try {
      setSession(await login(String(fields.get('email')).trim(), String(fields.get('password'))))
      form.reset()
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 401
        ? 'Перевірте електронну пошту й пароль.'
        : 'Не вдалося увійти. Спробуйте ще раз.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section aria-labelledby="auth-title">
      <h2 id="auth-title">Обліковий запис</h2>
      {session ? (
        <button type="button" onClick={() => setSession(null)}>Вийти</button>
      ) : (
        <form onSubmit={signIn}>
          <label>Електронна пошта <input name="email" type="email" autoComplete="username" required /></label>
          <label>Пароль <input name="password" type="password" autoComplete="current-password" required /></label>
          <button disabled={pending}>{pending ? 'Вхід…' : 'Увійти'}</button>
        </form>
      )}
      {notice && <p role="alert">{notice}</p>}
    </section>
  )
}
