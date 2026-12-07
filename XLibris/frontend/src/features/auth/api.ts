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
