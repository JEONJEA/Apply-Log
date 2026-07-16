import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { getCurrentUser, login, logout, signup } from './api'
import { tokenStorage } from './tokenStorage'

export const authKeys = { currentUser: ['auth', 'current-user'] as const }

export function useCurrentUserQuery(enabled = true) {
  return useQuery({ queryKey: authKeys.currentUser, queryFn: getCurrentUser, enabled, retry: false })
}

export function useSignupMutation() {
  return useMutation({ mutationFn: signup })
}

export function useLoginMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: login,
    onSuccess: (tokens) => {
      tokenStorage.setTokens(tokens)
      queryClient.removeQueries({ queryKey: authKeys.currentUser })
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
      queryClient.removeQueries({ queryKey: authKeys.currentUser })
    },
  })
}
