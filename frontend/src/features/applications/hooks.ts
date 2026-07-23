import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { dashboardKeys } from '../dashboard/hooks'
import { createApplication, deleteApplication, getApplication, listApplications, updateApplication } from './api'
import type { ApplicationListParams } from './types'

export const applicationKeys = {
  all: ['applications'] as const,
  lists: () => [...applicationKeys.all, 'list'] as const,
  list: (params: ApplicationListParams) => [...applicationKeys.lists(), params] as const,
  detail: (id: string) => [...applicationKeys.all, 'detail', id] as const,
}

export function useApplicationsQuery(params: ApplicationListParams, enabled = true) {
  return useQuery({
    queryKey: applicationKeys.list(params),
    queryFn: () => listApplications(params),
    placeholderData: (previousData) => previousData,
    enabled,
  })
}

export function useApplicationQuery(id: string) {
  return useQuery({ queryKey: applicationKeys.detail(id), queryFn: () => getApplication(id), enabled: Boolean(id), retry: false })
}

export function useCreateApplicationMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: createApplication, onSuccess: () => {
    client.invalidateQueries({ queryKey: applicationKeys.lists() })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}

export function useUpdateApplicationMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: updateApplication, onSuccess: (application) => {
    client.setQueryData(applicationKeys.detail(application.id), application)
    client.invalidateQueries({ queryKey: applicationKeys.lists() })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}

export function useDeleteApplicationMutation() {
  const client = useQueryClient()
  return useMutation({ mutationFn: deleteApplication, onSuccess: (_, id) => {
    client.removeQueries({ queryKey: applicationKeys.detail(id) })
    client.invalidateQueries({ queryKey: applicationKeys.lists() })
    client.invalidateQueries({ queryKey: dashboardKeys.all })
  } })
}
