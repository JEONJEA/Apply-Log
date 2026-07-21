import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { companyKeys } from '../companies/hooks'
import { dashboardKeys } from '../dashboard/hooks'
import { createJobPosting, deleteJobPosting, getJobPosting, listJobPostings, updateJobPosting } from './api'
import type { JobPostingListParams } from './types'

export const jobPostingKeys = {
  all: ['job-postings'] as const,
  lists: () => [...jobPostingKeys.all, 'list'] as const,
  list: (params: JobPostingListParams) => [...jobPostingKeys.lists(), params] as const,
  detail: (id: string) => [...jobPostingKeys.all, 'detail', id] as const,
}
export function useJobPostingsQuery(params: JobPostingListParams, enabled = true) {
  return useQuery({ queryKey: jobPostingKeys.list(params), queryFn: () => listJobPostings(params), enabled })
}
export function useJobPostingQuery(id: string) {
  return useQuery({ queryKey: jobPostingKeys.detail(id), queryFn: () => getJobPosting(id), enabled: Boolean(id), retry: false })
}
export function useCreateJobPostingMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: createJobPosting, onSuccess: () => {
    client.invalidateQueries({ queryKey: jobPostingKeys.lists() })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}
export function useUpdateJobPostingMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: updateJobPosting, onSuccess: (posting) => {
    client.setQueryData(jobPostingKeys.detail(posting.id), posting)
    client.invalidateQueries({ queryKey: jobPostingKeys.lists() })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}
export function useDeleteJobPostingMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: deleteJobPosting, onSuccess: () => {
    client.invalidateQueries({ queryKey: jobPostingKeys.all })
    client.invalidateQueries({ queryKey: companyKeys.all })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}
