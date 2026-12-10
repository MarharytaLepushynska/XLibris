import { requestJson, uploadFile } from '../../api/client'

export type ReportType = 'DAMAGED_BOOK' | 'OVERDUE_RETURN' | 'NO_RETURN' | 'INAPPROPRIATE_BEHAVIOR'
export type ReportStatus = 'PENDING' | 'IN_REVIEW' | 'RESOLVED' | 'REJECTED'
export type ReportAction = 'NONE' | 'WARNING' | 'RATING_PENALTY' | 'TEMPORARY_BAN'

export type Report = {
    id: string
    title: string
    type: ReportType
    description: string
    evidenceUrl: string
    createdAt: string
    loanId: string | null
    reporterId: string
    reporterName: string
    targetUserId: string
    targetUserName: string
    bookTitle: string | null
    status: ReportStatus
    moderatorComment: string | null
    moderatorVerdict: ReportAction | null
}

export type LoanReportPayload = {
    title: string
    type: ReportType
    description: string
    evidenceUrl: string
    reporterId: string
}

export type ReportResolution = {
    resolution: Extract<ReportStatus, 'RESOLVED' | 'REJECTED'>
    moderatorComment: string
    moderatorVerdict: ReportAction
}

export function createLoanReport(accessToken: string, loanId: string, payload: LoanReportPayload) {
    return requestJson<Report>(`/api/loans/${encodeURIComponent(loanId)}/reports`, {
        accessToken, method: 'POST', body: payload,
    })
}

export function getReports(accessToken: string, signal?: AbortSignal) {
    return requestJson<Report[]>('/api/reports', { accessToken, signal })
}

export function startReview(accessToken: string, id: string) {
    return requestJson<Report>(`/api/reports/${encodeURIComponent(id)}/review`, {
        accessToken, method: 'PATCH',
    })
}

export function resolveReport(accessToken: string, id: string, resolution: ReportResolution) {
    return requestJson<Report>(`/api/reports/${encodeURIComponent(id)}/resolution`, {
        accessToken, method: 'PATCH', body: resolution,
    })
}

export type DamageFinding = {
    type: string
    severity: string
    description: string
}

export type BookConditionAnalysis = {
    overallCondition: string
    summary: string
    damages: DamageFinding[]
}

export function analyzeBookCondition(accessToken: string, file: File, signal?: AbortSignal) {
    return uploadFile<BookConditionAnalysis>('/api/ai/book-condition', file, { accessToken, signal })
}

export function getMyReports(accessToken: string, signal?: AbortSignal) {
    return requestJson<Report[]>('/api/reports/mine', { accessToken, signal })
}

export function deleteReport(accessToken: string, id: string) {
    return requestJson<void>(`/api/reports/${encodeURIComponent(id)}`, {
        accessToken, method: 'DELETE',
    })
}

export type ReportDetailsPayload = Omit<LoanReportPayload, 'reporterId'>

export function updateReport(accessToken: string, id: string, payload: ReportDetailsPayload) {
    return requestJson<Report>(`/api/reports/${encodeURIComponent(id)}`, {
        accessToken, method: 'PATCH', body: payload,
    })
}