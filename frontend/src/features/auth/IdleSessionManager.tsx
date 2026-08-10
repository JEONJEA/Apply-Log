import { useCallback, useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { env } from '../../app/config/env'
import { logout, recordActivity } from './api'
import { notifySessionExpired, tokenStorage } from './tokenStorage'

const HEARTBEAT_INTERVAL_MS = 60_000
const DEFAULT_WARNING_MS = 60_000
const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  'pointerdown',
  'keydown',
  'touchstart',
  'scroll',
]

interface IdleSessionManagerProps {
  timeoutMs?: number
}

export function IdleSessionManager({ timeoutMs = env.authIdleTimeoutMs }: IdleSessionManagerProps) {
  const queryClient = useQueryClient()
  const [showWarning, setShowWarning] = useState(false)
  const expiring = useRef(false)
  const lastHeartbeatAt = useRef(0)

  const expire = useCallback(async () => {
    if (expiring.current) return
    expiring.current = true

    const refreshToken = tokenStorage.getRefreshToken()
    if (refreshToken) {
      try {
        await logout(refreshToken)
      } catch {
        // The server may already have expired the idle session. Local cleanup still runs.
      }
    }

    queryClient.clear()
    tokenStorage.clear()
    notifySessionExpired('idle_timeout')
  }, [queryClient])

  useEffect(() => {
    if (!tokenStorage.hasSession()) return

    const warningMs = Math.min(DEFAULT_WARNING_MS, Math.max(1_000, Math.floor(timeoutMs / 3)))
    const markActivity = () => {
      if (expiring.current || !tokenStorage.hasSession()) return

      const now = Date.now()
      const lastActivityAt = tokenStorage.getLastActivityAt() ?? now
      if (now - lastActivityAt >= timeoutMs) {
        void expire()
        return
      }

      tokenStorage.markActivity()
      setShowWarning(false)
      if (now - lastHeartbeatAt.current < HEARTBEAT_INTERVAL_MS) return

      lastHeartbeatAt.current = now
      void recordActivity().catch(() => undefined)
    }

    const checkIdle = () => {
      if (expiring.current || !tokenStorage.hasSession()) return

      const now = Date.now()
      const lastActivityAt = tokenStorage.getLastActivityAt() ?? now
      const elapsed = now - lastActivityAt
      if (elapsed >= timeoutMs) {
        void expire()
        return
      }
      setShowWarning(elapsed >= timeoutMs - warningMs)
    }

    if (tokenStorage.getLastActivityAt() === null) {
      tokenStorage.markActivity()
    }
    checkIdle()
    const interval = window.setInterval(checkIdle, 1_000)
    ACTIVITY_EVENTS.forEach((eventName) => window.addEventListener(eventName, markActivity, { passive: true }))

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') checkIdle()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      window.clearInterval(interval)
      ACTIVITY_EVENTS.forEach((eventName) => window.removeEventListener(eventName, markActivity))
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [expire, timeoutMs])

  if (!showWarning) return null

  const continueSession = () => {
    tokenStorage.markActivity()
    setShowWarning(false)
    lastHeartbeatAt.current = Date.now()
    void recordActivity().catch(() => undefined)
  }

  return (
    <div className="idle-session-warning" role="dialog" aria-modal="true" aria-labelledby="idle-session-title">
      <div className="idle-session-warning-card">
        <h2 id="idle-session-title">로그인 세션이 곧 만료됩니다.</h2>
        <p>활동이 없으면 잠시 후 자동 로그아웃됩니다.</p>
        <button type="button" onClick={continueSession}>계속 사용하기</button>
      </div>
    </div>
  )
}
