import { Link, useNavigate } from 'react-router-dom'

import { useCurrentUserQuery, useLogoutMutation } from '../features/auth/hooks'

export function DashboardPage() {
  const navigate = useNavigate()
  const currentUser = useCurrentUserQuery()
  const logout = useLogoutMutation()

  const handleLogout = async () => {
    try {
      await logout.mutateAsync()
    } catch {
      // 로컬 인증 정보는 mutation의 onSettled에서 항상 정리한다.
    } finally {
      navigate('/login', { replace: true })
    }
  }

  return (
    <section className="dashboard-card">
      <h1>ApplyLog 대시보드</h1>
      <p>로그인 사용자: <strong>{currentUser.data?.email}</strong></p>
      <p>대시보드 기능은 추후 구현됩니다.</p>
      <p><Link to="/companies">기업 및 채용공고 관리</Link></p>
      <button type="button" onClick={handleLogout} disabled={logout.isPending}>로그아웃</button>
    </section>
  )
}
