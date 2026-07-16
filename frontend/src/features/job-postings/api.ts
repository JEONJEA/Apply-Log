import { apiClient } from '../../api/client'
import type { PageResponse } from '../../api/types'
import type { JobPostingDetail, JobPostingInput, JobPostingListParams, JobPostingSummary } from './types'

export async function listJobPostings(params: JobPostingListParams) {
  const { data } = await apiClient.get<PageResponse<JobPostingSummary>>('/job-postings', { params })
  return data
}
export async function getJobPosting(id: string) {
  const { data } = await apiClient.get<JobPostingDetail>(`/job-postings/${id}`)
  return data
}
export async function createJobPosting(input: JobPostingInput) {
  const { data } = await apiClient.post<JobPostingDetail>('/job-postings', input)
  return data
}
export async function updateJobPosting({ id, input }: { id: string; input: Partial<JobPostingInput> }) {
  const { data } = await apiClient.patch<JobPostingDetail>(`/job-postings/${id}`, input)
  return data
}
export async function deleteJobPosting(id: string) { await apiClient.delete(`/job-postings/${id}`) }
