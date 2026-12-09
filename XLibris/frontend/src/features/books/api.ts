import { requestJson } from '../../api/client'

export type Book = {
  id: string
  title: string
  description: string | null
  status: 'AVAILABLE' | 'BORROWED' | 'BLOCKED'
  ownerId: string
}

export function getBooks(accessToken: string, signal: AbortSignal) {
  return requestJson<Book[]>('/api/v1/books', { accessToken, signal })
}