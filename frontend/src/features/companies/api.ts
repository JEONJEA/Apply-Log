import { apiClient } from '../../api/client'
import type { PageResponse } from '../../api/types'
import type { Company, CompanyDeletionPreview, CompanyInput, CompanyListParams, CompanyTrashResult } from './types'

export async function listCompanies(params: CompanyListParams) {
  const { data } = await apiClient.get<PageResponse<Company>>('/companies', { params })
  return data
}
export async function getCompany(companyId: string) {
  const { data } = await apiClient.get<Company>(`/companies/${companyId}`)
  return data
}
export async function createCompany(input: CompanyInput) {
  const { data } = await apiClient.post<Company>('/companies', input)
  return data
}
export async function updateCompany({ companyId, input }: { companyId: string; input: Partial<CompanyInput> }) {
  const { data } = await apiClient.patch<Company>(`/companies/${companyId}`, input)
  return data
}
export async function deleteCompany(companyId: string) {
  await apiClient.delete(`/companies/${companyId}`)
}
export async function getCompanyDeletionPreview(companyId: string) {
  const { data } = await apiClient.get<CompanyDeletionPreview>(`/companies/${companyId}/deletion-preview`)
  return data
}
export async function moveCompanyToTrash({ companyId, confirmationName }: { companyId: string; confirmationName: string }) {
  const { data } = await apiClient.post<CompanyTrashResult>(`/companies/${companyId}/trash`, { confirmationName })
  return data
}
