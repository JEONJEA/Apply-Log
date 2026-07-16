import type { TokenResponse } from './types'

const REFRESH_TOKEN_KEY = 'applylog.refreshToken'
let accessToken: string | null = null
const expirationListeners = new Set<() => void>()

function session() {
  return typeof window === 'undefined' ? null : window.sessionStorage
}

export const tokenStorage = {
  getAccessToken: () => accessToken,
  getRefreshToken: () => session()?.getItem(REFRESH_TOKEN_KEY) ?? null,
  hasSession: () => Boolean(accessToken || session()?.getItem(REFRESH_TOKEN_KEY)),
  setTokens: (tokens: TokenResponse) => {
    accessToken = tokens.accessToken
    session()?.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken)
  },
  clear: () => {
    accessToken = null
    session()?.removeItem(REFRESH_TOKEN_KEY)
  },
}

export function subscribeToSessionExpiration(listener: () => void) {
  expirationListeners.add(listener)
  return () => {
    expirationListeners.delete(listener)
  }
}

export function notifySessionExpired() {
  expirationListeners.forEach((listener) => listener())
}
