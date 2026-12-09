import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { login, register, type Session } from './api'
import './Account.css'

type AccountProps = {
  onLogin: (session: Session) => void
  sessionNotice: string
}

export function Account({ onLogin, sessionNotice }: AccountProps) {
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    setNotice('')
    setPending(true)

    try {
      const session = await login(
        String(fields.get('email')).trim(),
        String(fields.get('password')),
      )
      form.reset()
      onLogin(session)
    } catch (error) {
      setNotice(error instanceof ApiError && error.status === 401
        ? 'Перевірте електронну пошту й пароль.'
        : 'Не вдалося увійти. Спробуйте ще раз.')
    } finally {
      setPending(false)
    }
  }

  async function signUp(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending) return

    const fields = new FormData(event.currentTarget)
    const read = (name: string) => String(fields.get(name) ?? '').trim()
    const email = read('email')
    const password = String(fields.get('password') ?? '')
    const passwordConfirmation = String(fields.get('passwordConfirmation') ?? '')

    setNotice('')

    if (password !== passwordConfirmation) {
      setNotice('Паролі не збігаються.')
      return
    }

    setPending(true)

    try {
      await register({
        name: read('name'),
        city: read('city'),
        email,
        phone: read('phone'),
        password,
      })

      setRegisteredEmail(email)
      setIsRegistering(false)
    } catch (error) {
      if (error instanceof ApiError && error.status === 400) {
        setNotice('Перевірте введені дані, зокрема email, телефон і пароль.')
      } else if (error instanceof ApiError && error.status === 409) {
        setNotice('Акаунт із такими даними вже існує.')
      } else {
        setNotice('Не вдалося створити акаунт. Спробуйте ще раз.')
      }
    } finally {
      setPending(false)
    }
  }

  const message = notice || (!isRegistering && !registeredEmail ? sessionNotice : '')

  return (
    <main className="login-page">
      <section className="login-container" aria-labelledby="auth-title">
        <div className="login-bookmark" aria-hidden="true" />

        <header className="login-header">
          <span className="login-logo">XLibris</span>
          <h1 id="auth-title" className="login-title">
            {isRegistering ? 'Створити акаунт' : 'З поверненням'}
          </h1>
        </header>

        {message && <p className="alert alert-error" role="alert">{message}</p>}
        {!isRegistering && registeredEmail && (
          <p className="alert registration-success" role="status">
            Акаунт створено. Тепер можете увійти.
          </p>
        )}

        <form
          key={isRegistering ? 'register' : 'login'}
          className="login-form"
          onSubmit={isRegistering ? signUp : signIn}
        >
          {isRegistering && (
            <>
              <label className="form-group">
                Ім’я та прізвище
                <input className="form-input" name="name"
                  autoComplete="name" maxLength={255} required />
              </label>

              <label className="form-group">
                Місто
                <input className="form-input" name="city"
                  autoComplete="address-level2" maxLength={70} required />
              </label>

              <label className="form-group">
                Телефон
                <input className="form-input" name="phone" type="tel"
                  autoComplete="tel" placeholder="+380501234567"
                  pattern="[+]380[0-9]{9}" required />
              </label>
            </>
          )}

          <label className="form-group">
            Електронна пошта
            <input className="form-input" name="email" type="email"
              autoComplete="username" maxLength={255}
              defaultValue={isRegistering ? '' : registeredEmail} required />
          </label>

          <label className="form-group">
            Пароль
            <input className="form-input" name="password" type="password"
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              minLength={isRegistering ? 8 : undefined} required />
          </label>

          {isRegistering && (
            <label className="form-group">
              Повторіть пароль
              <input className="form-input" name="passwordConfirmation" type="password"
                autoComplete="new-password" minLength={8} required />
            </label>
          )}

          <button className="button" type="submit" disabled={pending}>
            {isRegistering
              ? (pending ? 'Створення…' : 'Зареєструватися')
              : (pending ? 'Вхід…' : 'Увійти')}
          </button>
        </form>

<button
  className="auth-switch"
  type="button"
  disabled={pending}
  onClick={() => {
    setNotice('')
    setRegisteredEmail('')
    setIsRegistering(!isRegistering)
  }}
>
  {isRegistering ? 'Повернутися до входу' : 'Створити акаунт'}
</button>
      </section>
    </main>
  )
}
