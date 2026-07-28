import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createCompany, getCompany, getCompanyDeletionPreview, listCompanies, moveCompanyToTrash, updateCompany } from './api'
import type { CompanyListParams } from './types'
import { applicationKeys } from '../applications/hooks'
import { jobPostingKeys } from '../job-postings/hooks'
import { dashboardKeys } from '../dashboard/hooks'
import { authKeys } from '../auth/hooks'
import type { CurrentUser } from '../auth/types'
import { getCurrentUser } from '../auth/api'
import { pruneRecentApplicationVisits } from '../applications/recent'
import { trashKeys } from '../trash/keys'

export const companyKeys = {
  all: ['companies'] as const,
  lists: () => [...companyKeys.all, 'list'] as const,
  list: (params: CompanyListParams) => [...companyKeys.lists(), params] as const,
  detail: (id: string) => [...companyKeys.all, 'detail', id] as const,
}
export function useCompaniesQuery(params: CompanyListParams) {
  return useQuery({ queryKey: companyKeys.list(params), queryFn: () => listCompanies(params) })
}
export function useCompanyQuery(id: string) {
  return useQuery({ queryKey: companyKeys.detail(id), queryFn: () => getCompany(id), enabled: Boolean(id), retry: false })
}
export function useCompanyDeletionPreviewQuery(id: string, enabled = true) {
  return useQuery({ queryKey: [...companyKeys.detail(id), 'deletion-preview'], queryFn: () => getCompanyDeletionPreview(id), enabled: enabled && Boolean(id), retry: false })
}
export function useCreateCompanyMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: createCompany, onSuccess: () => client.invalidateQueries({ queryKey: companyKeys.lists() }) })
}
export function useUpdateCompanyMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: updateCompany, onSuccess: (company) => {
    client.setQueryData(companyKeys.detail(company.id), company)
    client.invalidateQueries({ queryKey: companyKeys.lists() })
  } })
}
export function useDeleteCompanyMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: moveCompanyToTrash, onSuccess: async (_, variables) => {
    client.removeQueries({ queryKey: companyKeys.detail(variables.companyId) })
    await Promise.all([
      client.invalidateQueries({ queryKey: companyKeys.all }),
      client.invalidateQueries({ queryKey: jobPostingKeys.all }),
      client.invalidateQueries({ queryKey: applicationKeys.all }),
      client.invalidateQueries({ queryKey: dashboardKeys.all }),
      client.invalidateQueries({ queryKey: trashKeys.all }),
    ])
    try {
      const cachedUser = client.getQueryData<CurrentUser>(authKeys.currentUser)
      const user = cachedUser ?? await client.fetchQuery({ queryKey: authKeys.currentUser, queryFn: getCurrentUser })
      if (user) await pruneRecentApplicationVisits(user.id)
    } catch {
      // 최근 본 기록은 보조 UI이므로 정리 실패가 휴지통 이동 성공을 되돌리지 않는다.
    }
  } })
}
