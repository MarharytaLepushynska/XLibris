export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

type ApiRequest = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
  accessToken?: string
}

export async function requestJson<T>(path: `/api/${string}`, options: ApiRequest = {}): Promise<T> {
  const headers = new Headers({ Accept: 'application/json, application/problem+json' })
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }
  if (options.accessToken) {
    headers.set('Authorization', `Bearer ${options.accessToken}`)
  }

  const response = await fetch(path, {
    method: options.method ?? 'GET',
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
    credentials: 'omit',
    redirect: 'error',
  })

  if (!response.ok) {
    const problem = await response.json().catch(() => null)
    const detail = response.status < 500 && typeof problem?.detail === 'string'
      ? problem.detail
      : `Помилка сервера (${response.status}).`
    throw new ApiError(response.status, detail)
  }

  return response.json()
}
