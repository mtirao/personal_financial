import { ApiError, http, toApiError } from '@/lib/http'
import { isMockAuth } from '@/lib/mock'
import { mockAuthApi } from './mockApi'
import type { LoginCredentials, User } from './types'

/**
 * BFF contract (wanaka_bff, cookie session; the JWT from wanaka_authentication stays in the BFF):
 *   POST /auth/login   { username, password, rememberMe } -> 200 { user } + httpOnly cookie
 *                      | 401 (wanaka_authentication's { errorCode, errorMessage } passed through)
 *                      | 502 { error: "auth_unavailable" | "invalid_auth_response" }
 *   GET  /auth/me      -> 200 { user } | 401
 *   POST /auth/logout  -> 200 { ok: true } (clears the cookie)
 *
 * `user` is whatever the BFF knows: wanaka_authentication only returns a JWT, so today it is the
 * token claims (`sub`, `aud`, `exp`) plus `id` (= sub) and the `username` used to sign in.
 */
export interface AuthApi {
  login(credentials: LoginCredentials): Promise<User>
  me(): Promise<User | null>
  logout(): Promise<void>
}

/** User as returned by the BFF; every field is optional because it depends on the auth service. */
interface BffUser {
  id?: string
  sub?: string
  username?: string
  email?: string
  name?: string
}

/** Maps the BFF's user onto the app's `User`, filling the gaps from the sign-in name. */
export function toUser(raw: BffUser): User {
  const username = raw.username ?? raw.email ?? ''
  const isEmail = username.includes('@')
  return {
    id: raw.id ?? raw.sub ?? username,
    email: raw.email ?? (isEmail ? username : ''),
    name: raw.name || (isEmail ? username.split('@')[0] : username) || 'User',
  }
}

const bffAuthApi: AuthApi = {
  async login(credentials) {
    try {
      const { data } = await http.post<{ user: BffUser }>('/auth/login', credentials)
      return toUser(data.user)
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.status === 401) throw new ApiError('Incorrect username or password', 401)
      if (apiError.status === undefined || apiError.status >= 500) {
        throw new ApiError(
          'The sign-in service is unavailable right now. Please try again in a moment.',
          apiError.status,
        )
      }
      throw apiError
    }
  },

  async me() {
    try {
      const { data } = await http.get<{ user: BffUser }>('/auth/me')
      return toUser(data.user)
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.status === 401) return null
      throw apiError
    }
  },

  async logout() {
    await http.post('/auth/logout')
  },
}

export const authApi: AuthApi = isMockAuth ? mockAuthApi : bffAuthApi
