
import { requestJson } from '../../api/client'

export type CurrentUser = {
    id: string
    email: string
}

export type UserProfileResponse = {
    id: string
    name: string
    city: string
    photoURL: string | null
    registrationDate: string
    role: string
    ownerRating: number | null
    borrowerRating: number | null
    successfulOwnerLoans: number
    successfulBorrowerLoans: number
    overdueReturnsCount: number
}

export type UpdateUserProfileRequest = {
    id: string
    name: string
    city: string
    photoURL: string | null
    email: string
    phone: string
    password: null
}

export type MyProfileResponse = {
    id: string
    name: string
    city: string
    photoURL: string | null
    email: string
    phone: string
    registrationDate: string
    role: string
    accountStatus: string
    ownerRating: number | null
    borrowerRating: number | null
    successfulOwnerLoans: number
    successfulBorrowerLoans: number
    overdueReturnsCount: number
    themeMode: 'LIGHT' | 'DARK'
    colorPalette: 'LATTE' | 'SAGE' | 'ROSE' | 'ESPRESSO'
}

export type UserPreferencesRequest = {
    themeMode: MyProfileResponse['themeMode']
    colorPalette: MyProfileResponse['colorPalette']
}

export type ChangePasswordRequest = {
    currentPassword: string
    newPassword: string
}

export function getCurrentUser(
    accessToken: string,
    signal?: AbortSignal,
): Promise<CurrentUser> {
    return requestJson<CurrentUser>('/api/users/me', {
        accessToken,
        signal,
    })
}

export function getUserProfile(
    id: string,
    accessToken: string,
    signal?: AbortSignal,
): Promise<UserProfileResponse> {
    return requestJson<UserProfileResponse>(`/api/users/${id}`, {
        accessToken,
        signal,
    })
}

export function getMyProfile(
    accessToken: string,
    signal?: AbortSignal,
): Promise<MyProfileResponse> {
    return requestJson<MyProfileResponse>('/api/users/me/profile', {
        accessToken,
        signal,
    })
}

export function updateMyPreferences(
    preferences: UserPreferencesRequest,
    accessToken: string,
): Promise<MyProfileResponse> {
    return requestJson<MyProfileResponse>('/api/users/me/preferences', {
        method: 'PATCH',
        body: preferences,
        accessToken,
    })
}

export function updateUserProfile(
    profile: UpdateUserProfileRequest,
    accessToken: string,
): Promise<UserProfileResponse> {
    return requestJson<UserProfileResponse>(`/api/users/${profile.id}`, {
        method: 'PUT',
        body: profile,
        accessToken,
    })
}

export function changeMyPassword(
    request: ChangePasswordRequest,
    accessToken: string,
): Promise<void> {
    return requestJson<void>('/api/users/me/password', {
        method: 'POST',
        body: request,
        accessToken,
    })
}
