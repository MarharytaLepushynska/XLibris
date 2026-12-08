import { requestJson } from '../../api/client'
import type { AccountStatus, Role } from '../auth/api'

export type ModerationUser = {
  id: string
  name: string
  email: string
  phone: string | null
  city: string
  registrationDate: string
  role: Role
  accountStatus: AccountStatus
  ownerRating: number | null
  borrowerRating: number | null
  successfulOwnerLoans: number
  successfulBorrowerLoans: number
  overdueReturnsCount: number
}

export async function getModerationUsers(
  accessToken: string,
  signal: AbortSignal,
): Promise<ModerationUser[]> {
  const size = 100
  const users: ModerationUser[] = []

  for (let page = 0; ; page += 1) {
    const batch = await requestJson<ModerationUser[]>(
      `/api/users/moderation?page=${page}&size=${size}`,
      { accessToken, signal },
    )

    users.push(...batch)
    if (batch.length < size) return users
  }
}

export function updateAccountStatus(
  accessToken: string,
  userId: string,
  status: AccountStatus,
) {
  return requestJson<{ status: AccountStatus }>(
    `/api/users/${encodeURIComponent(userId)}/status`,
    { accessToken, method: 'PATCH', body: { status } },
  )
}