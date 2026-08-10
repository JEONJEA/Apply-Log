import type { TokenResponse } from './types'

const REFRESH_TOKEN_KEY = 'applylog.refreshToken'
const LAST_ACTIVITY_KEY = 'applylog.lastActivityAt'
let accessToken: string | null = null
export type SessionExpirationReason = 'idle_timeout' | 'session_expired'
const expirationListeners = new Set<(reason: SessionExpirationReason) => void>()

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
    session()?.setItem(LAST_ACTIVITY_KEY, String(Date.now()))
  },
  clear: () => {
    accessToken = null
    session()?.removeItem(REFRESH_TOKEN_KEY)
    session()?.removeItem(LAST_ACTIVITY_KEY)
  },
  getLastActivityAt: () => {
    const value = session()?.getItem(LAST_ACTIVITY_KEY)
    if (!value) return null
    const timestamp = Number(value)
    return Number.isFinite(timestamp) ? timestamp : null
  },
  markActivity: () => {
    session()?.setItem(LAST_ACTIVITY_KEY, String(Date.now()))
  },
}

export function subscribeToSessionExpiration(listener: (reason: SessionExpirationReason) => void) {
  expirationListeners.add(listener)
  return () => {
    expirationListeners.delete(listener)
  }
}

export function notifySessionExpired(reason: SessionExpirationReason = 'session_expired') {
  expirationListeners.forEach((listener) => listener(reason))
}
