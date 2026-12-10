
import {requestJson} from '../../api/client'

export type RequestStatus =
    | 'PENDING'
    | 'APPROVED'
    | 'FULFILLED'
    | 'REJECTED'
    | 'CANCELLED'

export type RequestCard = {
  id: string
  incoming: boolean
  bookTitle: string
  personName: string
  personPhotoUrl: string | null
  personCity: string
  personEmail: string | null
  personPhone: string | null
  personRating: number | null
  overdueReturnsCount: number | null
  desiredDurationDays: number
  status: RequestStatus
  createdAt: string
  respondedAt: string | null
  queuePosition: number | null
  actions: Exclude<RequestStatus, 'PENDING'>[]
}

export function getMyRequests(accessToken: string, signal?: AbortSignal) {
  return requestJson<RequestCard[]>('/api/book-requests/mine', {
    accessToken,
    signal,
  })
}

export function updateRequest(
    accessToken: string,
    id: string,
    status: RequestCard['actions'][number],
) {
  return requestJson<{
    status: RequestStatus
    respondedAt: string | null
  }>(
      `/api/book-requests/${encodeURIComponent(id)}`,
      {
        accessToken,
        method: 'PATCH',
        body: {status},
      },
  )
}

export function createBookRequest(
    accessToken: string,
    bookId: string,
    requesterId: string,
    desiredDurationDays: number,
) {
  return requestJson<{
    id: string
    status: RequestStatus
  }>(
      `/api/book-requests/${encodeURIComponent(bookId)}`,
      {
        accessToken,
        method: 'POST',
        body: {
          requesterId,
          desiredDurationDays,
        },
      },
  )
}
