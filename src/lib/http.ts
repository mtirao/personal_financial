import axios, { AxiosError } from 'axios'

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
    const data = error.response?.data as { message?: string } | undefined
    return new ApiError(data?.message ?? error.message, error.response?.status)
  }
  return new ApiError(error instanceof Error ? error.message : 'Unexpected error')
}
