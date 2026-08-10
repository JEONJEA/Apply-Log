import { apiClient } from '../../api/client'
import { env } from '../../app/config/env'
export { getApiError } from '../../api/errors'
import type { CurrentUser, TokenResponse } from './types'

export type OAuthProvider = 'google' | 'naver'

export function beginOAuthLogin(provider: OAuthProvider) {
  window.location.assign(`${env.oauthBaseUrl}/oauth2/authorization/${provider}`)
}

export async function exchangeOAuthCode(code: string) {
  const { data } = await apiClient.post<TokenResponse>('/auth/oauth/exchange', { code })
  return data
}

export async function logout(refreshToken: string) {
  await apiClient.post('/auth/logout', { refreshToken })
}

export async function recordActivity() {
  await apiClient.post('/auth/activity')
}

export async function getCurrentUser() {
  const { data } = await apiClient.get<CurrentUser>('/users/me')
  return data
}
