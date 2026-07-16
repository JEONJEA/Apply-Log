import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'

import { env } from '../app/config/env'
import { notifySessionExpired, tokenStorage } from '../features/auth/tokenStorage'
import type { TokenResponse } from '../features/auth/types'

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10_000,
})

export const authRefreshClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: { 'Content-Type': 'application/json' },
  timeout: 10_000,
})

type RetriableRequestConfig = InternalAxiosRequestConfig & { _authRetried?: boolean }
let refreshPromise: Promise<string> | null = null

function refreshAccessToken(refreshToken: string) {
  if (!refreshPromise) {
    refreshPromise = authRefreshClient
      .post<TokenResponse>('/auth/refresh', { refreshToken })
      .then(({ data }) => {
        tokenStorage.setTokens(data)
        return data.accessToken
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

function expireSession() {
  tokenStorage.clear()
  notifySessionExpired()
}

apiClient.interceptors.request.use((config) => {
  const accessToken = tokenStorage.getAccessToken()
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401 || !error.config) {
      return Promise.reject(error)
    }

    const originalRequest = error.config as RetriableRequestConfig
    const refreshToken = tokenStorage.getRefreshToken()
    if (originalRequest._authRetried || originalRequest.url?.includes('/auth/refresh') || !refreshToken) {
      expireSession()
      return Promise.reject(error)
    }

    originalRequest._authRetried = true
    try {
      const accessToken = await refreshAccessToken(refreshToken)
      originalRequest.headers.Authorization = `Bearer ${accessToken}`
      return apiClient(originalRequest)
    } catch (refreshError) {
      expireSession()
      return Promise.reject(refreshError)
    }
  },
)
