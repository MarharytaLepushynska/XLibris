import { requestJson } from '../../api/client'

export type Session = {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
}

export function login(email: string, password: string) {
  return requestJson<Session>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  })
}
export type AccountStatus = 'ACTIVE' | 'BLOCKED'

export function getAccountStatus(accessToken: string, signal: AbortSignal) {
  return requestJson<{ status: AccountStatus }>(
    '/api/users/me/status',
    { accessToken, signal },
  )
}

export function hasUserRole(accessToken: string): boolean {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return false

    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const { roles } = JSON.parse(atob(base64))
    return Array.isArray(roles) && roles.includes('ROLE_USER')
  } catch {
    return false
  }
}
