import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'

import { useCurrentUserQuery } from './hooks'
import { subscribeToSessionExpiration, tokenStorage, type SessionExpirationReason } from './tokenStorage'

export function ProtectedRoute() {
  const [sessionExpirationReason, setSessionExpirationReason] = useState<SessionExpirationReason | null>(null)
  const hasSession = tokenStorage.hasSession()
  const currentUser = useCurrentUserQuery(hasSession && !sessionExpirationReason)

  useEffect(() => subscribeToSessionExpiration(setSessionExpirationReason), [])

  if (!hasSession || sessionExpirationReason || currentUser.isError) {
    tokenStorage.clear()
    return (
      <Navigate
        to={sessionExpirationReason === 'idle_timeout' ? '/login?reason=idle_timeout' : '/login'}
        replace
      />
    )
  }
  if (currentUser.isPending) return <p role="status">로그인 정보를 확인하는 중입니다.</p>
  return <Outlet />
}
