
import {useCallback, useEffect, useRef, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Account} from './features/auth/Account'
import {hasRole, type Session} from './features/auth/api'
import {Catalog} from './features/books/Catalog'
import {ProfilePage} from './features/profile/ProfilePage'
import {UsersPage} from './features/users/UserPage'
import {NotificationsPage} from './features/notifications/NotificationsPage'
import {LoansPage} from './features/loans/LoansPage'
import {FeedbackPage} from './features/feedback/FeedbackPage'
import {useNotifications} from './features/notifications/useNotifications'
import {AppLayout} from './features/components/AppLayout'
import {ApiError} from './api/client'
import {RequestsPage} from './features/requests/RequestsPage'
import {ReportsPage} from './features/reports/ReportsPage'
import {
    getMyProfile,
    updateMyPreferences,
} from './features/profile/api'
import './styles.css'

type Screen = 'catalog' | 'profile' | 'users' | 'requests' | 'notifications' | 'loans' | 'feedback' | 'reports'
type ThemeMode = 'light' | 'dark'
type Palette = 'latte' | 'sage' | 'rose' | 'espresso'
type MyProfile = Awaited<ReturnType<typeof getMyProfile>>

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

    const [theme, setTheme] = useState<ThemeMode>('light')
    const [palette, setPalette] = useState<Palette>('latte')
    const [myProfile, setMyProfile] = useState<MyProfile | null>(null)
    const [feedbackInitialTab, setFeedbackInitialTab] = useState<'pending' | 'received'>('pending')

    const [preferencesLoading, setPreferencesLoading] = useState(true)
    const [preferencesError, setPreferencesError] = useState('')

    const [activeProfileToken, setActiveProfileToken] = useState<string | null>(null)

    const preferencesQueue = useRef<Promise<void>>(Promise.resolve())
    const latestRequestId = useRef(0)
    const lastQueuedPreferences = useRef('')

    const endExpiredSession = useCallback(() => {
        clearSession()
        setSessionNotice('Сесія завершилася. Увійдіть знову.')
        setSession(null)
        setMyProfile(null)
    }, [])

    const notificationsState = useNotifications(
        session?.accessToken ?? null,
        endExpiredSession,
    )

    function logOut() {
        clearSession()
        setScreen('catalog')
        setSessionNotice('')
        setSession(null)
        setMyProfile(null)
        setTheme('light')
        setPalette('latte')
        setPreferencesLoading(true)
        setPreferencesError('')
        lastQueuedPreferences.current = ''
    }

    useEffect(() => {
        if (!session) {
            setPreferencesLoading(false)
            return
        }

        let active = true
        const controller = new AbortController()
        const accessToken = session.accessToken

        setPreferencesLoading(true)
        setPreferencesError('')
        lastQueuedPreferences.current = ''

        async function loadPreferences() {
            try {
                const profile = await getMyProfile(
                    accessToken,
                    controller.signal,
                )
                if (!active) return

                setActiveProfileToken(
                    profile.accountStatus === 'ACTIVE' ? accessToken : null
                )

                setMyProfile(profile)

                const loadedTheme: ThemeMode =
                    profile.themeMode === 'DARK' ? 'dark' : 'light'

                const loadedPalette: Palette =
                    profile.colorPalette === 'SAGE' ? 'sage'
                        : profile.colorPalette === 'ROSE' ? 'rose'
                            : profile.colorPalette === 'ESPRESSO' ? 'espresso'
                                : 'latte'

                lastQueuedPreferences.current =
                    `${loadedTheme}:${loadedPalette}`

                setTheme(loadedTheme)
                setPalette(loadedPalette)
                setPreferencesLoading(false)
            } catch (error) {
                if (!active || controller.signal.aborted) return

                if (error instanceof ApiError && error.status === 401) {
                    endExpiredSession()
                    return
                }

                console.error('Failed to load user preferences:', error)

                setPreferencesError(
                    'Не вдалося завантажити налаштування. Показано стандартну тему.',
                )
                setPreferencesLoading(false)
            }
        }

        void loadPreferences()

        return () => {
            active = false
            controller.abort()
        }
    }, [session?.accessToken, endExpiredSession])

    useEffect(() => {
        if (!session || preferencesLoading || preferencesError) return

        const preferencesKey = `${theme}:${palette}`

        if (preferencesKey === lastQueuedPreferences.current) return

        lastQueuedPreferences.current = preferencesKey
        const requestId = ++latestRequestId.current

        preferencesQueue.current = preferencesQueue.current
            .catch(() => {
            })
            .then(async () => {
                await updateMyPreferences(
                    {
                        themeMode: theme.toUpperCase() as 'LIGHT' | 'DARK',
                        colorPalette: palette.toUpperCase() as
                            'LATTE' | 'SAGE' | 'ROSE' | 'ESPRESSO',
                    },
                    session.accessToken,
                )

                if (requestId === latestRequestId.current) {
                    setPreferencesError('')
                }
            })
            .catch(error => {
                console.error('Failed to save preferences:', error)

                if (requestId === latestRequestId.current) {
                    setPreferencesError(
                        'Не вдалося зберегти налаштування на сервері.',
                    )
                }
            })
    }, [
        session?.accessToken,
        theme,
        palette,
        preferencesLoading,
        preferencesError,
    ])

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

    if (preferencesLoading) {
        return (
            <div className="app-root">
                <div className="profile-success" role="status">
                    Завантажуємо ваші налаштування...
                </div>
            </div>
        )
    }

    const canOpenUsers =
        hasRole(session.accessToken, 'ADMIN') ||
        hasRole(session.accessToken, 'MODERATOR')

    const canOpenRequests = activeProfileToken === session.accessToken
        && hasRole(session.accessToken, 'USER')

    const canModerateReports = hasRole(session.accessToken, 'MODERATOR')
    const canDeleteReports = hasRole(session.accessToken, 'ADMIN')
    const canOpenReports = canModerateReports || canDeleteReports

    const activeScreen = (screen === 'users' && !canOpenUsers)
        || ((screen === 'requests'  || screen === 'loans') && !canOpenRequests)
        || (screen === 'reports' && !canOpenReports)
            ? 'catalog'
            : screen

    return (
        <div
            className="app-root"
            data-theme={theme}
            data-palette={palette}
        >
            {preferencesError && (
                <div className="profile-success" role="alert">
                    {preferencesError}
                </div>
            )}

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
                canOpenRequests={canOpenRequests}
                onRequests={() => setScreen('requests')}
                onNotifications={() => setScreen('notifications')}
                onLoans={() => setScreen('loans')}
                unreadCount={notificationsState.unreadCount}
                onFeedback={() => {setFeedbackInitialTab('pending')
                    setScreen('feedback')}}
                canOpenReports={canOpenReports}
                onReports={() => setScreen('reports')}
            >
                {activeScreen === 'catalog' && (
                    <Catalog
                        accessToken={session.accessToken}
                        palette={palette}
                        onLogout={logOut}
                        onUnauthorized={endExpiredSession}
                        onUsers={() => {
                            if (canOpenUsers) setScreen('users')
                        }}
                        onRequests={() => {
                        }}
                    />
                )}

                {activeScreen === 'profile' && (
                    <ProfilePage
                        accessToken={session.accessToken}
                        onUnauthorized={endExpiredSession}
                        initialProfile={myProfile}
                        onProfileUpdated={setMyProfile}
                        theme={theme}
                        palette={palette}
                        onThemeChange={setTheme}
                        onPaletteChange={setPalette}
                    />
                )}

                {activeScreen === 'requests' && (
                    <RequestsPage
                        accessToken={session.accessToken}
                        onUnauthorized={endExpiredSession}
                    />
                )}

                {activeScreen === 'loans' && (
                    <LoansPage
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

                {activeScreen === 'notifications' && (
                    <NotificationsPage
                        notificationsState={notificationsState}
                        onOpenFeedback={tab => {
                            setFeedbackInitialTab(tab)
                            setScreen('feedback')
                        }}
                    />
                )}
                {activeScreen === 'feedback' && (
                    <FeedbackPage
                        accessToken={session.accessToken}
                        onUnauthorized={endExpiredSession}
                        initialTab={feedbackInitialTab}
                    />
                )}

                {activeScreen === 'reports' && canOpenReports && (
                    <ReportsPage
                        accessToken={session.accessToken}
                        canModerate={canModerateReports}
                        canDelete={canDeleteReports}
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

createRoot(root).render(<App/>)
