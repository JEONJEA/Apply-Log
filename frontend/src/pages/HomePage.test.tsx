import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { vi } from 'vitest'

import { getHealth } from '../api/health'
import { HomePage } from './HomePage'

vi.mock('../api/health', () => ({
  getHealth: vi.fn(),
}))

const mockedGetHealth = vi.mocked(getHealth)

describe('HomePage', () => {
  it('renders the service introduction and connected state', async () => {
    mockedGetHealth.mockResolvedValue({ status: 'UP' })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })

    render(
      <QueryClientProvider client={queryClient}>
        <HomePage />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'ApplyLog' })).toBeInTheDocument()
    expect(screen.getByText('취업 지원 관리 서비스')).toBeInTheDocument()
    expect(await screen.findByText('Backend 연결 상태: 연결됨')).toBeInTheDocument()
  })
})
