export interface User {
  id: string
  email: string
  name: string
}

export interface LoginCredentials {
  /** Email or username, as registered in wanaka_authentication. */
  username: string
  password: string
  rememberMe: boolean
}
