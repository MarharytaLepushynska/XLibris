import { requestJson } from '../../api/client'

export type NotificationType =
    | 'BOOK_REQUEST_CREATED'
    | 'BOOK_REQUEST_STATUS_CHANGED'
    | 'WAITLIST_POSITION_CHANGED'
    | 'LOAN_DEADLINE_APPROACHING'
    | 'LOAN_STATUS_CHANGED'
    | 'REPORT_STATUS_CHANGED'
    | 'FEEDBACK_REQUESTED'
    | 'FEEDBACK_RECEIVED'

export type NotificationResponse = {
    id: string
    userId: string
    type: NotificationType
    message: string
    createdAt: string
    read: boolean
    readAt: string | null
}

export type UnreadCountResponse = {
    count: number
}

export type MarkAllReadResponse = {
    updatedCount: number
}

export function getNotifications(
    accessToken: string,
    signal?: AbortSignal,
): Promise<NotificationResponse[]> {
    return requestJson<NotificationResponse[]>(
        '/api/notifications',
        { accessToken, signal },
    )
}

export function getUnreadCount(
    accessToken: string,
    signal?: AbortSignal,
): Promise<UnreadCountResponse> {
    return requestJson<UnreadCountResponse>(
        '/api/notifications/unread-count',
        { accessToken, signal },
    )
}

export function markNotificationAsRead(
    id: string,
    accessToken: string,
): Promise<NotificationResponse> {
    return requestJson<NotificationResponse>(
        `/api/notifications/${encodeURIComponent(id)}/read`,
        {
            method: 'PATCH',
            accessToken,
        },
    )
}

export function markAllNotificationsAsRead(
    accessToken: string,
): Promise<MarkAllReadResponse> {
    return requestJson<MarkAllReadResponse>(
        '/api/notifications/read-all',
        {
            method: 'PATCH',
            accessToken,
        },
    )
}