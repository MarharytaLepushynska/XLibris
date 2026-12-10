import type {ReactNode} from 'react'
import {useEffect, useState} from 'react'
import {hasRole} from '../auth/api'
import {getMyProfile} from '../profile/api'
import {ApiError} from '../../api/client'
import './AppLayout.css'

type Screen = 'catalog' | 'profile' | 'users' | 'requests' | 'notifications' | 'loans' | 'feedback' | 'reports'

type Props = {
    children: ReactNode
    accessToken: string
    activeScreen: Screen
    onCatalog: () => void
    onProfile: () => void
    onUsers: () => void
    onLogout: () => void
    onUnauthorized?: () => void
    canOpenRequests: boolean
    onRequests: () => void
    onNotifications: () => void
    onLoans: () => void
    unreadCount: number
    onFeedback: () => void
    canOpenReports: boolean
    onReports: () => void
}

type SidebarProfile = {
    name: string
    photoURL: string | null
}

export function AppLayout({
                              children,
                              accessToken,
                              activeScreen,
                              onCatalog,
                              onProfile,
                              onUsers,
                              onLogout,
                              onUnauthorized,
                              canOpenRequests,
                              onRequests,
                              onNotifications,
                              onLoans,
                              unreadCount,
                              onFeedback,
                              canOpenReports,
                              onReports
                          }: Props) {
    const [profile, setProfile] = useState<SidebarProfile>({
        name: '',
        photoURL: null,
    })

    const [isLoading, setIsLoading] = useState(true)

    const canViewUsers =
        hasRole(accessToken, 'ADMIN') ||
        hasRole(accessToken, 'MODERATOR')

    useEffect(() => {
        let active = true
        const controller = new AbortController()

        async function loadSidebarProfile() {
            setIsLoading(true)

            try {
                const userProfile = await getMyProfile(
                    accessToken,
                    controller.signal,
                )

                if (!active) return

                setProfile({
                    name: userProfile.name || 'Користувач',
                    photoURL: userProfile.photoURL,
                })
            } catch (error) {
                if (
                    !active ||
                    (error instanceof DOMException &&
                        error.name === 'AbortError')
                ) {
                    return
                }

                if (
                    error instanceof ApiError &&
                    error.status === 401
                ) {
                    onUnauthorized?.()
                    return
                }

                console.error(
                    'Не вдалося завантажити профіль sidebar:',
                    error,
                )
            } finally {
                if (active) {
                    setIsLoading(false)
                }
            }
        }

        void loadSidebarProfile()

        return () => {
            active = false
            controller.abort()
        }
    }, [accessToken, activeScreen, onUnauthorized])

    const displayName = profile.name || (
        isLoading ? 'Завантаження...' : 'Користувач'
    )

    const initials = displayName
        .split(/\s+/)
        .slice(0, 2)
        .map(part => part[0]?.toLocaleUpperCase('uk-UA') ?? '')
        .join('')

    return (
        <div className="app-layout">
            <aside className="app-sidebar">
                <div className="app-sidebar-top">
                    <div className="app-logo">XLibris</div>

                    <button
                        className={`app-user ${
                            activeScreen === 'profile' ? 'active' : ''
                        }`}
                        type="button"
                        onClick={onProfile}
                    >
                        <span className="app-user-avatar">
                            {profile.photoURL ? (
                                <img
                                    src={profile.photoURL}
                                    alt=""
                                />
                            ) : (
                                initials || '♙'
                            )}
                        </span>

                        <span className="app-user-info">
                            <strong>{displayName}</strong>
                            <span>Мій профіль</span>
                        </span>
                    </button>

                    <nav
                        className="app-navigation"
                        aria-label="Основна навігація"
                    >
                        <button
                            className={`app-nav-link ${
                                activeScreen === 'catalog' ? 'active' : ''
                            }`}
                            type="button"
                            onClick={onCatalog}
                            aria-current={
                                activeScreen === 'catalog'
                                    ? 'page'
                                    : undefined
                            }
                        >
                            <span
                                className="app-nav-icon"
                                aria-hidden="true"
                            >
                                ▤
                            </span>
                            Каталог
                        </button>

                        {canOpenRequests && (
                            <>
                                <button
                                    className={`app-nav-link ${activeScreen === 'requests' ? 'active' : ''}`}
                                    type="button"
                                    onClick={onRequests}
                                    aria-current={activeScreen === 'requests' ? 'page' : undefined}
                                >
                                    <span className="app-nav-icon" aria-hidden="true">
                                        <svg
                                            width="21"
                                            height="21"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M4 13h4l2 3h4l2-3h4"/>
                                            <path d="M6 5h12l2 8v6H4v-6z"/>
                                        </svg>
                                    </span>
                                    Запити
                                </button>

                                <button
                                    className={`app-nav-link ${activeScreen === 'loans' ? 'active' : ''}`}
                                    type="button"
                                    onClick={onLoans}
                                    aria-current={activeScreen === 'loans' ? 'page' : undefined}
                                >
                                    <span className="app-nav-icon" aria-hidden="true">
                                        <svg
                                            width="21"
                                            height="21"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            stroke="currentColor"
                                            strokeWidth="1.7"
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                        >
                                            <path d="M4 8h14l-3-3"/>
                                            <path d="M20 16H6l3 3"/>
                                        </svg>
                                    </span>
                                    Позики
                                </button>
                            </>
                        )}

                        <button
                            className={`app-nav-link ${
                                activeScreen === 'notifications' ? 'active' : ''
                            }`}
                            type="button"
                            onClick={onNotifications}
                            aria-current={
                                activeScreen === 'notifications'
                                    ? 'page'
                                    : undefined
                            }
                        >
    <span
        className="app-nav-icon"
        aria-hidden="true"
    >
        <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/>
            <path d="M10 21h4"/>
        </svg>
    </span>

                            Сповіщення

                            {unreadCount > 0 && (
                                <span
                                    className="app-notification-count"
                                    aria-label={`Непрочитаних: ${unreadCount}`}
                                >
            {unreadCount > 99 ? '99+' : unreadCount}
        </span>
                            )}
                        </button>


                        <button
                            className={`app-nav-link ${
                                activeScreen === 'feedback' ? 'active' : ''
                            }`}
                            type="button"
                            onClick={onFeedback}
                            aria-current={
                                activeScreen === 'feedback'
                                    ? 'page'
                                    : undefined
                            }
                        >
    <span
        className="app-nav-icon"
        aria-hidden="true"
    >
        <svg
            width="21"
            height="21"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z"/>
        </svg>
    </span>

                            Відгуки
                        </button>

                        {canViewUsers && (
                            <button
                                className={`app-nav-link ${
                                    activeScreen === 'users' ? 'active' : ''
                                }`}
                                type="button"
                                onClick={onUsers}
                                aria-current={
                                    activeScreen === 'users'
                                        ? 'page'
                                        : undefined
                                }
                            >
                                <span
                                    className="app-nav-icon"
                                    aria-hidden="true"
                                >
                                    ♧
                                </span>
                                Користувачі
                            </button>
                        )}

                        {canOpenReports && (
                            <button
                                className={`app-nav-link ${activeScreen === 'reports' ? 'active' : ''}`}
                                type="button"
                                onClick={onReports}
                                aria-current={activeScreen === 'reports' ? 'page' : undefined}
                            >
                                <span className="app-nav-icon" aria-hidden="true">
                                    <svg
                                        width="21"
                                        height="21"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="1.7"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                    >
                                        <path d="M5 21V4" />
                                        <path d="M5 4h11l-2 4 2 4H5" />
                                    </svg>
                                </span>
                                Скарги
                            </button>
                        )}

                    </nav>
                </div>

                <button
                    className="app-logout"
                    type="button"
                    onClick={onLogout}
                >
                    <span aria-hidden="true">↪</span>
                    Вийти
                </button>
            </aside>

            <div className="app-content">
                {children}
            </div>
        </div>
    )
}
