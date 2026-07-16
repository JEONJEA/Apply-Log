import { useNavigate } from 'react-router-dom'

import { useCurrentUserQuery, useLogoutMutation } from '../features/auth/hooks'

export function DashboardPage() {
  const navigate = useNavigate()
  const currentUser = useCurrentUserQuery()
  const logout = useLogoutMutation()

  const handleLogout = async () => {
    await logout.mutateAsync()
    navigate('/login', { replace: true })
  }

  return (
    <section className="dashboard-card">
      <h1>ApplyLog 대시보드</h1>
      <p>로그인 사용자: <strong>{currentUser.data?.email}</strong></p>
      <p>대시보드 기능은 추후 구현됩니다.</p>
      <button type="button" onClick={handleLogout} disabled={logout.isPending}>로그아웃</button>
    </section>
  )
}
