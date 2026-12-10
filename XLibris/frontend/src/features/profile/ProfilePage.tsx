
import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '../../api/client'
import {
    getMyProfile,
    updateUserProfile,
    changeMyPassword,
} from './api'
import './ProfilePage.css'

type ThemeMode = 'light' | 'dark'
type Palette = 'latte' | 'sage' | 'rose' | 'espresso'

type ProfileData = {
    name: string
    email: string
    phone: string
    city: string
    photoURL: string
}

const defaultProfile: ProfileData = {
    name: '',
    email: '',
    phone: '',
    city: '',
    photoURL: '',
}

type ServerProfile = Awaited<ReturnType<typeof getMyProfile>>

function mapServerProfile(serverProfile: ServerProfile): ProfileData {
    return {
        name: serverProfile.name ?? '',
        email: serverProfile.email ?? '',
        phone: serverProfile.phone ?? '',
        city: serverProfile.city ?? '',
        photoURL: serverProfile.photoURL ?? '',
    }
}

type ProfilePageProps = {
    accessToken: string
    onUnauthorized: () => void
    initialProfile: ServerProfile | null
    onProfileUpdated: (profile: ServerProfile) => void
    theme: ThemeMode
    palette: Palette
    onThemeChange: (theme: ThemeMode) => void
    onPaletteChange: (palette: Palette) => void
}

const palettes: { id: Palette; name: string; colors: string[] }[] = [
    {
        id: 'latte',
        name: 'Latte',
        colors: ['#76543c', '#a47c59', '#d9c2a1', '#f7f0e4'],
    },
    {
        id: 'sage',
        name: 'Sage',
        colors: ['#526b55', '#8b9b78', '#d9dfc9', '#f5f2e8'],
    },
    {
        id: 'rose',
        name: 'Rose',
        colors: ['#8e5965', '#c48b91', '#ebd4d2', '#fff4ef'],
    },
    {
        id: 'espresso',
        name: 'Espresso',
        colors: ['#30251f', '#62483a', '#a58a72', '#e8dccb'],
    },
]

export function ProfilePage({
                                accessToken,
                                onUnauthorized,
                                initialProfile,
                                onProfileUpdated,
                                theme,
                                palette,
                                onThemeChange,
                                onPaletteChange,
                            }: ProfilePageProps) {
    const [profile, setProfile] = useState<ProfileData>(
        () => initialProfile
            ? mapServerProfile(initialProfile)
            : defaultProfile,
    )

    const [originalProfile, setOriginalProfile] = useState<ProfileData>(
        () => initialProfile
            ? mapServerProfile(initialProfile)
            : defaultProfile,
    )

    const [profileId, setProfileId] = useState(
        () => initialProfile?.id ?? '',
    )

    const [isLoading, setIsLoading] = useState(!initialProfile)
    const [isSaving, setIsSaving] = useState(false)
    const [saved, setSaved] = useState(false)
    const [error, setError] = useState('')
    const [photoError, setPhotoError] = useState(false)

    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [showPasswords, setShowPasswords] = useState(false)
    const [isChangingPassword, setIsChangingPassword] = useState(false)
    const [passwordMessage, setPasswordMessage] = useState('')
    const [passwordError, setPasswordError] = useState('')

    useEffect(() => {
        if (initialProfile) {
            return
        }

        let active = true
        const controller = new AbortController()

        async function loadProfile() {
            setIsLoading(true)
            setError('')

            try {
                const serverProfile = await getMyProfile(
                    accessToken,
                    controller.signal,
                )

                if (!active) return

                const loadedProfile = mapServerProfile(serverProfile)

                setProfileId(serverProfile.id)
                setProfile(loadedProfile)
                setOriginalProfile(loadedProfile)
                onProfileUpdated(serverProfile)
            } catch (cause) {
                if (
                    !active ||
                    (cause instanceof DOMException &&
                        cause.name === 'AbortError')
                ) {
                    return
                }

                if (cause instanceof ApiError && cause.status === 401) {
                    onUnauthorized()
                    return
                }

                setError(
                    cause instanceof Error
                        ? cause.message
                        : 'Не вдалося завантажити профіль. Спробуй ще раз.',
                )
            } finally {
                if (active) setIsLoading(false)
            }
        }

        void loadProfile()

        return () => {
            active = false
            controller.abort()
        }
    }, [
        accessToken,
        onUnauthorized,
        initialProfile,
        onProfileUpdated,
    ])

    function updateField(field: keyof ProfileData, value: string) {
        setProfile(current => ({
            ...current,
            [field]: value,
        }))

        setSaved(false)
        setError('')
    }

    const hasProfileChanges = (
        Object.keys(profile) as (keyof ProfileData)[]
    ).some(field => profile[field] !== originalProfile[field])

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isSaving || !hasProfileChanges) return

        if (!profileId) {
            setError('Профіль ще не завантажився. Зачекай і спробуй знову.')
            return
        }

        if (
            !profile.name.trim() ||
            !profile.city.trim() ||
            !profile.email.trim()
        ) {
            setError("Заповни ім'я, місто та електронну пошту.")
            return
        }

        if (!/^\+380\d{9}$/.test(profile.phone.trim())) {
            setError(
                'Вкажи номер телефону у форматі +380XXXXXXXXX.',
            )
            return
        }

        setIsSaving(true)
        setError('')
        setSaved(false)

        try {
            const result = await updateUserProfile(
                {
                    id: profileId,
                    name: profile.name.trim(),
                    city: profile.city.trim(),
                    photoURL: profile.photoURL.trim() || null,
                    email: profile.email.trim(),
                    phone: profile.phone.trim(),
                    password: null,
                },
                accessToken,
            )

            const updatedProfile: ProfileData = {
                ...profile,
                name: result.name,
                city: result.city,
                photoURL: result.photoURL ?? '',
            }

            setProfile(updatedProfile)
            setOriginalProfile(updatedProfile)
            setSaved(true)
            setPhotoError(false)
        } catch (cause) {
            if (cause instanceof ApiError && cause.status === 401) {
                onUnauthorized()
                return
            }

            setError(
                cause instanceof Error
                    ? cause.message
                    : 'Не вдалося зберегти зміни. Спробуй ще раз.',
            )
        } finally {
            setIsSaving(false)
        }
    }

    async function handlePasswordChange(event: FormEvent<HTMLFormElement>) {
        event.preventDefault()

        if (isChangingPassword) return

        setPasswordMessage('')
        setPasswordError('')

        if (newPassword.length < 8) {
            setPasswordError('Новий пароль має містити щонайменше 8 символів.')
            return
        }

        if (newPassword !== confirmPassword) {
            setPasswordError('Повторний пароль введено неправильно.')
            return
        }

        if (currentPassword === newPassword) {
            setPasswordError('Новий пароль має відрізнятися від поточного.')
            return
        }

        setIsChangingPassword(true)

        try {
            await changeMyPassword(
                { currentPassword, newPassword },
                accessToken,
            )

            setCurrentPassword('')
            setNewPassword('')
            setConfirmPassword('')
            setPasswordMessage('Пароль успішно змінено.')
        } catch (cause) {
            if (cause instanceof ApiError && cause.status === 401) {
                onUnauthorized()
                return
            }

            setPasswordError(
                cause instanceof Error
                    ? cause.message
                    : 'Не вдалося змінити пароль. Спробуй ще раз.',
            )
        } finally {
            setIsChangingPassword(false)
        }
    }

    function cancelEditing() {
        setProfile(originalProfile)
        setSaved(false)
        setError('')
        setPhotoError(false)
    }

    const initials = profile.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0]?.toUpperCase() ?? '')
        .join('') || 'U'

    return (
        <div className="profile-page">
            <div className="profile-content">
                <header className="profile-header">
                    <div>
                        <div className="profile-eyebrow">
                            XLIBRIS / ACCOUNT
                        </div>
                        <h1>Мій профіль</h1>
                        <p className="profile-subtitle">
                            Твій особистий простір у світі книг
                        </p>
                    </div>

                    <div className="profile-header-mark" aria-hidden="true">
                        <span>✳</span>
                    </div>
                </header>

                <section className="profile-hero">
                    <div className="profile-avatar">
                        {profile.photoURL && !photoError ? (
                            <img
                                src={profile.photoURL}
                                alt="Фото профілю"
                                onError={() => setPhotoError(true)}
                            />
                        ) : (
                            <span>{initials}</span>
                        )}
                    </div>

                    <div className="profile-hero-info">
                        <span className="profile-label">
                            ОСОБИСТИЙ ПРОФІЛЬ
                        </span>

                        <h2>{profile.name || 'Новий користувач'}</h2>

                        <div className="profile-location">
                            <span>⌖</span>
                            {profile.city || 'Місто не вказано'}
                        </div>

                        {initialProfile && (
                            <dl className="profile-stats" aria-label="Моя статистика">
                                <div>
                                    <dt>Рейтинг власника</dt>
                                    <dd>{initialProfile.ownerRating?.toFixed(1) ?? '—'}</dd>
                                </div>

                                <div>
                                    <dt>Рейтинг орендаря</dt>
                                    <dd>{initialProfile.borrowerRating?.toFixed(1) ?? '—'}</dd>
                                </div>

                                <div>
                                    <dt>Позик як власник</dt>
                                    <dd>{initialProfile.successfulOwnerLoans}</dd>
                                </div>

                                <div>
                                    <dt>Позик як орендар</dt>
                                    <dd>{initialProfile.successfulBorrowerLoans}</dd>
                                </div>

                                <div>
                                    <dt>Прострочені повернення</dt>
                                    <dd>{initialProfile.overdueReturnsCount}</dd>
                                </div>
                            </dl>
                        )}
                    </div>
                </section>

                {isLoading && (
                    <div className="profile-success" role="status">
                        Завантажуємо профіль...
                    </div>
                )}

                {error && (
                    <div className="profile-success" role="alert">
                        {error}
                    </div>
                )}

                {saved && (
                    <div className="profile-success" role="status">
                        <span>✓</span>
                        Зміни успішно збережено
                    </div>
                )}

                <div className="profile-layout">
                    <section className="profile-card profile-details-card">
                        <div className="profile-section-heading">
                            <div>
                                <span className="profile-label">
                                    ACCOUNT DETAILS
                                </span>
                                <h2>Особиста інформація</h2>
                            </div>

                            <span className="profile-section-icon">♙</span>
                        </div>

                        <form onSubmit={handleSubmit}>
                            <div className="profile-fields">
                                <div className="profile-field">
                                    <label htmlFor="profile-name">
                                        Ім'я та прізвище
                                    </label>

                                    <input
                                        id="profile-name"
                                        value={profile.name}
                                        onChange={event =>
                                            updateField('name', event.target.value)
                                        }
                                        disabled={isLoading || isSaving}
                                        placeholder="Твоє ім'я"
                                        required
                                    />
                                </div>

                                <div className="profile-field">
                                    <label htmlFor="profile-email">
                                        Електронна пошта
                                    </label>

                                    <input
                                        id="profile-email"
                                        type="email"
                                        value={profile.email}
                                        onChange={event =>
                                            updateField('email', event.target.value)
                                        }
                                        disabled={isLoading || isSaving}
                                        placeholder="name@example.com"
                                        required
                                    />
                                </div>

                                <div className="profile-field">
                                    <label htmlFor="profile-phone">
                                        Номер телефону
                                    </label>

                                    <input
                                        id="profile-phone"
                                        type="tel"
                                        value={profile.phone}
                                        onChange={event =>
                                            updateField('phone', event.target.value)
                                        }
                                        disabled={isLoading || isSaving}
                                        placeholder="+380XXXXXXXXX"
                                        required
                                    />
                                </div>

                                <div className="profile-field">
                                    <label htmlFor="profile-city">
                                        Місто
                                    </label>

                                    <input
                                        id="profile-city"
                                        value={profile.city}
                                        onChange={event =>
                                            updateField('city', event.target.value)
                                        }
                                        disabled={isLoading || isSaving}
                                        placeholder="Твоє місто"
                                        required
                                    />
                                </div>

                                <div className="profile-field">
                                    <label htmlFor="profile-photo">
                                        Посилання на фото
                                    </label>

                                    <input
                                        id="profile-photo"
                                        type="url"
                                        value={profile.photoURL}
                                        onChange={event => {
                                            updateField('photoURL', event.target.value)
                                            setPhotoError(false)
                                        }}
                                        disabled={isLoading || isSaving}
                                        placeholder="https://..."
                                    />
                                </div>
                            </div>

                            {hasProfileChanges && (
                                <div className="profile-form-actions">
                                    <button
                                        className="profile-secondary-button"
                                        type="button"
                                        onClick={cancelEditing}
                                        disabled={isSaving}
                                    >
                                        Скасувати
                                    </button>

                                    <button
                                        className="profile-primary-button"
                                        type="submit"
                                        disabled={isSaving}
                                    >
                                        {isSaving
                                            ? 'Збереження...'
                                            : 'Зберегти зміни'}
                                    </button>
                                </div>
                            )}
                        </form>
                    </section>

                    <aside className="profile-side-column">
                        <section className="profile-card appearance-card">
                            <div className="profile-section-heading">
                                <div>
                                    <span className="profile-label">
                                        PERSONALIZATION
                                    </span>
                                    <h2>Зовнішній вигляд</h2>
                                </div>

                                <span className="profile-section-icon">☼</span>
                            </div>

                            <div className="profile-setting-block">
                                <div className="profile-setting-title">
                                    <div>
                                        <strong>Режим інтерфейсу</strong>
                                        <span>Обери комфортне освітлення</span>
                                    </div>
                                </div>

                                <div className="profile-theme-switch">
                                    <button
                                        type="button"
                                        className={theme === 'light' ? 'selected' : ''}
                                        onClick={() => onThemeChange('light')}
                                        aria-pressed={theme === 'light'}
                                    >
                                        <span>☀</span>
                                        Світла
                                    </button>

                                    <button
                                        type="button"
                                        className={theme === 'dark' ? 'selected' : ''}
                                        onClick={() => onThemeChange('dark')}
                                        aria-pressed={theme === 'dark'}
                                    >
                                        <span>☾</span>
                                        Темна
                                    </button>
                                </div>
                            </div>

                            <div className="profile-setting-block">
                                <div className="profile-setting-title">
                                    <div>
                                        <strong>Кольорова палітра</strong>
                                        <span>Знайди свій настрій</span>
                                    </div>
                                </div>

                                <div className="profile-palettes">
                                    {palettes.map(item => (
                                        <button
                                            type="button"
                                            key={item.id}
                                            className={`profile-palette-option ${
                                                palette === item.id ? 'selected' : ''
                                            }`}
                                            onClick={() => onPaletteChange(item.id)}
                                            aria-pressed={palette === item.id}
                                        >
                                            <span className="palette-swatches">
                                                {item.colors.map(color => (
                                                    <span
                                                        key={color}
                                                        style={{
                                                            backgroundColor: color,
                                                        }}
                                                    />
                                                ))}
                                            </span>

                                            <span className="palette-name">
                                                {item.name}
                                            </span>

                                            {palette === item.id && (
                                                <span className="palette-check">
                                                    ✓
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            <div className="profile-preview">
                                <div className="profile-preview-top">
                                    <span>ПОПЕРЕДНІЙ ПЕРЕГЛЯД</span>
                                    <span className="profile-preview-dot" />
                                </div>

                                <div className="profile-preview-window">
                                    <div className="profile-preview-sidebar">
                                        <span className="profile-preview-logo">
                                            ✳
                                        </span>
                                        <span className="preview-line active" />
                                        <span className="preview-line" />
                                        <span className="preview-line" />
                                    </div>

                                    <div className="profile-preview-main">
                                        <span className="preview-heading" />

                                        <div className="preview-books">
                                            <span />
                                            <span />
                                            <span />
                                        </div>

                                        <span className="preview-footer" />
                                    </div>
                                </div>
                            </div>
                        </section>

                        <section className="profile-card security-card">
                            <div className="profile-section-heading">
                                <div>
                                    <span className="profile-label">
                                        SECURITY
                                    </span>
                                    <h2>Безпека</h2>
                                </div>

                                <span className="profile-section-icon">◇</span>
                            </div>

                            <div className="security-info">
                                <span className="security-icon">⌑</span>
                                <div>
                                    <strong>Оновлення пароля</strong>
                                    <p>Використай поточний пароль, щоб встановити новий.</p>
                                </div>
                            </div>

                            <form className="password-form" onSubmit={handlePasswordChange}>
                                <label className="profile-field">
                                    <span>Поточний пароль</span>
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        autoComplete="current-password"
                                        value={currentPassword}
                                        onChange={event => {
                                            setCurrentPassword(event.target.value)
                                            setPasswordError('')
                                            setPasswordMessage('')
                                        }}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                </label>

                                <label className="profile-field">
                                    <span>Новий пароль</span>
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        value={newPassword}
                                        onChange={event => {
                                            setNewPassword(event.target.value)
                                            setPasswordError('')
                                            setPasswordMessage('')
                                        }}
                                        minLength={8}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                </label>

                                <label className="profile-field">
                                    <span>Повтор нового пароля</span>
                                    <input
                                        type={showPasswords ? 'text' : 'password'}
                                        autoComplete="new-password"
                                        value={confirmPassword}
                                        onChange={event => {
                                            setConfirmPassword(event.target.value)
                                            setPasswordError('')
                                            setPasswordMessage('')
                                        }}
                                        minLength={8}
                                        required
                                        disabled={isChangingPassword}
                                    />
                                </label>

                                <div className="password-visibility">
                                    <label htmlFor="show-passwords">
                                        <input
                                            id="show-passwords"
                                            type="checkbox"
                                            checked={showPasswords}
                                            onChange={event => setShowPasswords(event.target.checked)}
                                            disabled={isChangingPassword}
                                        />
                                        <span>Показати паролі</span>
                                    </label>
                                </div>

                                {passwordError && (
                                    <p className="password-feedback password-feedback--error" role="alert">
                                        {passwordError}
                                    </p>
                                )}

                                {passwordMessage && (
                                    <p className="password-feedback password-feedback--success" role="status">
                                        {passwordMessage}
                                    </p>
                                )}

                                <button
                                    className="profile-primary-button password-submit"
                                    type="submit"
                                    disabled={
                                        isChangingPassword ||
                                        !currentPassword ||
                                        !newPassword ||
                                        !confirmPassword
                                    }
                                >
                                    {isChangingPassword ? 'Змінюємо…' : 'Змінити пароль'}
                                </button>
                            </form>
                        </section>
                    </aside>
                </div>

                <footer className="profile-footer">
                    <span>XLibris</span>
                    <span>Твоя бібліотека. Твій простір.</span>
                </footer>
            </div>
        </div>
    )
}
