import { requestJson } from '../../api/client'

export type Book = {
  id: string
  title: string
  description: string | null
  status: 'AVAILABLE' | 'BORROWED' | 'BLOCKED'
  genreName: string | null
  authorName: string | null
  ownerName: string
  ownerId: string
}

export function getBooks(accessToken: string, signal: AbortSignal) {
  return requestJson<Book[]>('/api/v1/books/cards', { accessToken, signal })
}