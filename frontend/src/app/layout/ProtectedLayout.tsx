import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'

import { useCurrentUserQuery, useLogoutMutation } from '../../features/auth/hooks'
import { IdleSessionManager } from '../../features/auth/IdleSessionManager'

export function ProtectedLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const logout = useLogoutMutation()
  const currentUser = useCurrentUserQuery()

  const isHome = location.pathname === '/dashboard'
  const isCompanyView = location.pathname === '/applications' && new URLSearchParams(location.search).get('groupBy') === 'COMPANY'
  const isApplications = (location.pathname === '/applications'
    || location.pathname.startsWith('/applications/')) && !isCompanyView
  const isTrash = location.pathname === '/trash'
  const isInquiryCreate = location.pathname === '/inquiries/new'
  const isInquiryHistory = (location.pathname === '/inquiries' || location.pathname.startsWith('/inquiries/')) && !isInquiryCreate
  const isAdminInquiries = location.pathname === '/admin/inquiries' || location.pathname.startsWith('/admin/inquiries/')

  useEffect(() => {
    setMobileMenuOpen(false)
  }, [location.pathname, location.search])

  useEffect(() => {
    if (!mobileMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [mobileMenuOpen])

  const handleLogout = async () => {
    try {
      await logout.mutateAsync()
    } catch {
      // 로컬 인증 정보는 mutation의 onSettled에서 항상 정리한다.
    } finally {
      navigate('/login', { replace: true })
    }
  }

  const navigation = (
    <nav className="primary-navigation" aria-label="주요 메뉴">
      <Link to="/dashboard" aria-current={isHome ? 'page' : undefined}>
        <span className="navigation-icon" aria-hidden="true">⌂</span>
        <span>대시보드</span>
      </Link>
      <Link to="/applications?groupBy=COMPANY" aria-current={isCompanyView ? 'page' : undefined}>
        <span className="navigation-icon" aria-hidden="true">▤</span>
        <span>기업별 보기</span>
      </Link>
      <Link to="/applications" aria-current={isApplications ? 'page' : undefined}>
        <span className="navigation-icon" aria-hidden="true">✓</span>
        <span>지원 현황</span>
      </Link>
      <Link to="/trash" aria-current={isTrash ? 'page' : undefined}>
        <span className="navigation-icon" aria-hidden="true">⌫</span>
        <span>휴지통</span>
      </Link>
      {currentUser.data?.role === 'ADMIN' && <Link to="/admin/inquiries" aria-current={isAdminInquiries ? 'page' : undefined}>
        <span className="navigation-icon" aria-hidden="true">⚙</span>
        <span>문의 관리</span>
      </Link>}
    </nav>
  )

  const actions = (
    <div className="sidebar-action-group">
      <Link className="sidebar-inquiry-history-button" to="/inquiries" aria-current={isInquiryHistory ? 'page' : undefined}>문의 내역</Link>
      <Link className="sidebar-inquiry-button" to="/inquiries/new" aria-current={isInquiryCreate ? 'page' : undefined}>문의하기</Link>
      <Link className="sidebar-new-application" to="/applications/new">＋ 새 지원 기록</Link>
    </div>
  )

  const account = (
    <div className="sidebar-account" role="group" aria-label="사용자 메뉴">
      {currentUser.data?.profileImageUrl
        ? <img className="header-avatar" src={currentUser.data.profileImageUrl} alt="" referrerPolicy="no-referrer" />
        : <span className="header-avatar-fallback" aria-hidden="true">{currentUser.data?.name?.slice(0, 1) || '사'}</span>}
      <div className="sidebar-account-copy">
        <span className="header-account-name">{currentUser.data?.name || '사용자'}</span>
        {currentUser.data?.email && <span className="sidebar-account-email">{currentUser.data.email}</span>}
      </div>
      <button type="button" className="header-logout" onClick={handleLogout} disabled={logout.isPending}>
        {logout.isPending ? '로그아웃 중…' : '로그아웃'}
      </button>
    </div>
  )

  return (
    <div className="protected-layout">
      <IdleSessionManager />
      <aside className="app-sidebar" aria-label="ApplyLog 사이드바">
        <Link className="app-brand" to="/dashboard" aria-label="ApplyLog 홈">
          <span className="app-brand-mark" aria-hidden="true">↗</span>
          <span><strong>Apply log</strong><small>취업 지원 관리</small></span>
        </Link>
        <div className="sidebar-navigation">{navigation}</div>
        <div className="sidebar-bottom">
          {actions}
          {account}
        </div>
      </aside>
      <header className="mobile-app-header">
        <Link className="app-brand" to="/dashboard" aria-label="ApplyLog 홈">
          <span className="app-brand-mark" aria-hidden="true">↗</span>
          <strong>Apply log</strong>
        </Link>
        <button type="button" className="mobile-menu-button" aria-label="메뉴 열기" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(true)}>☰</button>
      </header>
      {mobileMenuOpen && <div className="mobile-sidebar-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMobileMenuOpen(false) }}>
        <aside className="mobile-sidebar" aria-label="모바일 메뉴">
          <div className="mobile-sidebar-heading">
            <Link className="app-brand" to="/dashboard" aria-label="ApplyLog 홈">
              <span className="app-brand-mark" aria-hidden="true">↗</span>
              <span><strong>Apply log</strong><small>취업 지원 관리</small></span>
            </Link>
            <button type="button" className="mobile-menu-button" aria-label="메뉴 닫기" onClick={() => setMobileMenuOpen(false)}>×</button>
          </div>
          <div className="sidebar-navigation">{navigation}</div>
          <div className="sidebar-bottom">{actions}{account}</div>
        </aside>
      </div>}
      <main className="app-main protected-content">
        <Outlet />
      </main>
    </div>
  )
}
