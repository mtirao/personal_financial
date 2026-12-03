import axios, { AxiosError, type AxiosResponse } from 'axios'

/**
 * Shared HTTP client for talking to the BFF.
 * Auth is cookie-based (httpOnly session cookie set by the BFF), so we only
 * need `withCredentials` — the frontend never stores tokens.
 */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
})

export class ApiError extends Error {
  readonly status: number | undefined

  constructor(message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof AxiosError) {
    // BFF errors use { message }; errors passed through from wanaka services use { errorMessage }.
    const data = error.response?.data as { message?: string; errorMessage?: string } | undefined
    return new ApiError(data?.message ?? data?.errorMessage ?? error.message, error.response?.status)
  }
  return new ApiError(error instanceof Error ? error.message : 'Unexpected error')
}

/** Awaits an axios call and returns its body, normalizing failures to ApiError. */
export async function request<T>(call: Promise<AxiosResponse<T>>): Promise<T> {
  try {
    return (await call).data
  } catch (error) {
    throw toApiError(error)
  }
}
