import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'

import { logout, recordActivity } from './api'
import { IdleSessionManager } from './IdleSessionManager'
import { subscribeToSessionExpiration, tokenStorage } from './tokenStorage'

vi.mock('./api', () => ({
  logout: vi.fn(),
  recordActivity: vi.fn(),
}))

const tokens = {
  tokenType: 'Bearer' as const,
  accessToken: 'access-token',
  accessTokenExpiresIn: 1800,
  refreshToken: 'refresh-token',
  refreshTokenExpiresIn: 1209600,
}

function renderManager(timeoutMs = 30_000) {
  const queryClient = new QueryClient()
  return render(
    <QueryClientProvider client={queryClient}>
      <IdleSessionManager timeoutMs={timeoutMs} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-08-10T12:00:00Z'))
  tokenStorage.clear()
  tokenStorage.setTokens(tokens)
  vi.clearAllMocks()
  vi.mocked(logout).mockResolvedValue(undefined)
  vi.mocked(recordActivity).mockResolvedValue(undefined)
})

afterEach(() => {
  tokenStorage.clear()
  vi.useRealTimers()
})

it('유휴 시간이 경고 기준에 도달하면 계속 사용하기를 표시한다', () => {
  renderManager()

  act(() => vi.advanceTimersByTime(20_000))

  expect(screen.getByRole('dialog')).toHaveTextContent('로그인 세션이 곧 만료됩니다.')
  fireEvent.click(screen.getByRole('button', { name: '계속 사용하기' }))
  expect(recordActivity).toHaveBeenCalledOnce()
  expect(tokenStorage.hasSession()).toBe(true)
})

it('유휴 시간이 제한에 도달하면 서버 로그아웃과 로컬 정리를 수행한다', async () => {
  const expired = vi.fn()
  const unsubscribe = subscribeToSessionExpiration(expired)
  renderManager()

  await act(async () => {
    vi.advanceTimersByTime(30_000)
    await Promise.resolve()
  })

  expect(logout).toHaveBeenCalledWith('refresh-token')
  expect(tokenStorage.hasSession()).toBe(false)
  expect(expired).toHaveBeenCalledWith('idle_timeout')
  unsubscribe()
})

it('사용자 활동이 있으면 유휴 타이머를 다시 시작한다', () => {
  renderManager()

  act(() => vi.advanceTimersByTime(20_000))
  fireEvent.pointerDown(window)
  act(() => vi.advanceTimersByTime(9_000))

  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(tokenStorage.hasSession()).toBe(true)
})
