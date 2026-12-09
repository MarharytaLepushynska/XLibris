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

export function getCurrentUser(accessToken: string, signal: AbortSignal) {
  return requestJson<{ id: string; email: string }>('/api/users/me', { accessToken, signal })
}

export function hasUserRole(accessToken: string): boolean {
  return hasRole(accessToken, 'USER')
}

export type Role = 'USER' | 'MODERATOR' | 'ADMIN'

export function hasRole(accessToken: string, role: Role): boolean {
  try {
    const payload = accessToken.split('.')[1]
    if (!payload) return false

    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const { roles } = JSON.parse(atob(base64))

    return Array.isArray(roles) && roles.includes(`ROLE_${role}`)
  } catch {
    return false
  }
}

export type RegistrationRequest = {
  name: string
  city: string
  email: string
  phone: string
  password: string
}

export function register(body: RegistrationRequest) {
  return requestJson<{ id: string }>('/api/users', {
    method: 'POST',
    body,
  })
}
