export type UserRole = 'USER'

export interface CurrentUser {
  id: string
  email: string
  role: UserRole
}

export interface TokenResponse {
  tokenType: 'Bearer'
  accessToken: string
  accessTokenExpiresIn: number
  refreshToken: string
  refreshTokenExpiresIn: number
}

export interface SignupResponse {
  id: string
  email: string
  createdAt: string
}
