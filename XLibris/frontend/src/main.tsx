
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

const SESSION_KEY = 'xlibris-session'

type StoredSession = {
    accessToken: string
    tokenType: 'Bearer'
    expiresAt: number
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
                    onUnauthorized={endExpiredSession}
                />
            )}

            {activeScreen === 'profile' && (
                <ProfilePage
                    accessToken={session.accessToken}
                    onUnauthorized={endExpiredSession}
                />
            )}

            {activeScreen === 'users' && canOpenUsers && (
                <UsersPage
                    accessToken={session.accessToken}
                    onUnauthorized={endExpiredSession}
                />
            )}
        </AppLayout>
    )
}

const root = document.getElementById('root')

if (!root) {
    throw new Error('Missing application root')
}

createRoot(root).render(<App />)
