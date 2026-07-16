import { apiClient } from '../../api/client'
export { getApiError } from '../../api/errors'
import type { CurrentUser, SignupResponse, TokenResponse } from './types'

export async function signup(input: { email: string; password: string }) {
  const { data } = await apiClient.post<SignupResponse>('/auth/signup', input)
  return data
}

export async function login(input: { email: string; password: string }) {
  const { data } = await apiClient.post<TokenResponse>('/auth/login', input)
  return data
}

export async function logout(refreshToken: string) {
  await apiClient.post('/auth/logout', { refreshToken })
}

export async function getCurrentUser() {
  const { data } = await apiClient.get<CurrentUser>('/users/me')
  return data
}
