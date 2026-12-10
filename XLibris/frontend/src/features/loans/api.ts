
import {requestJson} from '../../api/client'

export type LoanStatus = 'ACTIVE' | 'OVERDUE' | 'RETURNED'

export type LoanCard = {
    id: string
    bookId: string
    bookTitle: string
    personId: string
    personName: string
    personPhotoUrl: string | null
    incoming: boolean
    startDate: string
    expectedReturnDate: string
    actualReturnDate: string | null
    status: LoanStatus
}

export function getMyLoans(accessToken: string, signal?: AbortSignal) {
    return requestJson<LoanCard[]>('/api/loans/mine', {
        accessToken,
        signal,
    })
}

export function returnLoan(accessToken: string, id: string) {
    return requestJson<{
        id: string
        status: LoanStatus
        actualReturnDate: string | null
    }>(
        `/api/loans/${encodeURIComponent(id)}/return`,
        {
            accessToken,
            method: 'PATCH',
        },
    )
}
