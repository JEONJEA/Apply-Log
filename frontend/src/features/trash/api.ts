import { apiClient } from '../../api/client'
import type { RestoreResult, TrashCompany } from './types'

export async function listTrashCompanies() {
  const { data } = await apiClient.get<TrashCompany[]>('/trash/companies')
  return data
}

export async function restoreTrashCompany(deletionGroupId: string) {
  const { data } = await apiClient.post<RestoreResult>(`/trash/companies/${deletionGroupId}/restore`)
  return data
}
