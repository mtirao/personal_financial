import { ApiError, http, toApiError } from '@/lib/http'
import { mockAuthApi } from './mockApi'
import type { LoginCredentials, User } from './types'

/**
 * Expected BFF contract (cookie session):
 *   POST /auth/login   { email, password, rememberMe } -> 200 User (sets httpOnly cookie) | 401
 *   GET  /auth/me                                      -> 200 User | 401
 *   POST /auth/logout                                  -> 204 (clears cookie)
 */
export interface AuthApi {
  login(credentials: LoginCredentials): Promise<User>
  me(): Promise<User | null>
  logout(): Promise<void>
}

const bffAuthApi: AuthApi = {
  async login(credentials) {
    try {
      const { data } = await http.post<User>('/auth/login', credentials)
      return data
    } catch (error) {
      const apiError = toApiError(error)
      if (apiError.status === 401) {
        throw new ApiError('Invalid email or password', 401)
      }
      throw apiError
    }
  },

  async me() {
    try {
      const { data } = await http.get<User>('/auth/me')
      return data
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

const flag = import.meta.env.VITE_USE_MOCK_AUTH
const useMock = flag === 'true' || (flag !== 'false' && import.meta.env.DEV)

export const authApi: AuthApi = useMock ? mockAuthApi : bffAuthApi
