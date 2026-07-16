import axios from 'axios'

import { apiClient } from '../../api/client'
import type { ApiErrorResponse, CurrentUser, SignupResponse, TokenResponse } from './types'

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

export function getApiError(error: unknown): ApiErrorResponse | null {
  return axios.isAxiosError<ApiErrorResponse>(error) ? (error.response?.data ?? null) : null
}
