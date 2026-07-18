import { apiClient } from '../../api/client'
import type { PageResponse } from '../../api/types'
import type { ApplicationCreateInput, ApplicationDetail, ApplicationListParams, ApplicationSummary, ApplicationUpdateInput } from './types'

function toSearchParams(params: ApplicationListParams) {
  const search = new URLSearchParams()
  if (params.year !== undefined) search.set('year', String(params.year))
  if (params.half) search.set('half', params.half)
  if (params.companyName) search.set('companyName', params.companyName)
  if (params.position) search.set('position', params.position)
  params.status?.forEach((status) => search.append('status', status))
  params.employmentType?.forEach((type) => search.append('employmentType', type))
  search.set('page', String(params.page))
  if (params.size !== undefined) search.set('size', String(params.size))
  if (params.sort) search.set('sort', params.sort)
  return search
}

export async function listApplications(params: ApplicationListParams) {
  const { data } = await apiClient.get<PageResponse<ApplicationSummary>>('/applications', { params: toSearchParams(params) })
  return data
}

export async function getApplication(id: string) {
  const { data } = await apiClient.get<ApplicationDetail>(`/applications/${id}`)
  return data
}

export async function createApplication(input: ApplicationCreateInput) {
  const { data } = await apiClient.post<ApplicationDetail>('/applications', input)
  return data
}

export async function updateApplication({ id, input }: { id: string; input: ApplicationUpdateInput }) {
  const { data } = await apiClient.patch<ApplicationDetail>(`/applications/${id}`, input)
  return data
}

export async function deleteApplication(id: string) {
  await apiClient.delete(`/applications/${id}`)
}
