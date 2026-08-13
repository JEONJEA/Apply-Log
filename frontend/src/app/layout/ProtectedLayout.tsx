import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useCurrentUserQuery, useLogoutMutation } from '../../features/auth/hooks'
import { IdleSessionManager } from '../../features/auth/IdleSessionManager'

export function ProtectedLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const logout = useLogoutMutation()
  const currentUser = useCurrentUserQuery()

  const isHome = location.pathname === '/dashboard'
  const isCompanyView = location.pathname === '/applications' && new URLSearchParams(location.search).get('groupBy') === 'COMPANY'
  const isCompanies = isCompanyView || location.pathname === '/companies'
    || location.pathname.startsWith('/companies/')
    || location.pathname.startsWith('/job-postings/')
  const isApplications = (location.pathname === '/applications'
    || location.pathname.startsWith('/applications/')) && !isCompanyView
  const isTrash = location.pathname === '/trash'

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
    <div className="protected-layout">
      <IdleSessionManager />
      <header className="app-header">
        <div className="app-header-inner">
          <Link className="app-logo" to="/dashboard" aria-label="ApplyLog 홈">ApplyLog</Link>
          <nav className="primary-navigation" aria-label="주요 메뉴">
            <Link to="/dashboard" aria-current={isHome ? 'page' : undefined}>홈</Link>
            <Link to="/applications?groupBy=COMPANY" aria-current={isCompanies ? 'page' : undefined}>기업별 보기</Link>
            <Link to="/applications" aria-current={isApplications ? 'page' : undefined}>지원 현황</Link>
            <Link to="/trash" aria-current={isTrash ? 'page' : undefined}>휴지통</Link>
            <Link className="header-new-application" to="/applications/new">+ 새 지원 기록</Link>
          </nav>
          <div className="header-account" role="group" aria-label="사용자 메뉴">
            {currentUser.data?.profileImageUrl
              ? <img className="header-avatar" src={currentUser.data.profileImageUrl} alt="" referrerPolicy="no-referrer" />
              : <span className="header-avatar-fallback" aria-hidden="true">{currentUser.data?.name?.slice(0, 1) || '사'}</span>}
            <span className="header-account-name">{currentUser.data?.name || '사용자'}</span>
            <button type="button" className="header-logout" onClick={handleLogout} disabled={logout.isPending}>
              로그아웃
            </button>
          </div>
        </div>
      </header>
      <main className="app-main protected-content">
        <Outlet />
      </main>
    </div>
  )
}
