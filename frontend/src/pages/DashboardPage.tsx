import { Link } from 'react-router-dom'

import { useCurrentUserQuery } from '../features/auth/hooks'

export function DashboardPage() {
  const currentUser = useCurrentUserQuery()

  return (
    <section className="dashboard-card">
      <h1>ApplyLog에 오신 것을 환영합니다.</h1>
      <p>로그인 사용자: <strong>{currentUser.data?.email}</strong></p>
      <p><Link className="dashboard-link" to="/companies">기업 관리 바로가기</Link></p>
      <p><Link className="dashboard-link" to="/applications/new">새 지원 등록</Link></p>
      <p>대시보드 통계는 추후 구현됩니다.</p>
    </section>
  )
}
