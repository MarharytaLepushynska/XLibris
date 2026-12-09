
import { useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import { login, register, type Session } from './api'
import './Account.css'

type AccountProps = {
  onLogin: (session: Session) => void
  sessionNotice: string
}

function EyeIcon({ visible }: { visible: boolean }) {
  return (
      <svg
          viewBox="0 0 24 24"
          width="21"
          height="21"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
      >
        {visible ? (
            <>
              <path d="M3 3l18 18" />
              <path d="M10.6 10.6a2 2 0 002.8 2.8" />
              <path d="M9.9 5.2A11 11 0 0121 12a11.8 11.8 0 01-4.1 4.8" />
              <path d="M6.2 6.2A12 12 0 003 12s3.3 7 9 7a9.7 9.7 0 004-.9" />
            </>
        ) : (
            <>
              <path d="M2 12s3.3-7 10-7 10 7 10 7-3.3 7-10 7S2 12 2 12z" />
              <circle cx="12" cy="12" r="3" />
            </>
        )}
      </svg>
  )
}

export function Account({ onLogin, sessionNotice }: AccountProps) {
  const [pending, setPending] = useState(false)
  const [notice, setNotice] = useState('')
  const [isRegistering, setIsRegistering] = useState(false)
  const [registeredEmail, setRegisteredEmail] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmation, setShowConfirmation] = useState(false)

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
      setNotice(
          error instanceof ApiError && error.status === 401
              ? 'Перевірте електронну пошту й пароль.'
              : 'Не вдалося увійти. Спробуйте ще раз.',
      )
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
    const passwordConfirmation = String(
        fields.get('passwordConfirmation') ?? '',
    )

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

  const message =
      notice || (!isRegistering && !registeredEmail ? sessionNotice : '')

  return (
      <main className="login-page">
        <section
            className={`login-container ${isRegistering ? 'login-container-register' : ''}`}
            aria-labelledby="auth-title"
        >
          <div className="login-bookmark" aria-hidden="true" />

          <header className="login-header">
            <span className="login-logo">XLibris</span>

            <h1 id="auth-title" className="login-title">
              {isRegistering ? 'Створити акаунт' : 'З поверненням'}
            </h1>
          </header>

          {message && (
              <p className="alert alert-error" role="alert">
                {message}
              </p>
          )}

          {!isRegistering && registeredEmail && (
              <p className="alert alert-success" role="status">
                Акаунт створено. Тепер можете увійти.
              </p>
          )}

          <form
              key={isRegistering ? 'register' : 'login'}
              className={`login-form ${isRegistering ? 'login-form-register' : ''}`}
              onSubmit={isRegistering ? signUp : signIn}
          >
            {isRegistering && (
                <>
                  <label className="form-group">
                    Ім’я
                    <input
                        className="form-input"
                        name="name"
                        autoComplete="given-name"
                        maxLength={255}
                        required
                    />
                  </label>

                  <label className="form-group">
                    Місто
                    <input
                        className="form-input"
                        name="city"
                        autoComplete="address-level2"
                        maxLength={70}
                        required
                    />
                  </label>

                  <label className="form-group">
                    Телефон
                    <input
                        className="form-input"
                        name="phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="+380501234567"
                        pattern="[+]380[0-9]{9}"
                        required
                    />
                  </label>
                </>
            )}

            <label className="form-group">
              Електронна пошта
              <input
                  className="form-input"
                  name="email"
                  type="email"
                  autoComplete="username"
                  maxLength={255}
                  defaultValue={isRegistering ? '' : registeredEmail}
                  required
              />
            </label>

            <label className="form-group">
              Пароль
              <span className="auth-password-field">
              <input
                  className="form-input"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={isRegistering ? 'new-password' : 'current-password'}
                  minLength={isRegistering ? 8 : undefined}
                  required
              />

              <button
                  className="password-visibility"
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Приховати пароль' : 'Показати пароль'}
                  title={showPassword ? 'Приховати пароль' : 'Показати пароль'}
              >
                <EyeIcon visible={showPassword} />
              </button>
            </span>
            </label>

            {isRegistering && (
                <label className="form-group">
                  Повторіть пароль
                  <span className="auth-password-field">
                <input
                    className="form-input"
                    name="passwordConfirmation"
                    type={showConfirmation ? 'text' : 'password'}
                    autoComplete="new-password"
                    minLength={8}
                    required
                />

                <button
                    className="password-visibility"
                    type="button"
                    onClick={() => setShowConfirmation(!showConfirmation)}
                    aria-label={
                      showConfirmation ? 'Приховати пароль' : 'Показати пароль'
                    }
                    title={
                      showConfirmation ? 'Приховати пароль' : 'Показати пароль'
                    }
                >
                  <EyeIcon visible={showConfirmation} />
                </button>
              </span>
                </label>
            )}

            <button className="button" type="submit" disabled={pending}>
              {isRegistering
                  ? pending
                      ? 'Створення…'
                      : 'Зареєструватися'
                  : pending
                      ? 'Вхід…'
                      : 'Увійти'}
            </button>
          </form>

          <button
              className="auth-switch"
              type="button"
              disabled={pending}
              onClick={() => {
                setNotice('')
                setRegisteredEmail('')
                setShowPassword(false)
                setShowConfirmation(false)
                setIsRegistering(!isRegistering)
              }}
          >
            {isRegistering ? 'Повернутися до входу' : 'Створити акаунт'}
          </button>
        </section>
      </main>
  )
}
