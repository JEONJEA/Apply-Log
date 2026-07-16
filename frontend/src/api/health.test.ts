import { vi } from 'vitest'

import { apiClient } from './client'
import { getHealth } from './health'

vi.mock('./client', () => ({
  apiClient: {
    get: vi.fn(),
  },
}))

describe('getHealth', () => {
  it('calls the backend health endpoint', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: { status: 'UP' } })

    await expect(getHealth()).resolves.toEqual({ status: 'UP' })
    expect(apiClient.get).toHaveBeenCalledWith('/health')
  })
})
