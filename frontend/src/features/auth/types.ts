export type UserRole = 'USER' | 'ADMIN'

export interface CurrentUser {
  id: string
  email: string | null
  name: string
  profileImageUrl: string | null
  providers: Array<'GOOGLE' | 'NAVER'>
  role: UserRole
}

export interface TokenResponse {
  tokenType: 'Bearer'
  accessToken: string
  accessTokenExpiresIn: number
  refreshToken: string
  refreshTokenExpiresIn: number
}
