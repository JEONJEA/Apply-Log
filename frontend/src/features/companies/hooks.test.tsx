import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { useDeleteCompanyMutation } from './hooks'

const companyApi = vi.hoisted(() => ({
  moveCompanyToTrash: vi.fn(), createCompany: vi.fn(), getCompany: vi.fn(),
  getCompanyDeletionPreview: vi.fn(), listCompanies: vi.fn(), updateCompany: vi.fn(),
}))
const authApi = vi.hoisted(() => ({ getCurrentUser: vi.fn() }))
const recent = vi.hoisted(() => ({ pruneRecentApplicationVisits: vi.fn() }))
vi.mock('./api', () => companyApi)
vi.mock('../auth/api', () => authApi)
vi.mock('../applications/recent', () => recent)

it('현재 사용자 캐시가 없어도 삭제 후 사용자별 최근 본 기록을 정리한다', async () => {
  companyApi.moveCompanyToTrash.mockResolvedValue({ deletionGroupId: 'group-1' })
  authApi.getCurrentUser.mockResolvedValue({ id: 'user-1', email: 'owner@example.com' })
  recent.pruneRecentApplicationVisits.mockResolvedValue(undefined)
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } })
  const wrapper = ({ children }: PropsWithChildren) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  const { result } = renderHook(() => useDeleteCompanyMutation(), { wrapper })

  await act(async () => {
    await result.current.mutateAsync({ companyId: 'company-1', confirmationName: 'Apply Corp' })
  })

  expect(authApi.getCurrentUser).toHaveBeenCalledTimes(1)
  expect(recent.pruneRecentApplicationVisits).toHaveBeenCalledWith('user-1')
})
