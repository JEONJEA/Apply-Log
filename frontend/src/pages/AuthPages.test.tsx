import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { ProtectedLayout } from '../app/layout/ProtectedLayout'
import { ProtectedRoute } from '../features/auth/ProtectedRoute'
import { tokenStorage } from '../features/auth/tokenStorage'
import { DashboardPage } from './DashboardPage'
import { LoginPage } from './LoginPage'
import { SignupPage } from './SignupPage'

const apiMocks = vi.hoisted(() => ({
  signup: vi.fn(),
  login: vi.fn(),
  logout: vi.fn(),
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
const user = { id: '3f94b476-35b3-4f74-80e8-751676847b11', email: 'user@example.com', role: 'USER' as const }

function renderRoutes(initialEntry: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route element={<ProtectedLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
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

it('회원가입 폼의 이메일, 비밀번호 정책과 확인 일치를 검증한다', async () => {
  renderRoutes('/signup')
  const requirements = screen.getByRole('list', { name: '비밀번호 조건' })
  expect(requirements).toHaveTextContent('8자 이상 — 미충족')
  expect(requirements).toHaveTextContent('72자 이하 — 충족')
  expect(requirements).toHaveTextContent('영문 1자 이상 포함 — 미충족')
  expect(requirements).toHaveTextContent('숫자 1자 이상 포함 — 미충족')
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: 'invalid' } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'short' } })
  fireEvent.change(screen.getByLabelText('비밀번호 확인'), { target: { value: 'different' } })
  fireEvent.click(screen.getByRole('button', { name: '회원가입' }))

  expect(await screen.findByText('올바른 이메일 형식을 입력해 주세요.')).toBeInTheDocument()
  expect(screen.getByText('비밀번호는 8자 이상이어야 합니다.')).toBeInTheDocument()
  expect(apiMocks.signup).not.toHaveBeenCalled()
})

it('회원가입 비밀번호 입력 중 조건별 충족 상태를 표시하고 올바른 이메일을 허용한다', async () => {
  apiMocks.signup.mockResolvedValue({ id: 'user-1', email: 'user+test@example.com', createdAt: '2026-07-23T00:00:00Z' })
  renderRoutes('/signup')
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: ' user+test@example.com ' } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'password123' } })
  fireEvent.change(screen.getByLabelText('비밀번호 확인'), { target: { value: 'password123' } })
  expect(screen.getByRole('list', { name: '비밀번호 조건' })).not.toHaveTextContent('미충족')
  fireEvent.click(screen.getByRole('button', { name: '회원가입' }))
  await waitFor(() => expect(apiMocks.signup).toHaveBeenCalled())
  expect(apiMocks.signup.mock.calls[0][0]).toEqual({ email: 'user+test@example.com', password: 'password123' })
})

it('중복 이메일 오류를 이메일 필드에 표시한다', async () => {
  apiMocks.signup.mockRejectedValue({ apiError: { code: 'DUPLICATE_EMAIL', message: '이미 사용 중인 이메일입니다.' } })
  renderRoutes('/signup')
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: user.email } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'password123' } })
  fireEvent.change(screen.getByLabelText('비밀번호 확인'), { target: { value: 'password123' } })
  fireEvent.click(screen.getByRole('button', { name: '회원가입' }))
  expect(await screen.findByText('이미 사용 중인 이메일입니다.')).toBeInTheDocument()
})

it('로그인 폼을 검증한다', async () => {
  renderRoutes('/login')
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))
  expect(await screen.findByText('올바른 이메일 형식을 입력해 주세요.')).toBeInTheDocument()
  expect(screen.getByText('비밀번호를 입력해 주세요.')).toBeInTheDocument()
  expect(apiMocks.login).not.toHaveBeenCalled()
})

it('로그인 성공 후 보호 페이지로 이동해 현재 사용자 정보를 표시한다', async () => {
  apiMocks.login.mockResolvedValue(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/login')
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: user.email } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'password123' } })
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))

  expect(await screen.findByText(user.email)).toBeInTheDocument()
  expect(await screen.findByRole('heading', { name: '지원 대시보드' })).toBeInTheDocument()
})

it('공개 로그인과 회원가입 화면에는 내비게이션을 표시하지 않는다', () => {
  const loginView = renderRoutes('/login')
  expect(screen.queryByRole('navigation', { name: '주요 메뉴' })).not.toBeInTheDocument()
  loginView.unmount()

  renderRoutes('/signup')
  expect(screen.queryByRole('navigation', { name: '주요 메뉴' })).not.toBeInTheDocument()
})

it('보호 페이지에 공통 내비게이션을 표시하고 현재 메뉴와 화면 이동을 제공한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  renderRoutes('/dashboard')

  const navigation = await screen.findByRole('navigation', { name: '주요 메뉴' })
  expect(navigation).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '홈' })).toHaveAttribute('aria-current', 'page')
  expect(screen.getByRole('link', { name: '지원 현황' })).not.toHaveAttribute('aria-disabled')

  fireEvent.click(screen.getByRole('link', { name: '기업별 보기' }))
  expect(await screen.findByRole('heading', { name: '기업 관리' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '기업별 보기' })).toHaveAttribute('aria-current', 'page')

  fireEvent.click(screen.getByRole('link', { name: '지원 현황' }))
  expect(await screen.findByRole('heading', { name: '지원 현황' })).toBeInTheDocument()
  expect(screen.getByRole('link', { name: '지원 현황' })).toHaveAttribute('aria-current', 'page')

  fireEvent.click(screen.getByRole('link', { name: 'ApplyLog 홈' }))
  expect(await screen.findByRole('heading', { name: '지원 대시보드' })).toBeInTheDocument()
})

it('로그인 실패의 통일된 오류 메시지를 표시한다', async () => {
  apiMocks.login.mockRejectedValue({ apiError: { message: '이메일 또는 비밀번호가 올바르지 않습니다.' } })
  renderRoutes('/login')
  fireEvent.change(screen.getByLabelText('이메일'), { target: { value: user.email } })
  fireEvent.change(screen.getByLabelText('비밀번호'), { target: { value: 'wrong-password1' } })
  fireEvent.click(screen.getByRole('button', { name: '로그인' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('이메일 또는 비밀번호가 올바르지 않습니다.')
})

it('미인증 사용자의 보호 페이지 접근을 로그인으로 돌려보낸다', async () => {
  renderRoutes('/dashboard')
  expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument()
  expect(apiMocks.getCurrentUser).not.toHaveBeenCalled()
})

it('로그아웃 후 토큰을 정리하고 로그인으로 이동한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockResolvedValue(user)
  apiMocks.logout.mockResolvedValue(undefined)
  renderRoutes('/dashboard')
  fireEvent.click(await screen.findByRole('button', { name: '로그아웃' }))

  expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument()
  await waitFor(() => expect(tokenStorage.hasSession()).toBe(false))
})

it('현재 사용자 확인이 끝내 실패하면 세션을 정리하고 로그인으로 이동한다', async () => {
  tokenStorage.setTokens(tokens)
  apiMocks.getCurrentUser.mockRejectedValue(new Error('refresh failed'))
  renderRoutes('/dashboard')
  expect(await screen.findByRole('heading', { name: '로그인' })).toBeInTheDocument()
  expect(tokenStorage.hasSession()).toBe(false)
})
