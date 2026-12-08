import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { login, type Session } from './api'
import './Account.css'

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
  <main className="login-page">
    <section className="login-container" aria-labelledby="auth-title">
      <div className="login-bookmark" aria-hidden="true" />

      <header className="login-header">
        <span className="login-logo">XLibris</span>
        <h1 id="auth-title" className="login-title">
          {session ? 'Обліковий запис' : 'З поверненням'}
        </h1>
      </header>

      {notice && <p className="alert alert-error" role="alert">{notice}</p>}

      {session ? (
        <button className="button" type="button" onClick={() => setSession(null)}>
          Вийти
        </button>
      ) : (
        <form className="login-form" onSubmit={signIn}>
          <div className="form-group">
            <label htmlFor="login-email">Електронна пошта</label>
            <input
              className="form-input"
              id="login-email"
              name="email"
              type="email"
              autoComplete="username"
              placeholder="user@xlibris.com"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Пароль</label>
            <input
              className="form-input"
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />
          </div>

          <button className="button" type="submit" disabled={pending}>
            {pending ? 'Вхід…' : 'Увійти'}
          </button>
        </form>
      )}
    </section>
  </main>
)
}
