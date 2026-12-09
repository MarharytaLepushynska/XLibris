
import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './features/auth/Account'
import { hasRole, type Session } from './features/auth/api'
import { Catalog } from './features/books/Catalog'
import { ProfilePage } from './features/profile/ProfilePage'
import { UsersPage } from './features/users/UserPage'
import { AppLayout } from './features/components/AppLayout'
import './styles.css'

type Screen = 'catalog' | 'profile' | 'users'
type ThemeMode = 'light' | 'dark'
type Palette = 'latte' | 'sage' | 'rose' | 'espresso'

const SESSION_KEY = 'xlibris-session'
const THEME_KEY = 'xlibris-theme'
const PALETTE_KEY = 'xlibris-palette'

type StoredSession = {
    accessToken: string
    tokenType: 'Bearer'
    expiresAt: number
}

function readStorage<T>(key: string, fallback: T): T {
    try {
        const stored = localStorage.getItem(key)
        return stored ? (JSON.parse(stored) as T) : fallback
    } catch {
        return fallback
    }
}

function loadSession(): Session | null {
    try {
        const stored = sessionStorage.getItem(SESSION_KEY)

        if (!stored) return null

        const parsed = JSON.parse(stored) as StoredSession

        if (
            !parsed.accessToken ||
            !parsed.expiresAt ||
            parsed.expiresAt <= Date.now()
        ) {
            sessionStorage.removeItem(SESSION_KEY)
            return null
        }

        return {
            accessToken: parsed.accessToken,
            tokenType: parsed.tokenType,
            expiresIn: Math.floor(
                (parsed.expiresAt - Date.now()) / 1000,
            ),
        }
    } catch {
        sessionStorage.removeItem(SESSION_KEY)
        return null
    }
}

function saveSession(session: Session) {
    const stored: StoredSession = {
        accessToken: session.accessToken,
        tokenType: session.tokenType,
        expiresAt: Date.now() + session.expiresIn * 1000,
    }

    sessionStorage.setItem(SESSION_KEY, JSON.stringify(stored))
}

function clearSession() {
    sessionStorage.removeItem(SESSION_KEY)
}

function App() {
    const [session, setSession] = useState<Session | null>(loadSession)
    const [sessionNotice, setSessionNotice] = useState('')
    const [screen, setScreen] = useState<Screen>('catalog')

    const [theme, setTheme] = useState<ThemeMode>(() =>
        readStorage<ThemeMode>(THEME_KEY, 'light'),
    )

    const [palette, setPalette] = useState<Palette>(() =>
        readStorage<Palette>(PALETTE_KEY, 'latte'),
    )

    useEffect(() => {
        localStorage.setItem(THEME_KEY, JSON.stringify(theme))
    }, [theme])

    useEffect(() => {
        localStorage.setItem(PALETTE_KEY, JSON.stringify(palette))
    }, [palette])

    function logOut() {
        clearSession()
        setScreen('catalog')
        setSessionNotice('')
        setSession(null)
    }

    const endExpiredSession = useCallback(() => {
        clearSession()
        setSessionNotice('Сесія завершилася. Увійдіть знову.')
        setSession(null)
    }, [])

    useEffect(() => {
        if (!session) return

        const timer = window.setTimeout(
            endExpiredSession,
            session.expiresIn * 1000,
        )

        return () => window.clearTimeout(timer)
    }, [session, endExpiredSession])

    if (!session) {
        return (
            <Account
                onLogin={newSession => {
                    saveSession(newSession)
                    setScreen('catalog')
                    setSession(newSession)
                }}
                sessionNotice={sessionNotice}
            />
        )
    }

    const canOpenUsers =
        hasRole(session.accessToken, 'ADMIN') ||
        hasRole(session.accessToken, 'MODERATOR')

    const activeScreen =
        screen === 'users' && !canOpenUsers
            ? 'catalog'
            : screen

    return (
        <div
            className="app-root"
            data-theme={theme}
            data-palette={palette}
        >
            <AppLayout
                accessToken={session.accessToken}
                activeScreen={activeScreen}
                onCatalog={() => setScreen('catalog')}
                onProfile={() => setScreen('profile')}
                onUsers={() => {
                    if (canOpenUsers) setScreen('users')
                }}
                onLogout={logOut}
                onUnauthorized={endExpiredSession}
            >
                {activeScreen === 'catalog' && (
                    <Catalog
                        accessToken={session.accessToken}
                        onLogout={logOut}
                        onUnauthorized={endExpiredSession}
                        onUsers={() => {
                            if (canOpenUsers) setScreen('users')
                        }}
                        onRequests={() => {}}
                    />
                )}

                {activeScreen === 'profile' && (
                    <ProfilePage
                        accessToken={session.accessToken}
                        onUnauthorized={endExpiredSession}
                        theme={theme}
                        palette={palette}
                        onThemeChange={setTheme}
                        onPaletteChange={setPalette}
                    />
                )}

                {activeScreen === 'users' && canOpenUsers && (
                    <UsersPage
                        accessToken={session.accessToken}
                        onUnauthorized={endExpiredSession}
                    />
                )}
            </AppLayout>
        </div>
    )
}

const root = document.getElementById('root')

if (!root) {
    throw new Error('Missing application root')
}

createRoot(root).render(<App />)
