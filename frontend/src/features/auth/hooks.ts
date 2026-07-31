import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { exchangeOAuthCode, getCurrentUser, logout } from './api'
import { tokenStorage } from './tokenStorage'

export const authKeys = { currentUser: ['auth', 'current-user'] as const }

export function useCurrentUserQuery(enabled = true) {
  return useQuery({ queryKey: authKeys.currentUser, queryFn: getCurrentUser, enabled, retry: false })
}

export function useOAuthExchangeMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: exchangeOAuthCode,
    onSuccess: (tokens) => {
      tokenStorage.setTokens(tokens)
      queryClient.invalidateQueries({ queryKey: authKeys.currentUser })
    },
  })
}

export function useLogoutMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const refreshToken = tokenStorage.getRefreshToken()
      if (refreshToken) await logout(refreshToken)
    },
    onSettled: () => {
      tokenStorage.clear()
      queryClient.clear()
    },
  })
}
