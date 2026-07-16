import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createCompany, deleteCompany, getCompany, listCompanies, updateCompany } from './api'
import type { CompanyListParams } from './types'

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
  return useMutation({ mutationFn: deleteCompany, onSuccess: (_, id) => {
    client.removeQueries({ queryKey: companyKeys.detail(id) })
    client.invalidateQueries({ queryKey: companyKeys.lists() })
  } })
}
