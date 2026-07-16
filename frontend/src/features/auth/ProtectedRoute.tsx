import { useEffect, useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'

import { useCurrentUserQuery } from './hooks'
import { subscribeToSessionExpiration, tokenStorage } from './tokenStorage'

export function ProtectedRoute() {
  const [sessionExpired, setSessionExpired] = useState(false)
  const hasSession = tokenStorage.hasSession()
  const currentUser = useCurrentUserQuery(hasSession && !sessionExpired)

  useEffect(() => subscribeToSessionExpiration(() => setSessionExpired(true)), [])

  if (!hasSession || sessionExpired || currentUser.isError) {
    tokenStorage.clear()
    return <Navigate to="/login" replace />
  }
  if (currentUser.isPending) return <p role="status">로그인 정보를 확인하는 중입니다.</p>
  return <Outlet />
}
