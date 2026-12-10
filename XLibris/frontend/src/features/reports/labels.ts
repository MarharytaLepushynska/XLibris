import type { ReportAction, ReportStatus, ReportType } from './api'

export const reportTypeLabels: Record<ReportType, string> = {
    DAMAGED_BOOK: 'Пошкоджена книга',
    OVERDUE_RETURN: 'Прострочене повернення',
    NO_RETURN: 'Книгу не повернули',
    INAPPROPRIATE_BEHAVIOR: 'Неналежна поведінка',
}

export const reportStatusLabels: Record<ReportStatus, string> = {
    PENDING: 'Нова',
    IN_REVIEW: 'На розгляді',
    RESOLVED: 'Вирішена',
    REJECTED: 'Відхилена',
}

export const reportActionLabels: Record<ReportAction, string> = {
    NONE: 'Без санкцій',
    WARNING: 'Попередження',
    RATING_PENALTY: 'Зниження рейтингу',
    TEMPORARY_BAN: 'Тимчасове блокування',
}