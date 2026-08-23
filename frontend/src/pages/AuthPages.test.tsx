import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { ProtectedLayout } from '../app/layout/ProtectedLayout'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { tokenStorage } from '../features/auth/tokenStorage'
import { DashboardPage } from './DashboardPage'
import { LoginPage } from './LoginPage'
import { OAuthCallbackPage } from './OAuthCallbackPage'
import '../styles/global.css'

const apiMocks = vi.hoisted(() => ({
  beginOAuthLogin: vi.fn(),
  exchangeOAuthCode: vi.fn(),
  logout: vi.fn(),
  recordActivity: vi.fn(),
  getCurrentUser: vi.fn(),
  getDashboard: vi.fn(),
}))

vi.mock('../features/auth/api', () => ({
  ...apiMocks,
  getApiError: (error: { apiError?: unknown }) => error?.apiError ?? null,
}))

vi.mock('../features/dashboard/api', () => ({
  getDashboard: apiMocks.getDashboard,
}))

const emptyDashboard = {
  summary: { totalApplications: 0, plannedApplications: 0, activeApplications: 0, passedApplications: 0, failedApplications: 0, withdrawnApplications: 0 },
  applicationStatusCounts: ['PLANNED', 'APPLIED', 'IN_PROGRESS', 'PASSED', 'FAILED', 'WITHDRAWN'].map((status) => ({ status, count: 0 })),
  upcomingDeadlines: [], upcomingStages: [], recentApplications: [],
}

const tokens = {
  tokenType: 'Bearer' as const,
  accessToken: 'access-token',
  accessTokenExpiresIn: 1800,
  refreshToken: 'refresh-token',
  refreshTokenExpiresIn: 1209600,
}
const user = {
  id: '3f94b476-35b3-4f74-80e8-751676847b11',
  email: 'user@example.com',
  name: '지원자',
  profileImageUrl: null,
  providers: ['GOOGLE'],
  role: 'USER' as const,
}

function renderRoutes(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/oauth/callback" element={<OAuthCallbackPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<ProtectedLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/inquiries" element={<h1>문의 내역</h1>} />
              <Route path="/companies" element={<h1>기업 관리</h1>} />
              <Route path="/applications" element={<h1>지원 현황</h1>} />
            </Route>
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  tokenStorage.clear()
  vi.clearAllMocks()
  apiMocks.getDashboard.mockResolvedValue(emptyDashboard)
})

it('이메일과 비밀번호 없이 두 소셜 로그인 버튼만 표시한다', () => {
  renderRoutes('/login')

  expect(screen.queryByLabelText('이메일')).not.toBeInTheDocument()
  expect(screen.queryByLabelText('비밀번호')).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: '회원가입' })).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Google로 계속하기' })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: '네이버로 계속하기' })).toBeInTheDocument()
})

it('각 공급자의 백엔드 OAuth 진입점을 시작하고 중복 클릭을 막는다', () => {
  renderRoutes('/login')
  const google = screen.getByRole('button', { name: 'Google로 계속하기' })

  fireEvent.click(google)
  fireEvent.click(screen.getByRole('button', { name: '네이버로 계속하기' }))

  expect(apiMocks.beginOAuthLogin).toHaveBeenCalledTimes(1)
  expect(apiMocks.beginOAuthLogin).toHaveBeenCalledWith('google')
  expect(screen.getByRole('button', { name: 'Google로 이동 중…' })).toBeDisabled()
  expect(screen.getByRole('button', { name: '네이버로 계속하기' })).toBeDisabled()
})

it('OAuth 실패 query에는 내부 원인 없이 일반 메시지를 표시한다', () => {
  renderRoutes('/login?error=oauth_failed')
  expect(screen.getByRole('alert')).toHaveTextContent('소셜 로그인에 실패했습니다. 다시 시도해 주세요.')
})

it('유휴 세션 만료 query에는 자동 로그아웃 안내를 표시한다', () => {
  renderRoutes('/login?reason=idle_timeout')
  expect(screen.getByRole('alert')).toHaveTextContent('30분 동안 활동이 없어 로그아웃되었습니다.')
})

it('이미 로그인된 사용자는 대시보드로 이동한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/login')

  expect(await screen.findByRole('navigation', { name: '주요 메뉴' })).toBeInTheDocument()
})

it('OAuth code를 한 번 교환하고 URL을 정리한 뒤 사용자 조회와 대시보드 이동을 수행한다', async () => {
  apiMocks.exchangeOAuthCode.mockResolvedValue(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  const replaceState = vi.spyOn(window.history, 'replaceState')
  renderRoutes('/oauth/callback?code=one-time-code')

  await waitFor(() => expect(apiMocks.exchangeOAuthCode.mock.calls[0]?.[0]).toBe('one-time-code'))
  expect(apiMocks.exchangeOAuthCode).toHaveBeenCalledTimes(1)
  expect(replaceState).toHaveBeenCalledWith(null, '', '/oauth/callback')
  expect(await screen.findByRole('heading', { name: '지원 대시보드' })).toBeInTheDocument()
  expect(apiMocks.getCurrentUser).toHaveBeenCalled()
  replaceState.mockRestore()
})

it('code 누락과 교환 실패를 안전한 재시도 화면으로 처리한다', async () => {
  const missing = renderRoutes('/oauth/callback')
  expect(await screen.findByRole('heading', { name: '로그인을 완료하지 못했습니다.' })).toBeInTheDocument()
  expect(apiMocks.exchangeOAuthCode).not.toHaveBeenCalled()
  missing.unmount()

  apiMocks.exchangeOAuthCode.mockRejectedValue({ apiError: { code: 'INVALID_TOKEN' } })
  renderRoutes('/oauth/callback?code=expired-or-used')
  expect(await screen.findByRole('heading', { name: '로그인을 완료하지 못했습니다.' })).toBeInTheDocument()
  expect(tokenStorage.hasSession()).toBe(false)
})

it('code 교환 후 사용자 조회 실패는 code 만료와 구분해 표시한다', async () => {
  apiMocks.exchangeOAuthCode.mockResolvedValue(tokens)
  apiMocks.getCurrentUser.mockRejectedValue(new Error('profile request failed'))
  renderRoutes('/oauth/callback?code=valid-code')

  expect(await screen.findByText('로그인 정보를 불러오지 못했습니다. 소셜 로그인을 다시 시도해 주세요.')).toBeInTheDocument()
  expect(tokenStorage.hasSession()).toBe(false)
})

it('보호 페이지에 사용자 fallback과 공통 내비게이션을 표시한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue({ ...user, email: null, name: '네이버 사용자' })
  renderRoutes('/dashboard')

  expect(await screen.findByRole('navigation', { name: '주요 메뉴' })).toBeInTheDocument()
  expect(screen.getByRole('group', { name: '사용자 메뉴' })).toBeInTheDocument()
  expect(screen.getAllByText('네이버 사용자').length).toBeGreaterThan(0)
  expect(screen.queryByText('user@example.com')).not.toBeInTheDocument()
})

it('데스크톱에서는 모바일 전용 로고와 메뉴 버튼을 숨긴다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/dashboard')

  await screen.findByRole('navigation', { name: '주요 메뉴' })
  expect(getComputedStyle(document.querySelector('.mobile-app-header') as HTMLElement).display).toBe('none')
})

it('모바일 메뉴의 주요 메뉴는 세로 목록이고 빠른 작업은 한 줄이다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue({ ...user, role: 'ADMIN' })
  renderRoutes('/dashboard')

  await screen.findByRole('navigation', { name: '주요 메뉴' })
  const mobileMenuButton = document.querySelector('.mobile-app-header .mobile-menu-button')
  expect(mobileMenuButton).not.toBeNull()
  fireEvent.click(mobileMenuButton as HTMLElement)

  const mobileNavigation = document.querySelector('.mobile-sidebar .primary-navigation')
  expect(mobileNavigation?.children).toHaveLength(4)
  expect(mobileNavigation).toHaveTextContent('대시보드')
  expect(mobileNavigation).toHaveTextContent('지원 현황')
  expect(mobileNavigation).toHaveTextContent('휴지통')
  expect(mobileNavigation).toHaveTextContent('문의 관리')

  const mobileActions = document.querySelector('.mobile-sidebar .sidebar-action-group')
  expect(mobileActions?.children).toHaveLength(3)
  expect(mobileActions).toHaveTextContent('문의 내역')
  expect(mobileActions).toHaveTextContent('문의하기')
  expect(mobileActions).toHaveTextContent('새 지원 기록')
})

it('문의 내역과 문의하기를 새 지원 기록 버튼 왼쪽에 순서대로 표시한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/dashboard')

  await screen.findByRole('navigation', { name: '주요 메뉴' })
  const actionGroup = document.querySelector('.sidebar-action-group')
  expect(actionGroup?.children[0]).toHaveTextContent('문의 내역')
  expect(actionGroup?.children[1]).toHaveTextContent('문의하기')
  expect(actionGroup?.children[2]).toHaveTextContent('새 지원 기록')
})

it('문의 경로에 따라 문의 내역과 문의하기의 활성 상태를 표시한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/inquiries')

  await screen.findByRole('navigation', { name: '주요 메뉴' })
  expect(screen.getByRole('link', { name: '문의 내역' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: '문의하기' })).not.toHaveAttribute('aria-current', 'page')
})

it('기업 관리와 기업별 보기 전용 메뉴는 숨기고 지원 현황을 활성화한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)

  const companyPage = renderRoutes('/companies')
  await screen.findByRole('navigation', { name: '주요 메뉴' })
  expect(screen.queryByRole('link', { name: /기업 관리/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /기업별 보기/ })).not.toBeInTheDocument()
  companyPage.unmount()

  const companyView = renderRoutes('/applications?groupBy=COMPANY')
  await screen.findByRole('navigation', { name: '주요 메뉴' })
  expect(document.querySelectorAll('a[aria-current="page"]')).toHaveLength(1)
  expect(screen.getByRole('link', { name: /지원 현황/ })).toHaveAttribute('aria-current', 'page')
  expect(screen.queryByRole('link', { name: /기업별 보기/ })).not.toBeInTheDocument()
  expect(screen.queryByRole('link', { name: /기업 관리/ })).not.toBeInTheDocument()
  companyView.unmount()
})

it('미인증 접근과 로그아웃을 로그인 화면으로 돌려보낸다', async () => {
  const unauthenticated = renderRoutes('/dashboard')
  expect(await screen.findByText('지원 기록을 한곳에서 관리하세요.')).toBeInTheDocument()
  unauthenticated.unmount()

  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  apiMocks.logout.mockResolvedValue(undefined)
  renderRoutes('/dashboard')
  fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }))
  expect(await screen.findByText('지원 기록을 한곳에서 관리하세요.')).toBeInTheDocument()
  await waitFor(() => expect(tokenStorage.hasSession()).toBe(false))
})
