import { useEffect, useState } from 'react'
import { ApiError } from '../../api/client'
import {
    getNotifications,
    getUnreadCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    type NotificationResponse,
} from './api'

const REFRESH_INTERVAL = 30_000

export function useNotifications(
    accessToken: string | null,
    onUnauthorized: () => void,
) {
    const [notifications, setNotifications] =
        useState<NotificationResponse[]>([])

    const [unreadCount, setUnreadCount] = useState(0)
    const [isLoading, setIsLoading] = useState(true)
    const [isUpdating, setIsUpdating] = useState(false)
    const [error, setError] = useState('')
    const [refreshKey, setRefreshKey] = useState(0)

    useEffect(() => {
        setNotifications([])
        setUnreadCount(0)
        setError('')
        setIsUpdating(false)
        setIsLoading(Boolean(accessToken))
    }, [accessToken])

    useEffect(() => {
        if (!accessToken) return

        const token = accessToken
        const controller = new AbortController()
        let loading = false

        async function loadNotifications() {
            if (loading) return

            loading = true

            try {
                const [items, unread] = await Promise.all([
                    getNotifications(token, controller.signal),
                    getUnreadCount(token, controller.signal),
                ])

                if (controller.signal.aborted) return

                setNotifications(items)
                setUnreadCount(unread.count)
                setError('')
            } catch (error) {
                if (controller.signal.aborted) return

                if (
                    error instanceof ApiError &&
                    error.status === 401
                ) {
                    onUnauthorized()
                    return
                }

                setError('Не вдалося завантажити сповіщення.')
            } finally {
                loading = false

                if (!controller.signal.aborted) {
                    setIsLoading(false)
                }
            }
        }

        void loadNotifications()

        const timer = window.setInterval(
            () => void loadNotifications(),
            REFRESH_INTERVAL,
        )

        return () => {
            controller.abort()
            window.clearInterval(timer)
        }
    }, [accessToken, onUnauthorized, refreshKey])

    function refresh() {
        setRefreshKey(previous => previous + 1)
    }

    async function updateNotifications(
        action: () => Promise<unknown>,
    ) {
        if (isUpdating) return

        setIsUpdating(true)
        setError('')

        try {
            await action()
            refresh()
        } catch (error) {
            if (
                error instanceof ApiError &&
                error.status === 401
            ) {
                onUnauthorized()
                return
            }

            setError(
                'Не вдалося оновити стан сповіщень.',
            )
        } finally {
            setIsUpdating(false)
        }
    }

    async function markAsRead(id: string) {
        if (!accessToken) return

        await updateNotifications(() =>
            markNotificationAsRead(id, accessToken),
        )
    }

    async function markAllAsRead() {
        if (!accessToken) return

        await updateNotifications(() =>
            markAllNotificationsAsRead(accessToken),
        )
    }

    return {
        notifications,
        unreadCount,
        isLoading,
        isUpdating,
        error,
        refresh,
        markAsRead,
        markAllAsRead,
    }
}