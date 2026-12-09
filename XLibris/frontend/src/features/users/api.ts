import { requestJson } from '../../api/client'
import type { AccountStatus, Role } from '../auth/api'

export type ModerationUser = {
  id: string
  name: string
  email: string
  phone: string | null
  city: string
  photoURL: string | null
  registrationDate: string
  role: Role
  accountStatus: AccountStatus
  ownerRating: number | null
  borrowerRating: number | null
  successfulOwnerLoans: number
  successfulBorrowerLoans: number
  overdueReturnsCount: number
}


type ModerationUserDto = Omit<ModerationUser, 'photoURL'> & {
  photoUrl: string | null
}

export async function getModerationUsers(
    accessToken: string,
    signal: AbortSignal,
): Promise<ModerationUser[]> {
  const size = 100
  const users: ModerationUser[] = []

  for (let page = 0; ; page += 1) {
    const batch = await requestJson<ModerationUserDto[]>(
        `/api/users/moderation?page=${page}&size=${size}`,
        { accessToken, signal },
    )

    users.push(
        ...batch.map(user => ({
          ...user,
          photoURL: user.photoUrl,
        })),
    )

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

export type AdminUserUpdateRequest = Pick<
  ModerationUser,
  | 'id' | 'name' | 'city' | 'photoURL' | 'email' | 'role'
  | 'successfulOwnerLoans' | 'successfulBorrowerLoans' | 'overdueReturnsCount'
> & {
  phone: string
  ownerRating: number
  borrowerRating: number
}

type AdminUserUpdateResponse = Pick<
  ModerationUser,
  | 'id' | 'name' | 'city' | 'photoURL' | 'role'
  | 'ownerRating' | 'borrowerRating'
  | 'successfulOwnerLoans' | 'successfulBorrowerLoans' | 'overdueReturnsCount'
>

export function updateUserAsAdmin(
  accessToken: string,
  request: AdminUserUpdateRequest,
) {
  return requestJson<AdminUserUpdateResponse>(
    `/api/users/${encodeURIComponent(request.id)}/admin`,
    { accessToken, method: 'PUT', body: request },
  )
}

export type UserContactInfo = {
  email: string
  phone: string
}

export function getUserContactInfo(
    userId: string,
    accessToken: string,
    signal?: AbortSignal,
): Promise<UserContactInfo> {
  return requestJson<UserContactInfo>(
      `/api/users/${encodeURIComponent(userId)}/contact`,
      {
        accessToken,
        signal,
      },
  )
}