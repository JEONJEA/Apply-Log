import MockAdapter from 'axios-mock-adapter'

import { notifySessionExpired, subscribeToSessionExpiration, tokenStorage } from '../features/auth/tokenStorage'
import type { TokenResponse } from '../features/auth/types'
import { apiClient, authRefreshClient } from './client'

const oldTokens: TokenResponse = {
  tokenType: 'Bearer', accessToken: 'old-access', accessTokenExpiresIn: 1800,
  refreshToken: 'old-refresh', refreshTokenExpiresIn: 1209600,
}
const newTokens: TokenResponse = {
  tokenType: 'Bearer', accessToken: 'new-access', accessTokenExpiresIn: 1800,
  refreshToken: 'new-refresh', refreshTokenExpiresIn: 1209600,
}

let apiMock: MockAdapter
let refreshMock: MockAdapter

beforeEach(() => {
  tokenStorage.clear()
  apiMock = new MockAdapter(apiClient)
  refreshMock = new MockAdapter(authRefreshClient)
})

afterEach(() => {
  apiMock.restore()
  refreshMock.restore()
  notifySessionExpired()
})

it('동시 401 응답이 하나의 재발급 요청을 공유하고 원 요청을 한 번 재시도한다', async () => {
  tokenStorage.setTokens(oldTokens)
  let refreshCalls = 0
  refreshMock.onPost('/auth/refresh').reply(async () => {
    refreshCalls += 1
    await new Promise((resolve) => setTimeout(resolve, 5))
    return [200, newTokens]
  })
  apiMock.onGet('/users/me').reply((config) =>
    config.headers?.Authorization === 'Bearer new-access'
      ? [200, { email: 'user@example.com' }]
      : [401, { code: 'UNAUTHORIZED' }],
  )

  const [first, second] = await Promise.all([apiClient.get('/users/me'), apiClient.get('/users/me')])
  expect(first.status).toBe(200)
  expect(second.status).toBe(200)
  expect(refreshCalls).toBe(1)
  expect(tokenStorage.getRefreshToken()).toBe('new-refresh')
})

it('새로고침으로 액세스 토큰 메모리가 비어도 세션의 리프레시 토큰으로 인증을 복구한다', async () => {
  window.sessionStorage.setItem('applylog.refreshToken', oldTokens.refreshToken)
  expect(tokenStorage.getAccessToken()).toBeNull()

  let refreshCalls = 0
  refreshMock.onPost('/auth/refresh').reply(() => {
    refreshCalls += 1
    return [200, newTokens]
  })
  apiMock.onGet('/users/me').reply((config) =>
    config.headers?.Authorization === 'Bearer new-access'
      ? [200, { email: 'user@example.com' }]
      : [401, { code: 'UNAUTHORIZED' }],
  )

  const response = await apiClient.get('/users/me')

  expect(response.status).toBe(200)
  expect(refreshCalls).toBe(1)
  expect(tokenStorage.getAccessToken()).toBe('new-access')
  expect(tokenStorage.getRefreshToken()).toBe('new-refresh')
})

it('재발급 후 재시도도 401이면 추가 재발급 없이 세션을 종료한다', async () => {
  tokenStorage.setTokens(oldTokens)
  let protectedCalls = 0
  let refreshCalls = 0
  apiMock.onGet('/users/me').reply(() => {
    protectedCalls += 1
    return [401, { code: 'UNAUTHORIZED' }]
  })
  refreshMock.onPost('/auth/refresh').reply(() => {
    refreshCalls += 1
    return [200, newTokens]
  })

  await expect(apiClient.get('/users/me')).rejects.toBeDefined()

  expect(protectedCalls).toBe(2)
  expect(refreshCalls).toBe(1)
  expect(tokenStorage.hasSession()).toBe(false)
})

it('재발급 실패 시 토큰을 정리하고 세션 만료를 알린다', async () => {
  tokenStorage.setTokens(oldTokens)
  const expired = vi.fn()
  const unsubscribe = subscribeToSessionExpiration(expired)
  apiMock.onGet('/users/me').reply(401)
  refreshMock.onPost('/auth/refresh').reply(401)

  await expect(apiClient.get('/users/me')).rejects.toBeDefined()
  expect(tokenStorage.hasSession()).toBe(false)
  expect(expired).toHaveBeenCalledOnce()
  unsubscribe()
})

it('서버가 유휴 세션 만료를 알리면 재발급 없이 즉시 세션을 종료한다', async () => {
  tokenStorage.setTokens(oldTokens)
  const expired = vi.fn()
  const unsubscribe = subscribeToSessionExpiration(expired)
  let refreshCalls = 0
  apiMock.onGet('/users/me').reply(401, { code: 'SESSION_EXPIRED' })
  refreshMock.onPost('/auth/refresh').reply(() => {
    refreshCalls += 1
    return [200, newTokens]
  })

  await expect(apiClient.get('/users/me')).rejects.toBeDefined()

  expect(refreshCalls).toBe(0)
  expect(tokenStorage.hasSession()).toBe(false)
  expect(expired).toHaveBeenCalledWith('idle_timeout')
  unsubscribe()
})
