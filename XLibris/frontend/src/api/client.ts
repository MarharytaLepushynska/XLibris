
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

async function readError(response: Response): Promise<never> {
    const problem = await response.json().catch(() => null)
    const detail = response.status < 500 && typeof problem?.detail === 'string'
        ? problem.detail
        : `Помилка сервера (${response.status}).`

    throw new ApiError(response.status, detail)
}

// Спільна обробка успішної відповіді
async function readResponse<T>(response: Response): Promise<T> {
    if (
        response.status === 204 ||
        response.headers.get('content-length') === '0'
    ) {
        return undefined as T
    }

    return await response.json() as T
}

export async function requestJson<T>(
    path: `/api/${string}`,
    options: ApiRequest = {},
): Promise<T> {
    const headers = new Headers({
        Accept: 'application/json, application/problem+json',
    })

    if (window.location.hostname.endsWith('.ngrok-free.dev')) {
        headers.set('ngrok-skip-browser-warning', 'true')
    }

    if (options.body !== undefined) {
        headers.set('Content-Type', 'application/json')
    }

    if (options.accessToken) {
        headers.set('Authorization', `Bearer ${options.accessToken}`)
    }

    const response = await fetch(path, {
        method: options.method ?? 'GET',
        headers,
        body: options.body === undefined
            ? undefined
            : JSON.stringify(options.body),
        signal: options.signal,
        credentials: 'omit',
        redirect: 'error',
    })

    if (!response.ok) {
        return readError(response)
    }

    return readResponse<T>(response)
}

type UploadRequest = {
    accessToken: string
    signal?: AbortSignal
}

export async function uploadFile<T>(
    path: `/api/${string}`,
    file: File,
    options: UploadRequest,
): Promise<T> {
    const body = new FormData()
    body.append('file', file)

    const headers = new Headers({
        Accept: 'application/json, application/problem+json',
        Authorization: `Bearer ${options.accessToken}`,
    })

    const response = await fetch(path, {
        method: 'POST',
        headers,
        body,
        signal: options.signal,
        credentials: 'omit',
        redirect: 'error',
    })

    if (!response.ok) {
        return readError(response)
    }

    return readResponse<T>(response)
}
